import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const lockPath = path.join(root, 'package-lock.json');
const outDir = path.join(root, 'docs', 'security');
const outPath = path.join(outDir, 'sbom.cdx.json');

const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
const packages = lock.packages || {};
const components = [];

for (const [pkgPath, meta] of Object.entries(packages)) {
  if (!pkgPath || !meta || !meta.version) continue;
  const cleanName = pkgPath.replace(/^node_modules\//, '').split('/node_modules/').pop();
  if (!cleanName) continue;
  const purl = cleanName.startsWith('@')
    ? `pkg:npm/%40${cleanName.slice(1).replace('/', '/')}@${meta.version}`
    : `pkg:npm/${cleanName}@${meta.version}`;
  components.push({
    type: 'library',
    name: cleanName,
    version: meta.version,
    purl,
    scope: meta.dev ? 'excluded' : 'required',
    ...(meta.integrity
      ? {
          hashes: [
            {
              alg: meta.integrity.startsWith('sha512-') ? 'SHA-512' : 'SHA-256',
              content: Buffer.from(meta.integrity.split('-')[1] || '', 'base64').toString('hex'),
            },
          ],
        }
      : {}),
  });
}

components.sort((a, b) => a.name.localeCompare(b.name));

const sbom = {
  bomFormat: 'CycloneDX',
  specVersion: '1.5',
  serialNumber: `urn:uuid:${crypto.randomUUID()}`,
  version: 1,
  metadata: {
    timestamp: new Date().toISOString(),
    component: {
      type: 'application',
      name: lock.name || 'ask-architectural-studio',
      version: lock.version || '1.0.0',
    },
  },
  components,
};

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outPath, `${JSON.stringify(sbom, null, 2)}\n`, 'utf8');
console.log(`Generated CycloneDX 1.5 SBOM with ${components.length} components at ${outPath}`);
