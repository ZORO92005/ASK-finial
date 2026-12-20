# ASK Studio — Feature & Compatibility Status

## D2B → ASK Studio ZIP Integration
- **Shared Package Contract**: Implemented `ASK_PACKAGE_SPEC.md` (`ASK_STUDIO_PROJECT` v1.0).
- **JSON Metadata Filtering**: Fixed `server/zip-helper.py`, `server/local-3d-processor.mjs`, and `src/components/admin/AdminLocal3DProcessor.tsx` so `.json` metadata files (`manifest.json`, `project-info.json`, `conversion-report.json`, etc.) are never passed to the 3D model loader or fallback selector.
- **Manifest-Aware Inspection & Import Summary**: `zip-helper.py` parses `manifest.json`, prioritizes validated models, classifies images/videos/blueprints/textures/metadata/unsupported files, and protects against ZIP Slip and archive bombs.
- **Verified**: `npm run build` (`tsc -b && vite build`) passed with 0 errors; cross-project integration test `test_d2b_export_to_ask_studio_import_and_json_filtering` passed.
