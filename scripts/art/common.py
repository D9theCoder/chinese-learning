"""Shared Blender 5.2.5 LTS helpers for Express living-worlds 3D assets.

All scripts run headless:
    ~/opt/blender-5.2.5-linux-x64/blender -b --python scripts/art/<script>.py
"""

import json
import math
import os
import struct
import numpy as np
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree


def clear_scene() -> None:
    """Reset the Blender scene to a clean empty state."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb_channel_to_linear(c: float) -> float:
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_to_linear_rgba(hex_color: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    h = hex_color.lstrip("#")
    r = srgb_channel_to_linear(int(h[0:2], 16) / 255.0)
    g = srgb_channel_to_linear(int(h[2:4], 16) / 255.0)
    b = srgb_channel_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b, alpha)


def make_material(
    name: str,
    hex_color: str,
    roughness: float = 0.72,
    metallic: float = 0.0,
    specular: float = 0.35,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    """Create a glTF-safe Principled BSDF material (explicitly metallic=0 by default)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(hex_color)
    bsdf.inputs["Metallic"].default_value = float(metallic)
    bsdf.inputs["Roughness"].default_value = float(roughness)
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = float(specular)
    if emission_hex and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_to_linear_rgba(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = float(emission_strength)
    return mat


def make_decal_material(
    name: str,
    image_path: str,
    uv_offset: tuple[float, float] = (0.0, 0.0),
    uv_scale: tuple[float, float] = (1.0, 1.0),
    roughness: float = 0.6,
) -> bpy.types.Material:
    """Create an alpha-blended textured decal material with optional atlas UV transform.

    Note: uv_offset=(u, v) and uv_scale=(w, h) use Blender's bottom-left UV origin
    (matching THREE.TextureLoader flipY=true). The glTF exporter emits KHR_texture_transform
    while leaving mesh TEXCOORD_0 cleanly in [0, 1].
    """
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    if hasattr(mat, "blend_method"):
        mat.blend_method = "BLEND"
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = "BLENDED"

    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = float(roughness)
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.15

    tex_coord = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Location"].default_value = (uv_offset[0], uv_offset[1], 0.0)
    mapping.inputs["Scale"].default_value = (uv_scale[0], uv_scale[1], 1.0)

    tex_img = nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(os.path.abspath(image_path), check_existing=True)
    img.pack()
    tex_img.image = img
    tex_img.extension = "CLIP"

    links.new(tex_coord.outputs["UV"], mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"], tex_img.inputs["Vector"])
    links.new(tex_img.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(tex_img.outputs["Alpha"], bsdf.inputs["Alpha"])
    return mat


def assign_material(obj: bpy.types.Object, mat: bpy.types.Material) -> None:
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def set_smooth(obj: bpy.types.Object, smooth: bool = True) -> None:
    if obj.type != "MESH":
        return
    mesh = obj.data
    vals = [smooth] * len(mesh.polygons)
    if vals:
        mesh.polygons.foreach_set("use_smooth", vals)
    mesh.update()


def link_obj(obj: bpy.types.Object) -> bpy.types.Object:
    if obj.name not in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.link(obj)
    return obj


def make_bmesh_object(name: str, bm: bmesh.types.BMesh, mat: bpy.types.Material | None = None, smooth: bool = True) -> bpy.types.Object:
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj)
    if mat is not None:
        assign_material(obj, mat)
    set_smooth(obj, smooth)
    return obj


def make_ellipsoid(
    name: str,
    radii: tuple[float, float, float],
    location: tuple[float, float, float] = (0.0, 0.0, 0.0),
    rotation: tuple[float, float, float] = (0.0, 0.0, 0.0),
    segments: int = 24,
    rings: int = 16,
    mat: bpy.types.Material | None = None,
    smooth: bool = True,
) -> bpy.types.Object:
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=1.0)
    rx, ry, rz = radii
    rot_m = Euler(rotation, "XYZ").to_matrix().to_4x4()
    loc_v = Vector(location)
    for v in bm.verts:
        p = Vector((v.co.x * rx, v.co.y * ry, v.co.z * rz))
        v.co = (rot_m @ p) + loc_v
    return make_bmesh_object(name, bm, mat=mat, smooth=smooth)


def make_lathe(
    name: str,
    profile_rz: list[tuple[float, float]],
    segments: int = 24,
    center: tuple[float, float, float] = (0.0, 0.0, 0.0),
    scale_xy: tuple[float, float] = (1.0, 1.0),
    mat: bpy.types.Material | None = None,
    smooth: bool = True,
    cap_bottom: bool = True,
    cap_top: bool = True,
    pleat_count: int = 0,
    pleat_depth: float = 0.0,
) -> bpy.types.Object:
    """Create a revolved mesh from [(radius, z), ...] ordered bottom to top."""
    bm = bmesh.new()
    cx, cy, cz = center
    sx, sy = scale_xy
    rings: list[list[bmesh.types.BMVert]] = []

    for r_idx, (rad, z) in enumerate(profile_rz):
        if rad <= 1e-6:
            v = bm.verts.new((cx, cy, cz + z))
            rings.append([v])
            continue
        ring = []
        # Taper pleats from 0 at waist (top) to full depth at bottom hem
        pleat_weight = 1.0 - (r_idx / max(1, len(profile_rz) - 1)) if pleat_count > 0 else 0.0
        for s in range(segments):
            ang = 2.0 * math.pi * s / segments
            r_eff = rad
            if pleat_count > 0 and pleat_depth > 0.0:
                r_eff += pleat_depth * pleat_weight * math.cos(pleat_count * ang)
            x = cx + r_eff * sx * math.cos(ang)
            y = cy + r_eff * sy * math.sin(ang)
            ring.append(bm.verts.new((x, y, cz + z)))
        rings.append(ring)

    for i in range(len(rings) - 1):
        r0 = rings[i]
        r1 = rings[i + 1]
        if len(r0) == 1 and len(r1) > 1:
            pole = r0[0]
            for s in range(segments):
                bm.faces.new((pole, r1[(s + 1) % segments], r1[s]))
        elif len(r0) > 1 and len(r1) == 1:
            pole = r1[0]
            for s in range(segments):
                bm.faces.new((r0[s], r0[(s + 1) % segments], pole))
        elif len(r0) > 1 and len(r1) > 1:
            for s in range(segments):
                s_next = (s + 1) % segments
                bm.faces.new((r0[s], r0[s_next], r1[s_next], r1[s]))

    if cap_bottom and len(rings[0]) > 2:
        bm.faces.new(list(reversed(rings[0])))
    if cap_top and len(rings[-1]) > 2:
        bm.faces.new(rings[-1])

    return make_bmesh_object(name, bm, mat=mat, smooth=smooth)


def make_swept_clump(
    name: str,
    samples: list[tuple[float, float, float, float, float]],
    ring_segments: int = 10,
    mat: bpy.types.Material | None = None,
    smooth: bool = True,
    cap_start: bool = True,
    cap_end: bool = True,
) -> bpy.types.Object:
    """Loft a smooth elliptical/round tube along [(x, y, z, rx, ry), ...].

    Ideal for swept anime hair strands, leaf ears, horns, ribbons, and braided cords.
    Uses parallel transport frames so cross-sections never twist unexpectedly.
    """
    bm = bmesh.new()
    pts = [Vector((s[0], s[1], s[2])) for s in samples]
    radii = [(s[3], s[4]) for s in samples]
    n = len(pts)
    assert n >= 2

    tangents = []
    for i in range(n):
        if i == 0:
            t = pts[1] - pts[0]
        elif i == n - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        if t.length < 1e-8:
            t = Vector((0.0, 0.0, -1.0))
        else:
            t.normalize()
        tangents.append(t)

    # Initial normal perpendicular to tangents[0]
    ref = Vector((0.0, 1.0, 0.0)) if abs(tangents[0].y) < 0.9 else Vector((1.0, 0.0, 0.0))
    normal = tangents[0].cross(ref).normalized()
    binormal = tangents[0].cross(normal).normalized()

    rings: list[list[bmesh.types.BMVert]] = []
    for i in range(n):
        if i > 0:
            rot_q = tangents[i - 1].rotation_difference(tangents[i])
            normal = (rot_q @ normal).normalized()
            binormal = tangents[i].cross(normal).normalized()
        rx, ry = radii[i]
        if rx <= 1e-6 and ry <= 1e-6:
            rings.append([bm.verts.new(pts[i])])
            continue
        ring = []
        for s in range(ring_segments):
            ang = 2.0 * math.pi * s / ring_segments
            offset = normal * (rx * math.cos(ang)) + binormal * (ry * math.sin(ang))
            ring.append(bm.verts.new(pts[i] + offset))
        rings.append(ring)

    for i in range(n - 1):
        r0 = rings[i]
        r1 = rings[i + 1]
        if len(r0) == 1 and len(r1) > 1:
            for s in range(ring_segments):
                bm.faces.new((r0[0], r1[(s + 1) % ring_segments], r1[s]))
        elif len(r0) > 1 and len(r1) == 1:
            for s in range(ring_segments):
                bm.faces.new((r0[s], r0[(s + 1) % ring_segments], r1[0]))
        elif len(r0) > 1 and len(r1) > 1:
            for s in range(ring_segments):
                sn = (s + 1) % ring_segments
                bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    if cap_start and len(rings[0]) > 2:
        bm.faces.new(list(reversed(rings[0])))
    if cap_end and len(rings[-1]) > 2:
        bm.faces.new(rings[-1])

    return make_bmesh_object(name, bm, mat=mat, smooth=smooth)


def catmull_rom_samples(
    ctrl: list[tuple[float, float, float, float, float]],
    subdivisions: int = 4,
) -> list[tuple[float, float, float, float, float]]:
    """Interpolate a smooth Catmull-Rom spline through 5D (x, y, z, rx, ry) control points."""
    if len(ctrl) < 2:
        return ctrl
    padded = [ctrl[0]] + ctrl + [ctrl[-1]]
    out = []
    for i in range(1, len(padded) - 2):
        p0, p1, p2, p3 = padded[i - 1], padded[i], padded[i + 1], padded[i + 2]
        steps = subdivisions
        for step in range(steps):
            t = step / steps
            t2 = t * t
            t3 = t2 * t
            row = []
            for k in range(5):
                val = 0.5 * (
                    (2.0 * p1[k])
                    + (-p0[k] + p2[k]) * t
                    + (2.0 * p0[k] - 5.0 * p1[k] + 4.0 * p2[k] - p3[k]) * t2
                    + (-p0[k] + 3.0 * p1[k] - 3.0 * p2[k] + p3[k]) * t3
                )
                row.append(max(0.0, val) if k >= 3 else val)
            out.append(tuple(row))
    out.append(ctrl[-1])
    return out


def make_curved_face_decal(
    name: str,
    head_center: tuple[float, float, float],
    head_radii: tuple[float, float, float],
    width_angle: float,
    height_angle: float,
    center_elev_angle: float,
    offset_out: float = 0.005,
    seg_x: int = 12,
    seg_y: int = 6,
    mat: bpy.types.Material | None = None,
) -> bpy.types.Object:
    """Create a thin curved UV-mapped decal conforming to the -Y front of an ellipsoid head.

    Mesh UVs span strictly [0, 1] x [0, 1] (u=0 viewer left / -X, v=0 bottom).
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    cx, cy, cz = head_center
    rx, ry, rz = head_radii
    rx += offset_out
    ry += offset_out
    rz += offset_out

    grid: list[list[bmesh.types.BMVert]] = []
    for iy in range(seg_y + 1):
        v_coord = iy / seg_y
        elev = center_elev_angle + (v_coord - 0.5) * height_angle
        cos_e = math.cos(elev)
        sin_e = math.sin(elev)
        row = []
        for ix in range(seg_x + 1):
            u_coord = ix / seg_x
            azim = (u_coord - 0.5) * width_angle  # -X (viewer left) to +X (viewer right)
            x = cx + rx * cos_e * math.sin(azim)
            y = cy - ry * cos_e * math.cos(azim)  # front is -Y in Blender
            z = cz + rz * sin_e
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)

    for iy in range(seg_y):
        for ix in range(seg_x):
            v00 = grid[iy][ix]
            v10 = grid[iy][ix + 1]
            v11 = grid[iy + 1][ix + 1]
            v01 = grid[iy + 1][ix]
            face = bm.faces.new((v00, v10, v11, v01))
            uvs = [
                (ix / seg_x, iy / seg_y),
                ((ix + 1) / seg_x, iy / seg_y),
                ((ix + 1) / seg_x, (iy + 1) / seg_y),
                (ix / seg_x, (iy + 1) / seg_y),
            ]
            for loop, uv in zip(face.loops, uvs):
                loop[uv_layer].uv = uv

    obj = make_bmesh_object(name, bm, mat=mat, smooth=True)
    # Ensure face normals point outward (-Y)
    bm2 = bmesh.new()
    bm2.from_mesh(obj.data)
    for f in bm2.faces:
        if f.normal.y > 0:
            f.normal_flip()
    bm2.to_mesh(obj.data)
    bm2.free()
    obj.data.update()
    return obj


def join_objects(objs: list[bpy.types.Object], name: str) -> bpy.types.Object:
    """Join a list of mesh objects into one named mesh object."""
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    joined = bpy.context.active_object
    joined.name = name
    joined.data.name = name
    return joined


def count_triangles(objs: list[bpy.types.Object] | None = None) -> int:
    depsgraph = bpy.context.evaluated_depsgraph_get()
    total = 0
    targets = objs if objs is not None else [o for o in bpy.data.objects if o.type == "MESH"]
    for obj in targets:
        if obj.type != "MESH":
            continue
        eval_obj = obj.evaluated_get(depsgraph)
        mesh = eval_obj.to_mesh()
        mesh.calc_loop_triangles()
        total += len(mesh.loop_triangles)
        eval_obj.to_mesh_clear()
    return total


def setup_studio(bg_hex: str = "#c8cbd0", dark_studio: bool = False) -> list[bpy.types.Object]:
    """Create a 3-point soft studio light rig and world background for EEVEE previews."""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 16
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = hex_to_linear_rgba(bg_hex)
    bg.inputs["Strength"].default_value = 0.45 if dark_studio else 0.72

    created = []
    # Key light (upper front-left)
    key_data = bpy.data.lights.new("KeyLight", type="AREA")
    key_data.energy = 85.0 if not dark_studio else 65.0
    key_data.size = 3.0
    key_data.color = (1.0, 0.97, 0.93)
    key = bpy.data.objects.new("KeyLight", key_data)
    key.location = (-2.2, -3.2, 3.0)
    key.rotation_euler = (math.radians(52), 0.0, math.radians(-34))
    link_obj(key)
    created.append(key)

    # Fill light (soft front-right)
    fill_data = bpy.data.lights.new("FillLight", type="AREA")
    fill_data.energy = 38.0 if not dark_studio else 22.0
    fill_data.size = 4.0
    fill_data.color = (0.90, 0.95, 1.0)
    fill = bpy.data.objects.new("FillLight", fill_data)
    fill.location = (2.8, -2.4, 1.6)
    fill.rotation_euler = (math.radians(72), 0.0, math.radians(48))
    link_obj(fill)
    created.append(fill)

    # Rim light (warm back-top separation)
    rim_data = bpy.data.lights.new("RimLight", type="AREA")
    rim_data.energy = 50.0 if not dark_studio else 55.0
    rim_data.size = 2.5
    rim_data.color = (1.0, 0.92, 0.80)
    rim = bpy.data.objects.new("RimLight", rim_data)
    rim.location = (1.5, 2.8, 2.5)
    rim.rotation_euler = (math.radians(125), 0.0, math.radians(150))
    link_obj(rim)
    created.append(rim)
    return created


def _aim_camera(cam: bpy.types.Object, loc: Vector, target: Vector) -> None:
    cam.location = loc
    direction = target - loc
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def render_turntable_previews(
    out_dir: str,
    target_center: tuple[float, float, float],
    distance: float,
    bg_hex: str = "#c8cbd0",
    dark_studio: bool = False,
    resolution: int = 768,
    extra_views: list[tuple[str, float, float]] | None = None,
) -> list[str]:
    """Render front, 3/4, side (and optional extra views) + a contact sheet PNG."""
    os.makedirs(out_dir, exist_ok=True)
    studio_objs = setup_studio(bg_hex=bg_hex, dark_studio=dark_studio)

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 55.0
    cam = bpy.data.objects.new("PreviewCam", cam_data)
    link_obj(cam)
    studio_objs.append(cam)

    scene = bpy.context.scene
    scene.camera = cam
    scene.render.resolution_x = resolution
    scene.render.resolution_y = resolution
    scene.render.resolution_percentage = 100

    center = Vector(target_center)
    # Angles: azimuth 0 = -Y (front), +deg rotates clockwise around Z to viewer's right (+X = right profile)
    views = [
        ("front", 0.0, 8.0),
        ("three_quarter", 36.0, 14.0),
        ("side", 90.0, 8.0),
    ]
    if extra_views:
        views.extend(extra_views)

    paths = []
    for name, azim_deg, elev_deg in views:
        az = math.radians(azim_deg)
        el = math.radians(elev_deg)
        offset = Vector((
            distance * math.cos(el) * math.sin(az),
            -distance * math.cos(el) * math.cos(az),
            distance * math.sin(el),
        ))
        _aim_camera(cam, center + offset, center)
        out_path = os.path.join(out_dir, f"{name}.png")
        scene.render.filepath = out_path
        bpy.ops.render.render(write_still=True)
        paths.append(out_path)

    # Remove studio lights/camera so they are never exported to GLB
    for obj in studio_objs:
        bpy.data.objects.remove(obj, do_unlink=True)

    return paths


def make_contact_sheet(image_paths: list[str], out_path: str, cols: int = 3) -> None:
    """Stitch preview PNGs into a single contact sheet using Blender's built-in image API or Pillow."""
    try:
        from PIL import Image
        imgs = [Image.open(p).convert("RGBA") for p in image_paths]
        w, h = imgs[0].size
        rows = math.ceil(len(imgs) / cols)
        sheet = Image.new("RGBA", (w * cols, h * rows), (32, 36, 48, 255))
        for idx, im in enumerate(imgs):
            sheet.paste(im, ((idx % cols) * w, (idx // cols) * h))
        sheet.save(out_path, "PNG")
        return
    except ImportError:
        pass

    # Fallback: use Blender's Image API if Pillow isn't installed in Blender's embedded Python
    loaded = [bpy.data.images.load(p) for p in image_paths]
    w, h = loaded[0].size[0], loaded[0].size[1]
    rows = math.ceil(len(loaded) / cols)
    sw, sh = w * cols, h * rows
    sheet_img = bpy.data.images.new("ContactSheet", width=sw, height=sh, alpha=True)
    # Build pixel buffer row by row (Blender images are bottom-to-top)
    buf = [0.15] * (sw * sh * 4)
    for idx, im in enumerate(loaded):
        col = idx % cols
        row = rows - 1 - (idx // cols)
        pix = list(im.pixels)
        for y in range(h):
            src_start = y * w * 4
            dst_start = ((row * h + y) * sw + col * w) * 4
            buf[dst_start : dst_start + w * 4] = pix[src_start : src_start + w * 4]
        bpy.data.images.remove(im)
    sheet_img.pixels.foreach_set(buf)
    sheet_img.filepath_raw = out_path
    sheet_img.file_format = "PNG"
    sheet_img.save()
    bpy.data.images.remove(sheet_img)


def _hemisphere(count: int) -> list[Vector]:
    """Evenly spread, cosine-weighted directions around +Z (a Fibonacci spiral)."""
    out = []
    for i in range(count):
        u = (i + 0.5) / count
        r = math.sqrt(u)
        ang = i * 2.399963229728653
        out.append(Vector((r * math.cos(ang), r * math.sin(ang), math.sqrt(1.0 - u))))
    return out


def bake_corner_shading(
    obj: bpy.types.Object,
    ground: bool = True,
    reach: float = 0.5,
    floor: float = 0.42,
    rise: float = 1.1,
    jitter: float = 0.09,
    samples: int = 28,
) -> None:
    """Paint soft shading into a mesh's face corners (exported as glTF COLOR_0).

    Three things multiply the material colour: ambient occlusion from the mesh
    itself (and the ground under it), a little less light near the ground, and a
    small tone of its own for every loose part (each tile, stone or plank).
    Occluded corners lean cool, as dusk shadows do. Lamp paper stays clean.
    """
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    bvh = BVHTree.FromBMesh(bm)
    # Loose parts, found by walking shared edges.
    part = [-1] * len(bm.verts)
    parts = 0
    for start in bm.verts:
        if part[start.index] >= 0:
            continue
        stack = [start]
        part[start.index] = parts
        while stack:
            vert = stack.pop()
            for edge in vert.link_edges:
                other = edge.other_vert(vert)
                if part[other.index] < 0:
                    part[other.index] = parts
                    stack.append(other)
        parts += 1
    bm.free()

    tones = [1.0 - jitter * (((i * 2654435761) % 997) / 996.0) for i in range(parts)]
    directions = _hemisphere(samples)
    corner_normals = mesh.corner_normals
    names = [m.name if m else "" for m in mesh.materials]
    existing = mesh.color_attributes.get("Color")
    if existing:
        mesh.color_attributes.remove(existing)
    colors = mesh.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="CORNER")
    seen: dict[tuple, float] = {}

    for polygon in mesh.polygons:
        lamp = any(word in names[polygon.material_index] for word in ("lantern_paper", "ember")) if names else False
        centre = Vector(polygon.center)
        for loop_index in polygon.loop_indices:
            vertex = mesh.loops[loop_index].vertex_index
            at = mesh.vertices[vertex].co
            normal = Vector(corner_normals[loop_index].vector)
            # Sampled a step in from the corner, so a wall's edge is not read as buried.
            point = at.lerp(centre, 0.2) + normal * 0.006
            key = (round(point.x, 3), round(point.y, 3), round(point.z, 3), round(normal.x, 2), round(normal.y, 2), round(normal.z, 2))
            openness = seen.get(key)
            if openness is None:
                turn = Vector((0.0, 0.0, 1.0)).rotation_difference(normal)
                blocked = 0.0
                for direction in directions:
                    ray = turn @ direction
                    hit = bvh.ray_cast(point, ray, reach)
                    distance = hit[3] if hit[0] is not None else None
                    if ground and ray.z < -1e-4:
                        to_ground = max(point.z, 0.0) / -ray.z
                        if to_ground < reach and (distance is None or to_ground < distance):
                            distance = to_ground
                    if distance is not None:
                        blocked += 1.0 - 0.55 * (distance / reach)
                openness = 1.0 - blocked / samples
                seen[key] = openness
            height = min(1.0, max(0.0, at.z / rise)) if ground else 1.0
            light = 1.0 if lamp else (floor + (1.0 - floor) * openness) * (0.84 + 0.16 * height) * tones[part[vertex]]
            cool = 0.0 if lamp else (1.0 - openness) * 0.22
            colors.data[loop_index].color = (light * (1.0 - cool), light * (1.0 - cool * 0.6), light, 1.0)

    mesh.color_attributes.active_color = colors
    mesh.color_attributes.render_color_index = mesh.color_attributes.find("Color")
    mesh.update()


def export_glb(filepath: str, export_animations: bool = False, selected_only: bool = False, vertex_colors: bool = False) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(filepath)), exist_ok=True)
    kwargs = dict(
        filepath=os.path.abspath(filepath),
        export_format="GLB",
        use_selection=selected_only,
        export_yup=True,
        export_apply=not export_animations,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_animations=export_animations,
    )
    if vertex_colors:
        kwargs["export_vertex_color"] = "ACTIVE"
    if export_animations:
        kwargs["export_animation_mode"] = "NLA_TRACKS"
        kwargs["export_bake_animation"] = True
        kwargs["export_anim_single_armature"] = True
    bpy.ops.export_scene.gltf(**kwargs)


def slim_glb(filepath: str) -> None:
    """Store a static GLB's normals and corner colours in one byte a channel.

    Normals become signed bytes (KHR_mesh_quantization, which three.js reads
    without a decoder) and colours unsigned bytes; positions stay floats, since
    the street's wind shaders measure them in metres. Cuts the file by about a third.
    """
    with open(filepath, "rb") as f:
        data = f.read()
    json_length = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20 : 20 + json_length])
    binary = data[28 + json_length :]
    assert not gltf.get("skins") and not gltf.get("animations") and not gltf.get("images"), "slim_glb is for static meshes"

    sizes = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
    widths = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
    primitives = [p for mesh in gltf["meshes"] for p in mesh["primitives"]]
    normals = {p["attributes"]["NORMAL"] for p in primitives if "NORMAL" in p["attributes"]}
    colours = {p["attributes"]["COLOR_0"] for p in primitives if "COLOR_0" in p["attributes"]}

    out = bytearray()
    views = []
    for index, accessor in enumerate(gltf["accessors"]):
        view = gltf["bufferViews"][accessor["bufferView"]]
        assert "byteStride" not in view
        start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        count, width = accessor["count"], widths[accessor["type"]]
        raw = binary[start : start + count * width * sizes[accessor["componentType"]]]
        stride = None
        if index in normals and accessor["componentType"] == 5126:
            values = np.frombuffer(raw, np.float32).reshape(count, 3)
            packed = np.zeros((count, 4), np.int8)
            packed[:, :3] = np.clip(np.round(values * 127.0), -127, 127)
            raw, stride = packed.tobytes(), 4
            accessor.update(componentType=5120, normalized=True)
        elif index in colours and accessor["componentType"] in (5123, 5126):
            kind = np.uint16 if accessor["componentType"] == 5123 else np.float32
            scale = 65535.0 if kind is np.uint16 else 1.0
            values = np.frombuffer(raw, kind).reshape(count, width).astype(np.float32) / scale
            packed = np.full((count, 4), 255, np.uint8)
            packed[:, :width] = np.clip(np.round(values * 255.0), 0, 255)
            raw, stride = packed.tobytes(), 4
            accessor.update(componentType=5121, type="VEC4", normalized=True)
        out.extend(b"\0" * (-len(out) % 4))
        entry = {"buffer": 0, "byteOffset": len(out), "byteLength": len(raw)}
        if stride:
            entry["byteStride"] = stride
        if "target" in view:
            entry["target"] = view["target"]
        out.extend(raw)
        accessor["bufferView"] = len(views)
        accessor.pop("byteOffset", None)
        views.append(entry)

    out.extend(b"\0" * (-len(out) % 4))
    gltf["bufferViews"] = views
    gltf["buffers"] = [{"byteLength": len(out)}]
    for key in ("extensionsUsed", "extensionsRequired"):
        gltf[key] = sorted(set(gltf.get(key, [])) | {"KHR_mesh_quantization"})
    text = json.dumps(gltf, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    with open(filepath, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(out)))
        f.write(struct.pack("<II", len(text), 0x4E4F534A))
        f.write(text)
        f.write(struct.pack("<II", len(out), 0x004E4942))
        f.write(out)


def inspect_glb(filepath: str) -> dict:
    """Parse a GLB's JSON chunk to report nodes, materials, triangles, and animation clips."""
    with open(filepath, "rb") as f:
        magic, version, total_len = struct.unpack("<III", f.read(12))
        assert magic == 0x46546C67, f"Not a GLB file: {filepath}"
        chunk_len, chunk_type = struct.unpack("<II", f.read(8))
        assert chunk_type == 0x4E4F534A
        gltf = json.loads(f.read(chunk_len).decode("utf-8"))

    accessors = gltf.get("accessors", [])
    tris = 0
    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            if "indices" in prim:
                tris += accessors[prim["indices"]]["count"] // 3
            elif "POSITION" in prim.get("attributes", {}):
                tris += accessors[prim["attributes"]["POSITION"]]["count"] // 3

    mats = []
    for m in gltf.get("materials", []):
        pbr = m.get("pbrMetallicRoughness", {})
        mats.append({
            "name": m.get("name"),
            "metallic": pbr.get("metallicFactor", 1.0),
            "roughness": pbr.get("roughnessFactor", 1.0),
            "alphaMode": m.get("alphaMode", "OPAQUE"),
        })

    anims = []
    for a in gltf.get("animations", []):
        max_t = 0.0
        for s in a.get("samplers", []):
            acc = accessors[s["input"]]
            if "max" in acc and acc["max"]:
                max_t = max(max_t, float(acc["max"][0]))
        anims.append({"name": a.get("name"), "duration": round(max_t, 3), "channels": len(a.get("channels", []))})

    nodes = [n.get("name") for n in gltf.get("nodes", [])]
    skins = [len(s.get("joints", [])) for s in gltf.get("skins", [])]
    summary = {
        "file": filepath,
        "bytes": os.path.getsize(filepath),
        "triangles": tris,
        "nodes": nodes,
        "materials": mats,
        "skins": skins,
        "animations": anims,
    }
    print("GLB_INSPECT:", json.dumps(summary, indent=2))
    return summary
