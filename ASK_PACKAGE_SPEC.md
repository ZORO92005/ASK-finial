# ASK_STUDIO_PROJECT Package Specification (v1.0)

This specification defines the shared ZIP export/import contract between **D2B (D2R — D5 to Ready)** and **ASK Studio (`repication`)**.

## 1. Archive Naming
`PROJECT_NAME_ASK_READY.zip`

## 2. Directory Structure
```
PROJECT_NAME_ASK_READY/
├── manifest.json
├── project-info.json
├── models/
│   ├── main-model.glb
│   ├── high/
│   ├── balanced/
│   ├── lightweight/
│   └── additional-models/
├── textures/
├── images/
│   ├── gallery/
│   ├── thumbnails/
│   └── previews/
├── videos/
├── blueprints/
├── materials/
├── metadata/
│   ├── conversion-report.json
│   ├── asset-information.json
│   ├── optimization-report.json
│   ├── model_report.json
│   └── model_settings.json
└── README.txt
```

## 3. `manifest.json` Schema (v1.0)
```json
{
  "format": "ASK_STUDIO_PROJECT",
  "version": "1.0",
  "projectName": "Example Project",
  "generatedAt": "2026-12-20T15:00:00Z",
  "models": [
    {
      "id": "main-model",
      "name": "Main Building",
      "file": "models/main-model.glb",
      "format": "glb",
      "type": "3d-model",
      "size": 1245678,
      "status": "validated",
      "lods": {
        "high": "models/high/main-model.glb",
        "balanced": "models/balanced/main-model.glb",
        "lightweight": "models/lightweight/main-model.glb"
      }
    }
  ],
  "assets": {
    "images": [],
    "videos": [],
    "blueprints": [],
    "textures": []
  }
}
```

## 4. Strict Rules
1. **No Metadata JSON as 3D Models**: `manifest.json`, `project-info.json`, `conversion-report.json`, `asset-information.json`, `optimization-report.json`, and `metadata/*.json` MUST NEVER be listed in `models` or passed to a 3D model loader.
2. **Real Geometry Only**: Only validated `.glb`/`.gltf` or verified 3D files that actually exist in the archive may appear in `models`. Never generate fake or empty GLB files.
3. **Relative Paths & Security**: All paths in `manifest.json` must be relative POSIX paths without `..` or absolute drive letters.
