import fs from 'node:fs';
import path from 'node:path';
import { SkpFile, toInstancedGLB, toGLB } from 'openskp';
import { validateGlbBuffer } from './security-utils.mjs';

const DEFAULT_MAX_INPUT_BYTES = 512 * 1024 * 1024; // 512 MB cap for untrusted SKP parsing
const rawLimit = Number(process.env.ASK_SKP_MAX_BYTES || DEFAULT_MAX_INPUT_BYTES);
const MAX_INPUT_BYTES =
  Number.isFinite(rawLimit) && rawLimit >= 1024 * 1024
    ? Math.min(rawLimit, 2 * 1024 * 1024 * 1024)
    : DEFAULT_MAX_INPUT_BYTES;

function fail(message, code = 1) {
  process.stderr.write(`ERROR: ${String(message || 'SKP conversion failed').slice(0, 500)}\n`);
  process.exit(code);
}

function main() {
  const inputPath = process.argv[2];
  const outputPath = process.argv[3];
  if (!inputPath || !outputPath) {
    fail('Usage: node skp-to-glb.mjs <input.skp> <output.glb>');
  }

  const resolvedIn = path.resolve(inputPath);
  const resolvedOut = path.resolve(outputPath);

  if (path.extname(resolvedIn).toLowerCase() !== '.skp') {
    fail('Input file must have a .skp extension.');
  }
  if (!fs.existsSync(resolvedIn)) {
    fail('Input .SKP file does not exist.');
  }
  const stat = fs.lstatSync(resolvedIn);
  if (!stat.isFile() || stat.isSymbolicLink()) {
    fail('Input .SKP path must be a regular file.');
  }
  if (stat.size === 0) {
    fail('Input .SKP file is empty.');
  }
  if (stat.size > MAX_INPUT_BYTES) {
    fail(
      `Input .SKP file (${(stat.size / (1024 * 1024)).toFixed(1)} MB) exceeds the ${(MAX_INPUT_BYTES / (1024 * 1024)).toFixed(0)} MB safety limit. Set ASK_SKP_MAX_BYTES to raise it.`
    );
  }

  const warnings = [];
  const onLog = (level, message) => {
    if (level === 'warn' && warnings.length < 10) {
      warnings.push(String(message || '').slice(0, 200));
    }
  };

  const startedAt = Date.now();
  let glbBytes;
  let meshCount = 0;
  let textureCount = 0;
  let mode = 'instanced';
  let skpVersion = 'unknown';

  // Call buildInstancedScene directly (calling parse() first would double-parse the entire .SKP file).
  const skp = SkpFile.open(resolvedIn);
  let instanced;
  try {
    instanced = skp.buildInstancedScene({
      includeCurveSets: false,
      includeHidden: false,
      onLog,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to parse SketchUp file';
    fail(`Could not parse .SKP file: ${msg}`);
  }
  skpVersion = String(instanced?.metadata?.version || instanced?.version || 'auto');
  meshCount = instanced?.meshResources?.length || 0;
  textureCount = instanced?.textures?.length || 0;

  if (meshCount > 0) {
    glbBytes = toInstancedGLB(instanced, { textures: true, onLog });
  } else {
    // Fallback to flattened world-space scene if no instanced mesh resources were emitted
    mode = 'flattened';
    const scene = skp.buildScene({
      includeCurveSets: false,
      includeHidden: false,
      onLog,
    });
    meshCount = scene?.glbPrimitives?.length || 0;
    textureCount = scene?.textures?.length || 0;
    if (meshCount === 0) {
      fail('No 3D surface geometry found in this .SKP file (it may contain only 2D edges, hidden objects, or unsupported content).');
    }
    glbBytes = toGLB(scene, { textures: true, onLog });
  }

  const glbBuf = Buffer.from(glbBytes);
  const validation = validateGlbBuffer(glbBuf);
  if (!validation.ok) {
    fail(`Converted GLB failed validation: ${validation.error}`);
  }

  fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
  const tmpOut = `${resolvedOut}.${process.pid}.tmp`;
  fs.writeFileSync(tmpOut, glbBuf);
  fs.renameSync(tmpOut, resolvedOut);

  for (const w of warnings) {
    process.stdout.write(`SKP_WARN: ${w}\n`);
  }
  process.stdout.write(
    `ASK_SKP_STATS:${JSON.stringify({
      version: skpVersion,
      mode,
      meshes: meshCount,
      textures: textureCount,
      glbBytes: glbBuf.length,
      durationMs: Date.now() - startedAt,
    })}\n`
  );
  process.stdout.write('ASK_SKP_SUCCESS\n');
}

try {
  main();
} catch (err) {
  const msg = err instanceof Error ? err.message : 'Unexpected SKP conversion error';
  fail(msg);
}
