"""Build The Gate Lantern boss (boss-hsk1.glb) procedurally in headless Blender 5.2.5 LTS.

The Hello Gate Watch-Lantern (Neon's Variation 3, design notes 2026-11-26): a plump,
pleated palace lantern, an elder kin of Xiao Deng, wearing a little gate roof with
upturned horns and two bells, a glowing core in a brass gallery under the roof, and a
forehead talisman. Its fierce and friendly faces are separate nodes, so the redeemed
boss can smile.

Named top-level nodes for code-driven animation in three.js:
    body, inner_flame, crown, horn_l, horn_r, bell_l, bell_r, talisman,
    face_fierce, face_friendly, rope_l, rope_r, tassel
glTF has no hidden flag, so `face_friendly` ships visible: the app hides it until the
boss is beaten.
Materials the app animates:
    ember       fierce eyes and smirk (pulses in a fight)
    ember_core  the core in the gallery (flares on each answer, calms when beaten)
Names containing face, blush, glow or ember are skipped by the app's ink outline.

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
    bake_corner_shading,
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
    slim_glb,
)

OUT_GLB = "public/world/models/boss-hsk1.glb"
PREVIEW_DIR = "/home/kevin/coding/express-art-inbox/models/boss-hsk1"

BODY_CENTER = (0.0, 0.0, 0.72)
BODY_RADII = (0.43, 0.40, 0.33)
# The body's silhouette is a little fuller than an ellipsoid (cos^0.84).
BODY_POWER = 0.84
PLEATS = 10
# Raised from 10k on 2026-11-29 for the owner's call for more detail.
BUDGET = 20000

# The gate roof: ridge height, half width and half depth.
EAVE_RIDGE_Z = 1.215
EAVE_HALF_W = 0.34
EAVE_HALF_D = 0.13
EAVE_THICK = 0.03


def set_origin(obj: bpy.types.Object, point: tuple[float, float, float]) -> None:
    p = Vector(point)
    for v in obj.data.vertices:
        v.co -= p
    obj.data.update()
    obj.location = p


def project_to_lantern(az: float, el: float, offset: float = 0.0) -> Vector:
    """A point on the body's front (az 0 faces -Y, +az toward +X), lifted by `offset`."""
    cx, cy, cz = BODY_CENTER
    rx, ry, rz = BODY_RADII
    c = max(0.0, math.cos(el)) ** BODY_POWER
    nx = c * math.sin(az)
    ny = -c * math.cos(az)
    nz = math.sin(el)
    # Push outward along the (approximate) surface normal of the scaled shape.
    n = Vector((nx / rx, ny / ry, nz / rz)).normalized()
    return Vector((cx + rx * nx, cy + ry * ny, cz + rz * nz)) + n * offset


def make_curved_polygon(
    name: str,
    az_el_loop: list[tuple[float, float]],
    offset_front: float,
    thickness: float,
    mat: bpy.types.Material,
) -> bpy.types.Object:
    """A thin slab conforming to the front of the lantern, outlined by (az, el) points."""
    bm = bmesh.new()
    front_verts = [bm.verts.new(project_to_lantern(az, el, offset_front)) for az, el in az_el_loop]
    back_verts = [bm.verts.new(project_to_lantern(az, el, offset_front - thickness)) for az, el in az_el_loop]
    f_front = bm.faces.new(front_verts)
    f_back = bm.faces.new(list(reversed(back_verts)))
    n = len(front_verts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front_verts[i], back_verts[i], back_verts[j], front_verts[j]))
    bmesh.ops.triangulate(bm, faces=[f_front, f_back])
    return make_bmesh_object(name, bm, mat=mat, smooth=False)


def surface_tube(
    name: str,
    az_el_r: list[tuple[float, float, float]],
    offset: float,
    mat: bpy.types.Material,
    subdivisions: int = 3,
    ring_segments: int = 8,
) -> bpy.types.Object:
    """A tube lying on the lantern's front, through (az, el, radius) control points."""
    ctrl = []
    for az, el, r in az_el_r:
        p = project_to_lantern(az, el, offset)
        ctrl.append((p.x, p.y, p.z, r, r))
    return make_swept_clump(name, catmull_rom_samples(ctrl, subdivisions), ring_segments=ring_segments, mat=mat)


def ellipse_loop(az0: float, el0: float, waz: float, wel: float, n: int = 14) -> list[tuple[float, float]]:
    return [
        (az0 + waz * math.cos(2.0 * math.pi * k / n), el0 + wel * math.sin(2.0 * math.pi * k / n))
        for k in range(n)
    ]


# --------------------------------------------------------------------------- body


def build_body(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Pleated cinnabar lantern, gold meridian ribs and the lower collar (no face)."""
    bm = bmesh.new()
    cx, cy, cz = BODY_CENTER
    rx, ry, rz = BODY_RADII
    u_segs = 28
    v_rings = 40

    rings = []
    for iv in range(1, v_rings):
        t = iv / v_rings
        phi = (t - 0.5) * math.pi
        r_base = math.cos(phi) ** BODY_POWER
        # Horizontal pleats: a sharp inward fold every tenth of the height, broad crests between.
        fold = (1.0 - abs(math.sin(PLEATS * math.pi * t))) ** 3
        pleat = 1.0 - 0.05 * fold * (math.cos(phi) ** 0.5)
        z = cz + rz * math.sin(phi)
        ring = []
        for iu in range(u_segs):
            ang = 2.0 * math.pi * iu / u_segs
            r = r_base * pleat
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

    # Gold meridian ribs from collar to collar, every 45 degrees except across the face.
    for k in range(1, 8):
        az = math.radians(45.0 * k)
        ctrl = []
        for j in range(12):
            el = math.radians(-74.0 + 148.0 * j / 11)
            p = project_to_lantern(az, el, 0.004)
            ctrl.append((p.x, p.y, p.z, 0.013, 0.013))
        parts.append(make_swept_clump(f"rib_{k}", ctrl, ring_segments=5, mat=mats["gold"]))

    # Gold studs along every rib, and a cloud scroll on each flank.
    for k in range(1, 8):
        az = math.radians(45.0 * k)
        for el in (-48.0, -22.0, 22.0, 48.0):
            p = project_to_lantern(az, math.radians(el), 0.016)
            parts.append(make_ellipsoid(f"stud_{k}_{int(el)}", (0.016, 0.016, 0.016), tuple(p), segments=6, rings=4, mat=mats["gold"]))
    for sx in (1.0, -1.0):
        for lift, size in ((-6.0, 1.0), (-34.0, 0.7)):
            curl = []
            for i in range(15):
                t = i / 14.0
                turn = math.pi * 2.6 * t
                reach = 9.5 * size * (1.0 - 0.72 * t)
                az = sx * math.radians(67.5 + reach * math.cos(turn))
                el = math.radians(lift + reach * 0.72 * math.sin(turn))
                curl.append((az, el, 0.0085 * (1.0 - 0.55 * t)))
            parts.append(surface_tube(f"cloud_{int(sx)}_{int(lift)}", curl, 0.006, mats["gold"], subdivisions=2, ring_segments=5))
    # Thin gold hoops above and below the face.
    for el in (62.0, -61.0):
        hoop = []
        for i in range(25):
            p = project_to_lantern(math.tau * i / 24, math.radians(el), 0.004)
            hoop.append((p.x, p.y, p.z, 0.0085, 0.0085))
        parts.append(make_swept_clump(f"hoop_{int(el)}", hoop, ring_segments=5, mat=mats["gold"], cap_start=False, cap_end=False))

    # Bead strings hanging from the lower collar, clear of the face and tassel.
    for k in range(10):
        ang = math.tau * k / 10.0
        x, y = 0.196 * math.cos(ang), 0.196 * math.sin(ang)
        for j, (z, r, key) in enumerate(((0.392, 0.012, "gold"), (0.368, 0.014, "lacquer_red"), (0.342, 0.011, "gold"))):
            parts.append(make_ellipsoid(f"fringe_{k}_{j}", (r, r, r), (x, y, z), segments=6, rings=4, mat=mats[key]))

    # Lower collar: stepped lacquer and gold, with a ring of gold beads.
    parts.append(make_lathe(
        "body_bot_cap",
        [(0.0, 0.345), (0.150, 0.352), (0.170, 0.370), (0.150, 0.392), (0.200, 0.414), (0.186, 0.440)],
        segments=24,
        mat=mats["gold"],
        cap_bottom=False,
    ))
    parts.append(make_lathe(
        "body_bot_lacquer",
        [(0.152, 0.372), (0.158, 0.392)],
        segments=24,
        mat=mats["lacquer"],
        cap_bottom=False,
        cap_top=False,
    ))
    for k in range(10):
        ang = 2.0 * math.pi * (k + 0.5) / 10.0
        parts.append(make_ellipsoid(
            f"bot_bead_{k}",
            radii=(0.024, 0.024, 0.018),
            location=(0.19 * math.cos(ang), 0.19 * math.sin(ang), 0.426),
            segments=6,
            rings=4,
            mat=mats["gold"],
        ))

    body = join_objects(parts, "body")
    set_origin(body, BODY_CENTER)
    return body


# ------------------------------------------------------------------- crown & core


def eave_top_z(u: float, v: float) -> float:
    """Top of the gate roof at u (-1..1 across) and v (-1 front .. 1 back)."""
    return (
        EAVE_RIDGE_Z
        - 0.05 * abs(v) ** 1.3
        + 0.075 * abs(u) ** 4
        + 0.03 * abs(u) ** 4 * abs(v)
    )


def build_eave(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    """A chunky gate-roof cornice with upturned ends, a gold ridge and a gold front trim."""
    nu, nv = 18, 6
    bm = bmesh.new()
    top = [[None] * (nv + 1) for _ in range(nu + 1)]
    bot = [[None] * (nv + 1) for _ in range(nu + 1)]
    for i in range(nu + 1):
        u = -1.0 + 2.0 * i / nu
        for j in range(nv + 1):
            v = -1.0 + 2.0 * j / nv
            x = u * EAVE_HALF_W
            y = v * EAVE_HALF_D * (1.0 + 0.12 * abs(u) ** 3)
            zt = eave_top_z(u, v)
            top[i][j] = bm.verts.new((x, y, zt))
            bot[i][j] = bm.verts.new((x, y, zt - EAVE_THICK))
    for i in range(nu):
        for j in range(nv):
            bm.faces.new((top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]))
            bm.faces.new((bot[i][j], bot[i][j + 1], bot[i + 1][j + 1], bot[i + 1][j]))
    for i in range(nu):
        bm.faces.new((top[i][0], bot[i][0], bot[i + 1][0], top[i + 1][0]))
        bm.faces.new((top[i + 1][nv], bot[i + 1][nv], bot[i][nv], top[i][nv]))
    for j in range(nv):
        bm.faces.new((top[0][j + 1], bot[0][j + 1], bot[0][j], top[0][j]))
        bm.faces.new((top[nu][j], bot[nu][j], bot[nu][j + 1], top[nu][j + 1]))
    bm.normal_update()
    roof = make_bmesh_object("eave_roof", bm, mat=mats["slate"], smooth=True)

    ridge = []
    trim = []
    for i in range(13):
        u = -0.98 + 1.96 * i / 12
        ridge.append((u * EAVE_HALF_W, 0.0, eave_top_z(u, 0.0) + 0.008, 0.017, 0.017))
        yf = -EAVE_HALF_D * (1.0 + 0.12 * abs(u) ** 3)
        trim.append((u * EAVE_HALF_W, yf - 0.004, eave_top_z(u, -1.0) - EAVE_THICK * 0.5, 0.016, 0.016))
    parts = [
        roof,
        make_swept_clump("eave_ridge", ridge, ring_segments=6, mat=mats["gold"]),
        make_swept_clump("eave_trim", trim, ring_segments=6, mat=mats["gold"]),
    ]
    # Rows of round tiles down both slopes, each ending in a gold eave tile.
    for i in range(11):
        u = -0.85 + 1.7 * i / 10
        flare = 1.0 + 0.12 * abs(u) ** 3
        for face in (-1.0, 1.0):
            row = [(u * EAVE_HALF_W, face * v * EAVE_HALF_D * flare, eave_top_z(u, v) + 0.006, 0.012, 0.012) for v in (0.08, 0.4, 0.72, 1.0)]
            parts.append(make_swept_clump(f"tile_{i}_{int(face)}", row, ring_segments=5, mat=mats["slate"]))
            parts.append(make_ellipsoid(f"tile_end_{i}_{int(face)}", (0.014, 0.008, 0.014), (u * EAVE_HALF_W, face * EAVE_HALF_D * flare, eave_top_z(u, 1.0) + 0.002), segments=6, rings=4, mat=mats["gold"]))
    # A small curled beast at each end of the ridge, and a pearl at its middle.
    for sx in (-1.0, 1.0):
        z = eave_top_z(0.78, 0.0)
        curl = [(sx * 0.265, 0.0, z + 0.012, 0.020, 0.018), (sx * 0.292, 0.0, z + 0.050, 0.017, 0.015),
                (sx * 0.270, 0.0, z + 0.078, 0.012, 0.011), (sx * 0.242, 0.0, z + 0.066, 0.004, 0.004)]
        parts.append(make_swept_clump(f"beast_{int(sx)}", catmull_rom_samples(curl, 3), ring_segments=6, mat=mats["gold_deep"]))
    parts.append(make_ellipsoid("ridge_pearl", (0.026, 0.026, 0.026), (0.0, 0.0, EAVE_RIDGE_Z + 0.03), segments=8, rings=6, mat=mats["lacquer_red"]))
    return parts


def build_crown(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Top collar, the open brass gallery round the core, the gate roof and the hanging ring."""
    parts = []
    # Collar sitting on the lantern's shoulder.
    parts.append(make_lathe("crown_flange_low", [(0.0, 1.000), (0.238, 1.004), (0.240, 1.024), (0.200, 1.030)], segments=24, mat=mats["gold"], cap_bottom=False, cap_top=False))
    parts.append(make_lathe("crown_collar", [(0.200, 1.026), (0.200, 1.046)], segments=24, mat=mats["lacquer"], cap_bottom=False, cap_top=False))
    # The gallery: two gold rings and eight struts, the core glowing between them.
    parts.append(make_lathe("gallery_low", [(0.150, 1.044), (0.186, 1.046), (0.186, 1.056), (0.150, 1.058)], segments=24, mat=mats["gold"], cap_bottom=False, cap_top=False))
    parts.append(make_lathe("gallery_high", [(0.150, 1.106), (0.186, 1.108), (0.186, 1.118), (0.150, 1.120)], segments=24, mat=mats["gold"], cap_bottom=False, cap_top=False))
    for k in range(8):
        ang = 2.0 * math.pi * (k + 0.5) / 8.0
        parts.append(make_lathe(
            f"gallery_strut_{k}",
            [(0.012, 1.056), (0.012, 1.108)],
            segments=6,
            center=(0.176 * math.cos(ang), 0.176 * math.sin(ang), 0.0),
            mat=mats["gold"],
        ))
    # Crossed bars between the struts, a window screen round the core.
    for k in range(8):
        a0, a1 = math.tau * (k + 0.5) / 8.0, math.tau * (k + 1.5) / 8.0
        for z0, z1 in ((1.058, 1.106), (1.106, 1.058)):
            bar = [(0.176 * math.cos(a0 + (a1 - a0) * t), 0.176 * math.sin(a0 + (a1 - a0) * t), z0 + (z1 - z0) * t, 0.0045, 0.0045) for t in (0.0, 0.5, 1.0)]
            parts.append(make_swept_clump(f"screen_{k}_{int(z0 * 1000)}", bar, ring_segments=4, mat=mats["gold"]))
    # Cap above the gallery, carrying the roof.
    parts.append(make_lathe("crown_flange_high", [(0.0, 1.118), (0.236, 1.122), (0.244, 1.140), (0.205, 1.146)], segments=24, mat=mats["gold"], cap_bottom=True, cap_top=False))
    parts.append(make_lathe("crown_cap", [(0.205, 1.144), (0.196, 1.176), (0.0, 1.190)], segments=24, mat=mats["lacquer"], cap_bottom=False, cap_top=False))
    for k in range(12):
        ang = 2.0 * math.pi * k / 12.0
        parts.append(make_ellipsoid(
            f"crown_bead_{k}",
            radii=(0.020, 0.020, 0.016),
            location=(0.214 * math.cos(ang), 0.214 * math.sin(ang), 1.150),
            segments=5,
            rings=3,
            mat=mats["gold"],
        ))
    parts.extend(build_eave(mats))
    # Hanging ring on a little pedestal above the ridge.
    parts.append(make_lathe("ring_ped", [(0.040, EAVE_RIDGE_Z + 0.005), (0.034, EAVE_RIDGE_Z + 0.055)], segments=10, mat=mats["gold"]))
    r_loop = 0.072
    cz_loop = EAVE_RIDGE_Z + 0.125
    ring_pts = [
        (r_loop * math.cos(2.0 * math.pi * k / 16), 0.0, cz_loop + r_loop * math.sin(2.0 * math.pi * k / 16), 0.019, 0.019)
        for k in range(17)
    ]
    parts.append(make_swept_clump("crown_ring", ring_pts, ring_segments=6, mat=mats["gold"], cap_start=False, cap_end=False))

    crown = join_objects(parts, "crown")
    set_origin(crown, (0.0, 0.0, 1.05))
    return crown


def build_inner_flame(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """The spirit's core, glowing through the gallery struts."""
    core = make_lathe(
        "core_band",
        [(0.0, 1.050), (0.140, 1.054), (0.156, 1.082), (0.140, 1.112), (0.0, 1.116)],
        segments=24,
        mat=mats["ember_core"],
    )
    core.name = "inner_flame"
    core.data.name = "inner_flame"
    flame = core
    set_origin(flame, (0.0, 0.0, 1.082))
    return flame


def build_horns(mats: dict[str, bpy.types.Material]) -> tuple[bpy.types.Object, bpy.types.Object]:
    """Golden roof-horns sweeping up and out from the roof's upturned ends."""
    horns = {}
    for side, sx in (("l", 1.0), ("r", -1.0)):
        base = (sx * 0.30, 0.0, 1.262)
        ctrl = [
            (sx * 0.300, 0.000, 1.262, 0.036, 0.036),
            (sx * 0.368, -0.006, 1.300, 0.032, 0.032),
            (sx * 0.402, -0.012, 1.368, 0.026, 0.026),
            (sx * 0.386, -0.010, 1.436, 0.016, 0.016),
            (sx * 0.336, 0.000, 1.482, 0.004, 0.004),
        ]
        pieces = [make_swept_clump(f"horn_{side}_stem", catmull_rom_samples(ctrl, 3), ring_segments=8, mat=mats["gold"])]
        for i, (x, y, z, r, _) in enumerate(ctrl[:3]):
            pieces.append(make_ellipsoid(f"horn_{side}_band_{i}", (r * 1.22, r * 1.22, r * 0.42), (x, y, z), rotation=(0.0, sx * 0.5 * i, 0.0), segments=8, rings=4, mat=mats["gold_deep"]))
        horn = join_objects(pieces, f"horn_{side}")
        set_origin(horn, base)
        horns[side] = horn
    return horns["l"], horns["r"]


def build_bells(mats: dict[str, bpy.types.Material]) -> tuple[bpy.types.Object, bpy.types.Object]:
    """Two small gold bells hanging from the roof's front corners, pivoted where they hang."""
    bells = {}
    u = 0.88
    v = -0.8
    for side, sx in (("l", 1.0), ("r", -1.0)):
        x = sx * u * EAVE_HALF_W
        y = v * EAVE_HALF_D * (1.0 + 0.12 * u ** 3)
        top = eave_top_z(u, v) - EAVE_THICK
        cord = make_lathe(f"bell_cord_{side}", [(0.006, top - 0.03), (0.006, top + 0.004)], segments=6, center=(x, y, 0.0), mat=mats["gold_deep"])
        bell = make_lathe(
            f"bell_body_{side}",
            [(0.0, top - 0.026), (0.016, top - 0.030), (0.024, top - 0.046), (0.030, top - 0.080), (0.038, top - 0.098), (0.030, top - 0.100)],
            segments=12,
            center=(x, y, 0.0),
            mat=mats["gold"],
            cap_bottom=False,
        )
        clapper = make_ellipsoid(f"bell_clapper_{side}", radii=(0.012, 0.012, 0.012), location=(x, y, top - 0.106), segments=6, rings=4, mat=mats["lacquer_red"])
        lip = make_lathe(f"bell_lip_{side}", [(0.037, top - 0.094), (0.042, top - 0.098), (0.036, top - 0.103)], segments=12, center=(x, y, 0.0), mat=mats["gold_deep"], cap_bottom=False, cap_top=False)
        # A paper wind slip on a thread under the clapper.
        thread = make_lathe(f"bell_thread_{side}", [(0.003, top - 0.136), (0.003, top - 0.106)], segments=4, center=(x, y, 0.0), mat=mats["gold_deep"])
        slip = bmesh.new()
        slip.faces.new([slip.verts.new(p) for p in ((x - 0.017, y, top - 0.136), (x + 0.017, y, top - 0.136), (x + 0.017, y, top - 0.206), (x, y, top - 0.192), (x - 0.017, y, top - 0.206))])
        back = bmesh.new()
        back.faces.new([back.verts.new(p) for p in ((x - 0.017, y + 0.003, top - 0.206), (x, y + 0.003, top - 0.192), (x + 0.017, y + 0.003, top - 0.206), (x + 0.017, y + 0.003, top - 0.136), (x - 0.017, y + 0.003, top - 0.136))])
        obj = join_objects([cord, bell, clapper, lip, thread, make_bmesh_object(f"bell_slip_{side}", slip, mat=mats["talisman_paper"], smooth=False), make_bmesh_object(f"bell_slip_b_{side}", back, mat=mats["talisman_paper"], smooth=False)], f"bell_{side}")
        set_origin(obj, (x, y, top))
        bells[side] = obj
    return bells["l"], bells["r"]


# ---------------------------------------------------------------- talisman & faces


def build_talisman(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """A parchment slip clipped to the top collar, arched over the forehead (seal lines only, no text)."""
    half_w = math.radians(8.5)
    rows = 6
    els = [math.radians(57.0 - 38.0 * j / (rows - 1)) for j in range(rows)]
    bm = bmesh.new()
    front = []
    back = []
    for el in els:
        front.append((bm.verts.new(project_to_lantern(-half_w, el, 0.022)), bm.verts.new(project_to_lantern(half_w, el, 0.022))))
        back.append((bm.verts.new(project_to_lantern(-half_w, el, 0.014)), bm.verts.new(project_to_lantern(half_w, el, 0.014))))
    for j in range(rows - 1):
        fl0, fr0 = front[j]
        fl1, fr1 = front[j + 1]
        bl0, br0 = back[j]
        bl1, br1 = back[j + 1]
        bm.faces.new((fl0, fr0, fr1, fl1))
        bm.faces.new((bl0, bl1, br1, br0))
        bm.faces.new((fl0, fl1, bl1, bl0))
        bm.faces.new((fr0, br0, br1, fr1))
    bm.faces.new((front[0][0], back[0][0], back[0][1], front[0][1]))
    bm.faces.new((front[-1][0], front[-1][1], back[-1][1], back[-1][0]))
    bm.normal_update()
    parts = [make_bmesh_object("talisman_slip", bm, mat=mats["talisman_paper"], smooth=True)]

    # Seal: a double diamond knot in raised cinnabar lines.
    for idx, (el_c, size) in enumerate(((44.0, 5.2), (32.0, 5.2))):
        pts = [(0.0, el_c + size), (size * 0.92, el_c), (0.0, el_c - size), (-size * 0.92, el_c), (0.0, el_c + size)]
        parts.append(surface_tube(
            f"talisman_seal_{idx}",
            [(math.radians(a), math.radians(e), 0.0045) for a, e in pts],
            0.025,
            mats["talisman_seal"],
            subdivisions=1,
            ring_segments=5,
        ))
    # A cinnabar border down both long edges and a bar at the foot.
    for sx in (-1.0, 1.0):
        parts.append(surface_tube(f"talisman_edge_{int(sx)}", [(sx * half_w * 0.76, el, 0.0030) for el in els], 0.023, mats["talisman_seal"], subdivisions=1, ring_segments=4))
    parts.append(surface_tube("talisman_foot", [(a, math.radians(22.5), 0.0034) for a in (-half_w * 0.76, 0.0, half_w * 0.76)], 0.024, mats["talisman_seal"], subdivisions=1, ring_segments=4))
    # Gold clip at the top.
    clip_at = project_to_lantern(0.0, math.radians(58.5), 0.024)
    parts.append(make_ellipsoid("talisman_clip", radii=(0.05, 0.016, 0.014), location=tuple(clip_at), segments=8, rings=4, mat=mats["gold"]))

    talisman = join_objects(parts, "talisman")
    set_origin(talisman, tuple(clip_at))
    return talisman


def build_face_fierce(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Proud brows, glowing almond eyes with a sly upturned lower lid, and a lopsided smirk."""
    parts = []
    for side, sx in (("l", 1.0), ("r", -1.0)):
        a = lambda deg: sx * math.radians(deg)  # noqa: E731
        # Brows: thick in the middle, inner end lower (a challenge, not rage).
        parts.append(surface_tube(
            f"brow_{side}",
            [(a(6.0), math.radians(7.0), 0.011), (a(15.0), math.radians(11.5), 0.019), (a(25.0), math.radians(15.0), 0.016), (a(32.0), math.radians(15.5), 0.008)],
            0.022,
            mats["brow"],
            subdivisions=3,
            ring_segments=8,
        ))
        eye = [
            (a(8.0), math.radians(-1.0)),
            (a(12.5), math.radians(4.0)),
            (a(19.0), math.radians(6.5)),
            (a(25.5), math.radians(5.0)),
            (a(28.5), math.radians(1.0)),
            (a(25.0), math.radians(-3.0)),
            (a(18.0), math.radians(-3.5)),
            (a(12.0), math.radians(-2.8)),
        ]
        rim = [
            (a(6.0), math.radians(-2.2)),
            (a(11.5), math.radians(5.6)),
            (a(19.0), math.radians(8.5)),
            (a(27.0), math.radians(6.6)),
            (a(31.0), math.radians(1.0)),
            (a(26.5), math.radians(-5.2)),
            (a(18.0), math.radians(-5.8)),
            (a(11.0), math.radians(-4.8)),
        ]
        if sx < 0:
            eye = list(reversed(eye))
            rim = list(reversed(rim))
        parts.append(make_curved_polygon(f"eye_rim_{side}", rim, offset_front=0.014, thickness=0.012, mat=mats["brow"]))
        parts.append(make_curved_polygon(f"eye_{side}", eye, offset_front=0.019, thickness=0.006, mat=mats["ember"]))
        pupil = ellipse_loop(a(17.0), math.radians(1.6), math.radians(3.0), math.radians(3.6), 10)
        if sx < 0:
            pupil = list(reversed(pupil))
        parts.append(make_curved_polygon(f"pupil_{side}", pupil, offset_front=0.0215, thickness=0.004, mat=mats["brow"]))

    # Lopsided smirk: thick in the middle, the viewer's right corner raised.
    smirk = [
        (math.radians(-21.0), math.radians(-23.5)),
        (math.radians(-9.0), math.radians(-27.0)),
        (math.radians(5.0), math.radians(-27.2)),
        (math.radians(17.0), math.radians(-23.5)),
        (math.radians(25.0), math.radians(-16.5)),
        (math.radians(20.5), math.radians(-25.5)),
        (math.radians(8.0), math.radians(-31.8)),
        (math.radians(-7.0), math.radians(-31.5)),
        (math.radians(-17.5), math.radians(-27.5)),
    ]
    smirk_rim = [
        (math.radians(-24.0), math.radians(-22.0)),
        (math.radians(-9.0), math.radians(-25.0)),
        (math.radians(5.0), math.radians(-25.2)),
        (math.radians(16.0), math.radians(-21.5)),
        (math.radians(27.5), math.radians(-14.0)),
        (math.radians(23.0), math.radians(-27.0)),
        (math.radians(8.5), math.radians(-34.0)),
        (math.radians(-7.5), math.radians(-33.8)),
        (math.radians(-20.0), math.radians(-29.0)),
    ]
    parts.append(make_curved_polygon("smirk_rim", smirk_rim, offset_front=0.014, thickness=0.012, mat=mats["brow"]))
    parts.append(make_curved_polygon("smirk", smirk, offset_front=0.019, thickness=0.006, mat=mats["ember"]))

    face = join_objects(parts, "face_fierce")
    set_origin(face, BODY_CENTER)
    return face


def build_face_friendly(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Redeemed: happy closed ^ ^ eyes, a warm smile and rosy cheeks, like Xiao Deng's kin."""
    parts = []
    for side, sx in (("l", 1.0), ("r", -1.0)):
        a = lambda deg: sx * math.radians(deg)  # noqa: E731
        parts.append(surface_tube(
            f"happy_eye_{side}",
            [(a(9.0), math.radians(-3.0), 0.010), (a(13.5), math.radians(2.6), 0.013), (a(19.0), math.radians(4.4), 0.014), (a(24.5), math.radians(2.6), 0.013), (a(29.0), math.radians(-3.0), 0.010)],
            0.02,
            mats["face_ink"],
            subdivisions=3,
            ring_segments=8,
        ))
        # Relaxed brows, raised and level.
        parts.append(surface_tube(
            f"soft_brow_{side}",
            [(a(11.0), math.radians(14.0), 0.007), (a(19.0), math.radians(16.5), 0.010), (a(27.0), math.radians(15.0), 0.007)],
            0.02,
            mats["face_ink"],
            subdivisions=3,
            ring_segments=6,
        ))
        blush = ellipse_loop(a(30.0), math.radians(-13.0), math.radians(6.5), math.radians(3.6), 14)
        if sx < 0:
            blush = list(reversed(blush))
        parts.append(make_curved_polygon(f"blush_{side}", blush, offset_front=0.017, thickness=0.004, mat=mats["blush"]))
    # A warm open smile: a soft D in deep red with an ink rim.
    smile = [
        (math.radians(-14.0), math.radians(-22.0)),
        (math.radians(-5.0), math.radians(-23.2)),
        (math.radians(5.0), math.radians(-23.2)),
        (math.radians(14.0), math.radians(-22.0)),
        (math.radians(11.0), math.radians(-28.0)),
        (math.radians(5.0), math.radians(-31.6)),
        (math.radians(-5.0), math.radians(-31.6)),
        (math.radians(-11.0), math.radians(-28.0)),
    ]
    smile_rim = [
        (math.radians(-16.5), math.radians(-20.6)),
        (math.radians(-5.0), math.radians(-21.8)),
        (math.radians(5.0), math.radians(-21.8)),
        (math.radians(16.5), math.radians(-20.6)),
        (math.radians(13.0), math.radians(-29.0)),
        (math.radians(5.5), math.radians(-33.4)),
        (math.radians(-5.5), math.radians(-33.4)),
        (math.radians(-13.0), math.radians(-29.0)),
    ]
    parts.append(make_curved_polygon("smile_rim", smile_rim, offset_front=0.015, thickness=0.010, mat=mats["face_ink"]))
    parts.append(make_curved_polygon("smile", smile, offset_front=0.019, thickness=0.006, mat=mats["face_mouth"]))
    tongue = ellipse_loop(0.0, math.radians(-29.2), math.radians(6.0), math.radians(2.0), 10)
    parts.append(make_curved_polygon("smile_tongue", tongue, offset_front=0.0205, thickness=0.003, mat=mats["blush"]))

    face = join_objects(parts, "face_friendly")
    set_origin(face, BODY_CENTER)
    return face


# ------------------------------------------------------------------ ropes & tassel


def build_ropes(mats: dict[str, bpy.types.Material]) -> tuple[bpy.types.Object, bpy.types.Object]:
    """Braided gold cord arms ending in lacquer beads and gold tassels (`rope_l`, `rope_r`)."""
    ropes = {}
    for side, sx in (("l", 1.0), ("r", -1.0)):
        socket = (sx * 0.42, 0.0, 0.70)
        knob = make_ellipsoid(f"rope_knob_{side}", radii=(0.028, 0.028, 0.028), location=socket, segments=10, rings=6, mat=mats["gold"])
        ctrl = [
            (sx * 0.420, 0.000, 0.700, 0.021, 0.021),
            (sx * 0.515, -0.025, 0.650, 0.020, 0.020),
            (sx * 0.560, -0.040, 0.560, 0.019, 0.019),
            (sx * 0.548, -0.030, 0.478, 0.018, 0.018),
        ]
        cord = make_swept_clump(f"rope_cord_{side}", catmull_rom_samples(ctrl, 3), ring_segments=8, mat=mats["gold"])
        bead = make_ellipsoid(f"rope_bead_{side}", radii=(0.038, 0.038, 0.034), location=(sx * 0.550, -0.030, 0.460), segments=12, rings=8, mat=mats["lacquer_red"])
        tassel_cone = make_lathe(
            f"rope_tassel_{side}",
            [(0.066, 0.322), (0.050, 0.380), (0.026, 0.430)],
            segments=14,
            center=(sx * 0.558, -0.030, 0.0),
            mat=mats["gold"],
            pleat_count=8,
            pleat_depth=0.007,
        )
        braid = []
        path = catmull_rom_samples(ctrl, 8)
        for strand in range(2):
            wound = []
            for i, (x, y, z, r, _) in enumerate(path):
                turn = i * 0.85 + math.pi * strand
                wound.append((x + 0.019 * math.cos(turn) * 0.5, y + 0.021 * math.sin(turn), z + 0.019 * math.cos(turn) * 0.8, 0.007, 0.007))
            braid.append(make_swept_clump(f"rope_braid_{side}_{strand}", wound, ring_segments=4, mat=mats["gold_deep"]))
        threads = []
        for k in range(14):
            ang = math.tau * k / 14.0
            c, d = math.cos(ang), math.sin(ang)
            tail = [(sx * 0.558 + 0.044 * c, -0.030 + 0.044 * d, 0.360, 0.008, 0.008), (sx * 0.558 + 0.070 * c, -0.030 + 0.070 * d, 0.318, 0.007, 0.007),
                    (sx * 0.558 + 0.078 * c, -0.030 + 0.078 * d, 0.272 - 0.020 * (k % 2), 0.002, 0.002)]
            threads.append(make_swept_clump(f"rope_thread_{side}_{k}", tail, ring_segments=4, mat=mats["gold" if k % 2 else "gold_deep"]))
        wrap = make_lathe(f"rope_wrap_{side}", [(0.030, 0.424), (0.034, 0.432), (0.028, 0.440)], segments=10, center=(sx * 0.558, -0.030, 0.0), mat=mats["lacquer_red"], cap_bottom=False, cap_top=False)
        rope = join_objects([knob, cord, bead, tassel_cone, wrap, *braid, *threads], f"rope_{side}")
        set_origin(rope, socket)
        ropes[side] = rope
    return ropes["l"], ropes["r"]


def build_tassel(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Lacquer knot bead, gold collar and five swooping strands hanging below the boss."""
    attach = (0.0, 0.0, 0.345)
    parts = [
        make_ellipsoid("tail_bead", radii=(0.042, 0.042, 0.034), location=(0.0, 0.0, 0.322), segments=10, rings=6, mat=mats["lacquer_red"]),
        make_lathe("tail_collar", [(0.030, 0.286), (0.034, 0.296), (0.030, 0.304)], segments=12, mat=mats["gold"]),
    ]
    for i, (dx, dy, dz, r_mid) in enumerate([
        (0.00, 0.00, 0.050, 0.044),
        (0.05, -0.02, 0.066, 0.034),
        (0.11, -0.01, 0.094, 0.028),
        (0.16, 0.02, 0.124, 0.022),
        (-0.045, 0.02, 0.064, 0.030),
    ]):
        ctrl = [
            (0.0, 0.0, 0.290, 0.024, 0.024),
            (dx * 0.35, dy * 0.35, 0.212, r_mid, r_mid),
            (dx * 0.78, dy * 0.78, (0.212 + dz) * 0.5, r_mid * 0.85, r_mid * 0.85),
            (dx, dy, dz, 0.010, 0.010),
        ]
        mat = mats["cinnabar"] if i % 2 == 1 else mats["gold"]
        parts.append(make_swept_clump(f"tail_strand_{i}", catmull_rom_samples(ctrl, 3), ring_segments=6, mat=mat))
        # Two finer threads beside each swooping strand.
        for j, spread in enumerate((-0.026, 0.026)):
            fine = [(0.0, 0.0, 0.288, 0.007, 0.007), (dx * 0.35 + spread * 0.7, dy * 0.35, 0.205, 0.009, 0.009),
                    (dx * 0.8 + spread, dy * 0.8, (0.20 + dz) * 0.5, 0.007, 0.007), (dx + spread * 1.1, dy, dz + 0.012, 0.002, 0.002)]
            parts.append(make_swept_clump(f"tail_fine_{i}_{j}", catmull_rom_samples(fine, 3), ring_segments=4, mat=mats["gold_deep" if i % 2 == 0 else "lacquer_red"]))
    tassel = join_objects(parts, "tassel")
    set_origin(tassel, attach)
    return tassel


# ---------------------------------------------------------------------------- main


def main() -> None:
    clear_scene()
    mats = {
        "cinnabar": make_material("boss_cinnabar", "#c83b2e", roughness=0.72),
        "gold": make_material("boss_gold", "#e3b54f", roughness=0.5),
        "gold_deep": make_material("boss_gold_deep", "#b38329", roughness=0.55),
        "lacquer": make_material("boss_lacquer", "#8f251e", roughness=0.42),
        "lacquer_red": make_material("boss_lacquer_red", "#b52d26", roughness=0.5),
        "slate": make_material("boss_roof_slate", "#3a4458", roughness=0.7),
        "talisman_paper": make_material("boss_talisman_paper", "#f4e6c8", roughness=0.84),
        "talisman_seal": make_material("boss_talisman_seal", "#c83b2e", roughness=0.72),
        "brow": make_material("boss_brow_dark", "#2e1a1b", roughness=0.7),
        "ember": make_material("ember", "#ffd468", roughness=0.6, emission_hex="#ffaa33", emission_strength=1.8),
        "ember_core": make_material("ember_core", "#ffd468", roughness=0.6, emission_hex="#ffb347", emission_strength=2.0),
        "face_ink": make_material("face_ink", "#3a1c16", roughness=0.7),
        "face_mouth": make_material("face_mouth", "#7a1f1c", roughness=0.7),
        "blush": make_material("blush", "#f39886", roughness=0.8),
    }

    body = build_body(mats)
    inner_flame = build_inner_flame(mats)
    crown = build_crown(mats)
    horn_l, horn_r = build_horns(mats)
    bell_l, bell_r = build_bells(mats)
    talisman = build_talisman(mats)
    face_fierce = build_face_fierce(mats)
    face_friendly = build_face_friendly(mats)
    rope_l, rope_r = build_ropes(mats)
    tassel = build_tassel(mats)

    objs = [body, inner_flame, crown, horn_l, horn_r, bell_l, bell_r, talisman, face_fierce, face_friendly, rope_l, rope_r, tassel]
    tris = count_triangles(objs)
    print("Triangles by node: " + ", ".join(f"{o.name} {count_triangles([o])}" for o in objs))
    print(f"Boss HSK-1 triangle count: {tris} (budget <= {BUDGET})")
    assert tris <= BUDGET, f"Exceeded the triangle budget: {tris}"

    # Previews: the fierce boss turning, then the redeemed face from the front.
    face_friendly.hide_render = True
    paths = render_turntable_previews(
        out_dir=PREVIEW_DIR,
        target_center=(0.0, 0.0, 0.82),
        distance=3.0,
        bg_hex="#141c2e",
        dark_studio=True,
        resolution=640,
        extra_views=[("close", 0.0, 4.0)],
    )
    face_friendly.hide_render = False
    face_fierce.hide_render = True
    paths += render_turntable_previews(
        out_dir=os.path.join(PREVIEW_DIR, "friendly"),
        target_center=(0.0, 0.0, 0.82),
        distance=3.0,
        bg_hex="#141c2e",
        dark_studio=True,
        resolution=640,
    )[:2]
    face_fierce.hide_render = False
    make_contact_sheet(paths, os.path.join(PREVIEW_DIR, "contact.png"), cols=3)

    # Soft shading in the corners; the faces stay flat and clean.
    for obj in objs:
        if not obj.name.startswith("face_") and obj.name != "inner_flame":
            bake_corner_shading(obj, ground=False, reach=0.12, floor=0.55, jitter=0.0)
    export_glb(OUT_GLB, export_animations=False, vertex_colors=True)
    slim_glb(OUT_GLB)
    summary = inspect_glb(OUT_GLB)
    assert summary["triangles"] <= BUDGET, f"GLB tris over budget: {summary['triangles']}"
    expected_nodes = {
        "body", "inner_flame", "crown", "horn_l", "horn_r", "bell_l", "bell_r",
        "talisman", "face_fierce", "face_friendly", "rope_l", "rope_r", "tassel",
    }
    assert expected_nodes.issubset(set(summary["nodes"])), f"Missing nodes: {expected_nodes - set(summary['nodes'])}"
    names = {m["name"] for m in summary["materials"]}
    assert {"ember", "ember_core"}.issubset(names), f"Missing glow materials: {names}"
    print(f"Boss HSK-1 export verified successfully! ({summary['triangles']} triangles)")


if __name__ == "__main__":
    main()
