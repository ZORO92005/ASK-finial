import sys
import os
import json
import zipfile
import shutil
from collections import Counter

CONVERTIBLE_MODEL_EXTS = {
    '.glb', '.gltf', '.fbx', '.obj', '.stl', '.dae', '.3ds', '.blend',
    '.ply', '.usd', '.usdz', '.usdc', '.usda', '.abc', '.x3d',
}
PROPRIETARY_MODEL_EXTS = {
    '.skp', '.3dm', '.ifc', '.max', '.c4d', '.lwo', '.lxo', '.dxf', '.dwg',
    '.dwf', '.dwfx', '.rvt', '.rfa', '.rte', '.pln', '.pla', '.gsm',
    '.nwd', '.nwc', '.nwf', '.d5a', '.drs', '.d5mesh', '.tm', '.ls', '.vrmesh',
}
MODEL_EXTS = CONVERTIBLE_MODEL_EXTS | PROPRIETARY_MODEL_EXTS
IMAGE_EXTS = {'.png', '.jpg', '.jpeg', '.webp', '.avif', '.bmp'}
TEXTURE_EXTS = {'.tga', '.tif', '.tiff', '.ktx2', '.exr', '.hdr', '.dds', '.mtl', '.bin'}
VIDEO_EXTS = {'.mp4', '.mov', '.avi', '.mkv', '.webm'}
BLUEPRINT_EXTS = {'.pdf'}
METADATA_JSON_NAMES = {
    'manifest.json', 'project-info.json', 'project.json',
    'conversion-report.json', 'conversion_report.json',
    'asset-information.json', 'asset_manifest.json',
    'optimization-report.json', 'model_report.json', 'model_settings.json',
}

MAX_EXTRACT_BYTES = 50 * 1024 * 1024 * 1024  # 50 GB safety cap


def _is_safe_rel_path(rel_path: str) -> bool:
    norm = rel_path.replace('\\', '/')
    if norm.startswith('/') or (len(norm) >= 2 and norm[1] == ':'):
        return False
    parts = [p for p in norm.split('/') if p]
    return '..' not in parts


def inspect_zip(zip_path: str):
    models = []
    textures = []
    images = []
    videos = []
    blueprints = []
    metadata_skipped = []
    unsupported_files = []
    nested_zips = []
    ext_counts = Counter()
    sample_entries = []
    seen = set()
    duplicates = 0
    total_entries = 0
    ask_manifest = None

    with zipfile.ZipFile(zip_path, 'r') as zf:
        name_set = {
            (i.filename or '').replace('\\', '/').strip('/'): i
            for i in zf.infolist() if not i.is_dir()
        }

        # Check for ASK_STUDIO_PROJECT manifest.json at root
        manifest_info = name_set.get('manifest.json')
        if manifest_info and manifest_info.file_size < 10 * 1024 * 1024:
            try:
                parsed_m = json.loads(zf.read(manifest_info).decode('utf-8'))
                if parsed_m.get('format') == 'ASK_STUDIO_PROJECT':
                    ask_manifest = parsed_m
            except Exception:
                ask_manifest = None

        for raw_name, info in name_set.items():
            if not raw_name or not _is_safe_rel_path(raw_name):
                continue
            total_entries += 1
            if len(sample_entries) < 15:
                sample_entries.append(raw_name)
            base = os.path.basename(raw_name)
            if not base:
                continue
            ext = os.path.splitext(base)[1].lower()
            ext_counts[ext or '(no ext)'] += 1
            if base.lower() in seen:
                duplicates += 1
            seen.add(base.lower())

            if ext == '.json':
                metadata_skipped.append(raw_name)
                continue

            if ext in CONVERTIBLE_MODEL_EXTS:
                models.append({'path': raw_name, 'ext': ext, 'name': base, 'size': info.file_size, 'convertible': True})
            elif ext in PROPRIETARY_MODEL_EXTS:
                unsupported_files.append({'path': raw_name, 'ext': ext, 'name': base, 'size': info.file_size})
            elif ext in IMAGE_EXTS:
                if 'textures/' in raw_name.lower() or 'materials/' in raw_name.lower():
                    textures.append({'path': raw_name, 'ext': ext, 'name': base, 'size': info.file_size})
                else:
                    images.append({'path': raw_name, 'ext': ext, 'name': base, 'size': info.file_size})
            elif ext in TEXTURE_EXTS:
                textures.append({'path': raw_name, 'ext': ext, 'name': base, 'size': info.file_size})
            elif ext in VIDEO_EXTS:
                videos.append({'path': raw_name, 'ext': ext, 'name': base, 'size': info.file_size})
            elif ext in BLUEPRINT_EXTS:
                blueprints.append({'path': raw_name, 'ext': ext, 'name': base, 'size': info.file_size})
            elif ext == '.zip':
                nested_zips.append(raw_name)
            else:
                unsupported_files.append({'path': raw_name, 'ext': ext or '(none)', 'name': base, 'size': info.file_size})

    # If ASK manifest exists, ensure primary manifest models are ordered first and verified
    if ask_manifest and isinstance(ask_manifest.get('models'), list):
        manifest_paths = {m.get('file') for m in ask_manifest['models'] if m.get('file')}
        models.sort(key=lambda m: (0 if m['path'] in manifest_paths else 1, -m.get('size', 0)))
    else:
        web_priority = {'.glb': 0, '.gltf': 1, '.fbx': 2, '.obj': 3, '.blend': 4, '.dae': 5, '.stl': 6, '.3ds': 7}
        models.sort(key=lambda m: (web_priority.get(m['ext'], 50), -m.get('size', 0)))

    import_summary = {
        'totalFiles': total_entries,
        'validModels': len(models),
        'images': len(images),
        'videos': len(videos),
        'blueprints': len(blueprints),
        'textures': len(textures),
        'metadataSkipped': len(metadata_skipped),
        'unsupportedFiles': len(unsupported_files),
    }

    print(json.dumps({
        'totalEntries': total_entries,
        'askManifest': ask_manifest,
        'importSummary': import_summary,
        'models': models,
        'textures': textures,
        'images': images,
        'videos': videos,
        'blueprints': blueprints,
        'metadataSkipped': metadata_skipped,
        'unsupportedFiles': unsupported_files[:50],
        'nestedZips': nested_zips,
        'topExtensions': ext_counts.most_common(12),
        'sampleEntries': sample_entries,
        'largestFiles': [],
        'duplicates': duplicates,
        'unusedCount': len(unsupported_files),
    }))


def extract_zip(zip_path: str, out_dir: str):
    os.makedirs(out_dir, exist_ok=True)
    out_real = os.path.realpath(out_dir)
    extracted_bytes = 0

    with zipfile.ZipFile(zip_path, 'r') as zf:
        infos = [i for i in zf.infolist() if not i.is_dir() and (i.filename or '').strip()]
        total = max(1, len(infos))
        for idx, info in enumerate(infos, 1):
            rel = info.filename.replace('\\', '/').lstrip('/')
            if not rel or not _is_safe_rel_path(rel):
                continue
            extracted_bytes += info.file_size
            if extracted_bytes > MAX_EXTRACT_BYTES:
                raise RuntimeError('Archive extraction size limit exceeded (possible ZIP bomb).')
            dest = os.path.realpath(os.path.join(out_real, rel))
            if dest != out_real and not dest.startswith(out_real + os.sep):
                continue
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            with zf.open(info, 'r') as src, open(dest, 'wb') as dst:
                shutil.copyfileobj(src, dst, length=1024 * 1024)
            if idx % 20 == 0 or idx == total:
                pct = int((idx / total) * 100)
                print(f'PROGRESS:{pct}', flush=True)


def extract_assets(zip_path: str, out_dir: str):
    """Extract only web-ready images, videos, and blueprints safely (skipping raw/temp/unsupported)."""
    os.makedirs(out_dir, exist_ok=True)
    out_real = os.path.realpath(out_dir)
    imported = {'images': [], 'thumbnails': [], 'videos': [], 'blueprints': []}

    with zipfile.ZipFile(zip_path, 'r') as zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            rel = (info.filename or '').replace('\\', '/').lstrip('/')
            if not rel or not _is_safe_rel_path(rel):
                continue
            ext = os.path.splitext(rel)[1].lower()
            lower = rel.lower()

            bucket = None
            if ext in IMAGE_EXTS:
                if 'thumbnails/' in lower or '_thumb.' in lower:
                    bucket = 'thumbnails'
                elif 'previews/' in lower:
                    continue  # skip redundant preview duplicates if gallery exists
                elif 'textures/' not in lower and 'materials/' not in lower:
                    bucket = 'images'
            elif ext in VIDEO_EXTS:
                bucket = 'videos'
            elif ext in BLUEPRINT_EXTS:
                bucket = 'blueprints'

            if not bucket:
                continue

            dest = os.path.realpath(os.path.join(out_real, rel))
            if dest != out_real and not dest.startswith(out_real + os.sep):
                continue
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            with zf.open(info, 'r') as src, open(dest, 'wb') as dst:
                shutil.copyfileobj(src, dst, length=1024 * 1024)
            imported[bucket].append(rel)

    print(json.dumps({'ok': True, 'imported': imported}))


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'inspect' and len(sys.argv) >= 3:
        inspect_zip(sys.argv[2])
    elif cmd == 'extract' and len(sys.argv) >= 4:
        extract_zip(sys.argv[2], sys.argv[3])
    elif cmd == 'extract-assets' and len(sys.argv) >= 4:
        extract_assets(sys.argv[2], sys.argv[3])
    else:
        print('Usage: zip-helper.py <inspect|extract|extract-assets> <zip_path> [out_dir]', file=sys.stderr)
        sys.exit(1)
