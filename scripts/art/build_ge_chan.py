"""Build Ge-chan (ge-chan.glb) procedurally in headless Blender 5.2.5 LTS.

Run:
    ~/opt/blender-5.2.5-linux-x64/blender -b --python scripts/art/build_ge_chan.py
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Euler, Matrix, Quaternion, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (
    catmull_rom_samples,
    clear_scene,
    count_triangles,
    export_glb,
    inspect_glb,
    join_objects,
    link_obj,
    make_bmesh_object,
    make_contact_sheet,
    make_curved_face_decal,
    make_decal_material,
    make_ellipsoid,
    make_lathe,
    make_material,
    make_swept_clump,
    render_turntable_previews,
)

ATLAS_PNG = "public/world/models/ge-chan-face-atlas.png"
OUT_GLB = "public/world/models/ge-chan.glb"
PREVIEW_DIR = "/home/kevin/coding/express-art-inbox/models/ge-chan"
FPS = 30

HEAD_CENTER = (0.0, 0.0, 0.785)
HEAD_RADII = (0.198, 0.184, 0.186)


def build_materials() -> dict[str, bpy.types.Material]:
    return {
        "skin": make_material("ge_skin", "#f6dac4", roughness=0.78),
        "blush": make_material("ge_blush", "#eba49c", roughness=0.86),
        "hair": make_material("ge_hair_mint", "#b6e2cb", roughness=0.72),
        "leaf": make_material("ge_leaf_green", "#5ca874", roughness=0.70),
        "leaf_vein": make_material("ge_leaf_vein", "#a9dcba", roughness=0.72),
        "navy": make_material("ge_jacket_navy", "#24314d", roughness=0.78),
        "gold": make_material("ge_gold_trim", "#dfb14c", roughness=0.60),
        "white": make_material("ge_skirt_white", "#f4f3ef", roughness=0.82),
        "grid_mint": make_material("ge_hem_mint", "#a8d4bc", roughness=0.82),
        "shoe": make_material("ge_shoe_green", "#3d8259", roughness=0.68),
        "sole": make_material("ge_shoe_sole", "#264e39", roughness=0.82),
        "red": make_material("ge_charm_red", "#c8423b", roughness=0.64),
        "brush_wood": make_material("ge_brush_wood", "#d4a84f", roughness=0.64),
        "bristle": make_material("ge_brush_white", "#f4f2ec", roughness=0.82),
        "face_eyes": make_decal_material(
            "face_eyes_mat", ATLAS_PNG, uv_offset=(0.0, 0.75), uv_scale=(0.25, 0.25), roughness=0.62
        ),
        "face_mouth": make_decal_material(
            "face_mouth_mat", ATLAS_PNG, uv_offset=(0.0, 0.25), uv_scale=(0.25, 0.25), roughness=0.62
        ),
    }


def build_body_parts(mats: dict[str, bpy.types.Material]) -> dict[str, list[bpy.types.Object]]:
    """Build all meshes grouped cleanly by anatomical limb/rigging region."""
    groups: dict[str, list[bpy.types.Object]] = {
        "torso": [],
        "skirt": [],
        "arm_l": [],
        "arm_r": [],
        "leg_l": [],
        "leg_r": [],
        "head": [],
        "ear_l": [],
        "ear_r": [],
        "hand_r": [],
    }

    # --- 1. Shoes & Legs (Z=0.00 to 0.27) ---
    for side, sx in (("l", 1.0), ("r", -1.0)):
        x = sx * 0.068
        shoe = make_ellipsoid(
            f"shoe_{side}",
            radii=(0.044, 0.062, 0.032),
            location=(x, -0.014, 0.030),
            segments=16,
            rings=10,
            mat=mats["shoe"],
        )
        for v in shoe.data.vertices:
            if v.co.z < 0.005:
                v.co.z = 0.0
        shoe.data.update()

        sole = make_lathe(
            f"sole_{side}",
            [(0.043, 0.0), (0.045, 0.011), (0.042, 0.014)],
            segments=16,
            center=(x, -0.014, 0.0),
            scale_xy=(1.0, 1.38),
            mat=mats["sole"],
        )
        strap = make_lathe(
            f"shoe_strap_{side}",
            [(0.036, 0.044), (0.039, 0.052), (0.036, 0.058)],
            segments=14,
            center=(x, -0.006, 0.0),
            scale_xy=(1.0, 1.15),
            mat=mats["shoe"],
        )
        leg = make_lathe(
            f"leg_{side}",
            [(0.032, 0.045), (0.037, 0.115), (0.044, 0.195), (0.048, 0.275)],
            segments=14,
            center=(x, 0.0, 0.0),
            mat=mats["skin"],
        )
        groups[f"leg_{side}"].extend([shoe, sole, strap, leg])

    # --- 2. White Pleated Skirt + Pale Mint Grid Hem + Red Lantern Charm ---
    skirt = make_lathe(
        "skirt",
        [(0.175, 0.228), (0.164, 0.265), (0.146, 0.325), (0.128, 0.385), (0.112, 0.435)],
        segments=32,
        scale_xy=(1.04, 0.90),
        mat=mats["white"],
        pleat_count=16,
        pleat_depth=0.010,
    )
    hem_band = make_lathe(
        "skirt_hem_mint",
        [(0.175, 0.242), (0.172, 0.258), (0.169, 0.266)],
        segments=32,
        scale_xy=(1.045, 0.905),
        mat=mats["grid_mint"],
        cap_bottom=False,
        cap_top=False,
        pleat_count=16,
        pleat_depth=0.010,
    )
    cord = make_swept_clump(
        "charm_cord",
        [
            (0.092, -0.088, 0.422, 0.0045, 0.0045),
            (0.104, -0.098, 0.390, 0.0045, 0.0045),
            (0.110, -0.104, 0.355, 0.0045, 0.0045),
        ],
        ring_segments=8,
        mat=mats["red"],
    )
    bm_c = bmesh.new()
    bmesh.ops.create_cube(bm_c, size=1.0)
    bmesh.ops.scale(bm_c, vec=(0.036, 0.018, 0.044), verts=bm_c.verts)
    bmesh.ops.bevel(bm_c, geom=list(bm_c.edges), offset=0.0045, segments=2, affect="EDGES")
    bmesh.ops.translate(bm_c, vec=(0.112, -0.106, 0.332), verts=bm_c.verts)
    charm_box = make_bmesh_object("charm_tablet", bm_c, mat=mats["red"], smooth=True)
    charm_tassel = make_lathe(
        "charm_tassel",
        [(0.011, 0.278), (0.007, 0.304), (0.005, 0.312)],
        segments=10,
        center=(0.112, -0.106, 0.0),
        mat=mats["red"],
    )
    groups["skirt"].extend([skirt, hem_band, cord, charm_box, charm_tassel])

    # --- 3. Navy Traditional Cropped Jacket, Gold Trim, Frog Buttons, Collar & Neck ---
    jacket = make_lathe(
        "jacket",
        [(0.132, 0.415), (0.129, 0.455), (0.121, 0.505), (0.112, 0.555), (0.094, 0.592), (0.056, 0.608)],
        segments=24,
        scale_xy=(1.06, 0.84),
        mat=mats["navy"],
    )
    jacket_hem = make_lathe(
        "jacket_hem_gold",
        [(0.134, 0.412), (0.136, 0.421), (0.134, 0.428)],
        segments=24,
        scale_xy=(1.065, 0.848),
        mat=mats["gold"],
        cap_bottom=False,
        cap_top=False,
    )
    collar = make_lathe(
        "inner_collar",
        [(0.058, 0.585), (0.055, 0.618), (0.050, 0.628)],
        segments=18,
        scale_xy=(1.0, 0.92),
        mat=mats["white"],
    )
    v_left = make_swept_clump(
        "gold_trim_v_l",
        catmull_rom_samples([
            (0.044, -0.054, 0.614, 0.0055, 0.005),
            (0.022, -0.088, 0.565, 0.0055, 0.005),
            (0.000, -0.104, 0.515, 0.0055, 0.005),
            (0.000, -0.112, 0.420, 0.0055, 0.005),
        ], 3),
        ring_segments=8,
        mat=mats["gold"],
    )
    v_right = make_swept_clump(
        "gold_trim_v_r",
        catmull_rom_samples([
            (-0.044, -0.054, 0.614, 0.0055, 0.005),
            (-0.022, -0.088, 0.565, 0.0055, 0.005),
            (0.000, -0.104, 0.515, 0.0055, 0.005),
        ], 3),
        ring_segments=8,
        mat=mats["gold"],
    )
    neck = make_lathe("neck", [(0.044, 0.585), (0.040, 0.640)], segments=14, mat=mats["skin"])
    groups["torso"].extend([jacket, jacket_hem, collar, v_left, v_right, neck])

    for idx, fz in enumerate((0.495, 0.460)):
        fy = -0.108 - (0.005 if idx else 0.0)
        bar = make_swept_clump(
            f"frog_btn_{idx}",
            [(-0.026, fy, fz, 0.0055, 0.0055), (0.0, fy - 0.006, fz, 0.0055, 0.0055), (0.026, fy, fz, 0.0055, 0.0055)],
            ring_segments=8,
            mat=mats["gold"],
        )
        groups["torso"].append(bar)
        for sx in (-1.0, 1.0):
            knot = make_ellipsoid(
                f"frog_knot_{idx}_{int(sx)}",
                radii=(0.007, 0.007, 0.007),
                location=(sx * 0.026, fy - 0.001, fz),
                segments=8,
                rings=6,
                mat=mats["gold"],
            )
            groups["torso"].append(knot)

    # --- 4. Arms in Smooth A-Pose with Seamless Shoulder Balls ---
    for side, sx in (("l", 1.0), ("r", -1.0)):
        shoulder = make_ellipsoid(
            f"shoulder_{side}",
            radii=(0.045, 0.044, 0.044),
            location=(sx * 0.100, 0.0, 0.556),
            segments=12,
            rings=10,
            mat=mats["navy"],
        )
        sleeve = make_swept_clump(
            f"sleeve_{side}",
            catmull_rom_samples([
                (sx * 0.100, 0.0, 0.556, 0.044, 0.042),
                (sx * 0.158, -0.002, 0.508, 0.043, 0.041),
                (sx * 0.216, -0.004, 0.456, 0.048, 0.046),
            ], 3),
            ring_segments=12,
            mat=mats["navy"],
        )
        cuff = make_swept_clump(
            f"cuff_{side}",
            [
                (sx * 0.205, -0.004, 0.464, 0.052, 0.050),
                (sx * 0.236, -0.005, 0.436, 0.055, 0.053),
            ],
            ring_segments=12,
            mat=mats["gold"],
        )
        hand = make_ellipsoid(
            f"hand_{side}",
            radii=(0.036, 0.028, 0.030),
            location=(sx * 0.256, -0.008, 0.416),
            rotation=(0.0, sx * math.radians(42), 0.0),
            segments=12,
            rings=10,
            mat=mats["skin"],
        )
        thumb = make_ellipsoid(
            f"thumb_{side}",
            radii=(0.014, 0.011, 0.012),
            location=(sx * 0.244, -0.026, 0.428),
            segments=8,
            rings=6,
            mat=mats["skin"],
        )
        groups[f"arm_{side}"].extend([shoulder, sleeve, cuff, hand, thumb])

    # --- 5. Calligraphy Brush in Right Hand (x = -0.26, viewer's left) ---
    b_start = Vector((-0.238, -0.020, 0.372))
    b_dir = Vector((-0.68, -0.15, 0.72)).normalized()
    brush_handle = make_swept_clump(
        "brush_handle",
        [
            tuple(b_start + b_dir * 0.00) + (0.007, 0.007),
            tuple(b_start + b_dir * 0.07) + (0.008, 0.008),
            tuple(b_start + b_dir * 0.13) + (0.009, 0.009),
        ],
        ring_segments=8,
        mat=mats["brush_wood"],
    )
    brush_ferrule = make_swept_clump(
        "brush_ferrule",
        [tuple(b_start + b_dir * 0.125) + (0.011, 0.011), tuple(b_start + b_dir * 0.148) + (0.011, 0.011)],
        ring_segments=8,
        mat=mats["shoe"],
    )
    brush_bristle = make_swept_clump(
        "brush_bristle",
        [
            tuple(b_start + b_dir * 0.146) + (0.012, 0.012),
            tuple(b_start + b_dir * 0.168) + (0.017, 0.017),
            tuple(b_start + b_dir * 0.190) + (0.010, 0.010),
        ],
        ring_segments=10,
        mat=mats["bristle"],
    )
    brush_tip = make_swept_clump(
        "brush_tip_red",
        [tuple(b_start + b_dir * 0.186) + (0.011, 0.011), tuple(b_start + b_dir * 0.212) + (0.001, 0.001)],
        ring_segments=10,
        mat=mats["red"],
    )
    groups["hand_r"].extend([brush_handle, brush_ferrule, brush_bristle, brush_tip])

    # --- 6. Chibi Head + Flush Curved Cheek Blush ---
    head = make_ellipsoid(
        "head_base",
        radii=HEAD_RADII,
        location=HEAD_CENTER,
        segments=24,
        rings=16,
        mat=mats["skin"],
    )
    for v in head.data.vertices:
        dz = v.co.z - HEAD_CENTER[2]
        if dz < 0.0 and v.co.y < 0.02:
            cheek = math.exp(-((dz + 0.055) / 0.075) ** 2) * (1.0 - math.exp(-(v.co.x / 0.05) ** 2))
            v.co.x *= 1.0 + 0.05 * cheek
            v.co.y -= 0.006 * cheek
    head.data.update()
    groups["head"].append(head)

    # Flush curved cheek blush patches (never protruding from side/3/4 profile!)
    for side, sx in (("l", 1.0), ("r", -1.0)):
        bm_b = bmesh.new()
        cx, cy, cz = HEAD_CENTER
        rx, ry, rz = HEAD_RADII[0] + 0.0025, HEAD_RADII[1] + 0.0025, HEAD_RADII[2] + 0.0025
        az_c = sx * math.radians(33.0)
        el_c = math.radians(-21.5)
        ring_v = []
        center_v = bm_b.verts.new((
            cx + rx * math.cos(el_c) * math.sin(az_c),
            cy - ry * math.cos(el_c) * math.cos(az_c),
            cz + rz * math.sin(el_c),
        ))
        for k in range(12):
            ang = 2.0 * math.pi * k / 12
            az = az_c + math.radians(8.5) * math.cos(ang)
            el = el_c + math.radians(4.8) * math.sin(ang)
            ring_v.append(bm_b.verts.new((
                cx + rx * math.cos(el) * math.sin(az),
                cy - ry * math.cos(el) * math.cos(az),
                cz + rz * math.sin(el),
            )))
        for k in range(12):
            bm_b.faces.new((center_v, ring_v[k], ring_v[(k + 1) % 12]))
        blush_obj = make_bmesh_object(f"blush_{side}", bm_b, mat=mats["blush"], smooth=True)
        # Ensure normal faces outward (-Y)
        bm_fix = bmesh.new()
        bm_fix.from_mesh(blush_obj.data)
        for f in bm_fix.faces:
            if f.normal.y > 0:
                f.normal_flip()
        bm_fix.to_mesh(blush_obj.data)
        bm_fix.free()
        blush_obj.data.update()
        groups["head"].append(blush_obj)

    # --- 7. Sculpted Swept Mint-Green Bob Hair (soft rounded crown + wide flat-ribbon bangs) ---
    crown_cap = make_ellipsoid(
        "hair_crown_cap",
        radii=(0.214, 0.200, 0.206),
        location=(0.0, 0.012, 0.808),
        segments=20,
        rings=14,
        mat=mats["hair"],
    )
    bm_cap = bmesh.new()
    bm_cap.from_mesh(crown_cap.data)
    to_del = [v for v in bm_cap.verts if v.co.y < -0.055 and v.co.z < 0.875]
    bmesh.ops.delete(bm_cap, geom=to_del, context="VERTS")
    bm_cap.to_mesh(crown_cap.data)
    bm_cap.free()
    crown_cap.data.update()
    groups["head"].append(crown_cap)

    # Front bangs: wider, softer overlapping ribbons matching turnaround.png
    bang_specs = [
        ("bang_center",   0.000,  0.006, -0.010, -0.194, 0.818, 0.052, 0.020),
        ("bang_l1",       0.036,  0.062,  0.052, -0.188, 0.828, 0.046, 0.020),
        ("bang_r1",      -0.036, -0.060, -0.052, -0.188, 0.824, 0.046, 0.020),
        ("bang_l2",       0.072,  0.125,  0.122, -0.158, 0.798, 0.048, 0.022),
        ("bang_r2",      -0.072, -0.125, -0.122, -0.158, 0.798, 0.048, 0.022),
        ("bang_side_l",   0.095,  0.178,  0.176, -0.106, 0.695, 0.050, 0.028),
        ("bang_side_r",  -0.095, -0.178, -0.176, -0.106, 0.695, 0.050, 0.028),
    ]
    for bname, xt, xm, xtip, ytip, ztip, wm, tm in bang_specs:
        ctrl = [
            (xt * 0.45, -0.010, 1.005, 0.024, 0.018),
            (xm * 0.78, -0.142, 0.960, wm * 0.94, tm * 1.05),
            (xm, ytip - 0.008, (0.915 + ztip) * 0.5, wm, tm),
            (xtip, ytip, ztip, 0.004, 0.003),
        ]
        groups["head"].append(
            make_swept_clump(bname, catmull_rom_samples(ctrl, 3), ring_segments=8, mat=mats["hair"])
        )

    # Bob silhouette clumps around sides & back (13 plump inward-curling locks)
    num_bob = 13
    for i in range(num_bob):
        frac = (i / (num_bob - 1)) * 2.0 - 1.0
        az = frac * math.radians(118.0)
        sin_a, cos_a = math.sin(az), math.cos(az)
        is_front_side = abs(az) > math.radians(88.0)
        z_bot = 0.625 if is_front_side else 0.635
        r_mid = 0.240 if abs(az) > math.radians(65.0) else 0.230
        r_low = 0.226 if is_front_side else 0.214
        r_tip = 0.178 if is_front_side else 0.175
        w_clump = 0.062 if not is_front_side else 0.050
        t_clump = 0.036

        ctrl = [
            (sin_a * 0.030, 0.012 + cos_a * 0.030, 1.008, 0.028, 0.022),
            (sin_a * 0.168, 0.010 + cos_a * 0.162, 0.958, w_clump * 0.95, t_clump),
            (sin_a * r_mid, 0.010 + cos_a * (r_mid * 0.94), 0.815, w_clump * 1.12, t_clump * 1.12),
            (sin_a * r_low, 0.010 + cos_a * (r_low * 0.92), 0.690, w_clump * 0.98, t_clump * 1.02),
            (sin_a * r_tip, 0.010 + cos_a * (r_tip * 0.90), z_bot, 0.014, 0.012),
        ]
        groups["head"].append(
            make_swept_clump(f"hair_bob_{i:02d}", catmull_rom_samples(ctrl, 3), ring_segments=8, mat=mats["hair"])
        )

    # --- 8. Two Leaf-Shaped Sprout Ears (ear_l and ear_r) ---
    for side, sx in (("l", 1.0), ("r", -1.0)):
        base_x = sx * 0.118
        ctrl = [
            (base_x, 0.005, 0.962, 0.014, 0.011),
            (base_x + sx * 0.035, 0.002, 1.020, 0.044, 0.020),
            (base_x + sx * 0.072, -0.002, 1.084, 0.048, 0.018),
            (base_x + sx * 0.098, -0.006, 1.144, 0.024, 0.010),
            (base_x + sx * 0.108, -0.008, 1.170, 0.003, 0.003),
        ]
        leaf = make_swept_clump(f"sprout_ear_{side}", catmull_rom_samples(ctrl, 3), ring_segments=10, mat=mats["leaf"])
        vein_ctrl = [
            (base_x + sx * 0.012, -0.012, 0.984, 0.004, 0.004),
            (base_x + sx * 0.052, -0.017, 1.050, 0.005, 0.004),
            (base_x + sx * 0.088, -0.016, 1.128, 0.003, 0.003),
        ]
        vein = make_swept_clump(f"sprout_vein_{side}", catmull_rom_samples(vein_ctrl, 3), ring_segments=6, mat=mats["leaf_vein"])
        groups[f"ear_{side}"].extend([leaf, vein])

    return groups


def build_face_decals(mats: dict[str, bpy.types.Material]) -> tuple[bpy.types.Object, bpy.types.Object]:
    """Curved 0..1 UV decal meshes sized for expressive Nendoroid chibi eyes and mouth."""
    face_eyes = make_curved_face_decal(
        "face_eyes",
        head_center=HEAD_CENTER,
        head_radii=HEAD_RADII,
        # Owner, 2026-11-27: bigger chibi eyes (scaled up in the atlas too),
        # set lower so the bangs only touch their tops.
        width_angle=math.radians(108.0),
        height_angle=math.radians(51.0),
        center_elev_angle=math.radians(-11.0),
        offset_out=0.005,
        seg_x=14,
        seg_y=6,
        mat=mats["face_eyes"],
    )
    face_mouth = make_curved_face_decal(
        "face_mouth",
        head_center=HEAD_CENTER,
        head_radii=HEAD_RADII,
        width_angle=math.radians(52.0),
        height_angle=math.radians(24.0),
        center_elev_angle=math.radians(-34.0),
        offset_out=0.0055,
        seg_x=10,
        seg_y=5,
        mat=mats["face_mouth"],
    )
    return face_eyes, face_mouth


def build_armature() -> bpy.types.Object:
    arm_data = bpy.data.armatures.new("GeChanRig")
    arm_obj = bpy.data.objects.new("GeChanRig", arm_data)
    link_obj(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent_name=None, connect=False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent_name:
            b.parent = eb[parent_name]
            b.use_connect = connect
        return b

    add_bone("root", (0.0, 0.0, 0.0), (0.0, -0.12, 0.0))
    add_bone("hips", (0.0, 0.0, 0.34), (0.0, 0.0, 0.43), "root")
    add_bone("spine", (0.0, 0.0, 0.43), (0.0, 0.0, 0.51), "hips", True)
    add_bone("chest", (0.0, 0.0, 0.51), (0.0, 0.0, 0.59), "spine", True)
    add_bone("neck", (0.0, 0.0, 0.59), (0.0, 0.0, 0.64), "chest", True)
    add_bone("head", (0.0, 0.0, 0.64), (0.0, 0.0, 0.96), "neck", True)

    add_bone("ear_l", (0.118, 0.005, 0.962), (0.220, -0.008, 1.160), "head")
    add_bone("ear_r", (-0.118, 0.005, 0.962), (-0.220, -0.008, 1.160), "head")

    for side, sx in (("l", 1.0), ("r", -1.0)):
        add_bone(f"upper_arm_{side}", (sx * 0.100, 0.0, 0.556), (sx * 0.168, -0.002, 0.498), "chest")
        add_bone(f"lower_arm_{side}", (sx * 0.168, -0.002, 0.498), (sx * 0.236, -0.005, 0.436), f"upper_arm_{side}", True)
        add_bone(f"hand_{side}", (sx * 0.236, -0.005, 0.436), (sx * 0.278, -0.010, 0.398), f"lower_arm_{side}", True)

    for side, sx in (("l", 1.0), ("r", -1.0)):
        x = sx * 0.068
        add_bone(f"upper_leg_{side}", (x, 0.0, 0.275), (x, 0.0, 0.160), "hips")
        add_bone(f"lower_leg_{side}", (x, 0.0, 0.160), (x, 0.0, 0.048), f"upper_leg_{side}", True)
        add_bone(f"foot_{side}", (x, 0.0, 0.048), (x, -0.065, 0.015), f"lower_leg_{side}", True)

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def attach_armature_modifier(obj: bpy.types.Object, arm_obj: bpy.types.Object) -> None:
    obj.parent = arm_obj
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj


def weight_rigid(obj: bpy.types.Object, arm_obj: bpy.types.Object, bone_name: str) -> None:
    attach_armature_modifier(obj, arm_obj)
    vg = obj.vertex_groups.new(name=bone_name)
    vg.add([v.index for v in obj.data.vertices], 1.0, "REPLACE")


def _smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - edge0) / max(1e-6, edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def weight_limb_chain(
    obj: bpy.types.Object,
    arm_obj: bpy.types.Object,
    bone_names: list[str],
    axis_fn,
    splits: list[float],
    blend_width: float = 0.03,
) -> None:
    """Assign smooth, zero-artifact analytical linear weights along a 3-bone limb or torso chain."""
    attach_armature_modifier(obj, arm_obj)
    vgs = [obj.vertex_groups.new(name=b) for b in bone_names]
    for v in obj.data.vertices:
        t = axis_fn(v.co)
        # Compute smooth weights across len(bone_names) segments separated by splits
        weights = [0.0] * len(bone_names)
        if len(bone_names) == 3:
            s0, s1 = splits
            w1_in = _smoothstep(s0 - blend_width, s0 + blend_width, t)
            w2_in = _smoothstep(s1 - blend_width, s1 + blend_width, t)
            weights[0] = 1.0 - w1_in
            weights[1] = w1_in * (1.0 - w2_in)
            weights[2] = w2_in
        elif len(bone_names) == 2:
            s0 = splits[0]
            w1_in = _smoothstep(s0 - blend_width, s0 + blend_width, t)
            weights[0] = 1.0 - w1_in
            weights[1] = w1_in
        total = sum(weights) or 1.0
        for vg, w in zip(vgs, weights):
            if w > 1e-4:
                vg.add([v.index], w / total, "REPLACE")


def bind_meshes_to_armature(
    arm_obj: bpy.types.Object,
    groups: dict[str, list[bpy.types.Object]],
    face_eyes: bpy.types.Object,
    face_mouth: bpy.types.Object,
) -> list[bpy.types.Object]:
    """Bind all body parts with clean analytical weights so decorative trim never detaches."""
    torso_mesh = join_objects(groups["torso"], "ge_chan_torso")
    skirt_mesh = join_objects(groups["skirt"], "ge_chan_skirt")
    arm_l_mesh = join_objects(groups["arm_l"], "ge_chan_arm_l")
    arm_r_mesh = join_objects(groups["arm_r"], "ge_chan_arm_r")
    leg_l_mesh = join_objects(groups["leg_l"], "ge_chan_leg_l")
    leg_r_mesh = join_objects(groups["leg_r"], "ge_chan_leg_r")
    head_mesh = join_objects(groups["head"], "ge_chan_head")
    ear_l_mesh = join_objects(groups["ear_l"], "ge_chan_ear_l")
    ear_r_mesh = join_objects(groups["ear_r"], "ge_chan_ear_r")
    brush_mesh = join_objects(groups["hand_r"], "ge_chan_brush")

    # Torso (jacket + gold V-trim + frog buttons + collar + neck): hips -> spine -> chest
    weight_limb_chain(
        torso_mesh, arm_obj, ["hips", "spine", "chest"],
        axis_fn=lambda p: p.z,
        splits=[0.44, 0.51],
        blend_width=0.035,
    )
    weight_rigid(skirt_mesh, arm_obj, "hips")

    # Arms: smooth blend along |x| from shoulder (0.10) -> elbow (0.168) -> wrist (0.236)
    weight_limb_chain(
        arm_l_mesh, arm_obj, ["upper_arm_l", "lower_arm_l", "hand_l"],
        axis_fn=lambda p: p.x,
        splits=[0.168, 0.234],
        blend_width=0.020,
    )
    weight_limb_chain(
        arm_r_mesh, arm_obj, ["upper_arm_r", "lower_arm_r", "hand_r"],
        axis_fn=lambda p: -p.x,
        splits=[0.168, 0.234],
        blend_width=0.020,
    )

    # Legs: smooth blend along -z from hip (0.275) -> knee (0.160) -> ankle (0.048)
    weight_limb_chain(
        leg_l_mesh, arm_obj, ["upper_leg_l", "lower_leg_l", "foot_l"],
        axis_fn=lambda p: -p.z,
        splits=[-0.160, -0.048],
        blend_width=0.022,
    )
    weight_limb_chain(
        leg_r_mesh, arm_obj, ["upper_leg_r", "lower_leg_r", "foot_r"],
        axis_fn=lambda p: -p.z,
        splits=[-0.160, -0.048],
        blend_width=0.022,
    )

    # Rigid vinyl attachments (zero stretching/clipping)
    weight_rigid(head_mesh, arm_obj, "head")
    weight_rigid(face_eyes, arm_obj, "head")
    weight_rigid(face_mouth, arm_obj, "head")
    weight_rigid(ear_l_mesh, arm_obj, "ear_l")
    weight_rigid(ear_r_mesh, arm_obj, "ear_r")
    weight_rigid(brush_mesh, arm_obj, "hand_r")

    return [
        torso_mesh, skirt_mesh, arm_l_mesh, arm_r_mesh, leg_l_mesh, leg_r_mesh,
        head_mesh, face_eyes, face_mouth, ear_l_mesh, ear_r_mesh, brush_mesh,
    ]


# Owner, 2026-11-27: chibi proportions like a Honkai-style chibi reference
# (bigger head, longer legs below a shorter skirt, same overall height). The
# model is built at the old proportions, weighted, then reshaped here: head
# parts scale about the neck joint, the body is remapped along z, and the
# whole figure is scaled back to its old height so scenes keep their framing.
HEAD_PIVOT_Z = 0.64
HEAD_SCALE = 1.22
FOOT_TOP = 0.06
HEM_Z = 0.228
WAIST_Z = 0.42
LEG_STRETCH = 1.54
# Stretched legs read as sticks; they fill out a little about their own axis.
LEG_FILL = 1.16
LEG_MESHES = {"ge_chan_leg_l", "ge_chan_leg_r"}
SKIRT_SQUASH = 0.74
HEAD_BONES = {"head", "ear_l", "ear_r"}


def _body_z(z: float) -> float:
    if z <= FOOT_TOP:
        return z
    hem = FOOT_TOP + (HEM_Z - FOOT_TOP) * LEG_STRETCH
    if z <= HEM_Z:
        return FOOT_TOP + (z - FOOT_TOP) * LEG_STRETCH
    waist = hem + (WAIST_Z - HEM_Z) * SKIRT_SQUASH
    if z <= WAIST_Z:
        return hem + (z - HEM_Z) * SKIRT_SQUASH
    return waist + (z - WAIST_Z)


def _reshape(p: Vector, head: bool, leg: bool = False) -> Vector:
    q = Vector(p)
    if leg and q.z > FOOT_TOP:
        axis_x = 0.068 if q.x > 0 else -0.068
        q.x = axis_x + (q.x - axis_x) * LEG_FILL
        q.y = q.y * LEG_FILL
    if head:
        pivot = Vector((0.0, 0.0, HEAD_PIVOT_Z))
        q = pivot + (q - pivot) * HEAD_SCALE
    q.z = _body_z(q.z)
    return q


def reproportion(arm_obj: bpy.types.Object, meshes: list[bpy.types.Object], head_meshes: set[str]) -> None:
    """Reshapes the bound model to chibi proportions; weights stay as assigned."""
    def top(points):
        return max(p.z for p in points)

    old_top = top(
        o.matrix_world @ v.co for o in meshes if o.name in head_meshes and "ear" not in o.name for v in o.data.vertices
    )
    new_top = top(
        _reshape(o.matrix_world @ v.co, True)
        for o in meshes if o.name in head_meshes and "ear" not in o.name for v in o.data.vertices
    )
    fit = old_top / new_top

    for o in meshes:
        head = o.name in head_meshes
        leg = o.name in LEG_MESHES
        world = o.matrix_world
        inverse = world.inverted()
        for v in o.data.vertices:
            v.co = inverse @ (_reshape(world @ v.co, head, leg) * fit)
        o.data.update()

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    world = arm_obj.matrix_world
    inverse = world.inverted()
    for bone in arm_obj.data.edit_bones:
        head = bone.name in HEAD_BONES
        # A connected head bone follows its parent's tail; the neck joint does not move under the head scale.
        new_head = inverse @ (_reshape(world @ bone.head, head) * fit)
        new_tail = inverse @ (_reshape(world @ bone.tail, head) * fit)
        bone.head = new_head
        bone.tail = new_tail
    bpy.ops.object.mode_set(mode="OBJECT")
    print(f"Reproportioned: head x{HEAD_SCALE}, legs x{LEG_STRETCH}, skirt x{SKIRT_SQUASH}, fit x{fit:.3f}")


def _reset_pose(arm_obj: bpy.types.Object) -> None:
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "QUATERNION"
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_quaternion = Quaternion((1.0, 0.0, 0.0, 0.0))
        pb.scale = (1.0, 1.0, 1.0)


def _world_rot_to_bone_quat(arm_obj: bpy.types.Object, bone_name: str, world_rot: Quaternion) -> Quaternion:
    """Convert a desired world-space rotation into the pose bone's local rest frame."""
    rest_mat = arm_obj.data.bones[bone_name].matrix_local.to_3x3()
    bone_mat = rest_mat.inverted() @ world_rot.to_matrix() @ rest_mat
    return bone_mat.to_quaternion()


def _world_vec_to_bone_loc(arm_obj: bpy.types.Object, bone_name: str, world_vec: Vector) -> Vector:
    rest_mat = arm_obj.data.bones[bone_name].matrix_local.to_3x3()
    return rest_mat.inverted() @ world_vec


def _key_world(
    arm_obj: bpy.types.Object,
    bone_name: str,
    frame: int,
    world_euler_deg: tuple[float, float, float] | None = None,
    world_loc: tuple[float, float, float] | None = None,
) -> None:
    """Keyframe a pose bone using intuitive world-space angles (X=pitch, Y=roll, Z=yaw) and translation.

    World axes in Blender (character facing -Y):
      +X pitch = nod forward/down (top moves toward -Y)
      +Y roll  = tilt right (+X goes down, +Z goes toward +X); -Y lifts left (+X) arm UP!
      +Z yaw   = turn counterclockwise viewed from above
    """
    pb = arm_obj.pose.bones[bone_name]
    pb.rotation_mode = "QUATERNION"
    if world_euler_deg is not None:
        q_world = Euler(tuple(math.radians(a) for a in world_euler_deg), "XYZ").to_quaternion()
        pb.rotation_quaternion = _world_rot_to_bone_quat(arm_obj, bone_name, q_world)
        pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
    if world_loc is not None:
        pb.location = _world_vec_to_bone_loc(arm_obj, bone_name, Vector(world_loc))
        pb.keyframe_insert(data_path="location", frame=frame)


def create_clip(arm_obj: bpy.types.Object, name: str, end_frame: int, builder) -> bpy.types.Action:
    if not arm_obj.animation_data:
        arm_obj.animation_data_create()
    act = bpy.data.actions.new(name=name)
    arm_obj.animation_data.action = act
    if hasattr(act, "slots"):
        slot = act.slots.new(id_type="OBJECT", name=arm_obj.name)
        arm_obj.animation_data.action_slot = slot

    _reset_pose(arm_obj)
    for pb in arm_obj.pose.bones:
        pb.keyframe_insert(data_path="rotation_quaternion", frame=0)
        if pb.name in ("root", "hips"):
            pb.keyframe_insert(data_path="location", frame=0)

    builder(arm_obj)

    track = arm_obj.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 0, act)
    strip.action_frame_start = 0
    strip.action_frame_end = end_frame
    arm_obj.animation_data.action = None
    _reset_pose(arm_obj)
    return act


def build_animations(arm_obj: bpy.types.Object) -> None:
    bpy.context.scene.render.fps = FPS
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")

    # 1. idle (2.0s = 60 frames, gentle breathing bob + soft ear wiggle)
    def anim_idle(arm):
        for f, z_bob, chest_x, head_y, arm_lift, ear_y in [
            (0,  0.000,  0.0,  0.0,  0.0,  0.0),
            (15, 0.014, -2.5,  3.5,  5.0,  6.0),
            (30, 0.000,  0.0,  0.0,  0.0,  0.0),
            (45, 0.012, -2.0, -3.5,  4.0, -5.0),
            (60, 0.000,  0.0,  0.0,  0.0,  0.0),
        ]:
            _key_world(arm, "hips", f, world_loc=(0.0, 0.0, z_bob))
            _key_world(arm, "chest", f, world_euler_deg=(chest_x, 0.0, 0.0))
            _key_world(arm, "head", f, world_euler_deg=(-chest_x * 0.5, head_y, 0.0))
            _key_world(arm, "upper_arm_l", f, world_euler_deg=(0.0, -arm_lift, 0.0))
            _key_world(arm, "upper_arm_r", f, world_euler_deg=(0.0,  arm_lift, 0.0))
            _key_world(arm, "ear_l", f, world_euler_deg=(0.0, -ear_y, 0.0))
            _key_world(arm, "ear_r", f, world_euler_deg=(0.0,  ear_y, 0.0))

    # 2. hop (0.6s = 18 frames, forward 0.6 units along -Y in Blender = +Z in glTF)
    def anim_hop(arm):
        for f, fwd, up, lean, leg_swing, arm_lift, ear_back in [
            (0,  0.00,  0.00,  0.0,   0.0,   0.0,   0.0),
            (4,  0.04, -0.04, 10.0, -14.0, -10.0,  10.0),
            (9,  0.30,  0.22, -6.0,  22.0,  38.0, -16.0),
            (14, 0.56, -0.03,  8.0, -10.0,  -8.0,   8.0),
            (18, 0.60,  0.00,  0.0,   0.0,   0.0,   0.0),
        ]:
            _key_world(arm, "root", f, world_loc=(0.0, -fwd, up))
            _key_world(arm, "spine", f, world_euler_deg=(lean, 0.0, 0.0))
            _key_world(arm, "head", f, world_euler_deg=(-lean * 0.5, 0.0, 0.0))
            _key_world(arm, "upper_leg_l", f, world_euler_deg=(leg_swing, 0.0, 0.0))
            _key_world(arm, "upper_leg_r", f, world_euler_deg=(-leg_swing * 0.6, 0.0, 0.0))
            _key_world(arm, "upper_arm_l", f, world_euler_deg=(0.0, -arm_lift, 0.0))
            _key_world(arm, "upper_arm_r", f, world_euler_deg=(0.0,  arm_lift, 0.0))
            _key_world(arm, "ear_l", f, world_euler_deg=(ear_back, 0.0, 0.0))
            _key_world(arm, "ear_r", f, world_euler_deg=(ear_back, 0.0, 0.0))

    # 3. cheer (1.2s = 36 frames, both arms raised in a clear forward V-cheer outside the bob hair + double bounce)
    def anim_cheer(arm):
        for f, z_up, arm_up, arm_fwd, elbow_up, head_roll, ear_perk in [
            (0,   0.00,  0.0,  0.0,  0.0,  0.0,  0.0),
            (6,  -0.02, 26.0, 20.0,  6.0, -4.0, -6.0),
            (13,  0.10, 62.0, 44.0, 14.0,  7.0, 14.0),
            (20,  0.00, 48.0, 34.0,  8.0, -6.0, -4.0),
            (27,  0.09, 66.0, 46.0, 16.0,  7.0, 14.0),
            (36,  0.00,  0.0,  0.0,  0.0,  0.0,  0.0),
        ]:
            _key_world(arm, "hips", f, world_loc=(0.0, 0.0, z_up))
            _key_world(arm, "chest", f, world_euler_deg=(-5.0 if z_up > 0 else 2.0, 0.0, 0.0))
            _key_world(arm, "head", f, world_euler_deg=(-5.0 if z_up > 0 else 0.0, head_roll, 0.0))
            # Lift arms up & slightly forward (-Z yaw moves +X arm forward toward -Y) so hands stay clear of bob hair
            _key_world(arm, "upper_arm_l", f, world_euler_deg=(0.0, -arm_up, -arm_fwd))
            _key_world(arm, "upper_arm_r", f, world_euler_deg=(0.0,  arm_up,  arm_fwd))
            _key_world(arm, "lower_arm_l", f, world_euler_deg=(0.0, -elbow_up, 0.0))
            _key_world(arm, "lower_arm_r", f, world_euler_deg=(0.0,  elbow_up, 0.0))
            _key_world(arm, "ear_l", f, world_euler_deg=(0.0, -ear_perk, 0.0))
            _key_world(arm, "ear_r", f, world_euler_deg=(0.0,  ear_perk, 0.0))

    # 4. wave (1.4s = 42 frames, left arm lifted forward-up waving side-to-side, clear of bob hair)
    def anim_wave(arm):
        for f, body_roll, arm_up, arm_fwd, forearm_wave, head_roll, ear_w in [
            (0,   0.0,  0.0,  0.0,   0.0,  0.0,  0.0),
            (8,  -5.0, 60.0, 42.0, -18.0, -6.0, 10.0),
            (15, -6.0, 64.0, 44.0,  22.0, -8.0, -6.0),
            (22, -5.0, 60.0, 42.0, -20.0, -6.0, 10.0),
            (29, -6.0, 64.0, 44.0,  20.0, -8.0, -6.0),
            (35, -3.0, 40.0, 26.0,  -6.0, -4.0,  4.0),
            (42,  0.0,  0.0,  0.0,   0.0,  0.0,  0.0),
        ]:
            _key_world(arm, "spine", f, world_euler_deg=(0.0, body_roll, 0.0))
            _key_world(arm, "head", f, world_euler_deg=(0.0, head_roll, 0.0))
            _key_world(arm, "upper_arm_l", f, world_euler_deg=(0.0, -arm_up, -arm_fwd))
            _key_world(arm, "lower_arm_l", f, world_euler_deg=(0.0, forearm_wave, 0.0))
            _key_world(arm, "ear_l", f, world_euler_deg=(0.0, -ear_w, 0.0))
            _key_world(arm, "ear_r", f, world_euler_deg=(0.0,  ear_w * 0.5, 0.0))

    # 5. worried (1.2s = 36 frames, flinch back + head down + ears droop)
    def anim_worried(arm):
        for f, z_dip, spine_x, head_x, head_y, arm_fwd, ear_droop in [
            (0,   0.000, 0.0,  0.0,  0.0,  0.0,   0.0),
            (7,  -0.025, 8.0, 16.0, -5.0, 14.0, -22.0),
            (16, -0.020, 6.0, 20.0,  5.0, 12.0, -26.0),
            (26, -0.018, 5.0, 16.0, -4.0, 10.0, -20.0),
            (36,  0.000, 0.0,  0.0,  0.0,  0.0,   0.0),
        ]:
            _key_world(arm, "hips", f, world_loc=(0.0, 0.0, z_dip))
            _key_world(arm, "spine", f, world_euler_deg=(spine_x, 0.0, 0.0))
            _key_world(arm, "head", f, world_euler_deg=(head_x, head_y, 0.0))
            _key_world(arm, "upper_arm_l", f, world_euler_deg=(0.0, 12.0, -arm_fwd))
            _key_world(arm, "upper_arm_r", f, world_euler_deg=(0.0, -12.0, arm_fwd))
            _key_world(arm, "ear_l", f, world_euler_deg=(0.0, -ear_droop, 0.0))
            _key_world(arm, "ear_r", f, world_euler_deg=(0.0,  ear_droop, 0.0))

    create_clip(arm_obj, "idle", 60, anim_idle)
    create_clip(arm_obj, "hop", 18, anim_hop)
    create_clip(arm_obj, "cheer", 36, anim_cheer)
    create_clip(arm_obj, "wave", 42, anim_wave)
    create_clip(arm_obj, "worried", 36, anim_worried)
    bpy.ops.object.mode_set(mode="OBJECT")


def main() -> None:
    clear_scene()
    mats = build_materials()
    groups = build_body_parts(mats)
    face_eyes, face_mouth = build_face_decals(mats)
    arm_obj = build_armature()
    meshes = bind_meshes_to_armature(arm_obj, groups, face_eyes, face_mouth)
    reproportion(arm_obj, meshes, {"ge_chan_head", "face_eyes", "face_mouth", "ge_chan_ear_l", "ge_chan_ear_r"})
    build_animations(arm_obj)

    tris = count_triangles(meshes)
    print(f"Ge-chan triangle count: {tris} (budget <= 12000)")
    assert tris <= 12000, f"Exceeded 12k triangle budget: {tris}"

    # Render cheer pose (frame 13) + worried pose (frame 16) to verify skinning cleanly
    for clip_name, frame_num in (("cheer", 13), ("worried", 16)):
        act = bpy.data.actions[clip_name]
        arm_obj.animation_data.action = act
        if hasattr(act, "slots"):
            arm_obj.animation_data.action_slot = act.slots[0]
        bpy.context.scene.frame_set(frame_num)
        render_turntable_previews(
            out_dir=os.path.join(PREVIEW_DIR, f"pose_{clip_name}"),
            target_center=(0.0, 0.0, 0.58),
            distance=2.15,
            bg_hex="#d0d2d6",
            resolution=512,
        )
    arm_obj.animation_data.action = None
    _reset_pose(arm_obj)
    bpy.context.scene.frame_set(0)

    # Render clean rest turnaround (front, 3/4, side, back) + contact sheet
    paths = render_turntable_previews(
        out_dir=PREVIEW_DIR,
        target_center=(0.0, 0.0, 0.56),
        distance=2.15,
        bg_hex="#d0d2d6",
        resolution=640,
        extra_views=[("back", 180.0, 8.0)],
    )
    make_contact_sheet(paths, os.path.join(PREVIEW_DIR, "contact.png"), cols=2)

    export_glb(OUT_GLB, export_animations=True)
    summary = inspect_glb(OUT_GLB)
    assert summary["triangles"] <= 12000, f"GLB tris exceeded 12k: {summary['triangles']}"
    clip_names = {a["name"] for a in summary["animations"]}
    expected_clips = {"idle", "hop", "cheer", "wave", "worried"}
    assert expected_clips.issubset(clip_names), f"Missing clips: {expected_clips - clip_names}"
    print("Ge-chan export verified successfully!")


if __name__ == "__main__":
    main()
