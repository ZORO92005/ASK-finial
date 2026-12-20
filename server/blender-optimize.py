import sys
import os

try:
    import bpy
    import bmesh
except ImportError:
    print("ERROR: Must be run inside Blender background mode.", file=sys.stderr)
    sys.exit(1)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_model(filepath: str):
    ext = os.path.splitext(filepath)[1].lower()
    if ext == ".blend":
        bpy.ops.wm.open_mainfile(filepath=filepath)
    elif ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=filepath)
    elif ext == ".obj":
        if hasattr(bpy.ops.wm, "obj_import"):
            bpy.ops.wm.obj_import(filepath=filepath)
        else:
            bpy.ops.import_scene.obj(filepath=filepath)
    elif ext in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=filepath)
    elif ext == ".stl":
        if hasattr(bpy.ops.wm, "stl_import"):
            bpy.ops.wm.stl_import(filepath=filepath)
        else:
            bpy.ops.import_mesh.stl(filepath=filepath)
    elif ext == ".dae":
        bpy.ops.wm.collada_import(filepath=filepath)
    elif ext == ".3ds":
        bpy.ops.import_scene.autodesk_3ds(filepath=filepath)
    elif ext == ".ply":
        if hasattr(bpy.ops.wm, "ply_import"):
            bpy.ops.wm.ply_import(filepath=filepath)
        else:
            bpy.ops.import_mesh.ply(filepath=filepath)
    elif ext in (".usd", ".usdz", ".usdc", ".usda"):
        bpy.ops.wm.usd_import(filepath=filepath)
    elif ext == ".abc":
        bpy.ops.wm.alembic_import(filepath=filepath)
    elif ext == ".x3d":
        bpy.ops.import_scene.x3d(filepath=filepath)
    else:
        raise ValueError(f"Unsupported 3D format: {ext}")


def clean_geometry():
    for obj in list(bpy.data.objects):
        if obj.type in ("CAMERA", "LIGHT", "EMPTY") and not obj.children:
            bpy.data.objects.remove(obj, do_unlink=True)
            continue
        if obj.type == "MESH" and obj.data:
            bm = bmesh.new()
            bm.from_mesh(obj.data)
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0001)
            bm.to_mesh(obj.data)
            bm.free()
            obj.data.update()


def resize_textures(max_dim: int):
    for img in bpy.data.images:
        if img.size[0] > max_dim or img.size[1] > max_dim:
            w, h = img.size[0], img.size[1]
            scale = min(max_dim / max(w, 1), max_dim / max(h, 1))
            img.scale(max(1, int(w * scale)), max(1, int(h * scale)))


def export_lod(out_path: str, decimate_ratio: float, draco: bool = True):
    # Apply temporary decimate modifiers
    mods = []
    if decimate_ratio < 0.99:
        for obj in bpy.data.objects:
            if obj.type == "MESH" and len(obj.data.polygons) > 120:
                mod = obj.modifiers.new(name="ASK_Decimate", type="DECIMATE")
                mod.ratio = decimate_ratio
                mods.append((obj, mod.name))

    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_apply=True,
        export_draco_mesh_compression_enable=draco,
        export_draco_mesh_compression_level=6,
        export_materials="EXPORT",
    )

    for obj, mod_name in mods:
        if mod_name in obj.modifiers:
            obj.modifiers.remove(obj.modifiers[mod_name])


def main():
    argv = sys.argv
    if "--" not in argv:
        print("Usage: blender -b -P blender-optimize.py -- <input> <out_dir> <r_high> <r_med> <r_low> <r_mob> <tex_max>")
        sys.exit(1)
    args = argv[argv.index("--") + 1 :]
    input_path = args[0]
    out_dir = args[1]
    r_high = float(args[2]) if len(args) > 2 else 0.9
    r_med = float(args[3]) if len(args) > 3 else 0.55
    r_low = float(args[4]) if len(args) > 4 else 0.25
    r_mob = float(args[5]) if len(args) > 5 else 0.15
    tex_max = int(args[6]) if len(args) > 6 else 2048

    os.makedirs(out_dir, exist_ok=True)
    clear_scene()
    import_model(input_path)
    clean_geometry()
    resize_textures(tex_max)

    export_lod(os.path.join(out_dir, "high.glb"), r_high)
    export_lod(os.path.join(out_dir, "medium.glb"), r_med)
    export_lod(os.path.join(out_dir, "low.glb"), r_low)
    export_lod(os.path.join(out_dir, "mobile.glb"), r_mob)
    print("ASK_BLENDER_SUCCESS")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
