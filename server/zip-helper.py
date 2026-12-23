import sys
import os
import json
import stat
import zipfile
from collections import Counter

CONVERTIBLE_MODEL_EXTS = {
    '.glb', '.gltf', '.skp', '.fbx', '.obj', '.stl', '.dae', '.3ds', '.blend',
    '.ply', '.usd', '.usdz', '.usdc', '.usda', '.abc', '.x3d',
}
PROPRIETARY_MODEL_EXTS = {
    '.3dm', '.ifc', '.max', '.c4d', '.lwo', '.lxo', '.dxf', '.dwg',
    '.dwf', '.dwfx', '.rvt', '.rfa', '.rte', '.pln', '.pla', '.gsm',
    '.nwd', '.nwc', '.nwf', '.d5a', '.drs', '.d5mesh', '.tm', '.ls', '.vrmesh',
}
IMAGE_EXTS = {'.png', '.jpg', '.jpeg', '.webp', '.avif'}
TEXTURE_EXTS = {'.tga', '.tif', '.tiff', '.ktx2', '.exr', '.hdr', '.dds', '.mtl', '.bin'}
VIDEO_EXTS = {'.mp4', '.webm'}
BLUEPRINT_EXTS = {'.pdf'}
METADATA_JSON_NAMES = {
    'manifest.json', 'project-info.json', 'project.json',
    'conversion-report.json', 'conversion_report.json',
    'asset-information.json', 'asset_manifest.json',
    'optimization-report.json', 'model_report.json', 'model_settings.json',
}

MAX_EXTRACT_BYTES = 50 * 1024 * 1024 * 1024   # 50 GB total cap
MAX_ASSET_EXTRACT_BYTES = 5 * 1024 * 1024 * 1024  # 5 GB cap for web asset import
MAX_SINGLE_FILE_BYTES = 10 * 1024 * 1024 * 1024   # 10 GB per entry cap
MAX_ENTRY_COUNT = 20000
MAX_COMPRESSION_RATIO = 200
RATIO_CHECK_MIN_BYTES = 10 * 1024 * 1024
COPY_CHUNK_BYTES = 1024 * 1024


def _is_safe_rel_path(rel_path: str) -> bool:
    if not rel_path or '\x00' in rel_path:
        return False
    norm = rel_path.replace('\\', '/')
    if norm.startswith('/') or (len(norm) >= 2 and norm[1] == ':'):
        return False
    parts = [p for p in norm.split('/') if p]
    if not parts:
        return False
    return all(p not in ('..', '.') and ':' not in p for p in parts)


def _is_symlink(info: zipfile.ZipInfo) -> bool:
    mode = (info.external_attr >> 16) & 0o170000
    return mode == stat.S_IFLNK


def _check_ratio(info: zipfile.ZipInfo, actual_bytes: int):
    if actual_bytes > MAX_SINGLE_FILE_BYTES:
        raise RuntimeError(f'Single archive entry exceeds size limit: {info.filename}')
    if actual_bytes >= RATIO_CHECK_MIN_BYTES:
        compressed = max(1, info.compress_size)
        if (actual_bytes / compressed) > MAX_COMPRESSION_RATIO:
            raise RuntimeError(f'Suspicious compression ratio detected (possible ZIP bomb): {info.filename}')


def _stream_extract_entry(zf: zipfile.ZipFile, info: zipfile.ZipInfo, dest: str, total_written: int, max_total: int) -> int:
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    entry_written = 0
    try:
        with zf.open(info, 'r') as src, open(dest, 'wb') as dst:
            while True:
                chunk = src.read(COPY_CHUNK_BYTES)
                if not chunk:
                    break
                entry_written += len(chunk)
                total_written += len(chunk)
                if total_written > max_total:
                    raise RuntimeError('Archive extraction size limit exceeded (possible ZIP bomb).')
                _check_ratio(info, entry_written)
                dst.write(chunk)
    except Exception:
        if os.path.exists(dest):
            try:
                os.unlink(dest)
            except OSError:
                pass
        raise
    return total_written


def _has_valid_glb_magic(zf: zipfile.ZipFile, info: zipfile.ZipInfo) -> bool:
    try:
        with zf.open(info, 'r') as src:
            header = src.read(12)
        if len(header) < 12:
            return False
        if header[:4] != b'glTF':
            return False
        version = int.from_bytes(header[4:8], 'little')
        return version == 2
    except Exception:
        return False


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
        entries = [i for i in zf.infolist() if not i.is_dir()]
        if len(entries) > MAX_ENTRY_COUNT:
            raise RuntimeError(f'Archive exceeds maximum entry count ({MAX_ENTRY_COUNT}).')

        # Index first occurrence safely to avoid silent duplicate overwrites
        manifest_info = None
        valid_entries = []
        for info in entries:
            if _is_symlink(info):
                unsupported_files.append({'path': info.filename, 'ext': 'symlink', 'name': os.path.basename(info.filename), 'size': info.file_size})
                continue
            raw_name = (info.filename or '').replace('\\', '/').strip('/')
            if not raw_name or not _is_safe_rel_path(raw_name):
                continue
            if raw_name == 'manifest.json' and manifest_info is None:
                manifest_info = info
            valid_entries.append((raw_name, info))

        if manifest_info and manifest_info.file_size < 10 * 1024 * 1024:
            try:
                parsed_m = json.loads(zf.read(manifest_info).decode('utf-8'))
                if isinstance(parsed_m, dict) and parsed_m.get('format') == 'ASK_STUDIO_PROJECT':
                    ask_manifest = parsed_m
            except Exception:
                ask_manifest = None

        for raw_name, info in valid_entries:
            total_entries += 1
            if len(sample_entries) < 15:
                sample_entries.append(raw_name)
            base = os.path.basename(raw_name)
            if not base:
                continue
            lower_base = base.lower()
            ext = os.path.splitext(base)[1].lower()
            ext_counts[ext or '(no ext)'] += 1
            if lower_base in seen:
                duplicates += 1
            seen.add(lower_base)

            if ext == '.json' or lower_base in METADATA_JSON_NAMES:
                metadata_skipped.append(raw_name)
                continue

            if ext in CONVERTIBLE_MODEL_EXTS:
                if ext == '.glb' and not _has_valid_glb_magic(zf, info):
                    unsupported_files.append({'path': raw_name, 'ext': ext, 'name': base, 'size': info.file_size})
                else:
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

    if ask_manifest and isinstance(ask_manifest.get('models'), list):
        manifest_paths = {m.get('file') for m in ask_manifest['models'] if isinstance(m, dict) and m.get('file')}
        models.sort(key=lambda m: (0 if m['path'] in manifest_paths else 1, -m.get('size', 0)))
    else:
        web_priority = {'.glb': 0, '.gltf': 1, '.fbx': 2, '.obj': 3, '.skp': 4, '.blend': 5, '.dae': 6, '.stl': 7, '.3ds': 8}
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
    total_written = 0

    with zipfile.ZipFile(zip_path, 'r') as zf:
        infos = [i for i in zf.infolist() if not i.is_dir() and (i.filename or '').strip()]
        if len(infos) > MAX_ENTRY_COUNT:
            raise RuntimeError(f'Archive exceeds maximum entry count ({MAX_ENTRY_COUNT}).')
        total = max(1, len(infos))
        for idx, info in enumerate(infos, 1):
            if _is_symlink(info):
                continue
            rel = info.filename.replace('\\', '/').lstrip('/')
            if not rel or not _is_safe_rel_path(rel):
                continue
            dest = os.path.realpath(os.path.join(out_real, rel))
            if not dest.startswith(out_real + os.sep):
                continue
            total_written = _stream_extract_entry(zf, info, dest, total_written, MAX_EXTRACT_BYTES)
            if idx % 20 == 0 or idx == total:
                pct = int((idx / total) * 100)
                print(f'PROGRESS:{pct}', flush=True)


def extract_assets(zip_path: str, out_dir: str):
    """Extract only safe allowlisted images, videos, and blueprints with strict streamed byte caps."""
    os.makedirs(out_dir, exist_ok=True)
    out_real = os.path.realpath(out_dir)
    imported = {'images': [], 'thumbnails': [], 'videos': [], 'blueprints': []}
    total_written = 0

    with zipfile.ZipFile(zip_path, 'r') as zf:
        infos = [i for i in zf.infolist() if not i.is_dir()]
        if len(infos) > MAX_ENTRY_COUNT:
            raise RuntimeError(f'Archive exceeds maximum entry count ({MAX_ENTRY_COUNT}).')
        for info in infos:
            if _is_symlink(info):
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
                    continue
                elif 'textures/' not in lower and 'materials/' not in lower:
                    bucket = 'images'
            elif ext in VIDEO_EXTS:
                bucket = 'videos'
            elif ext in BLUEPRINT_EXTS:
                bucket = 'blueprints'

            if not bucket:
                continue

            dest = os.path.realpath(os.path.join(out_real, rel))
            if not dest.startswith(out_real + os.sep):
                continue
            total_written = _stream_extract_entry(zf, info, dest, total_written, MAX_ASSET_EXTRACT_BYTES)
            imported[bucket].append(rel)

    print(json.dumps({'ok': True, 'imported': imported}))


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    try:
        if cmd == 'inspect' and len(sys.argv) >= 3:
            inspect_zip(sys.argv[2])
        elif cmd == 'extract' and len(sys.argv) >= 4:
            extract_zip(sys.argv[2], sys.argv[3])
        elif cmd == 'extract-assets' and len(sys.argv) >= 4:
            extract_assets(sys.argv[2], sys.argv[3])
        else:
            print('Usage: zip-helper.py <inspect|extract|extract-assets> <zip_path> [out_dir]', file=sys.stderr)
            sys.exit(1)
    except Exception as exc:
        print(f'ERROR: {exc}', file=sys.stderr)
        sys.exit(1)
