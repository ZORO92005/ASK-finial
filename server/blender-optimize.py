import sys
import os
import time

try:
    import bpy
    import bmesh
except ImportError:
    print("ERROR: Must be run inside Blender background mode.", file=sys.stderr)
    sys.exit(1)

REMOVE_DOUBLES_MAX_VERTS = int(os.environ.get("ASK_BLENDER_WELD_MAX_VERTS", "25000"))
DECIMATE_MIN_POLYS = 120


def log_stage(message: str):
    print(f"ASK_STAGE:{message}", flush=True)


def log_progress(pct: int):
    print(f"ASK_PROGRESS:{max(0, min(100, int(pct)))}", flush=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_model(filepath: str):
    ext = os.path.splitext(filepath)[1].lower()
    if ext == ".blend":
        # Disable auto-execution of embedded Python scripts inside untrusted .blend files
        bpy.ops.wm.open_mainfile(filepath=filepath, use_scripts=False)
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
    t0 = time.monotonic()
    seen_meshes = set()
    cleaned = 0
    skipped_high = 0
    for obj in list(bpy.data.objects):
        if obj.type in ("CAMERA", "LIGHT", "EMPTY") and not obj.children:
            bpy.data.objects.remove(obj, do_unlink=True)
            continue
        if obj.type == "MESH" and obj.data and obj.data.name not in seen_meshes:
            seen_meshes.add(obj.data.name)
            # Guard single-threaded BMesh remove_doubles against massive CAD/furniture meshes
            if len(obj.data.vertices) > REMOVE_DOUBLES_MAX_VERTS:
                skipped_high += 1
                continue
            if len(obj.data.vertices) == 0:
                continue
            bm = bmesh.new()
            try:
                bm.from_mesh(obj.data)
                bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0001)
                bm.to_mesh(obj.data)
            finally:
                bm.free()
            obj.data.update()
            cleaned += 1
    log_stage(
        f"Cleaned {cleaned} unique meshes in {time.monotonic() - t0:.1f}s"
        + (f" (skipped {skipped_high} high-poly meshes > {REMOVE_DOUBLES_MAX_VERTS} verts)" if skipped_high else "")
    )


def resize_textures(max_dim: int):
    t0 = time.monotonic()
    resized = 0
    total = len(bpy.data.images)
    for img in bpy.data.images:
        try:
            if not getattr(img, "has_data", True):
                continue
            w, h = img.size[0], img.size[1]
            if w > max_dim or h > max_dim:
                scale = min(max_dim / max(w, 1), max_dim / max(h, 1))
                img.scale(max(1, int(w * scale)), max(1, int(h * scale)))
                resized += 1
        except Exception as exc:
            print(f"WARN: Skipping texture resize for {img.name}: {exc}", file=sys.stderr, flush=True)
    log_stage(f"Textures checked ({resized}/{total} resized to max {max_dim}px) in {time.monotonic() - t0:.1f}s")


def collect_mesh_users():
    mesh_users = {}
    for obj in bpy.data.objects:
        if obj.type == "MESH" and obj.data is not None:
            # Keep original datablocks alive while temporarily swapped during LOD exports
            obj.data.use_fake_user = True
            mesh_users.setdefault(obj.data, []).append(obj)
    return mesh_users


def decimate_unique_mesh(orig_mesh, decimate_ratio: float, tmp_scene):
    """Evaluate DECIMATE once per unique mesh inside an isolated 1-object scene so glTF instancing stays intact."""
    tmp_obj = bpy.data.objects.new("__ask_dec_tmp", orig_mesh)
    tmp_scene.collection.objects.link(tmp_obj)
    try:
        mod = tmp_obj.modifiers.new(name="ASK_Decimate", type="DECIMATE")
        mod.ratio = decimate_ratio
        with bpy.context.temp_override(scene=tmp_scene, view_layer=tmp_scene.view_layers[0]):
            depsgraph = bpy.context.evaluated_depsgraph_get()
            eval_obj = tmp_obj.evaluated_get(depsgraph)
            new_mesh = bpy.data.meshes.new_from_object(
                eval_obj, preserve_all_data_layers=True, depsgraph=depsgraph
            )
        if new_mesh is None or len(new_mesh.polygons) == 0:
            if new_mesh is not None:
                bpy.data.meshes.remove(new_mesh)
            return None
        return new_mesh
    finally:
        bpy.data.objects.remove(tmp_obj, do_unlink=True)


def export_lod(lod_name: str, out_path: str, decimate_ratio: float, mesh_users: dict, tmp_scene, draco: bool = False):
    t0 = time.monotonic()
    swapped = []
    temp_meshes = []
    decimated_count = 0

    try:
        if decimate_ratio < 0.99:
            for orig_mesh, users in mesh_users.items():
                if len(orig_mesh.polygons) <= DECIMATE_MIN_POLYS:
                    continue
                new_mesh = decimate_unique_mesh(orig_mesh, decimate_ratio, tmp_scene)
                if new_mesh is None:
                    continue
                temp_meshes.append(new_mesh)
                swapped.append((orig_mesh, users))
                for obj in users:
                    obj.data = new_mesh
                decimated_count += 1

        # export_apply=False preserves glTF mesh instancing across repeated SketchUp components!
        # Decimation is already baked into the shared mesh datablocks above.
        bpy.ops.export_scene.gltf(
            filepath=out_path,
            export_format="GLB",
            export_apply=False,
            export_shared_accessors=True,
            export_image_format="AUTO",
            export_draco_mesh_compression_enable=draco,
            export_draco_mesh_compression_level=6,
            export_materials="EXPORT",
        )
    finally:
        for orig_mesh, users in swapped:
            for obj in users:
                obj.data = orig_mesh
        for new_mesh in temp_meshes:
            try:
                bpy.data.meshes.remove(new_mesh)
            except Exception:
                pass

    size_kb = os.path.getsize(out_path) / 1024.0 if os.path.exists(out_path) else 0.0
    log_stage(
        f"Exported {lod_name}.glb ({size_kb:.1f} KB, {decimated_count} unique meshes decimated at {int(decimate_ratio * 100)}%) in {time.monotonic() - t0:.1f}s"
    )


def main():
    argv = sys.argv
    if "--" not in argv:
        print("Usage: blender -b --factory-startup -P blender-optimize.py -- <input> <out_dir> <r_high> <r_med> <r_low> <r_mob> <tex_max> [draco_0_or_1]")
        sys.exit(1)
    args = argv[argv.index("--") + 1 :]
    input_path = args[0]
    out_dir = args[1]
    r_high = float(args[2]) if len(args) > 2 else 0.9
    r_med = float(args[3]) if len(args) > 3 else 0.55
    r_low = float(args[4]) if len(args) > 4 else 0.25
    r_mob = float(args[5]) if len(args) > 5 else 0.15
    tex_max = int(args[6]) if len(args) > 6 else 2048
    # Default False so Node glTF-Transform and browser GLTFLoader work without external Draco WASM
    draco_enabled = (args[7] == "1") if len(args) > 7 else (os.environ.get("ASK_ENABLE_DRACO") == "1")

    os.makedirs(out_dir, exist_ok=True)
    clear_scene()

    t_imp = time.monotonic()
    log_stage("Importing model into Blender...")
    import_model(input_path)
    mesh_objs = sum(1 for o in bpy.data.objects if o.type == "MESH")
    log_stage(
        f"Imported {mesh_objs} mesh objects ({len(bpy.data.meshes)} unique meshes, {len(bpy.data.images)} images) in {time.monotonic() - t_imp:.1f}s"
    )
    log_progress(35)

    clean_geometry()
    resize_textures(tex_max)
    log_progress(45)

    mesh_users = collect_mesh_users()
    tmp_scene = bpy.data.scenes.new("__ask_decimate_scene")
    try:
        export_lod("high", os.path.join(out_dir, "high.glb"), r_high, mesh_users, tmp_scene, draco=draco_enabled)
        log_progress(54)
        export_lod("medium", os.path.join(out_dir, "medium.glb"), r_med, mesh_users, tmp_scene, draco=draco_enabled)
        log_progress(62)
        export_lod("low", os.path.join(out_dir, "low.glb"), r_low, mesh_users, tmp_scene, draco=draco_enabled)
        log_progress(69)
        export_lod("mobile", os.path.join(out_dir, "mobile.glb"), r_mob, mesh_users, tmp_scene, draco=draco_enabled)
        log_progress(74)
    finally:
        for orig_mesh in mesh_users:
            orig_mesh.use_fake_user = False
        bpy.data.scenes.remove(tmp_scene)

    print("ASK_BLENDER_SUCCESS", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr, flush=True)
        sys.exit(1)
