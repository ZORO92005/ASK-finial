# File Upload & 3D Architectural File Security

## Supported Formats & Policies

| Context | Formats | Verification Controls |
|---|---|---|
| CMS Web Upload (`/api/media/upload`) | `.jpg`, `.jpeg`, `.png`, `.webp`, `.avif`, `.svg`, `.mp4`, `.webm`, `.glb`, `.gltf`, `.pdf` | Allowlist, magic-byte signature verification, canonical server-derived MIME type, active SVG rejection, GLB v2 header/chunk bounds check, glTF external URI traversal check, storage quota & file-count cap, randomized UUID filenames, optional ClamAV fail-closed scan (`ASK_ENABLE_CLAMAV=1`). |
| Local 3D Archive (`zip-helper.py`) | `.zip` containing convertible 3D (`.glb`, `.gltf`, `.skp`, `.fbx`, `.obj`, `.stl`, `.dae`, `.3ds`, `.blend`, `.ply`, `.usd*`, `.abc`, `.x3d`) + web assets | Actual streamed byte counting (`50 GB` extract / `5 GB` asset import), `10 GB` per-file cap, `200:1` compression-ratio bomb guard (≥10 MB), `20,000` entry cap, symlink rejection, ZIP Slip prevention (`realpath`), metadata JSON exclusion, GLB v2 magic check on inspection. |
| Local SketchUp Converter (`server/skp-to-glb.mjs`) | `.skp` (SketchUp 3–2020 Classic MFC & 2021+ VFF) in Local 3D Processor only | Isolated child Node worker using `openskp@1.11.0` (MIT, pure JS, zero network/shell), `--max-old-space-size` heap cap (`ASK_SKP_MAX_MEM_MB`, default `2048 MB`), `512 MB` input cap (`ASK_SKP_MAX_BYTES`), job timeout/cancel kill, output validated via `validateGlbBuffer()` before Blender/glTF-Transform LOD pipeline. Never accepted directly on public `/api/media/upload`. |
| Other Proprietary CAD/BIM (`.rvt`, `.max`, `.dwg`, `.dxf`, `.d5a`, `.drs`, etc.) | Detected & refused for direct web import | Clearly classified with export instructions (export to `.GLB`/`.GLTF`/`.FBX`/`.OBJ`/`.SKP` first); never passed to unsafe parsers. |
| Asset Serving (`/uploads/*`) | All stored uploads | `resolveSafeChildPath` (`+ path.sep` + `realpathSync`), validated HTTP Range (`416`), `X-Content-Type-Options: nosniff`, sandboxed CSP (`default-src 'none'; sandbox`) on `.svg` and `.pdf`. |

## 3D Processing Worker Protections
- **Blender `.blend` safety:** Launched with `--factory-startup` and `bpy.ops.wm.open_mainfile(..., use_scripts=False)` so embedded Python scripts cannot auto-execute.
- **LOD pipeline integrity:** Preserves Blender's 4 decimated LODs instead of overwriting them with `high.glb`. Defaults Draco compression **off** so `NodeIO` and browser `GLTFLoader` work without external WASM decoders.
- **Resource bounds:** Max `2` concurrent jobs, `10 min` hard timeout (`ASK_3D_JOB_TIMEOUT_MS`), temp extraction directory always deleted in `finally` block.
- **Malware scanning:** `ASK_ENABLE_CLAMAV=1` hook implemented and fail-closed when enabled. ClamAV is **not installed** locally on this workstation (`PENDING`).
- **OS Sandboxing:** Docker/seccomp/network-isolated worker containerization for untrusted multi-user 3D uploads is **PENDING** if ASK Studio moves from local-admin to public SaaS hosting.
