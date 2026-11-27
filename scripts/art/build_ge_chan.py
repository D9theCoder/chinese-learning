"""Build Ge-chan (ge-chan.glb) procedurally in headless Blender 5.2.5 LTS.

Honkai-chibi proportions (owner, 2026-11-27):
  - Head ~44% of crown height (Z=0.568..1.015), big tall oval eyes ~half the face
    height right under soft bangs, small low mouth, short lower face with plump cheeks.
  - Compact narrow torso & cropped navy jacket (Z=0.415..0.565), neat white pleated skirt
    (Z=0.305..0.430), tapered chibi legs ~30% of crown height (Z=0.000..0.305).
  - Cohesive sculpted mint-green bob shell (no busy clump-by-clump outline seams) with
    3 secondary-motion hair bones + 2 leaf sprout ear bones.
  - Clips: idle (living breathing + weight shift + ear/hair lag), hop (region diorama),
    cheer (jubilant double-bounce V-cheer), wave (warm 2-star celebration), worried
    (bashful dip & droop), and talk (conversational gesture loop for dialogue).

Run:
    ~/opt/blender-5.2.5-linux-x64/blender -b --python scripts/art/build_ge_chan.py
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Euler, Quaternion, Vector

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

# Chibi proportions (total crown height = 1.015, matching existing scene framing):
#   Legs:  Z = 0.000 .. 0.305 (30.0%)
#   Body:  Z = 0.305 .. 0.568 (25.9%)
#   Head:  Z = 0.568 .. 1.015 (44.0%)
HEAD_CENTER = (0.0, 0.0, 0.778)
HEAD_RADII = (0.228, 0.204, 0.210)


def build_materials() -> dict[str, bpy.types.Material]:
    return {
        "skin": make_material("ge_skin", "#f6dac4", roughness=0.78),
        "hair": make_material("ge_hair_mint", "#b6e2cb", roughness=0.72),
        "bangs": make_material("ge_hair_bangs", "#b6e2cb", roughness=0.72),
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


def _make_sculpted_bob_shell(mat: bpy.types.Material) -> bpy.types.Object:
    """Build one cohesive, smooth pastel-mint bob shell with subtle volume lobes & curled hem.

    A single continuous mesh avoids dark inverted-hull outline stripes between individual hair
    clumps while preserving Ge-chan's iconic fluffy rounded bob silhouette.
    """
    bm = bmesh.new()
    # Parametric grid: u = azimuth around back (+Y at u=0) spanning [-124 deg, +124 deg]
    # v = 0 at top crown pole -> 1 at inner tucked hem bottom
    u_segs = 34
    v_rings = 14
    az_max = math.radians(124.0)

    # Profile along v (0=crown top .. 1=curled bottom hem):
    # (z, radial_x, radial_y, y_shift)
    # Thick outer wall down to v=10, then soft curled under-lip turning inward at v=11..13
    profile = [
        (1.022, 0.000, 0.000, 0.006),  # 0: crown pole (smooth rounded dome)
        (1.012, 0.112, 0.104, 0.008),  # 1: upper crown
        (0.988, 0.198, 0.184, 0.012),  # 2: dome shoulder
        (0.942, 0.248, 0.226, 0.015),  # 3: upper temple
        (0.882, 0.274, 0.248, 0.018),  # 4: upper cheek fullness
        (0.816, 0.286, 0.256, 0.018),  # 5: widest fluff
        (0.748, 0.286, 0.252, 0.018),  # 6: mid bob
        (0.684, 0.274, 0.240, 0.016),  # 7: lower bob
        (0.634, 0.250, 0.220, 0.012),  # 8: curl start
        (0.606, 0.218, 0.194, 0.008),  # 9: bottom rim
        (0.606, 0.184, 0.166, 0.006),  # 10: tucked underside
        (0.636, 0.168, 0.152, 0.006),  # 11: inner wall lower
        (0.730, 0.184, 0.166, 0.006),  # 12: inner wall mid
        (0.840, 0.188, 0.172, 0.006),  # 13: inner wall upper (tucked inside head)
    ]

    def shell_pt(u_frac: float, v_idx: int) -> Vector:
        # u_frac in [-1, 1], 0 = dead back (+Y), ±1 = front cheek edges
        az = u_frac * az_max
        z, rx, ry, y_off = profile[v_idx]
        if v_idx == 0:
            return Vector((0.0, y_off, z))
        # Front cheek edges taper slightly higher and curl forward softly around cheeks
        edge_t = max(0.0, (abs(u_frac) - 0.62) / 0.38)
        # Gentle organic bob wave along lower half (soft silhouette lobes, never jagged)
        lobe_w = max(0.0, min(1.0, (v_idx - 2) / 6.0)) * (1.0 if v_idx <= 9 else 0.3)
        lobe = 1.0 + 0.024 * lobe_w * math.cos(u_frac * math.pi * 5.0)
        # Front edge curls slightly inward & gently forward to frame the lower cheek
        r_scale = lobe * (1.0 - 0.08 * (edge_t**2) * (1.0 if v_idx >= 5 else 0.3))
        z_eff = z
        if 6 <= v_idx <= 10:
            # Slightly longer side framing tips near ±0.85, softly arched higher at very back
            z_eff += 0.012 * (1.0 - edge_t) * (1.0 - abs(u_frac)) - 0.012 * (edge_t * (1.0 - edge_t) * 4.0)
            z_eff += 0.020 * (edge_t**2.2)  # front cheek edge lifts smoothly toward temple
        x = math.sin(az) * rx * r_scale
        y = y_off + math.cos(az) * ry * r_scale
        # Soft round front lip so the opening around the face has no sharp razor edge
        return Vector((x, y, z_eff))

    # Build vertices: single pole at v=0, grid for v=1..v_rings-1
    pole_v = bm.verts.new(shell_pt(0.0, 0))
    grid: list[list[bmesh.types.BMVert]] = []
    for vi in range(1, v_rings):
        row = []
        for ui in range(u_segs + 1):
            u_frac = (ui / u_segs) * 2.0 - 1.0
            row.append(bm.verts.new(shell_pt(u_frac, vi)))
        grid.append(row)

    # Cap pole fan
    first_row = grid[0]
    for ui in range(u_segs):
        bm.faces.new((pole_v, first_row[ui], first_row[ui + 1]))

    # Quad strips down the shell
    for vi in range(len(grid) - 1):
        r0 = grid[vi]
        r1 = grid[vi + 1]
        for ui in range(u_segs):
            bm.faces.new((r0[ui], r1[ui], r1[ui + 1], r0[ui + 1]))

    # Stitch the two vertical cheek edges (ui=0 and ui=u_segs) cleanly between outer (v=1..9) and inner (v=10..13)
    for edge_u in (0, u_segs):
        outer_chain = [grid[vi][edge_u] for vi in range(0, 9)]  # v=1..9
        inner_chain = [grid[vi][edge_u] for vi in range(9, len(grid))]  # v=10..13
        # Close smoothly by bridging outer upper edge toward inner upper edge (hidden behind bangs/head)
        # Create a clean closed strip along the front cheek thickness
        for k in range(len(inner_chain) - 1):
            o_idx0 = min(len(outer_chain) - 1, max(0, len(outer_chain) - 1 - k * 2))
            o_idx1 = min(len(outer_chain) - 1, max(0, len(outer_chain) - 1 - (k + 1) * 2))
            if o_idx0 != o_idx1:
                v_a, v_b = outer_chain[o_idx0], outer_chain[o_idx1]
                v_c, v_d = inner_chain[k + 1], inner_chain[k]
                if edge_u == 0:
                    bm.faces.new((v_a, v_b, v_c, v_d))
                else:
                    bm.faces.new((v_d, v_c, v_b, v_a))

    # Also add a smooth crown forehead cap so zero scalp peeks above bangs from any angle
    bm_cap = bmesh.new()
    bmesh.ops.create_uvsphere(bm_cap, u_segments=22, v_segments=14, radius=1.0)
    for v in bm_cap.verts:
        v.co = Vector((v.co.x * 0.246, v.co.y * 0.222 + 0.012, v.co.z * 0.224 + 0.794))
    del_cap = [v for v in bm_cap.verts if v.co.y < -0.055 and v.co.z < 0.855]
    bmesh.ops.delete(bm_cap, geom=del_cap, context="VERTS")
    cap_obj = make_bmesh_object("hair_crown_inner", bm_cap, mat=mat, smooth=True)

    bob_obj = make_bmesh_object("hair_bob_shell", bm, mat=mat, smooth=True)
    return join_objects([bob_obj, cap_obj], "hair_bob_joined")


def _deform_head_point(co: Vector) -> Vector:
    """Apply soft plump chibi cheeks and dainty chin taper consistently to head and face decals."""
    p = Vector(co)
    dz = p.z - HEAD_CENTER[2]
    if dz < 0.0:
        t_low = max(0.0, min(1.0, -dz / HEAD_RADII[2]))
        cheek = math.exp(-((t_low - 0.36) / 0.28) ** 2)
        side_mask = 1.0 - math.exp(-((p.x / 0.075) ** 2))
        front_mask = max(0.0, min(1.0, (0.06 - p.y) / 0.20))
        p.x *= 1.0 + 0.07 * cheek * side_mask * front_mask
        p.y -= 0.006 * cheek * side_mask * front_mask
        if t_low > 0.68:
            chin_t = (t_low - 0.68) / 0.32
            p.x *= 1.0 - 0.10 * chin_t * chin_t
            p.z += 0.008 * chin_t * chin_t
    return p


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
        "hair_bob": [],
        "bangs": [],
        "ear_l": [],
        "ear_r": [],
        "hand_r": [],
    }

    # --- 1. Compact Cute Shoes & Tapered Chibi Legs (Z=0.000 to 0.305 visible, ~30% height) ---
    for side, sx in (("l", 1.0), ("r", -1.0)):
        x = sx * 0.054
        shoe = make_ellipsoid(
            f"shoe_{side}",
            radii=(0.036, 0.050, 0.025),
            location=(x, -0.010, 0.024),
            segments=16,
            rings=10,
            mat=mats["shoe"],
        )
        for v in shoe.data.vertices:
            if v.co.z < 0.004:
                v.co.z = 0.0
        shoe.data.update()

        sole = make_lathe(
            f"sole_{side}",
            [(0.035, 0.0), (0.037, 0.009), (0.034, 0.012)],
            segments=16,
            center=(x, -0.010, 0.0),
            scale_xy=(1.0, 1.36),
            mat=mats["sole"],
        )
        strap = make_lathe(
            f"shoe_strap_{side}",
            [(0.029, 0.036), (0.032, 0.043), (0.029, 0.048)],
            segments=14,
            center=(x, -0.005, 0.0),
            scale_xy=(1.0, 1.15),
            mat=mats["shoe"],
        )
        # Cute Honkai-chibi tapered legs: fuller soft thigh tapering neatly to slender ankle
        leg = make_lathe(
            f"leg_{side}",
            [
                (0.025, 0.038),
                (0.030, 0.105),
                (0.036, 0.185),
                (0.043, 0.265),
                (0.047, 0.340),
            ],
            segments=16,
            center=(x, 0.0, 0.0),
            mat=mats["skin"],
        )
        groups[f"leg_{side}"].extend([shoe, sole, strap, leg])

    # --- 2. Neat White Pleated Skirt + Pale Mint Grid Hem + Red Lantern Charm (Z=0.305..0.432) ---
    skirt = make_lathe(
        "skirt",
        [
            (0.136, 0.305),
            (0.128, 0.332),
            (0.114, 0.368),
            (0.100, 0.402),
            (0.088, 0.432),
        ],
        segments=32,
        scale_xy=(1.03, 0.90),
        mat=mats["white"],
        pleat_count=16,
        pleat_depth=0.007,
    )
    hem_band = make_lathe(
        "skirt_hem_mint",
        [(0.137, 0.312), (0.134, 0.326), (0.131, 0.333)],
        segments=32,
        scale_xy=(1.036, 0.906),
        mat=mats["grid_mint"],
        cap_bottom=False,
        cap_top=False,
        pleat_count=16,
        pleat_depth=0.007,
    )
    cord = make_swept_clump(
        "charm_cord",
        [
            (0.072, -0.074, 0.420, 0.0038, 0.0038),
            (0.082, -0.082, 0.394, 0.0038, 0.0038),
            (0.086, -0.087, 0.368, 0.0038, 0.0038),
        ],
        ring_segments=8,
        mat=mats["red"],
    )
    bm_c = bmesh.new()
    bmesh.ops.create_cube(bm_c, size=1.0)
    bmesh.ops.scale(bm_c, vec=(0.030, 0.015, 0.036), verts=bm_c.verts)
    bmesh.ops.bevel(bm_c, geom=list(bm_c.edges), offset=0.0035, segments=2, affect="EDGES")
    bmesh.ops.translate(bm_c, vec=(0.088, -0.089, 0.350), verts=bm_c.verts)
    charm_box = make_bmesh_object("charm_tablet", bm_c, mat=mats["red"], smooth=True)
    charm_tassel = make_lathe(
        "charm_tassel",
        [(0.009, 0.308), (0.006, 0.328), (0.004, 0.334)],
        segments=10,
        center=(0.088, -0.089, 0.0),
        mat=mats["red"],
    )
    groups["skirt"].extend([skirt, hem_band, cord, charm_box, charm_tassel])

    # --- 3. Trim Navy Traditional Cropped Jacket, Gold Trim, Frog Buttons, Collar & Neck (Z=0.415..0.568) ---
    jacket = make_lathe(
        "jacket",
        [
            (0.098, 0.415),
            (0.096, 0.448),
            (0.090, 0.486),
            (0.083, 0.524),
            (0.070, 0.552),
            (0.044, 0.566),
        ],
        segments=24,
        scale_xy=(1.04, 0.86),
        mat=mats["navy"],
    )
    jacket_hem = make_lathe(
        "jacket_hem_gold",
        [(0.100, 0.412), (0.102, 0.420), (0.100, 0.426)],
        segments=24,
        scale_xy=(1.046, 0.868),
        mat=mats["gold"],
        cap_bottom=False,
        cap_top=False,
    )
    collar = make_lathe(
        "inner_collar",
        [(0.045, 0.550), (0.043, 0.576), (0.039, 0.584)],
        segments=18,
        scale_xy=(1.0, 0.92),
        mat=mats["white"],
    )
    v_left = make_swept_clump(
        "gold_trim_v_l",
        catmull_rom_samples([
            (0.034, -0.046, 0.568, 0.0045, 0.0042),
            (0.017, -0.072, 0.530, 0.0045, 0.0042),
            (0.000, -0.082, 0.492, 0.0045, 0.0042),
            (0.000, -0.087, 0.418, 0.0045, 0.0042),
        ], 3),
        ring_segments=8,
        mat=mats["gold"],
    )
    v_right = make_swept_clump(
        "gold_trim_v_r",
        catmull_rom_samples([
            (-0.034, -0.046, 0.568, 0.0045, 0.0042),
            (-0.017, -0.072, 0.530, 0.0045, 0.0042),
            (0.000, -0.082, 0.492, 0.0045, 0.0042),
        ], 3),
        ring_segments=8,
        mat=mats["gold"],
    )
    neck = make_lathe("neck", [(0.034, 0.548), (0.032, 0.594)], segments=14, mat=mats["skin"])
    groups["torso"].extend([jacket, jacket_hem, collar, v_left, v_right, neck])

    for idx, fz in enumerate((0.478, 0.448)):
        fy = -0.083 - (0.003 if idx else 0.0)
        bar = make_swept_clump(
            f"frog_btn_{idx}",
            [(-0.020, fy, fz, 0.0045, 0.0045), (0.0, fy - 0.005, fz, 0.0045, 0.0045), (0.020, fy, fz, 0.0045, 0.0045)],
            ring_segments=8,
            mat=mats["gold"],
        )
        groups["torso"].append(bar)
        for sx in (-1.0, 1.0):
            knot = make_ellipsoid(
                f"frog_knot_{idx}_{int(sx)}",
                radii=(0.0058, 0.0058, 0.0058),
                location=(sx * 0.020, fy - 0.001, fz),
                segments=8,
                rings=6,
                mat=mats["gold"],
            )
            groups["torso"].append(knot)

    # --- 4. Sleek Cute Chibi Arms in Relaxed A-Pose ---
    for side, sx in (("l", 1.0), ("r", -1.0)):
        shoulder = make_ellipsoid(
            f"shoulder_{side}",
            radii=(0.034, 0.033, 0.033),
            location=(sx * 0.076, 0.0, 0.524),
            segments=12,
            rings=10,
            mat=mats["navy"],
        )
        sleeve = make_swept_clump(
            f"sleeve_{side}",
            catmull_rom_samples([
                (sx * 0.076, 0.0, 0.524, 0.033, 0.032),
                (sx * 0.126, -0.003, 0.476, 0.033, 0.032),
                (sx * 0.174, -0.006, 0.426, 0.037, 0.036),
            ], 3),
            ring_segments=12,
            mat=mats["navy"],
        )
        cuff = make_swept_clump(
            f"cuff_{side}",
            [
                (sx * 0.165, -0.005, 0.434, 0.040, 0.039),
                (sx * 0.190, -0.007, 0.408, 0.042, 0.041),
            ],
            ring_segments=12,
            mat=mats["gold"],
        )
        hand = make_ellipsoid(
            f"hand_{side}",
            radii=(0.028, 0.022, 0.024),
            location=(sx * 0.206, -0.010, 0.392),
            rotation=(0.0, sx * math.radians(44), 0.0),
            segments=12,
            rings=10,
            mat=mats["skin"],
        )
        thumb = make_ellipsoid(
            f"thumb_{side}",
            radii=(0.011, 0.009, 0.010),
            location=(sx * 0.196, -0.024, 0.402),
            segments=8,
            rings=6,
            mat=mats["skin"],
        )
        groups[f"arm_{side}"].extend([shoulder, sleeve, cuff, hand, thumb])

    # --- 5. Calligraphy Brush in Right Hand (x = -0.206, viewer's left) ---
    b_start = Vector((-0.190, -0.020, 0.356))
    b_dir = Vector((-0.68, -0.16, 0.72)).normalized()
    brush_handle = make_swept_clump(
        "brush_handle",
        [
            tuple(b_start + b_dir * 0.00) + (0.006, 0.006),
            tuple(b_start + b_dir * 0.06) + (0.007, 0.007),
            tuple(b_start + b_dir * 0.115) + (0.008, 0.008),
        ],
        ring_segments=8,
        mat=mats["brush_wood"],
    )
    brush_ferrule = make_swept_clump(
        "brush_ferrule",
        [tuple(b_start + b_dir * 0.110) + (0.0095, 0.0095), tuple(b_start + b_dir * 0.130) + (0.0095, 0.0095)],
        ring_segments=8,
        mat=mats["shoe"],
    )
    brush_bristle = make_swept_clump(
        "brush_bristle",
        [
            tuple(b_start + b_dir * 0.128) + (0.010, 0.010),
            tuple(b_start + b_dir * 0.148) + (0.0145, 0.0145),
            tuple(b_start + b_dir * 0.168) + (0.0085, 0.0085),
        ],
        ring_segments=10,
        mat=mats["bristle"],
    )
    brush_tip = make_swept_clump(
        "brush_tip_red",
        [tuple(b_start + b_dir * 0.164) + (0.009, 0.009), tuple(b_start + b_dir * 0.188) + (0.001, 0.001)],
        ring_segments=10,
        mat=mats["red"],
    )
    groups["hand_r"].extend([brush_handle, brush_ferrule, brush_bristle, brush_tip])

    # --- 6. Sculpted Honkai-Chibi Head (plump cheeks, short soft rounded chin) ---
    head = make_ellipsoid(
        "head_base",
        radii=HEAD_RADII,
        location=HEAD_CENTER,
        segments=28,
        rings=18,
        mat=mats["skin"],
    )
    for v in head.data.vertices:
        v.co = _deform_head_point(v.co)
    head.data.update()
    groups["head"].append(head)

    # --- 7. Cohesive Sculpted Mint Bob Hair + 5 Graceful Soft Front Bangs ---
    groups["hair_bob"].append(_make_sculpted_bob_shell(mats["hair"]))

    # Soft overlapping forehead bangs coming down cleanly to the brows/eye tops (like Honkai chibi)
    bang_specs = [
        # (name, x_top, x_mid, x_tip, y_tip, z_tip, width_mid, thick_mid)
        ("bang_center",   0.000,  0.006, -0.010, -0.214, 0.788, 0.064, 0.019),
        ("bang_l1",       0.044,  0.078,  0.066, -0.204, 0.802, 0.058, 0.019),
        ("bang_r1",      -0.044, -0.076, -0.064, -0.204, 0.798, 0.058, 0.019),
        ("bang_l2",       0.092,  0.158,  0.156, -0.172, 0.772, 0.058, 0.022),
        ("bang_r2",      -0.092, -0.158, -0.156, -0.172, 0.772, 0.058, 0.022),
        ("bang_cheek_l",  0.125,  0.216,  0.212, -0.112, 0.662, 0.052, 0.025),
        ("bang_cheek_r", -0.125, -0.216, -0.212, -0.112, 0.662, 0.052, 0.025),
    ]
    for bname, xt, xm, xtip, ytip, ztip, wm, tm in bang_specs:
        ctrl = [
            (xt * 0.42, -0.004, 1.012, 0.026, 0.016),
            (xm * 0.74, -0.146, 0.960, wm * 0.96, tm * 1.00),
            (xm, ytip - 0.004, (0.902 + ztip) * 0.5, wm, tm),
            (xtip, ytip, ztip, 0.004, 0.003),
        ]
        groups["bangs"].append(
            make_swept_clump(bname, catmull_rom_samples(ctrl, 3), ring_segments=8, mat=mats["bangs"])
        )

    # --- 8. Two Leaf-Shaped Sprout Ears (ear_l and ear_r) ---
    for side, sx in (("l", 1.0), ("r", -1.0)):
        base_x = sx * 0.132
        ctrl = [
            (base_x, 0.008, 0.965, 0.016, 0.012),
            (base_x + sx * 0.038, 0.004, 1.028, 0.050, 0.022),
            (base_x + sx * 0.078, -0.002, 1.096, 0.054, 0.020),
            (base_x + sx * 0.108, -0.006, 1.158, 0.026, 0.011),
            (base_x + sx * 0.120, -0.008, 1.186, 0.003, 0.003),
        ]
        leaf = make_swept_clump(f"sprout_ear_{side}", catmull_rom_samples(ctrl, 3), ring_segments=10, mat=mats["leaf"])
        vein_ctrl = [
            (base_x + sx * 0.014, -0.011, 0.988, 0.0045, 0.0045),
            (base_x + sx * 0.058, -0.017, 1.060, 0.0055, 0.0045),
            (base_x + sx * 0.098, -0.016, 1.140, 0.0035, 0.0035),
        ]
        vein = make_swept_clump(f"sprout_vein_{side}", catmull_rom_samples(vein_ctrl, 3), ring_segments=6, mat=mats["leaf_vein"])
        groups[f"ear_{side}"].extend([leaf, vein])

    return groups


def build_face_decals(mats: dict[str, bpy.types.Material]) -> tuple[bpy.types.Object, bpy.types.Object]:
    """Curved 0..1 UV decal meshes conforming cleanly to the deformed cheek surface."""
    face_eyes = make_curved_face_decal(
        "face_eyes",
        head_center=HEAD_CENTER,
        head_radii=HEAD_RADII,
        width_angle=math.radians(102.0),
        height_angle=math.radians(57.0),
        center_elev_angle=math.radians(-11.0),
        offset_out=0.0055,
        seg_x=16,
        seg_y=8,
        mat=mats["face_eyes"],
    )
    face_mouth = make_curved_face_decal(
        "face_mouth",
        head_center=HEAD_CENTER,
        head_radii=HEAD_RADII,
        width_angle=math.radians(40.0),
        height_angle=math.radians(17.5),
        center_elev_angle=math.radians(-38.0),
        offset_out=0.006,
        seg_x=10,
        seg_y=5,
        mat=mats["face_mouth"],
    )
    # Apply the exact same cheek/chin sculpt as head_base so decals stay flush with zero clipping!
    for decal in (face_eyes, face_mouth):
        for v in decal.data.vertices:
            v.co = _deform_head_point(v.co)
        decal.data.update()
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
    add_bone("hips", (0.0, 0.0, 0.355), (0.0, 0.0, 0.432), "root")
    add_bone("spine", (0.0, 0.0, 0.432), (0.0, 0.0, 0.496), "hips", True)
    add_bone("chest", (0.0, 0.0, 0.496), (0.0, 0.0, 0.556), "spine", True)
    add_bone("neck", (0.0, 0.0, 0.556), (0.0, 0.0, 0.588), "chest", True)
    add_bone("head", (0.0, 0.0, 0.588), (0.0, 0.0, 0.960), "neck", True)

    # Leaf sprout ears (lag behind head motion)
    add_bone("ear_l", (0.132, 0.008, 0.965), (0.246, -0.008, 1.180), "head")
    add_bone("ear_r", (-0.132, 0.008, 0.965), (-0.246, -0.008, 1.180), "head")

    # Bob hair secondary-motion bones (gentle follow-through on lower bob & cheek locks)
    add_bone("hair_back", (0.0, 0.145, 0.820), (0.0, 0.210, 0.610), "head")
    add_bone("hair_side_l", (0.195, -0.010, 0.805), (0.235, -0.030, 0.610), "head")
    add_bone("hair_side_r", (-0.195, -0.010, 0.805), (-0.235, -0.030, 0.610), "head")

    # Arms
    for side, sx in (("l", 1.0), ("r", -1.0)):
        add_bone(f"upper_arm_{side}", (sx * 0.076, 0.0, 0.524), (sx * 0.132, -0.003, 0.468), "chest")
        add_bone(f"lower_arm_{side}", (sx * 0.132, -0.003, 0.468), (sx * 0.190, -0.007, 0.408), f"upper_arm_{side}", True)
        add_bone(f"hand_{side}", (sx * 0.190, -0.007, 0.408), (sx * 0.224, -0.012, 0.376), f"lower_arm_{side}", True)

    # Legs (longer ~30% chibi legs)
    for side, sx in (("l", 1.0), ("r", -1.0)):
        x = sx * 0.054
        add_bone(f"upper_leg_{side}", (x, 0.0, 0.335), (x, 0.0, 0.185), "hips")
        add_bone(f"lower_leg_{side}", (x, 0.0, 0.185), (x, 0.0, 0.042), f"upper_leg_{side}", True)
        add_bone(f"foot_{side}", (x, 0.0, 0.042), (x, -0.055, 0.012), f"lower_leg_{side}", True)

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


def weight_hair_bob(obj: bpy.types.Object, arm_obj: bpy.types.Object) -> None:
    """Weight upper bob rigidly to `head` and lower bob smoothly to `hair_back`/`hair_side_l`/`hair_side_r`."""
    attach_armature_modifier(obj, arm_obj)
    vg_head = obj.vertex_groups.new(name="head")
    vg_back = obj.vertex_groups.new(name="hair_back")
    vg_l = obj.vertex_groups.new(name="hair_side_l")
    vg_r = obj.vertex_groups.new(name="hair_side_r")

    for v in obj.data.vertices:
        # Sway weight ramps smoothly from 0 at Z >= 0.85 down to 0.62 at hem Z <= 0.62
        sway = 0.62 * _smoothstep(0.85, 0.62, v.co.z)
        if sway <= 1e-4:
            vg_head.add([v.index], 1.0, "REPLACE")
            continue
        # Distribute sway smoothly by horizontal direction (+X left, -X right, +Y back)
        az = math.atan2(v.co.x, max(-0.25, v.co.y))  # 0 at back (+Y), +pi/2 at +X, -pi/2 at -X
        w_l = _smoothstep(math.radians(28.0), math.radians(78.0), az)
        w_r = _smoothstep(math.radians(28.0), math.radians(78.0), -az)
        w_b = max(0.0, 1.0 - w_l - w_r)
        s_sum = w_l + w_r + w_b or 1.0
        vg_head.add([v.index], 1.0 - sway, "REPLACE")
        if w_b > 1e-4:
            vg_back.add([v.index], sway * (w_b / s_sum), "REPLACE")
        if w_l > 1e-4:
            vg_l.add([v.index], sway * (w_l / s_sum), "REPLACE")
        if w_r > 1e-4:
            vg_r.add([v.index], sway * (w_r / s_sum), "REPLACE")


def weight_bangs(obj: bpy.types.Object, arm_obj: bpy.types.Object) -> None:
    """Weight forehead bangs mostly to `head`, with cheek-side tips subtly following `hair_side_l`/`r`."""
    attach_armature_modifier(obj, arm_obj)
    vg_head = obj.vertex_groups.new(name="head")
    vg_l = obj.vertex_groups.new(name="hair_side_l")
    vg_r = obj.vertex_groups.new(name="hair_side_r")
    for v in obj.data.vertices:
        sway = 0.38 * _smoothstep(0.79, 0.67, v.co.z) * _smoothstep(0.14, 0.20, abs(v.co.x))
        if sway <= 1e-4:
            vg_head.add([v.index], 1.0, "REPLACE")
        elif v.co.x >= 0.0:
            vg_head.add([v.index], 1.0 - sway, "REPLACE")
            vg_l.add([v.index], sway, "REPLACE")
        else:
            vg_head.add([v.index], 1.0 - sway, "REPLACE")
            vg_r.add([v.index], sway, "REPLACE")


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
    hair_bob_mesh = join_objects(groups["hair_bob"], "ge_chan_hair")
    bangs_mesh = join_objects(groups["bangs"], "ge_chan_bangs")
    ear_l_mesh = join_objects(groups["ear_l"], "ge_chan_ear_l")
    ear_r_mesh = join_objects(groups["ear_r"], "ge_chan_ear_r")
    brush_mesh = join_objects(groups["hand_r"], "ge_chan_brush")

    # Torso (jacket + gold V-trim + frog buttons + collar + neck): hips -> spine -> chest
    weight_limb_chain(
        torso_mesh, arm_obj, ["hips", "spine", "chest"],
        axis_fn=lambda p: p.z,
        splits=[0.436, 0.496],
        blend_width=0.028,
    )
    weight_rigid(skirt_mesh, arm_obj, "hips")

    # Arms: smooth blend along |x| from shoulder (0.076) -> elbow (0.132) -> wrist (0.190)
    weight_limb_chain(
        arm_l_mesh, arm_obj, ["upper_arm_l", "lower_arm_l", "hand_l"],
        axis_fn=lambda p: p.x,
        splits=[0.132, 0.188],
        blend_width=0.018,
    )
    weight_limb_chain(
        arm_r_mesh, arm_obj, ["upper_arm_r", "lower_arm_r", "hand_r"],
        axis_fn=lambda p: -p.x,
        splits=[0.132, 0.188],
        blend_width=0.018,
    )

    # Legs: smooth blend along -z from hip (0.335) -> knee (0.185) -> ankle (0.042)
    weight_limb_chain(
        leg_l_mesh, arm_obj, ["upper_leg_l", "lower_leg_l", "foot_l"],
        axis_fn=lambda p: -p.z,
        splits=[-0.185, -0.042],
        blend_width=0.022,
    )
    weight_limb_chain(
        leg_r_mesh, arm_obj, ["upper_leg_r", "lower_leg_r", "foot_r"],
        axis_fn=lambda p: -p.z,
        splits=[-0.185, -0.042],
        blend_width=0.022,
    )

    # Head, face decals, hair secondary motion, ears, brush
    weight_rigid(head_mesh, arm_obj, "head")
    weight_rigid(face_eyes, arm_obj, "head")
    weight_rigid(face_mouth, arm_obj, "head")
    weight_hair_bob(hair_bob_mesh, arm_obj)
    weight_bangs(bangs_mesh, arm_obj)
    weight_rigid(ear_l_mesh, arm_obj, "ear_l")
    weight_rigid(ear_r_mesh, arm_obj, "ear_r")
    weight_rigid(brush_mesh, arm_obj, "hand_r")

    return [
        torso_mesh, skirt_mesh, arm_l_mesh, arm_r_mesh, leg_l_mesh, leg_r_mesh,
        head_mesh, hair_bob_mesh, bangs_mesh, face_eyes, face_mouth,
        ear_l_mesh, ear_r_mesh, brush_mesh,
    ]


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

    # 1. idle (3.2s = 96 frames): living breathing, subtle weight shift, curious head tilt,
    #    and leaf sprouts + bob hair lagging ~0.2s behind primary body motion.
    def anim_idle(arm):
        end = 96
        for f in range(0, end + 1, 6):
            p = 2.0 * math.pi * f / end  # 1 full weight-shift cycle
            b = 2.0 * p                  # 2 gentle breathing cycles per loop
            lag = 0.42                   # ~0.21s phase lag for ears and hair

            breath = 0.5 - 0.5 * math.cos(b)          # 0 -> 1 -> 0 smoothly
            sway = math.sin(p)                        # -1 .. +1 weight shift
            sway_lag = math.sin(p - lag)
            breath_lag = 0.5 - 0.5 * math.cos(b - lag * 1.4)

            # Subtle grounded weight shift + gentle vertical breathing float
            _key_world(arm, "hips", f, world_euler_deg=(0.0, sway * 2.2, sway * 1.5), world_loc=(sway * 0.010, 0.0, breath * 0.011))
            _key_world(arm, "spine", f, world_euler_deg=(-breath * 2.4, -sway * 1.6, 0.0))
            _key_world(arm, "chest", f, world_euler_deg=(-breath * 2.6, -sway * 1.4, -sway * 1.2))
            _key_world(arm, "head", f, world_euler_deg=(breath * 1.6, sway * 4.2, sway * 2.8))

            # Counter-rotate legs slightly so feet stay visually planted during hip shift
            _key_world(arm, "upper_leg_l", f, world_euler_deg=(0.0, -sway * 2.4, 0.0))
            _key_world(arm, "upper_leg_r", f, world_euler_deg=(0.0, -sway * 2.4, 0.0))

            # Soft relaxed arm breathing float (slight lag)
            arm_l_lift = breath_lag * 4.5 + max(0.0, sway) * 2.0
            arm_r_lift = breath_lag * 4.5 + max(0.0, -sway) * 2.0
            _key_world(arm, "upper_arm_l", f, world_euler_deg=(0.0, -arm_l_lift, -2.0))
            _key_world(arm, "upper_arm_r", f, world_euler_deg=(0.0, arm_r_lift, 2.0))
            _key_world(arm, "lower_arm_l", f, world_euler_deg=(0.0, -breath_lag * 2.5, 0.0))
            _key_world(arm, "lower_arm_r", f, world_euler_deg=(0.0, breath_lag * 2.5, 0.0))

            # Secondary lag: leaf sprouts & bob hair trail behind sway and breath
            _key_world(arm, "ear_l", f, world_euler_deg=(breath_lag * 3.0, -sway_lag * 7.5 - breath_lag * 4.0, 0.0))
            _key_world(arm, "ear_r", f, world_euler_deg=(breath_lag * 3.0, -sway_lag * 7.5 + breath_lag * 4.0, 0.0))
            _key_world(arm, "hair_back", f, world_euler_deg=(breath_lag * 4.0, -sway_lag * 4.5, 0.0))
            _key_world(arm, "hair_side_l", f, world_euler_deg=(0.0, -sway_lag * 5.0 - breath_lag * 2.5, 0.0))
            _key_world(arm, "hair_side_r", f, world_euler_deg=(0.0, -sway_lag * 5.0 + breath_lag * 2.5, 0.0))

    # 2. hop (0.6s = 18 frames, forward 0.6 units along -Y in Blender = +Z in glTF for diorama.ts)
    def anim_hop(arm):
        for f, fwd, up, lean, leg_swing, arm_lift, arm_fwd, ear_lag, hair_lag in [
            (0,  0.00,  0.00,  0.0,   0.0,   0.0,  0.0,   0.0,   0.0),
            (4,  0.04, -0.04, 10.0, -14.0, -10.0,  8.0,  10.0,  -6.0),
            (9,  0.30,  0.22, -6.0,  22.0,  34.0, 22.0, -16.0,  14.0),
            (14, 0.56, -0.03,  8.0, -10.0,  -8.0,  6.0,  12.0, -10.0),
            (18, 0.60,  0.00,  0.0,   0.0,   0.0,  0.0,   0.0,   0.0),
        ]:
            _key_world(arm, "root", f, world_loc=(0.0, -fwd, up))
            _key_world(arm, "spine", f, world_euler_deg=(lean, 0.0, 0.0))
            _key_world(arm, "head", f, world_euler_deg=(-lean * 0.45, 0.0, 0.0))
            _key_world(arm, "upper_leg_l", f, world_euler_deg=(leg_swing, 0.0, 0.0))
            _key_world(arm, "upper_leg_r", f, world_euler_deg=(-leg_swing * 0.6, 0.0, 0.0))
            _key_world(arm, "upper_arm_l", f, world_euler_deg=(0.0, -arm_lift, -arm_fwd))
            _key_world(arm, "upper_arm_r", f, world_euler_deg=(0.0,  arm_lift,  arm_fwd))
            _key_world(arm, "ear_l", f, world_euler_deg=(ear_lag, 0.0, 0.0))
            _key_world(arm, "ear_r", f, world_euler_deg=(ear_lag, 0.0, 0.0))
            _key_world(arm, "hair_back", f, world_euler_deg=(hair_lag, 0.0, 0.0))
            _key_world(arm, "hair_side_l", f, world_euler_deg=(0.0, -hair_lag * 0.6, 0.0))
            _key_world(arm, "hair_side_r", f, world_euler_deg=(0.0,  hair_lag * 0.6, 0.0))

    # 3. cheer (1.4s = 42 frames): jubilant double-bounce celebration (3 stars & cleared region).
    #    Arms lift forward-outward cleanly in front of the bob so hands & brush stay well clear of hair/cheeks.
    def anim_cheer(arm):
        for f, z_up, arm_up, arm_fwd, elbow_up, head_roll, ear_perk, hair_flare in [
            (0,   0.000,  0.0,  0.0,  0.0,  0.0,   0.0,  0.0),
            (6,  -0.024, 24.0, 22.0,  6.0, -4.0,  -8.0, -5.0),
            (13,  0.095, 62.0, 36.0, 10.0,  8.0,  16.0, 12.0),
            (21, -0.010, 44.0, 30.0,  6.0, -7.0,  -5.0, -6.0),
            (29,  0.090, 66.0, 38.0, 12.0,  8.0,  18.0, 13.0),
            (36,  0.015, 28.0, 22.0,  6.0, -2.0,   4.0,  4.0),
            (42,  0.000,  0.0,  0.0,  0.0,  0.0,   0.0,  0.0),
        ]:
            _key_world(arm, "hips", f, world_loc=(0.0, 0.0, z_up))
            _key_world(arm, "chest", f, world_euler_deg=(-5.5 if z_up > 0 else 2.5, head_roll * 0.25, 0.0))
            _key_world(arm, "head", f, world_euler_deg=(-5.0 if z_up > 0 else 1.5, head_roll, 0.0))
            # Lift arms forward-up (-Z yaw swings +X arm forward toward -Y) cleanly clear of bob hair & cheeks
            _key_world(arm, "upper_arm_l", f, world_euler_deg=(0.0, -arm_up, -arm_fwd))
            _key_world(arm, "upper_arm_r", f, world_euler_deg=(0.0,  arm_up * 0.88,  arm_fwd * 0.62))
            _key_world(arm, "lower_arm_l", f, world_euler_deg=(0.0, -elbow_up, -6.0))
            _key_world(arm, "lower_arm_r", f, world_euler_deg=(0.0,  elbow_up * 0.8,  4.0))
            # Joyful kick-tuck on jumps
            leg_k = 12.0 if z_up > 0.04 else 0.0
            _key_world(arm, "upper_leg_l", f, world_euler_deg=(leg_k, -4.0 if z_up > 0.04 else 0.0, 0.0))
            _key_world(arm, "upper_leg_r", f, world_euler_deg=(leg_k,  4.0 if z_up > 0.04 else 0.0, 0.0))
            _key_world(arm, "lower_leg_l", f, world_euler_deg=(-leg_k * 1.4, 0.0, 0.0))
            _key_world(arm, "lower_leg_r", f, world_euler_deg=(-leg_k * 1.4, 0.0, 0.0))
            # Lagging ears & hair bounce
            _key_world(arm, "ear_l", f, world_euler_deg=(0.0, -ear_perk, 0.0))
            _key_world(arm, "ear_r", f, world_euler_deg=(0.0,  ear_perk, 0.0))
            _key_world(arm, "hair_back", f, world_euler_deg=(hair_flare, 0.0, 0.0))
            _key_world(arm, "hair_side_l", f, world_euler_deg=(0.0, -hair_flare * 0.9, 0.0))
            _key_world(arm, "hair_side_r", f, world_euler_deg=(0.0,  hair_flare * 0.9, 0.0))

    # 4. wave (1.5s = 45 frames): warm encouraging celebration (2 stars) & friendly greeting.
    def anim_wave(arm):
        for f, z_bob, body_roll, arm_up, arm_fwd, forearm_wave, head_roll, ear_w, hair_w in [
            (0,   0.000,  0.0,  0.0,  0.0,   0.0,  0.0,   0.0,  0.0),
            (8,   0.022, -4.5, 56.0, 48.0, -16.0, -6.0,  11.0,  6.0),
            (16,  0.008, -5.5, 60.0, 50.0,  20.0, -8.0,  -6.0, -5.0),
            (24,  0.024, -4.5, 56.0, 48.0, -18.0, -6.0,  11.0,  6.0),
            (32,  0.008, -5.5, 60.0, 50.0,  18.0, -8.0,  -6.0, -5.0),
            (39,  0.004, -2.5, 34.0, 30.0,  -4.0, -3.0,   4.0,  2.0),
            (45,  0.000,  0.0,  0.0,  0.0,   0.0,  0.0,   0.0,  0.0),
        ]:
            _key_world(arm, "hips", f, world_loc=(0.0, 0.0, z_bob))
            _key_world(arm, "spine", f, world_euler_deg=(0.0, body_roll, 0.0))
            _key_world(arm, "head", f, world_euler_deg=(-2.0 if z_bob > 0.01 else 0.0, head_roll, 0.0))
            _key_world(arm, "upper_arm_l", f, world_euler_deg=(0.0, -arm_up, -arm_fwd))
            _key_world(arm, "lower_arm_l", f, world_euler_deg=(0.0, forearm_wave, -6.0))
            _key_world(arm, "upper_arm_r", f, world_euler_deg=(0.0, 10.0 if z_bob > 0 else 0.0, 14.0 if z_bob > 0 else 0.0))
            _key_world(arm, "ear_l", f, world_euler_deg=(0.0, -ear_w, 0.0))
            _key_world(arm, "ear_r", f, world_euler_deg=(0.0,  ear_w * 0.5, 0.0))
            _key_world(arm, "hair_back", f, world_euler_deg=(0.0, hair_w * 0.8, 0.0))
            _key_world(arm, "hair_side_l", f, world_euler_deg=(0.0, -hair_w, 0.0))
            _key_world(arm, "hair_side_r", f, world_euler_deg=(0.0,  hair_w * 0.6, 0.0))

    # 5. worried (1.4s = 42 frames): cute bashful/worried dip, drooping ears & hair lag (wrong answer / 1 star)
    def anim_worried(arm):
        for f, z_dip, spine_x, head_x, head_y, arm_fwd, ear_droop, hair_s in [
            (0,   0.000, 0.0,  0.0,  0.0,  0.0,   0.0,  0.0),
            (8,  -0.022, 7.0, 14.0, -5.0, 16.0, -20.0, -5.0),
            (18, -0.018, 5.5, 17.0,  5.0, 14.0, -25.0,  5.0),
            (30, -0.016, 4.5, 14.0, -4.0, 12.0, -19.0, -4.0),
            (42,  0.000, 0.0,  0.0,  0.0,  0.0,   0.0,  0.0),
        ]:
            _key_world(arm, "hips", f, world_loc=(0.0, 0.0, z_dip))
            _key_world(arm, "spine", f, world_euler_deg=(spine_x, 0.0, 0.0))
            _key_world(arm, "head", f, world_euler_deg=(head_x, head_y, 0.0))
            _key_world(arm, "upper_arm_l", f, world_euler_deg=(0.0, 10.0, -arm_fwd))
            _key_world(arm, "upper_arm_r", f, world_euler_deg=(0.0, -10.0, arm_fwd))
            _key_world(arm, "ear_l", f, world_euler_deg=(0.0, -ear_droop, 0.0))
            _key_world(arm, "ear_r", f, world_euler_deg=(0.0,  ear_droop, 0.0))
            _key_world(arm, "hair_back", f, world_euler_deg=(-4.0 if z_dip < 0 else 0.0, hair_s, 0.0))
            _key_world(arm, "hair_side_l", f, world_euler_deg=(0.0, hair_s, 0.0))
            _key_world(arm, "hair_side_r", f, world_euler_deg=(0.0, hair_s, 0.0))

    # 6. talk (1.6s = 48 frames): expressive dialogue gesture loop (head nods, warm hand gestures, ear/hair lag)
    def anim_talk(arm):
        end = 48
        for f in range(0, end + 1, 6):
            p = 2.0 * math.pi * f / end
            lag = 0.45
            nod = math.sin(2.0 * p)
            gest = 0.5 - 0.5 * math.cos(p)
            sway = math.sin(p)
            sway_lag = math.sin(p - lag)

            _key_world(arm, "hips", f, world_loc=(sway * 0.006, 0.0, abs(nod) * 0.008))
            _key_world(arm, "spine", f, world_euler_deg=(3.0 + nod * 2.0, sway * 2.0, sway * 2.5))
            _key_world(arm, "chest", f, world_euler_deg=(2.0 + nod * 1.5, sway * 1.5, sway * 2.0))
            _key_world(arm, "head", f, world_euler_deg=(nod * 5.5, sway * 4.5, sway * 3.5))
            # Left hand gestures warmly forward (well clear of bob hair), right brush hand bobs subtly
            _key_world(arm, "upper_arm_l", f, world_euler_deg=(0.0, -(18.0 + gest * 24.0), -(24.0 + gest * 18.0)))
            _key_world(arm, "lower_arm_l", f, world_euler_deg=(0.0, -(8.0 + nod * 10.0), -8.0))
            _key_world(arm, "upper_arm_r", f, world_euler_deg=(0.0, 10.0 + gest * 12.0, 14.0 + gest * 10.0))
            _key_world(arm, "lower_arm_r", f, world_euler_deg=(0.0, 6.0 - nod * 6.0, 4.0))
            # Lagging ears & bob hair
            _key_world(arm, "ear_l", f, world_euler_deg=(-math.sin(2.0 * p - lag) * 5.0, -sway_lag * 7.0, 0.0))
            _key_world(arm, "ear_r", f, world_euler_deg=(-math.sin(2.0 * p - lag) * 5.0, -sway_lag * 7.0, 0.0))
            _key_world(arm, "hair_back", f, world_euler_deg=(-math.sin(2.0 * p - lag) * 4.5, -sway_lag * 4.5, 0.0))
            _key_world(arm, "hair_side_l", f, world_euler_deg=(0.0, -sway_lag * 5.0, 0.0))
            _key_world(arm, "hair_side_r", f, world_euler_deg=(0.0, -sway_lag * 5.0, 0.0))

    create_clip(arm_obj, "idle", 96, anim_idle)
    create_clip(arm_obj, "hop", 18, anim_hop)
    create_clip(arm_obj, "cheer", 42, anim_cheer)
    create_clip(arm_obj, "wave", 45, anim_wave)
    create_clip(arm_obj, "worried", 42, anim_worried)
    create_clip(arm_obj, "talk", 48, anim_talk)
    bpy.ops.object.mode_set(mode="OBJECT")


def main() -> None:
    clear_scene()
    mats = build_materials()
    groups = build_body_parts(mats)
    face_eyes, face_mouth = build_face_decals(mats)
    arm_obj = build_armature()
    meshes = bind_meshes_to_armature(arm_obj, groups, face_eyes, face_mouth)
    build_animations(arm_obj)

    tris = count_triangles(meshes)
    print(f"Ge-chan triangle count: {tris} (budget <= 12000)")
    assert tris <= 12000, f"Exceeded 12k triangle budget: {tris}"

    # Render pose checks (cheer, wave, worried, talk) to verify zero clipping & clean skinning
    for clip_name, frame_num in (("cheer", 13), ("wave", 16), ("worried", 18), ("talk", 24)):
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
    expected_clips = {"idle", "hop", "cheer", "wave", "worried", "talk"}
    assert expected_clips.issubset(clip_names), f"Missing clips: {expected_clips - clip_names}"
    print("Ge-chan export verified successfully!")


if __name__ == "__main__":
    main()
