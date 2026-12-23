import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, prune, quantize, weld } from '@gltf-transform/functions';
import { resolveSafeChildPath, validateGlbBuffer, validateGltfExternalUris } from './security-utils.mjs';

function createNodeIo() {
  return new NodeIO().registerExtensions([KHRMeshQuantization]);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const LOCAL_TMP_ROOT = path.resolve(process.env.ASK_LOCAL_TMP_DIR || path.join(__dirname, 'local-tmp'));
export const LOCAL_OUT_ROOT = path.resolve(process.env.ASK_LOCAL_OUT_DIR || path.join(__dirname, 'local-output'));
const READY_JOB_TTL_MS = Math.max(60 * 60 * 1000, Number(process.env.ASK_READY_JOB_TTL_HOURS || 24) * 60 * 60 * 1000);
const REQUIRED_READY_FILES = ['high.glb', 'medium.glb', 'low.glb', 'mobile.glb', 'manifest.json'];
const BLENDER_SCRIPT = path.join(__dirname, 'blender-optimize.py');
const SKP_WORKER_SCRIPT = path.join(__dirname, 'skp-to-glb.mjs');
const ZIP_HELPER = path.join(__dirname, 'zip-helper.py');

const MAX_CONCURRENT_JOBS = 2;
const JOB_TIMEOUT_MS = Number(process.env.ASK_3D_JOB_TIMEOUT_MS || 20 * 60 * 1000);
const INSPECT_TIMEOUT_MS = 2 * 60 * 1000;
const ENABLE_DRACO = process.env.ASK_ENABLE_DRACO === '1';
const rawSkpMem = Number(process.env.ASK_SKP_MAX_MEM_MB || 2048);
const SKP_MAX_MEM_MB = Number.isFinite(rawSkpMem) ? Math.min(8192, Math.max(512, Math.round(rawSkpMem))) : 2048;
const WELD_MAX_BYTES = 25 * 1024 * 1024;

function killJobProcess(proc) {
  if (!proc) return;
  try {
    if (process.platform === 'win32' && proc.pid) {
      spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore', timeout: 5000 });
      return;
    }
  } catch {
    // fallback to proc.kill()
  }
  try {
    proc.kill();
  } catch {
    // ignore already-exited process
  }
}

fs.mkdirSync(LOCAL_TMP_ROOT, { recursive: true });
fs.mkdirSync(LOCAL_OUT_ROOT, { recursive: true });

// Clean scratch temp dirs on startup; valid ready outputs in LOCAL_OUT_ROOT are restored below
try {
  for (const entry of fs.readdirSync(LOCAL_TMP_ROOT)) {
    fs.rmSync(path.join(LOCAL_TMP_ROOT, entry), { recursive: true, force: true });
  }
} catch {
  // ignore startup cleanup errors
}

let cachedPythonCmd = null;
export function resolvePythonCommand() {
  if (cachedPythonCmd) return cachedPythonCmd;
  const candidates =
    process.platform === 'win32'
      ? [
          { cmd: 'python', prefixArgs: [] },
          { cmd: 'py', prefixArgs: ['-3'] },
          { cmd: 'python3', prefixArgs: [] },
        ]
      : [
          { cmd: 'python3', prefixArgs: [] },
          { cmd: 'python', prefixArgs: [] },
        ];
  for (const c of candidates) {
    try {
      const check = spawnSync(c.cmd, [...c.prefixArgs, '--version'], { stdio: 'ignore', timeout: 3000 });
      if (check.status === 0) {
        cachedPythonCmd = c;
        return c;
      }
    } catch {
      // try next candidate
    }
  }
  return { cmd: 'python', prefixArgs: [] };
}

const MODEL_EXTS = new Set([
  '.glb', '.gltf', '.fbx', '.obj', '.stl', '.dae', '.3ds', '.blend',
  '.ply', '.usd', '.usdz', '.usdc', '.usda', '.abc', '.x3d',
  '.skp', '.3dm', '.ifc', '.max', '.c4d', '.lwo', '.lxo', '.dxf', '.dwg',
  '.dwf', '.dwfx', '.rvt', '.rfa', '.rte', '.pln', '.pla', '.gsm',
  '.nwd', '.nwc', '.nwf', '.d5a', '.drs', '.d5mesh', '.tm', '.ls', '.vrmesh',
  '.step', '.stp', '.iges', '.igs', '.sat', '.x_t', '.x_b',
  '.3mf', '.amf', '.wrl', '.vrml', '.off', '.x', '.ma', '.mb',
  '.dgn', '.kmz', '.e57', '.las', '.laz', '.pts', '.xyz',
  '.ase', '.ac', '.b3d', '.cob', '.mdl', '.ms3d',
]);

const BLENDER_SUPPORTED_EXTS = new Set([
  '.glb', '.gltf', '.fbx', '.obj', '.stl', '.dae', '.3ds', '.blend',
  '.ply', '.usd', '.usdz', '.usdc', '.usda', '.abc', '.x3d',
]);

// Converted locally to GLB via isolated openskp worker (server/skp-to-glb.mjs)
const NATIVE_CONVERTER_EXTS = new Set(['.skp']);

function stripWrappingQuotes(value) {
  const s = String(value || '').trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1).trim();
  }
  return s;
}

function assertValidLocalRegularFile(localPath) {
  const cleaned = stripWrappingQuotes(localPath);
  if (!cleaned || cleaned.includes('\0')) {
    const err = new Error('Invalid local file path.');
    err.statusCode = 400;
    throw err;
  }
  const resolved = path.resolve(cleaned);
  if (!fs.existsSync(resolved)) {
    const err = new Error('Selected file path does not exist on this computer.');
    err.statusCode = 404;
    throw err;
  }
  const stat = fs.lstatSync(resolved);
  if (!stat.isFile() || stat.isSymbolicLink()) {
    const err = new Error('Selected path must be a regular file (not a directory or symlink).');
    err.statusCode = 400;
    throw err;
  }
  return { resolved, stat };
}

function validateConvertibleFormat(ext, hasBlender) {
  if (ext === '.json') {
    throw new Error(
      'Project metadata JSON detected. Metadata files cannot be loaded as 3D models; select a valid .GLB, .GLTF, .FBX, .OBJ, or .BLEND model.'
    );
  }
  if (['.d5a', '.drs', '.d5mesh', '.tm', '.ls'].includes(ext)) {
    throw new Error(
      `${ext.toUpperCase()} is a proprietary render-engine format (D5 Render / Twinmotion / Lumion) and cannot be imported into Blender or the web. Export your scene/model as .GLB, .GLTF, .FBX, or .OBJ first.`
    );
  }
  if (['.rvt', '.rfa', '.rte', '.pln', '.pla', '.gsm', '.max', '.c4d', '.dwg', '.dxf', '.3dm', '.ifc', '.nwd', '.nwc', '.nwf'].includes(ext)) {
    throw new Error(
      `${ext.toUpperCase()} is a proprietary CAD/BIM format. Export it from Revit / 3ds Max / Rhino / AutoCAD as .GLB, .GLTF, .FBX, .OBJ, or .SKP first.`
    );
  }
  if (!BLENDER_SUPPORTED_EXTS.has(ext) && !NATIVE_CONVERTER_EXTS.has(ext)) {
    throw new Error(
      `Unsupported 3D format: ${ext.toUpperCase()}. Supported formats are .GLB, .GLTF, .SKP, .FBX, .OBJ, .BLEND, .DAE, .STL, .3DS, .PLY, .USD/.USDZ, and .ABC.`
    );
  }
  if (!hasBlender && ext !== '.glb' && ext !== '.gltf' && ext !== '.skp') {
    throw new Error(
      `Format ${ext.toUpperCase()} requires Blender installed locally for background conversion. Install Blender (blender.org) on this PC or select a .GLB/.GLTF/.SKP model.`
    );
  }
}

export const PRESET_CONFIGS = {
  ultra: { label: 'Ultra Quality', rHigh: 0.95, rMed: 0.72, rLow: 0.42, rMobile: 0.25, texMax: 4096, quantize: true },
  high: { label: 'High Quality', rHigh: 0.85, rMed: 0.55, rLow: 0.28, rMobile: 0.16, texMax: 2048, quantize: true },
  balanced: { label: 'Balanced', rHigh: 0.72, rMed: 0.42, rLow: 0.2, rMobile: 0.12, texMax: 1024, quantize: true },
  max_compression: { label: 'Maximum Compression', rHigh: 0.55, rMed: 0.3, rLow: 0.14, rMobile: 0.08, texMax: 512, quantize: true },
};

const jobs = new Map();

function jobDedupKey(manifest) {
  if (!manifest) return null;
  return [
    String(manifest.projectId || ''),
    String(manifest.sourceModelName || '').toLowerCase(),
    String(manifest.sourceModelSize || 0),
    String(manifest.preset || ''),
  ].join('|');
}

export function pruneDuplicateReadyJobs(keepJobId = null) {
  const readyGroups = new Map();
  for (const job of jobs.values()) {
    if (job.status !== 'ready' || !job.manifest) continue;
    const key = jobDedupKey(job.manifest);
    if (!key) continue;
    if (!readyGroups.has(key)) readyGroups.set(key, []);
    readyGroups.get(key).push(job);
  }
  let removed = 0;
  for (const group of readyGroups.values()) {
    if (group.length <= 1) continue;
    group.sort((a, b) => {
      if (keepJobId && a.id === keepJobId) return -1;
      if (keepJobId && b.id === keepJobId) return 1;
      return (b.startedAt || 0) - (a.startedAt || 0);
    });
    for (let i = 1; i < group.length; i++) {
      const stale = group[i];
      try {
        fs.rmSync(stale.tmpDir, { recursive: true, force: true });
        fs.rmSync(stale.outputDir, { recursive: true, force: true });
      } catch {
        // ignore removal error
      }
      jobs.delete(stale.id);
      removed += 1;
    }
  }
  return removed;
}

function restoreReadyJobsFromDisk() {
  const now = Date.now();
  let entries = [];
  try {
    entries = fs.readdirSync(LOCAL_OUT_ROOT);
  } catch {
    return;
  }
  for (const entry of entries) {
    if (!entry.startsWith('job-')) continue;
    const outDir = resolveSafeChildPath(LOCAL_OUT_ROOT, entry, { mustExist: true });
    if (!outDir) continue;
    try {
      const st = fs.lstatSync(outDir);
      if (!st.isDirectory() || st.isSymbolicLink()) continue;
      const complete = REQUIRED_READY_FILES.every((f) => fs.existsSync(path.join(outDir, f)));
      if (!complete) {
        fs.rmSync(outDir, { recursive: true, force: true });
        continue;
      }
      const manifest = JSON.parse(fs.readFileSync(path.join(outDir, 'manifest.json'), 'utf8'));
      const createdMs = Date.parse(manifest?.createdAt || '') || st.mtimeMs;
      if (!manifest || now - createdMs > READY_JOB_TTL_MS) {
        fs.rmSync(outDir, { recursive: true, force: true });
        continue;
      }
      const highSize = Number(manifest?.lods?.high?.size || fs.statSync(path.join(outDir, 'high.glb')).size);
      const sourceModelSize = Number(manifest?.sourceModelSize || 0);
      jobs.set(entry, {
        id: entry,
        projectId: String(manifest.projectId || 'ASK-01'),
        sourcePath: '',
        selectedModelEntry: String(manifest.sourceModelName || ''),
        presetKey: String(manifest.preset || 'High Quality'),
        settings: { label: String(manifest.preset || 'High Quality') },
        status: 'ready',
        stage: 'Ready for Local Preview & Approval (Restored)',
        extractionProgress: 100,
        optimizationProgress: 100,
        originalSize: sourceModelSize,
        optimizedSize: highSize,
        compressionPct:
          sourceModelSize > 0 ? Math.max(0, Math.round(((sourceModelSize - highSize) / sourceModelSize) * 100)) : 0,
        startedAt: createdMs,
        etaSeconds: null,
        speedMbPerSec: 0,
        logs: [`[Restored] Ready job loaded from disk (${manifest.sourceModelName || entry}).`],
        error: null,
        outputDir: outDir,
        tmpDir: path.join(LOCAL_TMP_ROOT, entry),
        manifest,
        cancelled: false,
        childProc: null,
        timeoutHandle: null,
      });
    } catch {
      try { fs.rmSync(outDir, { recursive: true, force: true }); } catch { /* ignore */ }
    }
  }
  pruneDuplicateReadyJobs();
}

restoreReadyJobsFromDisk();

function countActiveJobs() {
  let active = 0;
  for (const job of jobs.values()) {
    if (job.status === 'queued' || job.status === 'extracting' || job.status === 'optimizing') active += 1;
  }
  return active;
}

export function findBlenderExecutable(customPath = '') {
  if (customPath && fs.existsSync(customPath)) return customPath;
  if (process.env.ASK_BLENDER_PATH && fs.existsSync(process.env.ASK_BLENDER_PATH)) {
    return process.env.ASK_BLENDER_PATH;
  }
  const candidates = [];
  if (process.platform === 'win32') {
    const baseDir = 'C:\\Program Files\\Blender Foundation';
    if (fs.existsSync(baseDir)) {
      for (const entry of fs.readdirSync(baseDir).sort()) {
        const exe = path.join(baseDir, entry, 'blender.exe');
        if (fs.existsSync(exe)) candidates.push(exe);
      }
    }
  } else {
    for (const p of ['/usr/bin/blender', '/usr/local/bin/blender', '/Applications/Blender.app/Contents/MacOS/Blender']) {
      if (fs.existsSync(p)) candidates.push(p);
    }
  }
  if (candidates.length > 0) return candidates[candidates.length - 1];
  try {
    const check = spawnSync('blender', ['--version'], { stdio: 'ignore', timeout: 3000 });
    if (check.status === 0) return 'blender';
  } catch {
    // not on PATH
  }
  return null;
}

export function getSystemTelemetry() {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const cpus = os.cpus();
  const avgIdle = cpus.reduce((acc, c) => acc + c.times.idle, 0) / Math.max(1, cpus.length);
  const avgTotal =
    cpus.reduce((acc, c) => acc + c.times.user + c.times.sys + c.times.idle + c.times.irq, 0) /
    Math.max(1, cpus.length);
  const cpuPct = Math.max(2, Math.min(99, Math.round((1 - avgIdle / Math.max(1, avgTotal)) * 100)));

  let freeDiskBytes = 0;
  try {
    const st = fs.statfsSync(LOCAL_TMP_ROOT);
    freeDiskBytes = Number(st.bavail) * Number(st.bsize);
  } catch {
    freeDiskBytes = 0;
  }

  return {
    cpuCores: cpus.length,
    cpuUsagePct: cpuPct,
    totalRamBytes: totalMem,
    usedRamBytes: totalMem - freeMem,
    freeDiskBytes,
    blenderAvailable: Boolean(findBlenderExecutable()),
    skpConverterAvailable: fs.existsSync(SKP_WORKER_SCRIPT),
  };
}

let pickerActive = false;
export function openNativeZipPicker() {
  return new Promise((resolve, reject) => {
    if (process.platform !== 'win32') {
      reject(new Error('Native dialog only supported on Windows; paste the local file path manually.'));
      return;
    }
    if (pickerActive) {
      reject(new Error('A file picker dialog is already open on your desktop. Check behind your browser or taskbar.'));
      return;
    }
    pickerActive = true;
    const psScript = [
      '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
      'Add-Type -AssemblyName System.Windows.Forms',
      '$owner = New-Object System.Windows.Forms.Form',
      '$owner.TopMost = $true',
      '$owner.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen',
      '$owner.ShowInTaskbar = $false',
      '$owner.Width = 0; $owner.Height = 0',
      '$f = New-Object System.Windows.Forms.OpenFileDialog',
      "$f.Filter = 'All Project & 3D Files (*.zip;*.glb;*.gltf;*.fbx;*.obj;*.blend;*.dae;*.stl;*.3ds;*.ply;*.usd;*.usdz;*.abc;*.drs;*.d5a;*.d5mesh;*.skp;*.rvt;*.max;*.dwg;*.dxf)|*.zip;*.glb;*.gltf;*.fbx;*.obj;*.blend;*.dae;*.stl;*.3ds;*.ply;*.usd;*.usdz;*.abc;*.drs;*.d5a;*.d5mesh;*.skp;*.rvt;*.max;*.dwg;*.dxf|ZIP Archives (*.zip)|*.zip|3D & CAD Models (*.*)|*.*'",
      "$f.Title = 'ASK Studio — Select Project ZIP or 3D Model'",
      'try { $res = $f.ShowDialog($owner); if ($res -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $f.FileName } } finally { $owner.Dispose() }',
    ].join('; ');
    const ps = spawn('powershell.exe', ['-NoProfile', '-STA', '-Command', psScript]);
    let out = '';
    let err = '';
    const timer = setTimeout(() => {
      ps.kill();
      pickerActive = false;
      reject(new Error('File picker timed out (120s). You can paste the file path directly instead.'));
    }, 120_000);
    ps.stdout.on('data', (d) => (out += d.toString('utf8')));
    ps.stderr.on('data', (d) => (err += d.toString('utf8')));
    ps.on('error', (e) => {
      clearTimeout(timer);
      pickerActive = false;
      reject(e);
    });
    ps.on('close', (code) => {
      clearTimeout(timer);
      pickerActive = false;
      if (code !== 0) reject(new Error(err.trim() || `Native picker exited with code ${code}`));
      else resolve(out.trim() || null);
    });
  });
}

export function inspectArchiveOrFile(localPath) {
  return new Promise((resolve, reject) => {
    let fileInfo;
    try {
      fileInfo = assertValidLocalRegularFile(localPath);
    } catch (e) {
      reject(e);
      return;
    }
    const { resolved, stat } = fileInfo;
    const ext = path.extname(resolved).toLowerCase();
    const sys = getSystemTelemetry();

    if (MODEL_EXTS.has(ext)) {
      if (ext === '.glb') {
        const res = validateGlbBuffer(fs.readFileSync(resolved));
        if (!res.ok) {
          reject(new Error(`Invalid GLB file: ${res.error}`));
          return;
        }
      } else if (ext === '.gltf') {
        try {
          const parsed = JSON.parse(fs.readFileSync(resolved, 'utf8'));
          const err = validateGltfExternalUris(parsed);
          if (err) {
            reject(new Error(err));
            return;
          }
        } catch {
          reject(new Error('Invalid glTF JSON file.'));
          return;
        }
      }
      resolve({
        fileName: path.basename(resolved),
        filePath: resolved,
        originalSize: stat.size,
        isZip: false,
        models: [{ path: path.basename(resolved), ext, name: path.basename(resolved) }],
        textures: [],
        unusedCount: 0,
        freeDiskBytes: sys.freeDiskBytes,
        blenderAvailable: sys.blenderAvailable,
      });
      return;
    }

    if (ext !== '.zip') {
      const err = new Error('Unsupported archive format. Select a .ZIP archive or 3D model file.');
      err.statusCode = 400;
      reject(err);
      return;
    }

    const pyBin = resolvePythonCommand();
    const py = spawn(pyBin.cmd, [...pyBin.prefixArgs, ZIP_HELPER, 'inspect', resolved]);
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      py.kill();
      reject(new Error('Archive inspection timed out.'));
    }, INSPECT_TIMEOUT_MS);

    py.stdout.on('data', (d) => (stdout += d.toString()));
    py.stderr.on('data', (d) => (stderr += d.toString()));
    py.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    py.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        reject(new Error(`Corrupted or unreadable ZIP archive: ${stderr.trim() || 'zipfile error'}`));
        return;
      }
      try {
        const parsed = JSON.parse(stdout);
        resolve({
          fileName: path.basename(resolved),
          filePath: resolved,
          originalSize: stat.size,
          isZip: true,
          totalEntries: parsed.totalEntries,
          askManifest: parsed.askManifest || null,
          importSummary: parsed.importSummary || null,
          models: parsed.models || [],
          textures: parsed.textures || [],
          images: parsed.images || [],
          videos: parsed.videos || [],
          blueprints: parsed.blueprints || [],
          metadataSkipped: parsed.metadataSkipped || [],
          unsupportedFiles: parsed.unsupportedFiles || [],
          nestedZips: parsed.nestedZips || [],
          topExtensions: parsed.topExtensions || [],
          sampleEntries: parsed.sampleEntries || [],
          largestFiles: parsed.largestFiles || [],
          duplicates: parsed.duplicates || 0,
          unusedCount: parsed.unusedCount || 0,
          freeDiskBytes: sys.freeDiskBytes,
          blenderAvailable: sys.blenderAvailable,
        });
      } catch (e) {
        reject(new Error(`Failed to parse archive index: ${e instanceof Error ? e.message : 'JSON error'}`));
      }
    });
  });
}

function appendLog(job, message) {
  const line = `[${new Date().toLocaleTimeString()}] ${message}`;
  job.logs.push(line);
  if (job.logs.length > 150) job.logs.shift();
}

function validateGlbFile(filePath) {
  const buf = fs.readFileSync(filePath);
  const result = validateGlbBuffer(buf);
  if (!result.ok) {
    throw new Error(`Invalid GLB (${path.basename(filePath)}): ${result.error}`);
  }
  return true;
}

async function optimizeSingleGlb(io, inputGlbPath, outputGlbPath, shouldQuantize) {
  const inputSize = fs.statSync(inputGlbPath).size;
  const doc = await io.read(inputGlbPath);
  const root = doc.getRoot();
  const meshes = root.listMeshes().length;
  const textures = root.listTextures().length;
  const transforms = [dedup(), prune()];
  if (inputSize <= WELD_MAX_BYTES) {
    transforms.push(weld());
  }
  if (shouldQuantize) {
    transforms.push(quantize());
  }
  await doc.transform(...transforms);
  await io.write(outputGlbPath, doc);
  return { meshes, textures, size: fs.statSync(outputGlbPath).size, welded: inputSize <= WELD_MAX_BYTES };
}

async function optimizeExistingLods(outDir, preset, job) {
  // Preserve Blender's 4 individually decimated LODs instead of overwriting them with high.glb!
  // Register KHRMeshQuantization so quantized INT16/normalized accessors emit valid glTF 2.0 extensions.
  const io = createNodeIo();
  const lodNames = ['high', 'medium', 'low', 'mobile'];
  const sizes = {};
  let initialMeshes = 0;
  let initialTextures = 0;

  for (let i = 0; i < lodNames.length; i++) {
    const lod = lodNames[i];
    const filePath = path.join(outDir, `${lod}.glb`);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Expected Blender LOD output missing: ${lod}.glb`);
    }
    if (ENABLE_DRACO) {
      // Skip NodeIO rewrite when Draco is enabled (no Draco decoder registered in NodeIO)
      sizes[lod] = fs.statSync(filePath).size;
      continue;
    }
    const t0 = Date.now();
    const res = await optimizeSingleGlb(io, filePath, filePath, preset.quantize);
    if (job) {
      appendLog(
        job,
        `glTF-Transform ${lod}.glb -> ${(res.size / 1024).toFixed(1)} KB (${((Date.now() - t0) / 1000).toFixed(1)}s${res.welded ? '' : ', weld skipped >25MB'})`
      );
      job.optimizationProgress = 76 + (i + 1) * 3;
    }
    if (lod === 'high') {
      initialMeshes = res.meshes;
      initialTextures = res.textures;
    }
    sizes[lod] = res.size;
  }

  return {
    initialMeshes,
    initialTextures,
    highSize: sizes.high,
    mediumSize: sizes.medium,
    lowSize: sizes.low,
    mobileSize: sizes.mobile,
    lodDifferentiated: true,
  };
}

async function optimizeGlbWithoutBlender(inputGlbPath, outDir, preset) {
  const io = createNodeIo();
  const highPath = path.join(outDir, 'high.glb');
  const res = await optimizeSingleGlb(io, inputGlbPath, highPath, preset.quantize);

  // Without Blender, glTF-Transform cannot perform mesh decimation without extra WASM.
  // Duplicate the quantized optimized GLB honestly and flag lodDifferentiated=false in manifest.
  const medPath = path.join(outDir, 'medium.glb');
  const lowPath = path.join(outDir, 'low.glb');
  const mobilePath = path.join(outDir, 'mobile.glb');
  fs.copyFileSync(highPath, medPath);
  fs.copyFileSync(highPath, lowPath);
  fs.copyFileSync(highPath, mobilePath);

  return {
    initialMeshes: res.meshes,
    initialTextures: res.textures,
    highSize: res.size,
    mediumSize: res.size,
    lowSize: res.size,
    mobileSize: res.size,
    lodDifferentiated: false,
  };
}

function clampRatio(val, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(1, Math.max(0.05, n));
}

export function createLocalJob(params) {
  if (countActiveJobs() >= MAX_CONCURRENT_JOBS) {
    const err = new Error(`Maximum concurrent optimization jobs (${MAX_CONCURRENT_JOBS}) reached. Please wait.`);
    err.statusCode = 429;
    throw err;
  }

  const { resolved } = assertValidLocalRegularFile(params?.sourcePath);
  const jobId = `job-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
  const preset = PRESET_CONFIGS[params?.preset] || PRESET_CONFIGS.high;
  const texMaxRaw = Number(params?.texMax || preset.texMax);
  const texMax = Number.isFinite(texMaxRaw) ? Math.min(4096, Math.max(256, Math.round(texMaxRaw))) : preset.texMax;

  const custom = {
    ...preset,
    texMax,
    rHigh: clampRatio(params?.rHigh, preset.rHigh),
    rMed: clampRatio(params?.rMed, preset.rMed),
    rLow: clampRatio(params?.rLow, preset.rLow),
    rMobile: clampRatio(params?.rMobile, preset.rMobile),
  };

  const job = {
    id: jobId,
    projectId: String(params?.projectId || 'ASK-PROJECT').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'ASK-PROJECT',
    sourcePath: resolved,
    selectedModelEntry: String(params?.selectedModelEntry || ''),
    presetKey: params?.preset || 'high',
    settings: custom,
    status: 'queued',
    stage: 'Initializing',
    extractionProgress: 0,
    optimizationProgress: 0,
    originalSize: 0,
    optimizedSize: 0,
    compressionPct: 0,
    startedAt: Date.now(),
    etaSeconds: null,
    speedMbPerSec: 0,
    logs: [],
    error: null,
    outputDir: path.join(LOCAL_OUT_ROOT, jobId),
    tmpDir: path.join(LOCAL_TMP_ROOT, jobId),
    manifest: null,
    cancelled: false,
    childProc: null,
    timeoutHandle: null,
  };

  job.timeoutHandle = setTimeout(() => {
    if (job.status === 'queued' || job.status === 'extracting' || job.status === 'optimizing') {
      job.cancelled = true;
      job.status = 'failed';
      job.error = 'Optimization job exceeded time limit and was terminated.';
      appendLog(job, `TIMEOUT: ${job.error}`);
      if (job.childProc) killJobProcess(job.childProc);
      fs.rmSync(job.tmpDir, { recursive: true, force: true });
      fs.rmSync(job.outputDir, { recursive: true, force: true });
    }
  }, JOB_TIMEOUT_MS);

  jobs.set(jobId, job);
  runJobPipeline(job)
    .catch((err) => {
      if (job.status !== 'cancelled' && job.status !== 'failed') {
        job.status = 'failed';
        job.error = err instanceof Error ? err.message : 'Optimization failed';
        appendLog(job, `ERROR: ${job.error}`);
      }
      fs.rmSync(job.tmpDir, { recursive: true, force: true });
      fs.rmSync(job.outputDir, { recursive: true, force: true });
    })
    .finally(() => {
      if (job.timeoutHandle) {
        clearTimeout(job.timeoutHandle);
        job.timeoutHandle = null;
      }
    });
  return job;
}

async function runJobPipeline(job) {
  const stat = fs.statSync(job.sourcePath);
  job.originalSize = stat.size;
  fs.mkdirSync(job.tmpDir, { recursive: true });
  fs.mkdirSync(job.outputDir, { recursive: true });

  const isZip = path.extname(job.sourcePath).toLowerCase() === '.zip';
  const blenderExe = findBlenderExecutable();
  const targetExt = path.extname(isZip ? job.selectedModelEntry || '' : job.sourcePath).toLowerCase();
  validateConvertibleFormat(targetExt, Boolean(blenderExe));

  let modelInputPath = job.sourcePath;

  try {
    if (isZip) {
      if (job.selectedModelEntry.includes('::')) {
        throw new Error('Nested ZIP models must be extracted manually before processing.');
      }
      job.status = 'extracting';
      job.stage = 'Streaming ZIP Extraction (Disk-to-Disk)';
      appendLog(job, `Starting streaming extraction of ${path.basename(job.sourcePath)}`);

      const pyBin = resolvePythonCommand();
      await new Promise((resolve, reject) => {
        const py = spawn(pyBin.cmd, [...pyBin.prefixArgs, ZIP_HELPER, 'extract', job.sourcePath, job.tmpDir]);
        job.childProc = py;
        let stderr = '';
        py.stdout.on('data', (d) => {
          const text = d.toString();
          const matches = text.match(/PROGRESS:(\d+)/g);
          if (matches) {
            const last = matches[matches.length - 1];
            const pct = parseInt(last.split(':')[1], 10);
            if (!Number.isNaN(pct)) job.extractionProgress = Math.min(99, pct);
            const elapsed = Math.max(0.5, (Date.now() - job.startedAt) / 1000);
            job.speedMbPerSec = Number(
              (((job.originalSize / (1024 * 1024)) * (job.extractionProgress / 100)) / elapsed).toFixed(1)
            );
          }
        });
        py.stderr.on('data', (d) => (stderr += d.toString()));
        py.on('close', (code) => {
          job.childProc = null;
          if (job.cancelled) reject(new Error('Cancelled by administrator'));
          else if (code === 0) {
            job.extractionProgress = 100;
            resolve();
          } else {
            reject(new Error(`Archive extraction failed: ${stderr.trim() || 'zipfile error'}`));
          }
        });
        py.on('error', reject);
      });

      const safeModelPath = resolveSafeChildPath(job.tmpDir, job.selectedModelEntry, {
        mustExist: true,
        checkRealpath: true,
      });
      if (!safeModelPath) {
        throw new Error('Selected model path is invalid or missing after extraction.');
      }
      modelInputPath = safeModelPath;
    } else {
      job.extractionProgress = 100;
    }

    if (job.cancelled) throw new Error('Cancelled');

    job.status = 'optimizing';
    job.stage = 'Optimizing Geometry, Textures & Generating Multi-LODs';
    job.optimizationProgress = 15;
    const sourceModelName = path.basename(modelInputPath);
    const sourceModelSize = fs.statSync(modelInputPath).size;
    let ext = path.extname(modelInputPath).toLowerCase();
    validateConvertibleFormat(ext, Boolean(blenderExe));

    // Convert SketchUp (.skp) directly to GLB inside an isolated memory-capped worker process
    if (ext === '.skp') {
      job.stage = 'Converting SketchUp (.SKP) to GLB (Isolated Worker)';
      job.optimizationProgress = 12;
      const convertedGlbPath = path.join(job.tmpDir, 'skp-converted.glb');
      appendLog(job, `Converting ${sourceModelName} with native SketchUp (.SKP) worker (max heap ${SKP_MAX_MEM_MB} MB)...`);
      await new Promise((resolve, reject) => {
        const proc = spawn(process.execPath, [
          `--max-old-space-size=${SKP_MAX_MEM_MB}`,
          SKP_WORKER_SCRIPT,
          modelInputPath,
          convertedGlbPath,
        ]);
        job.childProc = proc;
        let stderr = '';
        proc.stdout.on('data', (d) => {
          const lines = d.toString().split(/\r?\n/).filter(Boolean);
          for (const line of lines) {
            if (line.startsWith('ASK_SKP_STATS:')) {
              try {
                const st = JSON.parse(line.slice('ASK_SKP_STATS:'.length));
                appendLog(
                  job,
                  `SKP v${st.version} converted (${st.mode}): ${st.meshes} meshes, ${st.textures} textures, ${(st.glbBytes / 1024).toFixed(1)} KB GLB in ${((st.durationMs || 0) / 1000).toFixed(1)}s.`
                );
              } catch {
                // ignore malformed stats line
              }
            } else if (line.startsWith('SKP_WARN:')) {
              appendLog(job, line.slice(0, 260));
            }
          }
        });
        proc.stderr.on('data', (d) => {
          const chunk = d.toString();
          stderr += chunk;
          const trimmed = chunk.trim();
          if (trimmed) appendLog(job, trimmed.slice(0, 300));
        });
        proc.on('error', reject);
        proc.on('close', (code) => {
          job.childProc = null;
          if (job.cancelled) reject(new Error('Cancelled by administrator'));
          else if (code === 0) resolve();
          else {
            const cleanErr = stderr.replace(/^ERROR:\s*/i, '').trim().slice(0, 300);
            reject(new Error(cleanErr || `SKP conversion exited with code ${code}`));
          }
        });
      });
      validateGlbFile(convertedGlbPath);
      modelInputPath = convertedGlbPath;
      ext = '.glb';
      job.optimizationProgress = 25;
      job.stage = 'Optimizing Converted Geometry, Textures & Generating Multi-LODs';
    }

    // Pre-validate glTF/GLB inputs against malformed headers or external URI traversal
    if (ext === '.glb') {
      validateGlbFile(modelInputPath);
    } else if (ext === '.gltf') {
      const parsed = JSON.parse(fs.readFileSync(modelInputPath, 'utf8'));
      const uriErr = validateGltfExternalUris(parsed);
      if (uriErr) throw new Error(uriErr);
    }

    let stats;
    if (blenderExe) {
      appendLog(job, `Invoking Blender Background Engine (instanced LOD mode, Draco: ${ENABLE_DRACO ? 'on' : 'off'})`);
      await new Promise((resolve, reject) => {
        const proc = spawn(blenderExe, [
          '--background',
          '--factory-startup',
          '--python-exit-code',
          '1',
          '--python',
          BLENDER_SCRIPT,
          '--',
          modelInputPath,
          job.outputDir,
          String(job.settings.rHigh),
          String(job.settings.rMed),
          String(job.settings.rLow),
          String(job.settings.rMobile),
          String(job.settings.texMax),
          ENABLE_DRACO ? '1' : '0',
        ]);
        job.childProc = proc;
        let primCount = 0;
        let stdoutBuf = '';
        let stderrBuf = '';
        const handleLine = (rawLine, isErr) => {
          const line = rawLine.trim();
          if (!line) return;
          if (line.startsWith('ASK_STAGE:')) {
            const msg = line.slice('ASK_STAGE:'.length).trim();
            job.stage = msg;
            appendLog(job, msg);
            return;
          }
          if (line.startsWith('ASK_PROGRESS:')) {
            const pct = parseInt(line.slice('ASK_PROGRESS:'.length), 10);
            if (!Number.isNaN(pct)) {
              job.optimizationProgress = Math.max(job.optimizationProgress, Math.min(75, pct));
            }
            return;
          }
          // Suppress noisy per-primitive Blender glTF exporter chatter so real timings/errors stay visible
          if (line.includes('INFO: Extracting primitive:')) {
            primCount += 1;
            if (primCount % 100 === 0) appendLog(job, `Blender exported ${primCount} primitives...`);
            return;
          }
          if (line.includes('INFO: Primitives created:')) return;
          if (isErr || /WARN|ERROR|ASK_BLENDER_SUCCESS|Finished glTF|Blender \d/i.test(line)) {
            appendLog(job, line.slice(0, 300));
          }
        };
        proc.stdout.on('data', (d) => {
          stdoutBuf += d.toString();
          const lines = stdoutBuf.split(/\r?\n/);
          stdoutBuf = lines.pop() || '';
          for (const line of lines) handleLine(line, false);
        });
        proc.stderr.on('data', (d) => {
          stderrBuf += d.toString();
          const lines = stderrBuf.split(/\r?\n/);
          stderrBuf = lines.pop() || '';
          for (const line of lines) handleLine(line, true);
        });
        proc.on('error', reject);
        proc.on('close', (code) => {
          if (stdoutBuf.trim()) handleLine(stdoutBuf, false);
          if (stderrBuf.trim()) handleLine(stderrBuf, true);
          job.childProc = null;
          if (job.cancelled) reject(new Error('Cancelled by administrator'));
          else if (code === 0) resolve();
          else reject(new Error(`Blender exited with code ${code}`));
        });
      });
      job.optimizationProgress = 75;
      job.stage = 'Quantizing & Packaging Multi-LOD GLBs';
      stats = await optimizeExistingLods(job.outputDir, job.settings, job);
    } else {
      appendLog(job, 'Running local glTF-Transform pipeline (install Blender for true decimated LODs)...');
      job.optimizationProgress = 45;
      stats = await optimizeGlbWithoutBlender(modelInputPath, job.outputDir, job.settings);
    }

    job.optimizationProgress = 90;
    job.stage = 'Validating GLB Assets & Building Manifest';
    for (const lodFile of ['high.glb', 'medium.glb', 'low.glb', 'mobile.glb']) {
      validateGlbFile(path.join(job.outputDir, lodFile));
    }

    const totalOutSize = stats.highSize;
    job.optimizedSize = totalOutSize;
    job.compressionPct =
      sourceModelSize > 0
        ? Math.max(0, Math.round(((sourceModelSize - totalOutSize) / sourceModelSize) * 100))
        : 0;

    const manifest = {
      jobId: job.id,
      projectId: job.projectId,
      preset: job.settings.label,
      createdAt: new Date().toISOString(),
      sourceModelName,
      sourceModelSize,
      meshes: stats.initialMeshes,
      textures: stats.initialTextures,
      lodDifferentiated: stats.lodDifferentiated,
      dracoEnabled: ENABLE_DRACO,
      lods: {
        high: { file: 'high.glb', size: stats.highSize, maxDistance: 12 },
        medium: { file: 'medium.glb', size: stats.mediumSize, maxDistance: 24 },
        low: { file: 'low.glb', size: stats.lowSize, maxDistance: 45 },
        mobile: { file: 'mobile.glb', size: stats.mobileSize, maxDistance: 999 },
      },
    };
    fs.writeFileSync(path.join(job.outputDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

    job.manifest = manifest;
    job.optimizationProgress = 100;
    job.status = 'ready';
    job.stage = 'Ready for Local Preview & Approval';
    appendLog(
      job,
      `Optimization complete. High LOD: ${(totalOutSize / 1024).toFixed(1)} KB (LODs differentiated: ${stats.lodDifferentiated ? 'yes' : 'no — Blender not installed'}).`
    );
    pruneDuplicateReadyJobs(job.id);
  } finally {
    fs.rmSync(job.tmpDir, { recursive: true, force: true });
  }
}

export function getActiveJobIds() {
  const ids = new Set();
  for (const job of jobs.values()) {
    if (job.status === 'queued' || job.status === 'extracting' || job.status === 'optimizing') {
      ids.add(job.id);
    }
  }
  return ids;
}

export function removeJobFromMemory(jobId) {
  jobs.delete(jobId);
}

export function listJobs() {
  const out = [];
  for (const job of jobs.values()) {
    if (job.status === 'cancelled') continue;
    const { childProc, timeoutHandle, sourcePath, outputDir, tmpDir, ...safe } = job;
    out.push(safe);
  }
  out.sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
  return out;
}

export function getJobStatus(jobId) {
  const job = jobs.get(jobId);
  if (!job) return null;
  // Strip internal absolute host paths and runtime handles before exposing via API
  const { childProc, timeoutHandle, sourcePath, outputDir, tmpDir, ...safe } = job;
  return { ...safe, system: getSystemTelemetry() };
}

export function cancelJob(jobId) {
  const job = jobs.get(jobId);
  if (!job) return false;
  job.cancelled = true;
  if (job.timeoutHandle) {
    clearTimeout(job.timeoutHandle);
    job.timeoutHandle = null;
  }
  if (job.childProc) killJobProcess(job.childProc);
  job.status = 'cancelled';
  job.stage = 'Cancelled';
  fs.rmSync(job.tmpDir, { recursive: true, force: true });
  fs.rmSync(job.outputDir, { recursive: true, force: true });
  return true;
}

export function deleteJob(jobId) {
  const job = jobs.get(jobId);
  if (!job) return false;
  if (job.status === 'queued' || job.status === 'extracting' || job.status === 'optimizing') {
    cancelJob(jobId);
    jobs.delete(jobId);
    return true;
  }
  try { fs.rmSync(job.tmpDir, { recursive: true, force: true }); } catch { /* ignore */ }
  try { fs.rmSync(job.outputDir, { recursive: true, force: true }); } catch { /* ignore */ }
  jobs.delete(jobId);
  return true;
}

export function cleanupJobArtifacts(jobId) {
  const job = jobs.get(jobId);
  if (!job) return;
  fs.rmSync(job.tmpDir, { recursive: true, force: true });
  fs.rmSync(job.outputDir, { recursive: true, force: true });
  jobs.delete(jobId);
}

export function getJobOutputFile(jobId, fileName) {
  const job = jobs.get(jobId);
  if (!job) return null;
  const safe = path.basename(String(fileName || ''));
  return resolveSafeChildPath(job.outputDir, safe, { mustExist: true, checkRealpath: true });
}
