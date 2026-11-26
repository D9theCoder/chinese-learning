"""Build The Gate Lantern boss (boss-hsk1.glb) procedurally in headless Blender 5.2.5 LTS.

Named top-level nodes for code-driven animation in three.js:
    body, crown, horn_l, horn_r, talisman, rope_l, rope_r, tassel, face_glow
Key material:
    ember (on face_glow — made emissive in three.js)

Run:
    ~/opt/blender-5.2.5-linux-x64/blender -b --python scripts/art/build_boss_hsk1.py
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (
    catmull_rom_samples,
    clear_scene,
    count_triangles,
    export_glb,
    inspect_glb,
    join_objects,
    make_bmesh_object,
    make_contact_sheet,
    make_ellipsoid,
    make_lathe,
    make_material,
    make_swept_clump,
    render_turntable_previews,
)

OUT_GLB = "public/world/models/boss-hsk1.glb"
PREVIEW_DIR = "/home/kevin/coding/express-art-inbox/models/boss-hsk1"

BODY_CENTER = (0.0, 0.0, 0.72)
BODY_RADII = (0.42, 0.40, 0.33)


def set_origin(obj: bpy.types.Object, point: tuple[float, float, float]) -> None:
    p = Vector(point)
    for v in obj.data.vertices:
        v.co -= p
    obj.data.update()
    obj.location = p


def project_to_lantern(az: float, el: float, offset: float = 0.0) -> Vector:
    cx, cy, cz = BODY_CENTER
    rx, ry, rz = BODY_RADII[0] + offset, BODY_RADII[1] + offset, BODY_RADII[2] + offset
    return Vector((
        cx + rx * math.cos(el) * math.sin(az),
        cy - ry * math.cos(el) * math.cos(az),
        cz + rz * math.sin(el),
    ))


def make_curved_polygon(
    name: str,
    az_el_loop: list[tuple[float, float]],
    offset_front: float,
    thickness: float,
    mat: bpy.types.Material,
) -> bpy.types.Object:
    """Create a thin curved 3D polygonal cutout conforming to the front of the lantern."""
    bm = bmesh.new()
    front_verts = [bm.verts.new(project_to_lantern(az, el, offset_front)) for az, el in az_el_loop]
    back_verts = [bm.verts.new(project_to_lantern(az, el, offset_front - thickness)) for az, el in az_el_loop]

    # Front and back polygon faces (triangulated cleanly via ear-clipping / fan if convex, bmesh triangulate for concave!)
    f_front = bm.faces.new(front_verts)
    f_back = bm.faces.new(list(reversed(back_verts)))
    n = len(front_verts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front_verts[i], back_verts[i], back_verts[j], front_verts[j]))

    bmesh.ops.triangulate(bm, faces=[f_front, f_back])
    return make_bmesh_object(name, bm, mat=mat, smooth=False)


def build_body(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Build ribbed cinnabar lantern body + lower gold cap + fierce slanted dark brows."""
    bm = bmesh.new()
    cx, cy, cz = BODY_CENTER
    rx, ry, rz = BODY_RADII
    u_segs = 36
    v_rings = 24

    rings = []
    for iv in range(1, v_rings):
        t = iv / v_rings
        phi = (t - 0.5) * math.pi
        r_base = math.cos(phi) ** 0.84
        z = cz + rz * math.sin(phi)
        rib = 1.0 + 0.025 * math.sin(t * 10.0 * 2.0 * math.pi) * (math.cos(phi) ** 0.5)
        ring = []
        for iu in range(u_segs):
            ang = 2.0 * math.pi * iu / u_segs
            flute = 1.0 + 0.015 * abs(math.sin(ang * 6.0)) * (math.cos(phi) ** 0.6)
            r = r_base * rib * flute
            ring.append(bm.verts.new((cx + rx * r * math.cos(ang), cy + ry * r * math.sin(ang), z)))
        rings.append(ring)

    p_bot = bm.verts.new((cx, cy, cz - rz))
    p_top = bm.verts.new((cx, cy, cz + rz))
    for iu in range(u_segs):
        iun = (iu + 1) % u_segs
        bm.faces.new((p_bot, rings[0][iun], rings[0][iu]))
        bm.faces.new((rings[-1][iu], rings[-1][iun], p_top))
    for iv in range(len(rings) - 1):
        r0, r1 = rings[iv], rings[iv + 1]
        for iu in range(u_segs):
            iun = (iu + 1) % u_segs
            bm.faces.new((r0[iu], r0[iun], r1[iun], r1[iu]))

    shell = make_bmesh_object("body_shell", bm, mat=mats["cinnabar"], smooth=True)
    parts = [shell]

    # Lower ornate gold cap integrated with body base (Z = 0.34 .. 0.43)
    bot_cap = make_lathe(
        "body_bot_cap",
        [(0.0, 0.345), (0.145, 0.352), (0.165, 0.368), (0.150, 0.395), (0.195, 0.415), (0.180, 0.435)],
        segments=24,
        mat=mats["gold"],
        cap_bottom=False,
    )
    parts.append(bot_cap)

    # Subtle decorative gold bead ring along lower collar
    for k in range(12):
        ang = 2.0 * math.pi * k / 12.0
        bead = make_ellipsoid(
            f"bot_cloud_{k}",
            radii=(0.032, 0.028, 0.018),
            location=(0.185 * math.cos(ang), 0.185 * math.sin(ang), 0.422),
            segments=8,
            rings=6,
            mat=mats["gold"],
        )
        parts.append(bead)

    # Fierce slanted dark brows above the glowing eyes
    for side, sx in (("l", 1.0), ("r", -1.0)):
        brow_ctrl = [
            tuple(project_to_lantern(sx * math.radians(6.0), math.radians(-2.0), 0.018)) + (0.016, 0.016),
            tuple(project_to_lantern(sx * math.radians(19.0), math.radians(6.5), 0.020)) + (0.022, 0.018),
            tuple(project_to_lantern(sx * math.radians(31.0), math.radians(11.0), 0.018)) + (0.015, 0.014),
        ]
        parts.append(make_swept_clump(f"brow_{side}", catmull_rom_samples(brow_ctrl, 3), ring_segments=8, mat=mats["brow"]))

    # Dark carved rim sockets slightly behind the glowing eyes and mouth for dramatic depth
    for side, sx in (("l", 1.0), ("r", -1.0)):
        eye_rim = [
            (sx * math.radians(8.5),  math.radians(-6.0)),
            (sx * math.radians(27.5), math.radians(4.5)),
            (sx * math.radians(25.5), math.radians(-10.5)),
            (sx * math.radians(15.5), math.radians(-15.0)),
        ]
        if sx < 0:
            eye_rim = list(reversed(eye_rim))
        parts.append(make_curved_polygon(f"eye_rim_{side}", eye_rim, offset_front=0.012, thickness=0.018, mat=mats["brow"]))

    # Dark mouth cavity rim slightly wider than ember mouth
    mouth_rim = [
        (math.radians(-33.0), math.radians(-17.0)),
        (math.radians(-20.0), math.radians(-28.0)),
        (math.radians(-11.0), math.radians(-21.5)),
        (math.radians(0.0),   math.radians(-29.5)),
        (math.radians(11.0),  math.radians(-21.5)),
        (math.radians(20.0),  math.radians(-28.0)),
        (math.radians(33.0),  math.radians(-17.0)),
        (math.radians(24.0),  math.radians(-38.0)),
        (math.radians(10.0),  math.radians(-43.5)),
        (math.radians(0.0),   math.radians(-44.5)),
        (math.radians(-10.0), math.radians(-43.5)),
        (math.radians(-24.0), math.radians(-38.0)),
    ]
    parts.append(make_curved_polygon("mouth_rim", mouth_rim, offset_front=0.012, thickness=0.018, mat=mats["brow"]))

    body = join_objects(parts, "body")
    set_origin(body, BODY_CENTER)
    return body


def build_face_glow(ember_mat: bpy.types.Material) -> bpy.types.Object:
    """Build the glowing carved eyes, nose triangle, and jagged fiery grin (`face_glow`, material `ember`)."""
    parts = []
    for side, sx in (("l", 1.0), ("r", -1.0)):
        eye_loop = [
            (sx * math.radians(10.0), math.radians(-6.8)),
            (sx * math.radians(25.8), math.radians(2.2)),
            (sx * math.radians(24.0), math.radians(-9.5)),
            (sx * math.radians(16.0), math.radians(-13.2)),
        ]
        if sx < 0:
            eye_loop = list(reversed(eye_loop))
        parts.append(make_curved_polygon(f"glow_eye_{side}", eye_loop, offset_front=0.017, thickness=0.008, mat=ember_mat))

    # Small glowing carved triangular nose
    nose_loop = [
        (math.radians(0.0),  math.radians(-12.5)),
        (math.radians(4.2),  math.radians(-19.5)),
        (math.radians(-4.2), math.radians(-19.5)),
    ]
    parts.append(make_curved_polygon("glow_nose", nose_loop, offset_front=0.017, thickness=0.008, mat=ember_mat))

    # Wide jagged fiery carved grin
    mouth_loop = [
        (math.radians(-30.0), math.radians(-19.5)),
        (math.radians(-19.5), math.radians(-29.5)),
        (math.radians(-11.0), math.radians(-23.5)),
        (math.radians(0.0),   math.radians(-31.0)),
        (math.radians(11.0),  math.radians(-23.5)),
        (math.radians(19.5),  math.radians(-29.5)),
        (math.radians(30.0),  math.radians(-19.5)),
        (math.radians(22.0),  math.radians(-36.0)),
        (math.radians(13.0),  math.radians(-34.0)),
        (math.radians(6.0),   math.radians(-41.0)),
        (math.radians(0.0),   math.radians(-37.0)),
        (math.radians(-6.0),  math.radians(-41.0)),
        (math.radians(-13.0), math.radians(-34.0)),
        (math.radians(-22.0), math.radians(-36.0)),
    ]
    parts.append(make_curved_polygon("glow_mouth", mouth_loop, offset_front=0.017, thickness=0.008, mat=ember_mat))

    face_glow = join_objects(parts, "face_glow")
    set_origin(face_glow, BODY_CENTER)
    return face_glow


def build_crown(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Build ornate brushed-gold top cap, cloud-scroll rim, and heavy brass hanging loop."""
    parts = []
    cap = make_lathe(
        "crown_cap",
        [
            (0.245, 0.990),
            (0.260, 1.015),
            (0.205, 1.045),
            (0.185, 1.080),
            (0.182, 1.145),
            (0.155, 1.168),
            (0.055, 1.182),
            (0.000, 1.185),
        ],
        segments=28,
        mat=mats["gold"],
        cap_top=False,
    )
    parts.append(cap)

    # Ornate cloud-scroll beads around the crown skirt
    for k in range(14):
        ang = 2.0 * math.pi * k / 14.0
        puff = make_ellipsoid(
            f"crown_cloud_{k}",
            radii=(0.044, 0.038, 0.026),
            location=(0.242 * math.cos(ang), 0.242 * math.sin(ang), 1.008),
            segments=10,
            rings=6,
            mat=mats["gold"],
        )
        parts.append(puff)

    # Pedestal + heavy brass hanging ring loop
    ped = make_lathe("ring_ped", [(0.042, 1.175), (0.036, 1.215)], segments=12, mat=mats["gold"])
    parts.append(ped)
    ring_pts = []
    r_loop = 0.088
    cz_loop = 1.292
    for k in range(21):
        ang = 2.0 * math.pi * k / 20.0
        ring_pts.append((r_loop * math.cos(ang), 0.0, cz_loop + r_loop * math.sin(ang), 0.022, 0.022))
    loop = make_swept_clump("crown_ring", ring_pts, ring_segments=10, mat=mats["gold"], cap_start=False, cap_end=False)
    parts.append(loop)

    crown = join_objects(parts, "crown")
    set_origin(crown, (0.0, 0.0, 1.04))
    return crown


def build_horns(mats: dict[str, bpy.types.Material]) -> tuple[bpy.types.Object, bpy.types.Object]:
    """Build dramatic sweeping curved golden S-horns (`horn_l` at +X, `horn_r` at -X)."""
    horns = {}
    for side, sx in (("l", 1.0), ("r", -1.0)):
        base = (sx * 0.165, 0.0, 1.115)
        ctrl = [
            (sx * 0.165,  0.000, 1.115, 0.048, 0.044),
            (sx * 0.285, -0.015, 1.145, 0.042, 0.038),
            (sx * 0.345, -0.025, 1.240, 0.032, 0.030),
            (sx * 0.310, -0.020, 1.335, 0.020, 0.019),
            (sx * 0.255, -0.010, 1.405, 0.004, 0.004),
        ]
        horn = make_swept_clump(
            f"horn_{side}",
            catmull_rom_samples(ctrl, 4),
            ring_segments=12,
            mat=mats["gold"],
        )
        set_origin(horn, base)
        horns[side] = horn
    return horns["l"], horns["r"]


def build_talisman(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Build fluttering cream talisman ribbon with abstract red diamond seal (no text)."""
    bm = bmesh.new()
    # Curved strip descending from front of crown over forehead
    w = 0.072
    rows = [
        (0.00, -0.188, 1.120),
        (0.01, -0.265, 1.070),
        (0.03, -0.345, 0.985),
        (0.05, -0.395, 0.890),
        (0.07, -0.415, 0.805),
    ]
    # Add front & back faces for thin paper slab
    thick = 0.007
    f_pairs = []
    b_pairs = []
    for x, y, z in rows:
        f_pairs.append((bm.verts.new((x - w, y - thick, z)), bm.verts.new((x + w, y - thick, z))))
        b_pairs.append((bm.verts.new((x - w, y, z)), bm.verts.new((x + w, y, z))))
    for i in range(len(rows) - 1):
        fl0, fr0 = f_pairs[i]
        fl1, fr1 = f_pairs[i + 1]
        bl0, br0 = b_pairs[i]
        bl1, br1 = b_pairs[i + 1]
        bm.faces.new((fl0, fl1, fr1, fr0))
        bm.faces.new((bl0, br0, br1, bl1))
        bm.faces.new((fl0, bl0, bl1, fl1))
        bm.faces.new((fr0, fr1, br1, br0))
    bm.faces.new((f_pairs[0][0], f_pairs[0][1], b_pairs[0][1], b_pairs[0][0]))
    bm.faces.new((f_pairs[-1][0], b_pairs[-1][0], b_pairs[-1][1], f_pairs[-1][1]))
    ribbon = make_bmesh_object("talisman_strip", bm, mat=mats["talisman_paper"], smooth=True)

    # Abstract red interlocking geometric diamond emblem conforming cleanly to the curved talisman surface (NO text!)
    def talisman_front_pos(z_val: float) -> tuple[float, float]:
        for i in range(len(rows) - 1):
            x0, y0, z0 = rows[i]
            x1, y1, z1 = rows[i + 1]
            if z1 <= z_val <= z0:
                t = (z0 - z_val) / max(1e-6, z0 - z1)
                return (x0 + t * (x1 - x0), y0 + t * (y1 - y0) - thick - 0.004)
        return (rows[-1][0], rows[-1][1] - thick - 0.004)

    parts = [ribbon]
    for d_idx, (cz, ds) in enumerate([(1.032, 0.036), (0.955, 0.042), (0.878, 0.036)]):
        cx_c, cy_c = talisman_front_pos(cz)
        cx_t, cy_t = talisman_front_pos(cz + ds)
        cx_b, cy_b = talisman_front_pos(cz - ds)
        pts = [
            (cx_t,      cy_t, cz + ds),
            (cx_c + ds, cy_c, cz),
            (cx_b,      cy_b, cz - ds),
            (cx_c - ds, cy_c, cz),
            (cx_t,      cy_t, cz + ds),
        ]
        diamond = make_swept_clump(
            f"talisman_diamond_{d_idx}",
            [(p[0], p[1], p[2], 0.005, 0.0035) for p in pts],
            ring_segments=6,
            mat=mats["talisman_seal"],
            cap_start=False,
            cap_end=False,
        )
        parts.append(diamond)

    talisman = join_objects(parts, "talisman")
    set_origin(talisman, (0.0, -0.188, 1.120))
    return talisman


def build_ropes(mats: dict[str, bpy.types.Material]) -> tuple[bpy.types.Object, bpy.types.Object]:
    """Build braided golden cord arms ending in cinnabar lacquer beads & gold tassels (`rope_l`, `rope_r`)."""
    ropes = {}
    for side, sx in (("l", 1.0), ("r", -1.0)):
        socket = (sx * 0.405, 0.0, 0.725)
        parts = []
        # Small gold socket collar on lantern side
        knob = make_ellipsoid(
            f"rope_knob_{side}",
            radii=(0.026, 0.026, 0.026),
            location=socket,
            segments=10,
            rings=8,
            mat=mats["gold"],
        )
        ctrl = [
            (sx * 0.405,  0.000, 0.725, 0.022, 0.022),
            (sx * 0.505, -0.020, 0.675, 0.021, 0.021),
            (sx * 0.555, -0.030, 0.575, 0.020, 0.020),
            (sx * 0.545, -0.020, 0.485, 0.019, 0.019),
        ]
        cord = make_swept_clump(f"rope_cord_{side}", catmull_rom_samples(ctrl, 3), ring_segments=10, mat=mats["gold"])
        bead_pos = (sx * 0.548, -0.020, 0.468)
        bead = make_ellipsoid(f"rope_bead_{side}", radii=(0.036, 0.036, 0.032), location=bead_pos, segments=12, rings=8, mat=mats["lacquer_red"])
        tassel_cone = make_lathe(
            f"rope_tassel_{side}",
            [(0.068, 0.340), (0.048, 0.400), (0.024, 0.448)],
            segments=14,
            center=(sx * 0.558, -0.020, 0.0),
            mat=mats["gold"],
            pleat_count=7,
            pleat_depth=0.007,
        )
        parts.extend([knob, cord, bead, tassel_cone])
        rope = join_objects(parts, f"rope_{side}")
        set_origin(rope, socket)
        ropes[side] = rope
    return ropes["l"], ropes["r"]


def build_tassel(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Build grand curved braided golden tail tassel hanging below the boss (Z = 0.35 down to 0.04)."""
    attach = (0.0, 0.0, 0.350)
    parts = []
    bead = make_ellipsoid("tail_bead", radii=(0.042, 0.042, 0.034), location=(0.0, 0.0, 0.332), segments=12, rings=8, mat=mats["lacquer_red"])
    parts.append(bead)

    # Swooping thick braided gold tassel fanning into 5 dynamic strands curving slightly right
    for i, (dx, dy, dz, r_mid) in enumerate([
        (0.00,  0.00, 0.055, 0.046),
        (0.05, -0.02, 0.068, 0.036),
        (0.11, -0.01, 0.095, 0.030),
        (0.16,  0.02, 0.125, 0.024),
        (-0.04, 0.02, 0.065, 0.032),
    ]):
        ctrl = [
            (0.0, 0.0, 0.315, 0.026, 0.026),
            (dx * 0.35, dy * 0.35, 0.220, r_mid, r_mid),
            (dx * 0.78, dy * 0.78, (0.220 + dz) * 0.5, r_mid * 0.85, r_mid * 0.85),
            (dx, dy, dz, 0.010, 0.010),
        ]
        mat = mats["gold"] if i % 2 == 0 else mats["gold_deep"]
        parts.append(make_swept_clump(f"tail_strand_{i}", catmull_rom_samples(ctrl, 3), ring_segments=8, mat=mat))

    tassel = join_objects(parts, "tassel")
    set_origin(tassel, attach)
    return tassel


def main() -> None:
    clear_scene()
    mats = {
        "cinnabar": make_material("boss_cinnabar", "#c63d30", roughness=0.72, metallic=0.0),
        "gold": make_material("boss_gold", "#dfb14c", roughness=0.60, metallic=0.0),
        "gold_deep": make_material("boss_gold_deep", "#b38329", roughness=0.66, metallic=0.0),
        "lacquer_red": make_material("boss_lacquer_red", "#b52d26", roughness=0.60, metallic=0.0),
        "talisman_paper": make_material("boss_talisman_paper", "#f2e4c4", roughness=0.84, metallic=0.0),
        "talisman_seal": make_material("boss_talisman_seal", "#c8423b", roughness=0.72, metallic=0.0),
        "brow": make_material("boss_brow_dark", "#2e1a1b", roughness=0.76, metallic=0.0),
        "ember": make_material("ember", "#ffd468", roughness=0.60, metallic=0.0, emission_hex="#ffba3b", emission_strength=1.5),
    }

    body = build_body(mats)
    crown = build_crown(mats)
    horn_l, horn_r = build_horns(mats)
    talisman = build_talisman(mats)
    rope_l, rope_r = build_ropes(mats)
    tassel = build_tassel(mats)
    face_glow = build_face_glow(mats["ember"])

    objs = [body, crown, horn_l, horn_r, talisman, rope_l, rope_r, tassel, face_glow]
    tris = count_triangles(objs)
    print(f"Boss HSK-1 triangle count: {tris} (budget <= 10000)")
    assert tris <= 10000, f"Exceeded 10k triangle budget: {tris}"

    paths = render_turntable_previews(
        out_dir=PREVIEW_DIR,
        target_center=(0.0, 0.0, 0.75),
        distance=2.75,
        bg_hex="#141c2e",
        dark_studio=True,
        resolution=640,
    )
    make_contact_sheet(paths, os.path.join(PREVIEW_DIR, "contact.png"), cols=3)

    export_glb(OUT_GLB, export_animations=False)
    summary = inspect_glb(OUT_GLB)
    assert summary["triangles"] <= 10000, f"GLB tris exceeded 10k: {summary['triangles']}"
    expected_nodes = {"body", "crown", "horn_l", "horn_r", "talisman", "rope_l", "rope_r", "tassel", "face_glow"}
    assert expected_nodes.issubset(set(summary["nodes"])), f"Missing nodes: {expected_nodes - set(summary['nodes'])}"
    assert any(m["name"] == "ember" for m in summary["materials"]), "Missing ember material"
    print("Boss HSK-1 export verified successfully!")


if __name__ == "__main__":
    main()
