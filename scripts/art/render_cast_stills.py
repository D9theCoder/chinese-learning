"""Render transparent 2x cast & boss WebP stills from shipped GLBs in headless Blender 5.2.5 LTS.

Generates:
  - public/world/cast/ge-chan-full.webp         (606x1040, rest pose)
  - public/world/cast/ge-chan-bust.webp         (606x636, rest pose)
  - public/world/cast/ge-chan-full-cheer.webp   (606x1040, cheer pose + eye-happy + mouth-open)
  - public/world/cast/ge-chan-full-worried.webp (606x1040, worried pose + eye-worried + mouth-worried)
  - public/world/cast/a-zhu-full.webp           (560x1040, rest pose)
  - public/world/cast/a-zhu-bust.webp           (560x588, rest pose)
  - public/world/cast/xiao-deng-full.webp       (720x768, rest pose)
  - public/world/cast/xiao-deng-bust.webp       (720x756, rest pose)
  - public/world/cast/boss-hsk1.webp            (640x640, fierce face, glowing ember)
  - public/world/cast/boss-hsk1-defeated.webp   (640x640, redeemed: friendly face, calm core, ropes lowered)
  - public/world/cast/boss-hsk1-shadow.webp     (640x640, the shadow duel: ink-violet with a lavender glow)

Also writes provenance JSONs under:
  docs/kanban/active/express-living-worlds-26-11-2026/provenance/cast/<name>.webp.json
and dual-ground contact sheets under:
  /home/kevin/coding/express-art-inbox/cast-renders/contact-night.png (#141c2e)
  /home/kevin/coding/express-art-inbox/cast-renders/contact-paper.png (#fbfaf5)

Run:
    ~/opt/blender-5.2.5-linux-x64/blender -b --python scripts/art/render_cast_stills.py
    python3 scripts/art/pack_cast_stills.py
Only the boss stills:
    ~/opt/blender-5.2.5-linux-x64/blender -b --python scripts/art/render_cast_stills.py -- boss
    python3 scripts/art/pack_cast_stills.py boss
"""

import json
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import clear_scene, hex_to_linear_rgba, link_obj

RAW_OUT_DIR = "/tmp/express_cast_stills_raw"
MODELS_DIR = "public/world/models"

# UV offsets in Blender bottom-left UV space (matching ge-chan-face-atlas.json `uv`)
GE_CHAN_ATLAS_UV = {
    "eye-neutral": (0.00, 0.75),
    "eye-blink": (0.25, 0.75),
    "eye-happy": (0.50, 0.75),
    "eye-surprised": (0.75, 0.75),
    "eye-worried": (0.00, 0.50),
    "mouth-smile": (0.00, 0.25),
    "mouth-open": (0.25, 0.25),
    "mouth-o": (0.50, 0.25),
    "mouth-worried": (0.75, 0.25),
}


def get_visible_scene_meshes() -> list[bpy.types.Object]:
    """Return only rendered character meshes, excluding Blender glTF bone-shape helpers."""
    result = []
    for obj in bpy.context.view_layer.objects:
        if obj.type != "MESH":
            continue
        if obj.hide_render or obj.hide_viewport:
            continue
        # Exclude Blender glTF importer's hidden bone custom-shape helpers (e.g. Icosphere)
        if any(c.name == "glTF_not_exported" for c in obj.users_collection):
            continue
        if obj.name.lower().startswith("icosphere"):
            continue
        result.append(obj)
    return result


def make_outline_material(hex_color: str = "#1f2a44") -> bpy.types.Material:
    """Create a back-face-culled dark ink material for inverted-hull outlines."""
    mat = bpy.data.materials.new(name="CastOutlineInk")
    mat.use_nodes = True
    mat.use_backface_culling = True
    if hasattr(mat, "use_backface_culling_shadow"):
        mat.use_backface_culling_shadow = True
    nt = mat.node_tree
    nt.nodes.clear()
    out_node = nt.nodes.new("ShaderNodeOutputMaterial")
    emit_node = nt.nodes.new("ShaderNodeEmission")
    emit_node.inputs["Color"].default_value = hex_to_linear_rgba(hex_color)
    emit_node.inputs["Strength"].default_value = 1.0
    nt.links.new(emit_node.outputs["Emission"], out_node.inputs["Surface"])
    return mat


def add_inverted_hull_outlines(
    mesh_objs: list[bpy.types.Object],
    thickness: float = 0.005,
    outline_hex: str = "#1f2a44",
) -> list[bpy.types.Object]:
    """Duplicate opaque silhouette meshes with flipped-normal Solidify for crisp toon ink lines.

    Skips decal/blush/glow meshes and strips blush polygons from head meshes so cheeks stay clean.
    """
    ink_mat = make_outline_material(outline_hex)
    created = []
    skip_name_tokens = ("face_eyes", "face_mouth", "face_glow", "face_fierce", "face_friendly", "inner_flame", "blush", "bangs")

    for obj in mesh_objs:
        lname = obj.name.lower()
        if any(tok in lname for tok in skip_name_tokens):
            continue
        # Skip purely transparent/blend decal objects
        if obj.data.materials and all(
            getattr(m, "blend_method", "OPAQUE") == "BLEND"
            or getattr(m, "surface_render_method", "DITHERED") == "BLENDED"
            for m in obj.data.materials
            if m is not None
        ):
            continue

        # Build a clean duplicate mesh preserving vertex groups & armature modifiers
        dup = obj.copy()
        dup.data = obj.data.copy()
        dup.name = f"{obj.name}_outline"
        link_obj(dup)

        # Remove any blush/decal/ember polygons so outlines never wrap flush cheek ovals or cutouts
        skip_mat_indices = set()
        for idx, m in enumerate(dup.data.materials):
            if m is None:
                continue
            mn = m.name.lower()
            if any(tok in mn for tok in ("blush", "face_", "ember")):
                skip_mat_indices.add(idx)

        if skip_mat_indices:
            bm = bmesh.new()
            bm.from_mesh(dup.data)
            del_faces = [f for f in bm.faces if f.material_index in skip_mat_indices]
            if del_faces:
                bmesh.ops.delete(bm, geom=del_faces, context="FACES")
            bm.to_mesh(dup.data)
            bm.free()
            dup.data.update()

        if len(dup.data.polygons) == 0:
            bpy.data.objects.remove(dup, do_unlink=True)
            continue

        dup.data.materials.clear()
        dup.data.materials.append(ink_mat)
        if hasattr(dup, "visible_shadow"):
            dup.visible_shadow = False

        solid = dup.modifiers.new(name="InvertedHull", type="SOLIDIFY")
        solid.thickness = thickness
        solid.offset = 1.0
        solid.use_flip_normals = True
        solid.use_rim = False
        solid.use_even_offset = False
        created.append(dup)

    return created


def setup_toon_studio(boss_mode: bool = False) -> list[bpy.types.Object]:
    """Configure transparent EEVEE studio with flat storybook key + warm golden rim."""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 24
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.compression = 15
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.05 if not boss_mode else 0.0

    world = bpy.data.worlds.new("CastStudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if boss_mode:
        bg.inputs["Color"].default_value = hex_to_linear_rgba("#ffeede")
        bg.inputs["Strength"].default_value = 0.50
    else:
        bg.inputs["Color"].default_value = hex_to_linear_rgba("#fffdf8")
        bg.inputs["Strength"].default_value = 0.92

    created = []

    # Broad flat frontal key light for bright storybook vinyl-toy look
    key_data = bpy.data.lights.new("ToonKey", type="AREA")
    key_data.energy = 68.0 if not boss_mode else 58.0
    key_data.size = 4.6
    key_data.color = (1.0, 0.98, 0.95)
    key_data.use_shadow = not boss_mode
    key = bpy.data.objects.new("ToonKey", key_data)
    key.location = (-1.8, -3.4, 2.6)
    key.rotation_euler = (math.radians(56), 0.0, math.radians(-26))
    link_obj(key)
    created.append(key)

    # Soft shadowless front-right fill to keep cheek/robe shadows clean and pastel
    fill_data = bpy.data.lights.new("ToonFill", type="AREA")
    fill_data.energy = 42.0 if not boss_mode else 24.0
    fill_data.size = 5.0
    fill_data.color = (0.94, 0.97, 1.0)
    fill_data.use_shadow = False
    fill = bpy.data.objects.new("ToonFill", fill_data)
    fill.location = (2.8, -2.6, 1.4)
    fill.rotation_euler = (math.radians(72), 0.0, math.radians(46))
    link_obj(fill)
    created.append(fill)

    # Crisp warm golden rim light for separation on both night (#141c2e) and paper (#fbfaf5)
    rim_data = bpy.data.lights.new("WarmRim", type="AREA")
    rim_data.energy = 110.0 if not boss_mode else 145.0
    rim_data.size = 2.0
    rim_data.color = (1.0, 0.85, 0.56)
    rim_data.use_shadow = False
    rim = bpy.data.objects.new("WarmRim", rim_data)
    rim.location = (1.7, 2.5, 2.3)
    rim.rotation_euler = (math.radians(122), 0.0, math.radians(146))
    link_obj(rim)
    created.append(rim)

    # Opposite subtle secondary rim so left silhouette also catches warm lift on dark ground
    rim2_data = bpy.data.lights.new("WarmRimL", type="AREA")
    rim2_data.energy = 48.0 if not boss_mode else 60.0
    rim2_data.size = 2.4
    rim2_data.color = (1.0, 0.90, 0.68)
    rim2_data.use_shadow = False
    rim2 = bpy.data.objects.new("WarmRimL", rim2_data)
    rim2.location = (-2.1, 2.1, 1.8)
    rim2.rotation_euler = (math.radians(118), 0.0, math.radians(-138))
    link_obj(rim2)
    created.append(rim2)

    return created


def lift_materials_for_toon(boss_mode: bool = False) -> None:
    """Slightly soften specular glare and brighten boss ember glow for crisp 2D-style stills."""
    for mat in bpy.data.materials:
        if not mat.use_nodes or mat.name == "CastOutlineInk":
            continue
        nt = mat.node_tree
        bsdf = None
        for node in nt.nodes:
            if node.type == "BSDF_PRINCIPLED":
                bsdf = node
                break
        if bsdf is None:
            continue
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = min(
                float(bsdf.inputs["Specular IOR Level"].default_value), 0.22
            )
        if boss_mode and mat.name.lower() == "ember":
            bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba("#ffe48a")
            bsdf.inputs["Emission Color"].default_value = hex_to_linear_rgba("#ffae2b")
            bsdf.inputs["Emission Strength"].default_value = 5.5
        if not boss_mode and mat.name.lower() == "paper":
            # Give Xiao Deng's paper globe a gentle warm inner glow without blowing out shading
            bsdf.inputs["Emission Color"].default_value = hex_to_linear_rgba("#ffb84d")
            bsdf.inputs["Emission Strength"].default_value = 0.08


def set_ge_chan_expression(eye_name: str, mouth_name: str) -> None:
    """Update face_eyes_mat and face_mouth_mat Mapping Location for Ge-chan's face atlas."""
    for mat_name, cell_name in (("face_eyes_mat", eye_name), ("face_mouth_mat", mouth_name)):
        mat = bpy.data.materials.get(mat_name)
        if mat is None or not mat.use_nodes:
            raise RuntimeError(f"Material not found: {mat_name}")
        u, v = GE_CHAN_ATLAS_UV[cell_name]
        mapping = None
        for node in mat.node_tree.nodes:
            if node.type == "MAPPING":
                mapping = node
                break
        if mapping is None:
            # Find TexImage and insert Mapping node
            tex_img = next((n for n in mat.node_tree.nodes if n.type == "TEX_IMAGE"), None)
            if tex_img is None:
                raise RuntimeError(f"No TEX_IMAGE node on {mat_name}")
            tc = mat.node_tree.nodes.new("ShaderNodeTexCoord")
            mapping = mat.node_tree.nodes.new("ShaderNodeMapping")
            mat.node_tree.links.new(tc.outputs["UV"], mapping.inputs["Vector"])
            mat.node_tree.links.new(mapping.outputs["Vector"], tex_img.inputs["Vector"])
        # Note: Blender glTF importer creates Mapping with Location=(u, v, 0), Scale=(0.25, 0.25, 1)
        mapping.inputs["Location"].default_value = (u, v, 0.0)
        mapping.inputs["Scale"].default_value = (0.25, 0.25, 1.0)


def apply_pose(clip_name: str | None, frame_num: int = 0) -> None:
    """Set armature to a named imported NLA clip at frame_num, or clear to rest pose."""
    arm_objs = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    if not arm_objs:
        return
    arm = arm_objs[0]
    if arm.animation_data is None:
        return
    # Mute all NLA tracks first so only the requested clip drives the pose
    for track in arm.animation_data.nla_tracks:
        track.mute = True
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)

    if clip_name is not None:
        matched_act = None
        for act in bpy.data.actions:
            if act.name == clip_name or act.name.startswith(clip_name + "."):
                matched_act = act
                break
        if matched_act is None:
            # Also check NLA track names
            for track in arm.animation_data.nla_tracks:
                if track.name == clip_name and track.strips:
                    matched_act = track.strips[0].action
                    break
        if matched_act is None:
            raise RuntimeError(f"Clip {clip_name!r} not found. Available: {[a.name for a in bpy.data.actions]}")
        arm.animation_data.action = matched_act
        if hasattr(matched_act, "slots") and len(matched_act.slots) > 0:
            arm.animation_data.action_slot = matched_act.slots[0]
        bpy.context.scene.frame_set(frame_num)
    else:
        bpy.context.scene.frame_set(0)
    bpy.context.view_layer.update()


def evaluated_world_points(mesh_objs: list[bpy.types.Object]) -> list[Vector]:
    """Collect all evaluated world-space vertex positions across visible mesh objects."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    pts = []
    for obj in mesh_objs:
        if obj.type != "MESH" or obj.hide_render:
            continue
        eval_obj = obj.evaluated_get(depsgraph)
        me = eval_obj.to_mesh()
        mat_w = eval_obj.matrix_world
        for v in me.vertices:
            pts.append(mat_w @ v.co)
        eval_obj.to_mesh_clear()
    return pts


def frame_and_render(
    out_png: str,
    res_x: int,
    res_y: int,
    mesh_objs: list[bpy.types.Object],
    azim_deg: float,
    elev_deg: float,
    mode: str,
    lens: float = 58.0,
    bottom_margin: float = 0.012,
    top_margin: float = 0.05,
    side_margin: float = 0.06,
    bust_z_min: float | None = None,
    bust_z_max: float | None = None,
) -> None:
    """Compute exact camera distance & target so framing hits design spec with zero clipping."""
    scene = bpy.context.scene
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100

    pts = evaluated_world_points(mesh_objs)
    if bust_z_min is not None or bust_z_max is not None:
        z_lo = bust_z_min if bust_z_min is not None else -1e9
        z_hi = bust_z_max if bust_z_max is not None else 1e9
        crop_pts = [p for p in pts if z_lo <= p.z <= z_hi]
        if crop_pts:
            pts = crop_pts

    az = math.radians(azim_deg)
    el = math.radians(elev_deg)
    # Camera looks along -view_dir toward target; view_dir points from target to camera
    view_dir = Vector((
        math.cos(el) * math.sin(az),
        -math.cos(el) * math.cos(az),
        math.sin(el),
    )).normalized()
    world_up = Vector((0.0, 0.0, 1.0))
    cam_right = world_up.cross(view_dir).normalized()
    cam_up = view_dir.cross(cam_right).normalized()

    # Project vertices onto camera plane coordinates (u=right, v=up, d=along view_dir toward cam)
    us = [p.dot(cam_right) for p in pts]
    vs = [p.dot(cam_up) for p in pts]
    ds = [p.dot(view_dir) for p in pts]

    u_min, u_max = min(us), max(us)
    v_min, v_max = min(vs), max(vs)
    d_max = max(ds)

    sensor_w = 36.0
    # Blender auto-fits sensor to the larger dimension (`sensor_fit = 'AUTO'`)
    aspect = res_x / res_y
    if aspect >= 1.0:
        fov_x = 2.0 * math.atan((sensor_w * 0.5) / lens)
        tan_hx = math.tan(fov_x * 0.5)
        tan_hy = tan_hx / aspect
    else:
        fov_y = 2.0 * math.atan((sensor_w * 0.5) / lens)
        tan_hy = math.tan(fov_y * 0.5)
        tan_hx = tan_hy * aspect

    # Target projected extents in NDC [-1, +1]
    if mode == "full":
        # Feet / tassel rest cleanly right on bottom edge
        ndc_v_bot = -1.0 + 2.0 * bottom_margin
        ndc_v_top = 1.0 - 2.0 * top_margin
    elif mode == "bust":
        # Top of head has modest headroom; bottom crops cleanly across shoulders/chest
        ndc_v_bot = -1.02  # let shoulders bleed cleanly off bottom edge
        ndc_v_top = 1.0 - 2.0 * top_margin
    else:  # centered (boss)
        ndc_v_bot = -1.0 + 2.0 * bottom_margin
        ndc_v_top = 1.0 - 2.0 * top_margin

    ndc_u_span = 2.0 * (1.0 - 2.0 * side_margin)
    ndc_v_span = ndc_v_top - ndc_v_bot

    u_span = u_max - u_min
    v_span = v_max - v_min
    u_mid = 0.5 * (u_min + u_max)

    # Required camera distance from plane of points (conservative using frontmost depth)
    # Solve perspective accurately via 3 iterations
    dist = max(
        (u_span / (ndc_u_span * tan_hx)),
        (v_span / (ndc_v_span * tan_hy)),
    ) + (d_max - (sum(ds) / len(ds)))

    # Choose v_center so v_min sits at ndc_v_bot when height-constrained, or centered when width-constrained
    for _ in range(6):
        # Compute required target v_center so bottom vertex lands at ndc_v_bot (full/bust) or centered
        if mode in ("full", "bust"):
            # For full shots: bottom vertex -> ndc_v_bot; compute actual top NDC
            # Find exact worst-case (v_center, dist) such that all vertices stay inside bounds
            # and lowest vertex sits exactly at ndc_v_bot
            # Start from height-driven center
            v_center = v_min - ndc_v_bot * (dist * tan_hy)
            # Check actual projected NDC of all points
            target_cand = cam_right * u_mid + cam_up * v_center + view_dir * (sum(ds) / len(ds))
            cam_loc = target_cand + view_dir * dist

            proj_u = []
            proj_v = []
            for p in pts:
                rel = p - cam_loc
                z_cam = -(rel.dot(view_dir))
                if z_cam <= 0.05:
                    z_cam = 0.05
                proj_u.append((rel.dot(cam_right)) / (z_cam * tan_hx))
                proj_v.append((rel.dot(cam_up)) / (z_cam * tan_hy))

            cur_u_min, cur_u_max = min(proj_u), max(proj_u)
            cur_v_min, cur_v_max = min(proj_v), max(proj_v)

            # Shift u_mid to center horizontally
            u_err = 0.5 * (cur_u_min + cur_u_max)
            u_mid += u_err * dist * tan_hx * 0.85

            # Adjust dist if too wide or too tall
            u_ratio = (cur_u_max - cur_u_min) / ndc_u_span
            v_ratio = (cur_v_max - cur_v_min) / ndc_v_span
            scale = max(u_ratio, v_ratio)
            if mode == "bust":
                # For bust, fit strictly to vertical crop (allow slight horizontal room, never clip head)
                scale = max(u_ratio, v_ratio)
            dist *= (0.25 + 0.75 * scale)
        else:
            v_center = 0.5 * (v_min + v_max)
            target_cand = cam_right * u_mid + cam_up * v_center + view_dir * (sum(ds) / len(ds))
            cam_loc = target_cand + view_dir * dist
            proj_u = []
            proj_v = []
            for p in pts:
                rel = p - cam_loc
                z_cam = max(0.05, -(rel.dot(view_dir)))
                proj_u.append((rel.dot(cam_right)) / (z_cam * tan_hx))
                proj_v.append((rel.dot(cam_up)) / (z_cam * tan_hy))
            cur_u_min, cur_u_max = min(proj_u), max(proj_u)
            cur_v_min, cur_v_max = min(proj_v), max(proj_v)
            u_mid += 0.5 * (cur_u_min + cur_u_max) * dist * tan_hx * 0.85
            v_center_shift = 0.5 * (cur_v_min + cur_v_max) * dist * tan_hy * 0.85
            v_min += v_center_shift
            v_max += v_center_shift
            scale = max((cur_u_max - cur_u_min) / ndc_u_span, (cur_v_max - cur_v_min) / ndc_v_span)
            dist *= (0.25 + 0.75 * scale)

    # Final fine vertical snap:
    # - full: feet/tassel sit EXACTLY at ndc_v_bot
    # - bust: crown/ears/ring sit cleanly at ndc_v_top so face centers inside top 60%
    d_mean = sum(ds) / len(ds)
    if mode == "full":
        v_center = v_min - ndc_v_bot * (dist * tan_hy)
        for _ in range(4):
            target = cam_right * u_mid + cam_up * v_center + view_dir * d_mean
            cam_loc = target + view_dir * dist
            min_pv = min((p - cam_loc).dot(cam_up) / (max(0.05, -(p - cam_loc).dot(view_dir)) * tan_hy) for p in pts)
            v_center += (min_pv - ndc_v_bot) * dist * tan_hy * 0.9
    elif mode == "bust":
        v_center = v_max - ndc_v_top * (dist * tan_hy)
        for _ in range(4):
            target = cam_right * u_mid + cam_up * v_center + view_dir * d_mean
            cam_loc = target + view_dir * dist
            max_pv = max((p - cam_loc).dot(cam_up) / (max(0.05, -(p - cam_loc).dot(view_dir)) * tan_hy) for p in pts)
            v_center += (max_pv - ndc_v_top) * dist * tan_hy * 0.9
    else:
        v_center = 0.5 * (v_min + v_max)
        target = cam_right * u_mid + cam_up * v_center + view_dir * d_mean
        cam_loc = target + view_dir * dist

    target = cam_right * u_mid + cam_up * v_center + view_dir * d_mean
    cam_loc = target + view_dir * dist

    cam_data = bpy.data.cameras.new("CastCam")
    cam_data.lens = lens
    cam_data.sensor_width = sensor_w
    cam_data.clip_start = 0.02
    cam_data.clip_end = 100.0
    cam = bpy.data.objects.new("CastCam", cam_data)
    link_obj(cam)
    cam.location = cam_loc
    cam.rotation_euler = (target - cam_loc).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    os.makedirs(os.path.dirname(out_png), exist_ok=True)
    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)

    bpy.data.objects.remove(cam, do_unlink=True)
    bpy.data.cameras.remove(cam_data)


def render_ge_chan() -> None:
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(os.path.join(MODELS_DIR, "ge-chan.glb")))
    base_meshes = get_visible_scene_meshes()
    outlines = add_inverted_hull_outlines(base_meshes, thickness=0.0044, outline_hex="#1f2a44")
    all_meshes = base_meshes + outlines
    setup_toon_studio(boss_mode=False)
    lift_materials_for_toon(boss_mode=False)

    # 1. Rest full (606x1040)
    apply_pose(None, 0)
    set_ge_chan_expression("eye-neutral", "mouth-smile")
    frame_and_render(
        os.path.join(RAW_OUT_DIR, "ge-chan-full.png"),
        606, 1040, all_meshes,
        azim_deg=22.0, elev_deg=7.0, mode="full",
        bottom_margin=0.005, top_margin=0.035, side_margin=0.045,
    )

    # 2. Rest bust (606x636): shoulders + full head + ears, face centered in top 60%
    frame_and_render(
        os.path.join(RAW_OUT_DIR, "ge-chan-bust.png"),
        606, 636, all_meshes,
        azim_deg=20.0, elev_deg=5.0, mode="bust",
        top_margin=0.035, side_margin=0.045,
        bust_z_min=0.40, bust_z_max=1.18,
    )

    # 3. Cheer mood full (606x1040): cheer pose frame 13 + eye-happy + mouth-open
    apply_pose("cheer", 13)
    set_ge_chan_expression("eye-happy", "mouth-open")
    frame_and_render(
        os.path.join(RAW_OUT_DIR, "ge-chan-full-cheer.png"),
        606, 1040, all_meshes,
        azim_deg=22.0, elev_deg=7.0, mode="full",
        bottom_margin=0.010, top_margin=0.035, side_margin=0.045,
    )

    # 4. Worried mood full (606x1040): worried pose frame 18 + eye-worried + mouth-worried
    apply_pose("worried", 18)
    set_ge_chan_expression("eye-worried", "mouth-worried")
    frame_and_render(
        os.path.join(RAW_OUT_DIR, "ge-chan-full-worried.png"),
        606, 1040, all_meshes,
        azim_deg=22.0, elev_deg=7.0, mode="full",
        bottom_margin=0.005, top_margin=0.045, side_margin=0.045,
    )


def render_a_zhu() -> None:
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(os.path.join(MODELS_DIR, "a-zhu.glb")))
    base_meshes = get_visible_scene_meshes()
    outlines = add_inverted_hull_outlines(base_meshes, thickness=0.0034, outline_hex="#1f2a44")
    all_meshes = base_meshes + outlines
    setup_toon_studio(boss_mode=False)
    lift_materials_for_toon(boss_mode=False)
    apply_pose(None, 0)

    # Negative azimuth (-22 deg) showcases her right hand holding the bamboo flute & red tassel!
    frame_and_render(
        os.path.join(RAW_OUT_DIR, "a-zhu-full.png"),
        560, 1040, all_meshes,
        azim_deg=-22.0, elev_deg=7.0, mode="full",
        bottom_margin=0.005, top_margin=0.035, side_margin=0.04,
    )

    # Bust (560x588): top bun (~1.11) down to shoulders/collar (~0.44), face centered in top 60%
    frame_and_render(
        os.path.join(RAW_OUT_DIR, "a-zhu-bust.png"),
        560, 588, all_meshes,
        azim_deg=-20.0, elev_deg=5.0, mode="bust",
        top_margin=0.04, side_margin=0.045,
        bust_z_min=0.44, bust_z_max=1.15,
    )


def render_xiao_deng() -> None:
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(os.path.join(MODELS_DIR, "xiao-deng.glb")))
    base_meshes = get_visible_scene_meshes()
    outlines = add_inverted_hull_outlines(base_meshes, thickness=0.0050, outline_hex="#1f2a44")
    all_meshes = base_meshes + outlines
    setup_toon_studio(boss_mode=False)
    lift_materials_for_toon(boss_mode=False)

    # Full (720x768): tassel bottom cleanly on bottom edge
    frame_and_render(
        os.path.join(RAW_OUT_DIR, "xiao-deng-full.png"),
        720, 768, all_meshes,
        azim_deg=22.0, elev_deg=8.0, mode="full",
        bottom_margin=0.005, top_margin=0.035, side_margin=0.05,
    )

    # Bust (720x756): snap top ring to top_margin=0.04 so face sits squarely in top 60%
    frame_and_render(
        os.path.join(RAW_OUT_DIR, "xiao-deng-bust.png"),
        720, 756, all_meshes,
        azim_deg=20.0, elev_deg=5.0, mode="bust",
        top_margin=0.04, side_margin=0.04,
        bust_z_min=0.14, bust_z_max=0.78,
    )


# The shadow duel's palette (Neon's design notes): ink-violet, amethyst metal, a lavender glow.
SHADOW_MATERIALS = {
    "boss_cinnabar": "#1e1c36",
    "boss_gold": "#5b4a8a",
    "boss_gold_deep": "#463a6e",
    "boss_lacquer": "#2b2446",
    "boss_lacquer_red": "#2b2446",
    "boss_roof_slate": "#171528",
    "boss_talisman_paper": "#4a4270",
    "boss_talisman_seal": "#8f72d4",
    "boss_brow_dark": "#0e0c1a",
}


def set_principled(mat_name: str, base: str | None = None, emission: str | None = None, strength: float | None = None) -> None:
    mat = bpy.data.materials.get(mat_name)
    if mat is None or not mat.use_nodes:
        return
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        return
    if base:
        bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(base)
    if emission:
        bsdf.inputs["Emission Color"].default_value = hex_to_linear_rgba(emission)
    if strength is not None:
        bsdf.inputs["Emission Strength"].default_value = strength


def render_boss_hsk1(variant: str) -> None:
    """The Gate Lantern: `active` (fierce), `defeated` (redeemed) or `shadow` (the shadow duel)."""
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(os.path.join(MODELS_DIR, "boss-hsk1.glb")))
    hidden = "face_fierce" if variant == "defeated" else "face_friendly"
    for obj in bpy.data.objects:
        if obj.name == hidden:
            obj.hide_render = True
    if variant == "defeated":
        # Redeemed: the rope arms lowered in welcome (before the outlines copy them).
        for name, sign in (("rope_l", 1.0), ("rope_r", -1.0)):
            rope = bpy.data.objects.get(name)
            if rope is not None:
                rope.rotation_mode = "XYZ"
                rope.rotation_euler.y += sign * 0.38
        bpy.context.view_layer.update()
    base_meshes = [m for m in get_visible_scene_meshes() if not m.hide_render]
    rim_hex = "#120f22" if variant == "shadow" else "#3a1618"
    outlines = add_inverted_hull_outlines(base_meshes, thickness=0.004, outline_hex=rim_hex)
    all_meshes = base_meshes + outlines
    setup_toon_studio(boss_mode=True)
    lift_materials_for_toon(boss_mode=True)

    glow_color = (1.0, 0.66, 0.18)
    glow_energy = 16.0
    if variant == "active":
        set_principled("ember_core", base="#ffe48a", emission="#ffae2b", strength=5.0)
    elif variant == "defeated":
        # Redeemed: a calm honey glow.
        set_principled("ember_core", base="#ffe1a0", emission="#ffc25e", strength=2.6)
        glow_energy = 9.0
    else:
        for mat_name, hex_color in SHADOW_MATERIALS.items():
            set_principled(mat_name, base=hex_color)
        set_principled("ember", base="#dcc4ff", emission="#9f7aea", strength=3.6)
        set_principled("ember_core", base="#dcc4ff", emission="#9f7aea", strength=3.2)
        glow_color = (0.62, 0.48, 0.92)
        # A lavender rim, so the shadow never sinks into the dusk street.
        for light_name in ("WarmRim", "WarmRimL"):
            light = bpy.data.lights.get(light_name)
            if light is not None:
                light.color = (0.56, 0.45, 0.83)
                light.energy *= 1.6

    # A soft glow light just in front of the face.
    ember_light_data = bpy.data.lights.new("EmberGlowLight", type="POINT")
    ember_light_data.energy = glow_energy
    ember_light_data.color = glow_color
    ember_light_data.shadow_soft_size = 0.25
    ember_light = bpy.data.objects.new("EmberGlowLight", ember_light_data)
    ember_light.location = (0.0, -0.58, 0.72)
    link_obj(ember_light)

    out_name = "boss-hsk1" if variant == "active" else f"boss-hsk1-{variant}"
    frame_and_render(
        os.path.join(RAW_OUT_DIR, f"{out_name}.png"),
        640, 640, all_meshes,
        azim_deg=24.0, elev_deg=8.0, mode="centered",
        bottom_margin=0.045, top_margin=0.045, side_margin=0.05,
    )


def main() -> None:
    os.makedirs(RAW_OUT_DIR, exist_ok=True)
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if "ge-chan" in args:
        render_ge_chan()
        print(f"Rendered raw PNG stills to {RAW_OUT_DIR}")
        return
    if "boss" not in args:
        render_ge_chan()
        render_a_zhu()
        render_xiao_deng()
    for variant in ("active", "defeated", "shadow"):
        render_boss_hsk1(variant)
    print(f"Rendered raw PNG stills to {RAW_OUT_DIR}")


if __name__ == "__main__":
    main()
