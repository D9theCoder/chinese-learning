"""Build Xiao Deng (xiao-deng.glb) procedurally in headless Blender 5.2.5 LTS.

Named top-level nodes for code-driven animation in three.js:
    body, cap_top, cap_bottom, tassel, hand_l, hand_r, face_eyes, face_mouth
Materials:
    paper (glow target in three.js), lacquer, gold, face_eyes_mat, face_mouth_mat

Run:
    ~/opt/blender-5.2.5-linux-x64/blender -b --python scripts/art/build_xiao_deng.py
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (
    assign_material,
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

OUT_GLB = "public/world/models/xiao-deng.glb"
PREVIEW_DIR = "/home/kevin/coding/express-art-inbox/models/xiao-deng"
EYES_TEX = "/home/kevin/coding/express-art-inbox/models/xiao-deng/tex_eyes.png"
MOUTH_TEX = "/home/kevin/coding/express-art-inbox/models/xiao-deng/tex_mouth.png"

BODY_CENTER = (0.0, 0.0, 0.44)
BODY_RADII = (0.242, 0.242, 0.195)


def set_origin_to_point(obj: bpy.types.Object, point: tuple[float, float, float]) -> None:
    """Shift mesh vertices so object origin sits at `point` without moving world geometry."""
    p = Vector(point)
    for v in obj.data.vertices:
        v.co -= p
    obj.data.update()
    obj.location = p


def generate_face_textures() -> None:
    """Create crisp transparent 512x256 RGBA eye & mouth textures matching xiao-deng/turnaround.png."""
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    # Build via pure Blender Image API (zero external dependency inside Blender's bundled Python)
    w, h = 512, 256

    def save_rgba(path: str, buf: list[float]) -> None:
        im = bpy.data.images.new(os.path.basename(path), width=w, height=h, alpha=True)
        im.pixels.foreach_set(buf)
        im.filepath_raw = path
        im.file_format = "PNG"
        im.save()
        bpy.data.images.remove(im)

    # --- Eyes + soft rosy cheeks (two big warm dark-amber chibi eyes with bright specular dots) ---
    eyes_buf = [0.0] * (w * h * 4)

    def blend_pixel(buf, x, y, r, g, b, a):
        if x < 0 or x >= w or y < 0 or y >= h or a <= 0.0:
            return
        idx = (y * w + x) * 4
        oa = buf[idx + 3]
        out_a = a + oa * (1.0 - a)
        if out_a <= 1e-6:
            return
        buf[idx + 0] = (r * a + buf[idx + 0] * oa * (1.0 - a)) / out_a
        buf[idx + 1] = (g * a + buf[idx + 1] * oa * (1.0 - a)) / out_a
        buf[idx + 2] = (b * a + buf[idx + 2] * oa * (1.0 - a)) / out_a
        buf[idx + 3] = out_a

    def draw_ellipse(buf, cx, cy, rx, ry, col, soft=1.8):
        x0 = max(0, int(cx - rx - soft - 2))
        x1 = min(w - 1, int(cx + rx + soft + 2))
        y0 = max(0, int(cy - ry - soft - 2))
        y1 = min(h - 1, int(cy + ry + soft + 2))
        r, g, b, max_a = col
        for py in range(y0, y1 + 1):
            dy = (py - cy) / ry
            for px in range(x0, x1 + 1):
                dx = (px - cx) / rx
                d = math.sqrt(dx * dx + dy * dy)
                edge = (1.0 - d) * min(rx, ry) / soft
                a = max(0.0, min(1.0, edge)) * max_a
                if a > 0.0:
                    blend_pixel(buf, px, py, r, g, b, a)

    for sign in (-1, 1):
        ecx = w * 0.5 + sign * 112.0
        ecy = h * 0.56
        # Soft rosy blush below outer eye corner
        draw_ellipse(eyes_buf, ecx + sign * 36.0, ecy - 68.0, 44.0, 22.0, (0.92, 0.36, 0.28, 0.42), soft=18.0)
        # Outer dark espresso-brown eye rim
        draw_ellipse(eyes_buf, ecx, ecy, 44.0, 48.0, (0.16, 0.05, 0.02, 1.0), soft=2.0)
        # Warm glowing honey-amber lower iris crescent
        draw_ellipse(eyes_buf, ecx, ecy - 6.0, 35.0, 37.0, (0.68, 0.30, 0.05, 1.0), soft=2.5)
        # Bright golden-amber bottom sheen
        draw_ellipse(eyes_buf, ecx, ecy - 18.0, 25.0, 18.0, (0.94, 0.58, 0.14, 0.85), soft=4.0)
        # Deep warm brown pupil core
        draw_ellipse(eyes_buf, ecx, ecy + 4.0, 26.0, 28.0, (0.14, 0.04, 0.02, 1.0), soft=2.0)
        # Main upper-left white catchlight
        draw_ellipse(eyes_buf, ecx - 14.0, ecy + 16.0, 12.0, 13.0, (1.0, 0.99, 0.96, 1.0), soft=1.4)
        # Tiny warm secondary lower-right sparkle
        draw_ellipse(eyes_buf, ecx + 14.0, ecy - 16.0, 5.5, 5.5, (1.0, 0.92, 0.72, 0.95), soft=1.2)

    save_rgba(EYES_TEX, eyes_buf)

    # --- Happy open cute D-smile mouth ---
    mouth_buf = [0.0] * (w * h * 4)
    mcx, mcy = w * 0.5, h * 0.56
    for py in range(40, h - 40):
        for px in range(150, w - 150):
            dx = (px - mcx) / 62.0
            # Top lip gently curved down slightly, bottom lip deep U arc
            top_y = mcy + 18.0 - 7.0 * (1.0 - min(1.0, dx * dx))
            bot_y = mcy + 18.0 - 54.0 * max(0.0, 1.0 - dx * dx)
            if abs(dx) <= 1.08 and py <= top_y + 7.0 and py >= bot_y - 7.0:
                # Signed distance inside D-mouth
                d_top = top_y - py
                d_bot = py - bot_y
                d_side = (1.0 - abs(dx)) * 62.0
                inside_dist = min(d_top, d_bot, d_side)
                if inside_dist > -6.0:
                    if inside_dist < 0.0:
                        # Dark brown outline stroke
                        a = max(0.0, min(1.0, (inside_dist + 6.0) / 2.2))
                        blend_pixel(mouth_buf, px, py, 0.24, 0.08, 0.04, a)
                    else:
                        # Inside mouth: dark interior upper, warm coral tongue lower
                        tongue_y = mcy - 8.0 - 12.0 * (dx * dx)
                        if py < tongue_y:
                            blend_pixel(mouth_buf, px, py, 0.94, 0.42, 0.34, 1.0)
                        else:
                            blend_pixel(mouth_buf, px, py, 0.42, 0.12, 0.10, 1.0)
    save_rgba(MOUTH_TEX, mouth_buf)


def build_body(paper_mat: bpy.types.Material) -> bpy.types.Object:
    """Build plump horizontally-ribbed oval lantern body with gentle 8-lobe fluting."""
    bm = bmesh.new()
    cx, cy, cz = BODY_CENTER
    rx, ry, rz = BODY_RADII
    u_segs = 40
    v_rings = 28

    rings = []
    for iv in range(1, v_rings):
        t = iv / v_rings  # 0 (bottom) to 1 (top)
        phi = (t - 0.5) * math.pi  # -pi/2 .. +pi/2
        # Soft pumpkin-lantern squash profile
        r_base = math.cos(phi) ** 0.86
        z = cz + rz * math.sin(phi)
        # 8 gentle horizontal bamboo rib bulges along height
        rib_bump = 1.0 + 0.026 * math.sin(t * 8.0 * 2.0 * math.pi) * (math.cos(phi) ** 0.5)
        ring = []
        for iu in range(u_segs):
            ang = 2.0 * math.pi * iu / u_segs
            # 8 subtle vertical lantern panel flutes
            flute = 1.0 + 0.018 * abs(math.sin(ang * 4.0)) * (math.cos(phi) ** 0.7)
            r = r_base * rib_bump * flute
            ring.append(bm.verts.new((cx + rx * r * math.cos(ang), cy + ry * r * math.sin(ang), z)))
        rings.append(ring)

    pole_bot = bm.verts.new((cx, cy, cz - rz))
    pole_top = bm.verts.new((cx, cy, cz + rz))

    for iu in range(u_segs):
        iun = (iu + 1) % u_segs
        bm.faces.new((pole_bot, rings[0][iun], rings[0][iu]))
        bm.faces.new((rings[-1][iu], rings[-1][iun], pole_top))

    for iv in range(len(rings) - 1):
        r0, r1 = rings[iv], rings[iv + 1]
        for iu in range(u_segs):
            iun = (iu + 1) % u_segs
            bm.faces.new((r0[iu], r0[iun], r1[iun], r1[iu]))

    obj = make_bmesh_object("body", bm, mat=paper_mat, smooth=True)
    set_origin_to_point(obj, BODY_CENTER)
    return obj


def build_caps(lacquer_mat: bpy.types.Material, gold_mat: bpy.types.Material) -> tuple[bpy.types.Object, bpy.types.Object]:
    # --- cap_top (Z = 0.615 .. 0.765) ---
    top_gold_ring = make_lathe(
        "top_gold_ring",
        [(0.120, 0.612), (0.128, 0.625), (0.128, 0.642), (0.118, 0.650)],
        segments=28,
        mat=gold_mat,
    )
    top_lacquer = make_lathe(
        "top_lacquer",
        [(0.100, 0.646), (0.104, 0.660), (0.102, 0.692), (0.090, 0.706), (0.000, 0.710)],
        segments=28,
        mat=lacquer_mat,
        cap_top=False,
    )
    # Brass hanging ring loop at crown
    loop_pts = []
    loop_r = 0.028
    loop_cz = 0.732
    for k in range(17):
        ang = 2.0 * math.pi * k / 16.0
        loop_pts.append((loop_r * math.cos(ang), 0.0, loop_cz + loop_r * math.sin(ang), 0.0075, 0.0075))
    top_loop = make_swept_clump("top_loop", loop_pts, ring_segments=8, mat=gold_mat, cap_start=False, cap_end=False)
    cap_top = join_objects([top_gold_ring, top_lacquer, top_loop], "cap_top")
    set_origin_to_point(cap_top, (0.0, 0.0, 0.625))

    # --- cap_bottom (Z = 0.195 .. 0.270) ---
    bot_gold_ring = make_lathe(
        "bot_gold_ring",
        [(0.116, 0.232), (0.124, 0.240), (0.124, 0.256), (0.115, 0.268)],
        segments=28,
        mat=gold_mat,
    )
    bot_lacquer = make_lathe(
        "bot_lacquer",
        [(0.000, 0.194), (0.082, 0.198), (0.094, 0.210), (0.094, 0.236)],
        segments=28,
        mat=lacquer_mat,
        cap_bottom=False,
    )
    cap_bottom = join_objects([bot_gold_ring, bot_lacquer], "cap_bottom")
    set_origin_to_point(cap_bottom, (0.0, 0.0, 0.240))
    return cap_top, cap_bottom


def build_tassel(lacquer_mat: bpy.types.Material, gold_mat: bpy.types.Material) -> bpy.types.Object:
    """Build braided red-and-gold dangling silk tassel with pivot at cap_bottom base (Z=0.195)."""
    parts = []
    cord = make_lathe("tassel_cord", [(0.009, 0.150), (0.009, 0.198)], segments=10, mat=gold_mat)
    bead = make_ellipsoid("tassel_bead", radii=(0.022, 0.022, 0.019), location=(0.0, 0.0, 0.145), segments=14, rings=10, mat=lacquer_mat)
    collar = make_lathe("tassel_collar", [(0.017, 0.120), (0.020, 0.132)], segments=14, mat=gold_mat)
    core = make_lathe("tassel_core", [(0.032, 0.014), (0.025, 0.068), (0.016, 0.124)], segments=16, mat=lacquer_mat)
    parts.extend([cord, bead, collar, core])

    # Alternating gold and cinnabar outer braided strands for rich silhouette
    for i in range(8):
        ang = 2.0 * math.pi * i / 8.0
        mat = gold_mat if i % 2 == 0 else lacquer_mat
        ctrl = [
            (0.012 * math.cos(ang), 0.012 * math.sin(ang), 0.122, 0.007, 0.007),
            (0.022 * math.cos(ang), 0.022 * math.sin(ang), 0.068, 0.009, 0.009),
            (0.030 * math.cos(ang), 0.030 * math.sin(ang), 0.012, 0.007, 0.007),
        ]
        parts.append(make_swept_clump(f"tassel_strand_{i}", ctrl, ring_segments=6, mat=mat))

    tassel = join_objects(parts, "tassel")
    set_origin_to_point(tassel, (0.0, 0.0, 0.195))
    return tassel


def build_hands(gold_mat: bpy.types.Material) -> tuple[bpy.types.Object, bpy.types.Object]:
    """Build floating golden-bead-and-tassel hands (`hand_l` at +X, `hand_r` at -X)."""
    hands = {}
    for side, sx in (("l", 1.0), ("r", -1.0)):
        cx, cy, cz = sx * 0.305, -0.010, 0.365
        parts = []
        # Small braided cuff nub pointing toward body
        nub = make_swept_clump(
            f"hand_nub_{side}",
            [
                (cx - sx * 0.028, cy, cz + 0.022, 0.009, 0.009),
                (cx - sx * 0.010, cy, cz + 0.008, 0.011, 0.011),
            ],
            ring_segments=8,
            mat=gold_mat,
        )
        bead = make_ellipsoid(
            f"hand_bead_{side}",
            radii=(0.024, 0.022, 0.022),
            location=(cx, cy, cz),
            segments=12,
            rings=10,
            mat=gold_mat,
        )
        parts.extend([nub, bead])
        # Three little splayed braided tassel-fingers pointing downward-outward
        for f_idx, (dx, dy, dz) in enumerate([
            (sx * 0.034, -0.012, -0.044),
            (sx * 0.018,  0.004, -0.056),
            (sx * 0.044,  0.008, -0.030),
        ]):
            finger = make_swept_clump(
                f"hand_f_{side}_{f_idx}",
                [
                    (cx + sx * 0.008, cy, cz - 0.006, 0.010, 0.009),
                    (cx + dx * 0.55, cy + dy * 0.55, cz + dz * 0.55, 0.011, 0.010),
                    (cx + dx, cy + dy, cz + dz, 0.006, 0.006),
                ],
                ring_segments=8,
                mat=gold_mat,
            )
            parts.append(finger)
        h_obj = join_objects(parts, f"hand_{side}")
        set_origin_to_point(h_obj, (cx, cy, cz))
        hands[side] = h_obj
    return hands["l"], hands["r"]


def build_face_decals(eyes_mat: bpy.types.Material, mouth_mat: bpy.types.Material) -> tuple[bpy.types.Object, bpy.types.Object]:
    face_eyes = make_curved_face_decal(
        "face_eyes",
        head_center=BODY_CENTER,
        head_radii=BODY_RADII,
        width_angle=math.radians(74.0),
        height_angle=math.radians(40.0),
        center_elev_angle=math.radians(-4.0),
        offset_out=0.009,
        seg_x=14,
        seg_y=6,
        mat=eyes_mat,
    )
    face_mouth = make_curved_face_decal(
        "face_mouth",
        head_center=BODY_CENTER,
        head_radii=BODY_RADII,
        width_angle=math.radians(38.0),
        height_angle=math.radians(22.0),
        center_elev_angle=math.radians(-19.5),
        offset_out=0.010,
        seg_x=10,
        seg_y=5,
        mat=mouth_mat,
    )
    return face_eyes, face_mouth


def main() -> None:
    clear_scene()
    generate_face_textures()

    paper_mat = make_material("paper", "#f7dfb0", roughness=0.76, metallic=0.0)
    lacquer_mat = make_material("lacquer", "#b8362c", roughness=0.60, metallic=0.0)
    gold_mat = make_material("gold", "#dfb14c", roughness=0.60, metallic=0.0)
    eyes_mat = make_decal_material("face_eyes_mat", EYES_TEX, roughness=0.58)
    mouth_mat = make_decal_material("face_mouth_mat", MOUTH_TEX, roughness=0.58)

    body = build_body(paper_mat)
    cap_top, cap_bottom = build_caps(lacquer_mat, gold_mat)
    tassel = build_tassel(lacquer_mat, gold_mat)
    hand_l, hand_r = build_hands(gold_mat)
    face_eyes, face_mouth = build_face_decals(eyes_mat, mouth_mat)

    objs = [body, cap_top, cap_bottom, tassel, hand_l, hand_r, face_eyes, face_mouth]
    tris = count_triangles(objs)
    print(f"Xiao Deng triangle count: {tris}")

    paths = render_turntable_previews(
        out_dir=PREVIEW_DIR,
        target_center=(0.0, 0.0, 0.40),
        distance=1.65,
        bg_hex="#d0d2d6",
        resolution=640,
    )
    make_contact_sheet(paths, os.path.join(PREVIEW_DIR, "contact.png"), cols=3)

    export_glb(OUT_GLB, export_animations=False)
    summary = inspect_glb(OUT_GLB)
    expected_nodes = {"body", "cap_top", "cap_bottom", "tassel", "hand_l", "hand_r", "face_eyes", "face_mouth"}
    assert expected_nodes.issubset(set(summary["nodes"])), f"Missing nodes: {expected_nodes - set(summary['nodes'])}"
    print("Xiao Deng export verified successfully!")


if __name__ == "__main__":
    main()
