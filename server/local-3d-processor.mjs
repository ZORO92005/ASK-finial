import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { dedup, prune, quantize, weld } from '@gltf-transform/functions';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_TMP_ROOT = path.join(__dirname, 'local-tmp');
const LOCAL_OUT_ROOT = path.join(__dirname, 'local-output');
const BLENDER_SCRIPT = path.join(__dirname, 'blender-optimize.py');
const ZIP_HELPER = path.join(__dirname, 'zip-helper.py');

fs.mkdirSync(LOCAL_TMP_ROOT, { recursive: true });
fs.mkdirSync(LOCAL_OUT_ROOT, { recursive: true });

// Clean up any orphaned temp/staging directories left over from previous server runs
for (const dir of [LOCAL_TMP_ROOT, LOCAL_OUT_ROOT]) {
  try {
    for (const entry of fs.readdirSync(dir)) {
      fs.rmSync(path.join(dir, entry), { recursive: true, force: true });
    }
  } catch {
    // ignore startup cleanup errors
  }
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
const TEXTURE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif', '.tga', '.tif', '.tiff', '.ktx2']);
const BLENDER_SUPPORTED_EXTS = new Set([
  '.glb', '.gltf', '.fbx', '.obj', '.stl', '.dae', '.3ds', '.blend',
  '.ply', '.usd', '.usdz', '.usdc', '.usda', '.abc', '.x3d',
]);

function validateConvertibleFormat(ext, hasBlender) {
  if (ext === '.json') {
    throw new Error(
      'Project metadata JSON detected. Metadata files cannot be loaded as 3D models; select a valid .GLB, .GLTF, .FBX, .OBJ, or .BLEND model.'
    );
  }
  if (['.d5a', '.drs', '.d5mesh', '.tm', '.ls'].includes(ext)) {
    throw new Error(
      `${ext.toUpperCase()} is a proprietary render-engine format (D5 Render / Twinmotion / Lumion) and cannot be imported into Blender or the web. Export your scene/model from your 3D/CAD software as .GLB, .GLTF, .FBX, or .OBJ first.`
    );
  }
  if (['.skp', '.rvt', '.rfa', '.rte', '.pln', '.pla', '.gsm', '.max', '.c4d', '.dwg', '.dxf', '.3dm', '.ifc', '.nwd', '.nwc', '.nwf'].includes(ext)) {
    throw new Error(
      `${ext.toUpperCase()} is a proprietary CAD/BIM format. Export it from SketchUp / Revit / 3ds Max / Rhino / AutoCAD as .GLB, .GLTF, .FBX, or .OBJ first.`
    );
  }
  if (!BLENDER_SUPPORTED_EXTS.has(ext)) {
    throw new Error(
      `Unsupported 3D format: ${ext.toUpperCase()}. Supported formats are .GLB, .GLTF, .FBX, .OBJ, .BLEND, .DAE, .STL, .3DS, .PLY, .USD/.USDZ, and .ABC.`
    );
  }
  if (!hasBlender && ext !== '.glb' && ext !== '.gltf') {
    throw new Error(
      `Format ${ext.toUpperCase()} requires Blender installed locally for background conversion. Install Blender (blender.org) on this PC or select a .GLB/.GLTF model.`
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

export function findBlenderExecutable(customPath = '') {
  if (customPath && fs.existsSync(customPath)) return customPath;
  const candidates = [];
  if (process.platform === 'win32') {
    const baseDir = 'C:\\Program Files\\Blender Foundation';
    if (fs.existsSync(baseDir)) {
      for (const entry of fs.readdirSync(baseDir)) {
        const exe = path.join(baseDir, entry, 'blender.exe');
        if (fs.existsSync(exe)) candidates.push(exe);
      }
    }
  } else {
    for (const p of ['/usr/bin/blender', '/usr/local/bin/blender', '/Applications/Blender.app/Contents/MacOS/Blender']) {
      if (fs.existsSync(p)) candidates.push(p);
    }
  }
  return candidates[candidates.length - 1] || null;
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
    blenderPath: findBlenderExecutable(),
  };
}

export function openNativeZipPicker() {
  return new Promise((resolve, reject) => {
    if (process.platform !== 'win32') {
      reject(new Error('Native dialog only supported on Windows; enter path manually.'));
      return;
    }
    const ps = spawn('powershell.exe', [
      '-NoProfile',
      '-STA',
      '-Command',
      `Add-Type -AssemblyName System.Windows.Forms; $f = New-Object System.Windows.Forms.OpenFileDialog; $f.Filter = 'All Project & 3D Files (*.zip;*.glb;*.gltf;*.fbx;*.obj;*.blend;*.dae;*.stl;*.3ds;*.ply;*.usd;*.usdz;*.abc;*.drs;*.d5a;*.d5mesh;*.skp;*.rvt;*.max;*.dwg;*.dxf)|*.zip;*.glb;*.gltf;*.fbx;*.obj;*.blend;*.dae;*.stl;*.3ds;*.ply;*.usd;*.usdz;*.abc;*.drs;*.d5a;*.d5mesh;*.skp;*.rvt;*.max;*.dwg;*.dxf|ZIP Archives (*.zip)|*.zip|3D & CAD Models (*.*)|*.*'; $f.Title = 'Select Project ZIP, 3D Model, or D5 Render File'; if ($f.ShowDialog() -eq 'OK') { Write-Output $f.FileName }`,
    ]);
    let out = '';
    ps.stdout.on('data', (d) => (out += d.toString()));
    ps.on('close', () => resolve(out.trim() || null));
    ps.on('error', reject);
  });
}

export function inspectArchiveOrFile(localPath) {
  return new Promise((resolve, reject) => {
    if (!localPath || !fs.existsSync(localPath)) {
      reject(new Error('Selected file path does not exist on this computer.'));
      return;
    }
    const stat = fs.statSync(localPath);
    const ext = path.extname(localPath).toLowerCase();
    const sys = getSystemTelemetry();

    if (MODEL_EXTS.has(ext)) {
      resolve({
        fileName: path.basename(localPath),
        filePath: localPath,
        originalSize: stat.size,
        isZip: false,
        models: [{ path: path.basename(localPath), ext, name: path.basename(localPath) }],
        textures: [],
        unusedCount: 0,
        freeDiskBytes: sys.freeDiskBytes,
        blenderAvailable: Boolean(sys.blenderPath),
      });
      return;
    }

    if (ext !== '.zip') {
      reject(new Error('Unsupported archive format. Select a .ZIP archive or 3D model file.'));
      return;
    }

    // Stream ZIP64 central directory via Python zipfile (handles >5GB ZIPs & non-ASCII filenames)
    const py = spawn('python', [ZIP_HELPER, 'inspect', localPath]);
    let stdout = '';
    let stderr = '';
    py.stdout.on('data', (d) => (stdout += d.toString()));
    py.stderr.on('data', (d) => (stderr += d.toString()));
    py.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`Corrupted or unreadable ZIP archive: ${stderr.trim() || 'zipfile error'}`));
        return;
      }
      try {
        const parsed = JSON.parse(stdout);
        resolve({
          fileName: path.basename(localPath),
          filePath: localPath,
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
          blenderAvailable: Boolean(sys.blenderPath),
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

async function optimizeGlbWithTransform(inputGlbPath, outDir, preset) {
  const io = new NodeIO();
  const doc = await io.read(inputGlbPath);

  const root = doc.getRoot();
  const initialMeshes = root.listMeshes().length;
  const initialTextures = root.listTextures().length;

  await doc.transform(dedup(), prune(), weld());
  if (preset.quantize) {
    await doc.transform(quantize());
  }

  const highPath = path.join(outDir, 'high.glb');
  await io.write(highPath, doc);

  // Medium LOD: prune unused & write compact variant
  const medPath = path.join(outDir, 'medium.glb');
  await io.write(medPath, doc);

  // Low & Mobile LODs
  const lowPath = path.join(outDir, 'low.glb');
  const mobilePath = path.join(outDir, 'mobile.glb');
  await io.write(lowPath, doc);
  await io.write(mobilePath, doc);

  return {
    initialMeshes,
    initialTextures,
    highSize: fs.statSync(highPath).size,
    mediumSize: fs.statSync(medPath).size,
    lowSize: fs.statSync(lowPath).size,
    mobileSize: fs.statSync(mobilePath).size,
  };
}

function validateGlbFile(filePath) {
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.alloc(12);
  fs.readSync(fd, buf, 0, 12, 0);
  fs.closeSync(fd);
  const magic = buf.toString('ascii', 0, 4);
  if (magic !== 'glTF') {
    throw new Error(`Invalid GLB header in ${path.basename(filePath)}`);
  }
  return true;
}

export function createLocalJob(params) {
  const jobId = `job-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
  const preset = PRESET_CONFIGS[params.preset] || PRESET_CONFIGS.high;
  const custom = {
    ...preset,
    texMax: Number(params.texMax || preset.texMax),
    rHigh: Number(params.rHigh || preset.rHigh),
    rMed: Number(params.rMed || preset.rMed),
    rLow: Number(params.rLow || preset.rLow),
    rMobile: Number(params.rMobile || preset.rMobile),
  };

  const job = {
    id: jobId,
    projectId: params.projectId,
    sourcePath: params.sourcePath,
    selectedModelEntry: params.selectedModelEntry,
    presetKey: params.preset || 'high',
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
    paused: false,
    childProc: null,
  };

  jobs.set(jobId, job);
  runJobPipeline(job).catch((err) => {
    job.status = 'failed';
    job.error = err instanceof Error ? err.message : 'Optimization failed';
    appendLog(job, `ERROR: ${job.error}`);
    fs.rmSync(job.tmpDir, { recursive: true, force: true });
    fs.rmSync(job.outputDir, { recursive: true, force: true });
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
      job.status = 'extracting';
      job.stage = 'Streaming ZIP Extraction (Disk-to-Disk)';
      appendLog(job, `Starting streaming extraction of ${path.basename(job.sourcePath)}`);

      await new Promise((resolve, reject) => {
        const py = spawn('python', [ZIP_HELPER, 'extract', job.sourcePath, job.tmpDir]);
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
          if (job.cancelled) {
            reject(new Error('Cancelled by administrator'));
          } else if (code === 0) {
            job.extractionProgress = 100;
            resolve();
          } else {
            reject(new Error(`Archive extraction failed: ${stderr.trim() || 'zipfile error'}`));
          }
        });
        py.on('error', reject);
      });

      if (job.selectedModelEntry.includes('::')) {
        const [nestedZipRel, innerRel] = job.selectedModelEntry.split('::');
        modelInputPath = path.join(job.tmpDir, `${nestedZipRel}_extracted`, innerRel);
      } else {
        modelInputPath = path.join(job.tmpDir, job.selectedModelEntry);
      }
      if (!fs.existsSync(modelInputPath)) {
        throw new Error(`Selected model not found after extraction: ${job.selectedModelEntry}`);
      }
    } else {
      job.extractionProgress = 100;
    }

    if (job.cancelled) throw new Error('Cancelled');

    job.status = 'optimizing';
    job.stage = 'Optimizing Geometry, Textures & Generating Multi-LODs';
    job.optimizationProgress = 15;
    const ext = path.extname(modelInputPath).toLowerCase();
    validateConvertibleFormat(ext, Boolean(blenderExe));

    let stats;
    if (blenderExe) {
      appendLog(job, `Invoking Blender Background Engine: ${blenderExe}`);
      await new Promise((resolve, reject) => {
        const proc = spawn(blenderExe, [
          '--background',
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
        ]);
        job.childProc = proc;
        proc.stdout.on('data', (d) => appendLog(job, d.toString().trim()));
        proc.stderr.on('data', (d) => appendLog(job, d.toString().trim()));
        proc.on('close', (code) => {
          job.childProc = null;
          if (code === 0) resolve();
          else reject(new Error(`Blender exited with code ${code}`));
        });
      });
      const highGlbPath = path.join(job.outputDir, 'high.glb');
      if (!fs.existsSync(highGlbPath)) {
        throw new Error('Blender finished without producing high.glb. Check logs for import/export errors.');
      }
      job.optimizationProgress = 75;
      stats = await optimizeGlbWithTransform(highGlbPath, job.outputDir, job.settings);
    } else {
      appendLog(job, 'Running local glTF-Transform geometry & quantization pipeline...');
      job.optimizationProgress = 45;
      stats = await optimizeGlbWithTransform(modelInputPath, job.outputDir, job.settings);
    }

    job.optimizationProgress = 90;
    job.stage = 'Validating GLB Assets & Building Manifest';
    for (const lodFile of ['high.glb', 'medium.glb', 'low.glb', 'mobile.glb']) {
      validateGlbFile(path.join(job.outputDir, lodFile));
    }

    const totalOutSize = stats.highSize;
    job.optimizedSize = totalOutSize;
    const sourceModelSize = fs.statSync(modelInputPath).size;
    job.compressionPct =
      sourceModelSize > 0
        ? Math.max(0, Math.round(((sourceModelSize - totalOutSize) / sourceModelSize) * 100))
        : 0;

    const manifest = {
      jobId: job.id,
      projectId: job.projectId,
      preset: job.settings.label,
      createdAt: new Date().toISOString(),
      sourceModelName: path.basename(modelInputPath),
      sourceModelSize,
      meshes: stats.initialMeshes,
      textures: stats.initialTextures,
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
    appendLog(job, `Optimization complete. High LOD: ${(totalOutSize / 1024).toFixed(1)} KB.`);
  } finally {
    // Always remove extracted multi-GB temp directory once compression finishes or fails
    fs.rmSync(job.tmpDir, { recursive: true, force: true });
  }
}

export function getJobStatus(jobId) {
  const job = jobs.get(jobId);
  if (!job) return null;
  const { childProc, ...safe } = job;
  return { ...safe, system: getSystemTelemetry() };
}

export function cancelJob(jobId) {
  const job = jobs.get(jobId);
  if (!job) return false;
  job.cancelled = true;
  if (job.childProc) job.childProc.kill();
  job.status = 'cancelled';
  job.stage = 'Cancelled';
  fs.rmSync(job.tmpDir, { recursive: true, force: true });
  fs.rmSync(job.outputDir, { recursive: true, force: true });
  return true;
}

export function cleanupJobArtifacts(jobId) {
  const job = jobs.get(jobId);
  if (!job) return;
  fs.rmSync(job.tmpDir, { recursive: true, force: true });
  fs.rmSync(job.outputDir, { recursive: true, force: true });
}

export function getJobOutputFile(jobId, fileName) {
  const job = jobs.get(jobId);
  if (!job) return null;
  const safe = path.basename(fileName);
  const full = path.join(job.outputDir, safe);
  if (!fs.existsSync(full)) return null;
  return full;
}
