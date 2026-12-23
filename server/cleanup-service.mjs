import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { resolveSafeChildPath } from './security-utils.mjs';

const REQUIRED_LOD_FILES = ['high.glb', 'medium.glb', 'low.glb', 'mobile.glb', 'manifest.json'];
const DEFAULT_TMP_TTL_MS = 60 * 60 * 1000; // 1 hour
const DEFAULT_PARTIAL_PUBLISH_TTL_MS = 60 * 60 * 1000; // 1 hour
const DEFAULT_READY_JOB_TTL_MS = Number(process.env.ASK_READY_JOB_TTL_HOURS || 24) * 60 * 60 * 1000;

function dirSizeBytes(targetPath) {
  try {
    const stat = fs.lstatSync(targetPath);
    if (stat.isSymbolicLink()) return 0;
    if (stat.isFile()) return stat.size;
    if (!stat.isDirectory()) return 0;
    let total = 0;
    for (const entry of fs.readdirSync(targetPath)) {
      total += dirSizeBytes(path.join(targetPath, entry));
    }
    return total;
  } catch {
    return 0;
  }
}

function readReferencedText(dataDir) {
  if (!dataDir || !fs.existsSync(dataDir)) return '';
  let combined = '';
  for (const name of ['cms-db.json', 'projects-db.json', 'media.json', 'virtual-tours.json', 'walkthroughs.json']) {
    const p = path.join(dataDir, name);
    try {
      if (fs.existsSync(p) && fs.statSync(p).size < 25 * 1024 * 1024) {
        combined += '\n' + fs.readFileSync(p, 'utf8');
      }
    } catch {
      // ignore unreadable data file
    }
  }
  return combined;
}

function hasCompleteLodSet(dirPath) {
  for (const file of REQUIRED_LOD_FILES) {
    const p = path.join(dirPath, file);
    if (!fs.existsSync(p)) return false;
  }
  return true;
}

function readManifestSafe(dirPath) {
  try {
    const raw = fs.readFileSync(path.join(dirPath, 'manifest.json'), 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  const buf = fs.readFileSync(filePath);
  hash.update(buf);
  return hash.digest('hex');
}

function removeEntry(targetPath, kind, removedItems, dryRun) {
  const bytes = dirSizeBytes(targetPath);
  if (!dryRun) {
    fs.rmSync(targetPath, { recursive: true, force: true });
  }
  removedItems.push({ kind, name: path.basename(targetPath), bytes });
  return bytes;
}

export function runAutomaticCleanup({
  repoRoot,
  uploadDir,
  dataDir,
  localTmpRoot,
  localOutRoot,
  activeJobIds = new Set(),
  onRemoveJob = null,
  dryRun = false,
  cleanTmpImmediately = false,
} = {}) {
  const now = Date.now();
  const removedItems = [];
  let freedBytes = 0;

  const tmpTtl = cleanTmpImmediately ? 0 : DEFAULT_TMP_TTL_MS;
  const readyTtl = Math.max(60 * 60 * 1000, Number.isFinite(DEFAULT_READY_JOB_TTL_MS) ? DEFAULT_READY_JOB_TTL_MS : 24 * 60 * 60 * 1000);
  const refsText = readReferencedText(dataDir);

  // 1) Orphaned scratch directories under server/local-tmp
  if (localTmpRoot && fs.existsSync(localTmpRoot)) {
    for (const entry of fs.readdirSync(localTmpRoot)) {
      if (activeJobIds.has(entry)) continue;
      const safe = resolveSafeChildPath(localTmpRoot, entry, { mustExist: true });
      if (!safe) continue;
      try {
        const st = fs.lstatSync(safe);
        if (st.isSymbolicLink()) continue;
        if (now - st.mtimeMs >= tmpTtl) {
          freedBytes += removeEntry(safe, 'local-tmp-cache', removedItems, dryRun);
        }
      } catch {
        // ignore race
      }
    }
  }

  // 2) Incomplete, expired, or duplicate ready job outputs under server/local-output
  if (localOutRoot && fs.existsSync(localOutRoot)) {
    const validReady = [];
    for (const entry of fs.readdirSync(localOutRoot)) {
      if (!entry.startsWith('job-') || activeJobIds.has(entry)) continue;
      const safe = resolveSafeChildPath(localOutRoot, entry, { mustExist: true });
      if (!safe) continue;
      try {
        const st = fs.lstatSync(safe);
        if (!st.isDirectory() || st.isSymbolicLink()) continue;
        const manifest = hasCompleteLodSet(safe) ? readManifestSafe(safe) : null;
        if (!manifest) {
          if (now - st.mtimeMs >= tmpTtl) {
            freedBytes += removeEntry(safe, 'incomplete-job', removedItems, dryRun);
            if (!dryRun && typeof onRemoveJob === 'function') onRemoveJob(entry);
          }
          continue;
        }
        const createdMs = Date.parse(manifest.createdAt || '') || st.mtimeMs;
        if (now - createdMs > readyTtl) {
          freedBytes += removeEntry(safe, 'expired-job', removedItems, dryRun);
          if (!dryRun && typeof onRemoveJob === 'function') onRemoveJob(entry);
          continue;
        }
        const dedupKey = [
          String(manifest.projectId || ''),
          String(manifest.sourceModelName || '').toLowerCase(),
          String(manifest.sourceModelSize || 0),
          String(manifest.preset || ''),
        ].join('|');
        validReady.push({ entry, safe, createdMs, dedupKey });
      } catch {
        // ignore race
      }
    }

    // Keep only the newest valid ready job per (projectId, sourceModelName, sourceModelSize, preset)
    const groups = new Map();
    for (const item of validReady) {
      if (!groups.has(item.dedupKey)) groups.set(item.dedupKey, []);
      groups.get(item.dedupKey).push(item);
    }
    for (const group of groups.values()) {
      if (group.length <= 1) continue;
      group.sort((a, b) => b.createdMs - a.createdMs);
      for (let i = 1; i < group.length; i++) {
        freedBytes += removeEntry(group[i].safe, 'duplicate-job', removedItems, dryRun);
        if (!dryRun && typeof onRemoveJob === 'function') onRemoveJob(group[i].entry);
      }
    }
  }

  // 3) Abandoned staging folders (.tmp-*) and incomplete unreferenced published folders under uploads/models
  const modelsRoot = uploadDir ? path.join(uploadDir, 'models') : null;
  if (modelsRoot && fs.existsSync(modelsRoot)) {
    for (const projEntry of fs.readdirSync(modelsRoot)) {
      const projDir = resolveSafeChildPath(modelsRoot, projEntry, { mustExist: true });
      if (!projDir) continue;
      try {
        if (!fs.lstatSync(projDir).isDirectory()) continue;
        for (const verEntry of fs.readdirSync(projDir)) {
          const verDir = resolveSafeChildPath(projDir, verEntry, { mustExist: true });
          if (!verDir) continue;
          const st = fs.lstatSync(verDir);
          if (!st.isDirectory() || st.isSymbolicLink()) continue;
          if (verEntry.startsWith('.tmp-')) {
            if (now - st.mtimeMs >= DEFAULT_PARTIAL_PUBLISH_TTL_MS) {
              freedBytes += removeEntry(verDir, 'publish-temp-cache', removedItems, dryRun);
            }
            continue;
          }
          if (!hasCompleteLodSet(verDir)) {
            const relRef = `${projEntry}/${verEntry}`;
            const isReferenced = refsText.includes(relRef) || refsText.includes(verEntry);
            if (!isReferenced && now - st.mtimeMs >= DEFAULT_PARTIAL_PUBLISH_TTL_MS) {
              freedBytes += removeEntry(verDir, 'incomplete-publish', removedItems, dryRun);
            }
          }
        }
      } catch {
        // ignore race
      }
    }
  }

  // 4) Exact SHA-256 duplicate orphan files inside uploads/originals (NEVER deletes referenced media records!)
  const originalsDir = uploadDir ? path.join(uploadDir, 'originals') : null;
  if (originalsDir && fs.existsSync(originalsDir)) {
    const mediaPath = dataDir ? path.join(dataDir, 'media.json') : null;
    const referencedNames = new Set();
    try {
      if (mediaPath && fs.existsSync(mediaPath)) {
        const list = JSON.parse(fs.readFileSync(mediaPath, 'utf8'));
        if (Array.isArray(list)) {
          for (const item of list) {
            if (item && typeof item.storedName === 'string') referencedNames.add(item.storedName);
          }
        }
      }
    } catch {
      // conservative: skip orphan original dedup if media.json is unreadable
      referencedNames.add('__skip__');
    }
    if (!referencedNames.has('__skip__')) {
      const seenHashes = new Map();
      const entries = fs.readdirSync(originalsDir).sort();
      const orphans = [];
      // Pass 1: hash all referenced originals first so alphabetical order never shields an orphan duplicate
      for (const name of entries) {
        const safe = resolveSafeChildPath(originalsDir, name, { mustExist: true });
        if (!safe) continue;
        try {
          const st = fs.lstatSync(safe);
          if (!st.isFile() || st.isSymbolicLink() || st.size > 100 * 1024 * 1024) continue;
          const isRef = referencedNames.has(name) || refsText.includes(name);
          if (isRef) {
            seenHashes.set(sha256File(safe), name);
          } else {
            orphans.push({ name, safe, mtimeMs: st.mtimeMs });
          }
        } catch {
          // ignore race
        }
      }
      // Pass 2: remove unreferenced orphans whose exact SHA-256 already exists in a kept file
      for (const item of orphans) {
        try {
          const digest = sha256File(item.safe);
          if (seenHashes.has(digest) && now - item.mtimeMs >= DEFAULT_TMP_TTL_MS) {
            freedBytes += removeEntry(item.safe, 'duplicate-orphan-upload', removedItems, dryRun);
          } else if (!seenHashes.has(digest)) {
            seenHashes.set(digest, item.name);
          }
        } catch {
          // ignore race
        }
      }
    }
  }

  // 5) Python __pycache__ directories under server/ and tests/
  if (repoRoot && fs.existsSync(repoRoot)) {
    for (const sub of ['server', path.join('tests', 'security')]) {
      const pyCache = path.join(repoRoot, sub, '__pycache__');
      if (fs.existsSync(pyCache)) {
        freedBytes += removeEntry(pyCache, 'python-cache', removedItems, dryRun);
      }
    }
  }

  return {
    ok: true,
    dryRun,
    freedBytes,
    removedCount: removedItems.length,
    removedItems,
    checkedAt: new Date().toISOString(),
  };
}
