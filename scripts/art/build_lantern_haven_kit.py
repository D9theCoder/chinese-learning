"""Build the Lantern Haven modular low-poly diorama kit (lantern-haven-kit.glb).

16 core diorama nodes plus modular living-street nodes, every piece in metres
with origin at base centre (0, 0, 0) (or top hook / wall mount for hanging
street props):
    Core diorama:
      stage_pad, stage_pad_boss, house_a, house_b, pavilion, bridge_arch,
      willow, pine, lantern_post, lantern_string, rock_a, rock_b, bush,
      stairs, dock, ground_tile
    Living street (split static frames + animated props):
      lantern_hanging, lantern_post_frame, lantern_string_posts,
      lantern_string_rope, street_banner, house_a_frame, house_b_frame,
      willow_trunk, willow_canopy, pine_trunk, pine_canopy

Key emissive-target material:
    lantern_paper (on every lantern body and warm glowing house window)

Budget: < 35,000 triangles total.

Run:
    ~/opt/blender-5.2.5-linux-x64/blender -b --python scripts/art/build_lantern_haven_kit.py
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector
from mathutils import noise as mathnoise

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

OUT_GLB = "public/world/models/lantern-haven-kit.glb"
PREVIEW_DIR = "/home/kevin/coding/express-art-inbox/models/lantern-haven-kit"


def make_box(
    name: str,
    size: tuple[float, float, float],
    center: tuple[float, float, float],
    rot_deg: tuple[float, float, float] = (0.0, 0.0, 0.0),
    bevel: float = 0.0,
    mat: bpy.types.Material | None = None,
    smooth: bool = False,
) -> bpy.types.Object:
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel > 0.0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect="EDGES")
    if any(abs(a) > 1e-4 for a in rot_deg):
        rm = Euler(tuple(math.radians(a) for a in rot_deg), "XYZ").to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=rm, verts=bm.verts)
    bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    return make_bmesh_object(name, bm, mat=mat, smooth=smooth)


def make_cylinder(
    name: str,
    radius_bottom: float,
    radius_top: float,
    height: float,
    base_center: tuple[float, float, float],
    segments: int = 10,
    mat: bpy.types.Material | None = None,
    smooth: bool = False,
) -> bpy.types.Object:
    return make_lathe(
        name,
        [(radius_bottom, 0.0), (radius_top, height)],
        segments=segments,
        center=base_center,
        mat=mat,
        smooth=smooth,
    )


def make_mini_lantern(
    prefix: str,
    center: tuple[float, float, float],
    scale: float,
    mats: dict[str, bpy.types.Material],
) -> list[bpy.types.Object]:
    """A ribbed paper lantern: gold collars, cinnabar caps, a bead and a tassel."""
    cx, cy, cz = center
    bm = bmesh.new()
    around, up = 12, 7
    rows = []
    for ring in range(1, up):
        lat = math.pi * ring / up - math.pi * 0.5
        row = []
        for k in range(around):
            # Every other meridian stands proud: the bamboo ribs under the paper.
            r = 0.114 * scale * math.cos(lat) * (1.0 if k % 2 == 0 else 0.9)
            ang = 2.0 * math.pi * k / around
            row.append(bm.verts.new((cx + r * math.cos(ang), cy + r * math.sin(ang), cz + 0.13 * scale * math.sin(lat))))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for k in range(around):
            n = (k + 1) % around
            bm.faces.new((a[k], a[n], b[n], b[k]))
    bm.faces.new(list(reversed(rows[0])))
    bm.faces.new(rows[-1])
    body = make_bmesh_object(f"{prefix}_paper", bm, mat=mats["lantern_paper"], smooth=False)

    parts = [body]
    for z, r in ((0.100, 0.074), (-0.116, 0.074)):
        parts.append(make_lathe(
            f"{prefix}_collar", [(r * scale, 0.0), (r * scale, 0.016 * scale)],
            segments=8, center=(cx, cy, cz + z * scale), mat=mats["gold"], smooth=False,
        ))
    parts.append(make_cylinder(f"{prefix}_ct", 0.062 * scale, 0.040 * scale, 0.038 * scale, (cx, cy, cz + 0.114 * scale), segments=8, mat=mats["cinnabar"]))
    parts.append(make_cylinder(f"{prefix}_cb", 0.045 * scale, 0.064 * scale, 0.034 * scale, (cx, cy, cz - 0.150 * scale), segments=8, mat=mats["cinnabar"]))
    parts.append(make_cylinder(f"{prefix}_bead", 0.018 * scale, 0.018 * scale, 0.022 * scale, (cx, cy, cz - 0.172 * scale), segments=6, mat=mats["gold"]))
    parts.append(make_cylinder(f"{prefix}_ts", 0.030 * scale, 0.010 * scale, 0.085 * scale, (cx, cy, cz - 0.256 * scale), segments=6, mat=mats["cinnabar"]))
    return parts


def roof_top(x: float, y: float, hx: float, hy: float, z_eave: float, ridge_h: float) -> float:
    """The height of a curved gable roof's upper face above (x, y)."""
    profile = [(0.0, ridge_h), (hy * 0.6, ridge_h * 0.30), (hy, 0.08)]
    ay = min(abs(y), hy)
    for (y0, z0), (y1, z1) in zip(profile, profile[1:]):
        if ay <= y1:
            z = z0 + (z1 - z0) * (ay - y0) / (y1 - y0)
            break
    # The eaves' ends and corners sweep up.
    return z_eave + z + 0.08 * (x / hx) ** 2 * (ay / hy)


def make_curved_gable_roof(
    prefix: str,
    width_x: float,
    depth_y: float,
    z_eave: float,
    ridge_h: float,
    mats: dict[str, bpy.types.Material],
) -> list[bpy.types.Object]:
    """Low-poly traditional upturned Chinese tiled gable roof."""
    parts = []
    bm = bmesh.new()
    # 5 cross-section points from -Y eave -> mid -> ridge -> mid -> +Y eave
    hy = depth_y * 0.5
    hx = width_x * 0.5
    profile = [
        (-hy,       z_eave + 0.08),
        (-hy * 0.6, z_eave + ridge_h * 0.30),
        (0.0,       z_eave + ridge_h),
        (hy * 0.6,  z_eave + ridge_h * 0.30),
        (hy,        z_eave + 0.08),
    ]
    thick = 0.09
    xs = [-hx, -hx * 0.55, 0.0, hx * 0.55, hx]
    top_grid = []
    bot_grid = []
    for x in xs:
        # Slight upward curve at outer eaves ends
        end_lift = 0.08 * ((abs(x) / max(1e-4, hx)) ** 2)
        t_row, b_row = [], []
        for y, z in profile:
            corner_lift = end_lift * (abs(y) / max(1e-4, hy))
            t_row.append(bm.verts.new((x, y, z + corner_lift)))
            b_row.append(bm.verts.new((x, y, z + corner_lift - thick)))
        top_grid.append(t_row)
        bot_grid.append(b_row)

    nx, ny = len(xs), len(profile)
    for ix in range(nx - 1):
        for iy in range(ny - 1):
            bm.faces.new((top_grid[ix][iy], top_grid[ix + 1][iy], top_grid[ix + 1][iy + 1], top_grid[ix][iy + 1]))
            bm.faces.new((bot_grid[ix][iy], bot_grid[ix][iy + 1], bot_grid[ix + 1][iy + 1], bot_grid[ix + 1][iy]))
    # Side edges
    for ix in range(nx - 1):
        bm.faces.new((top_grid[ix][0], bot_grid[ix][0], bot_grid[ix + 1][0], top_grid[ix + 1][0]))
        bm.faces.new((top_grid[ix][-1], top_grid[ix + 1][-1], bot_grid[ix + 1][-1], bot_grid[ix][-1]))
    for iy in range(ny - 1):
        bm.faces.new((top_grid[0][iy], top_grid[0][iy + 1], bot_grid[0][iy + 1], bot_grid[0][iy]))
        bm.faces.new((top_grid[-1][iy], bot_grid[-1][iy], bot_grid[-1][iy + 1], top_grid[-1][iy + 1]))

    parts.append(make_bmesh_object(f"{prefix}_tiles", bm, mat=mats["roof_slate"], smooth=False))

    def top(x: float, y: float) -> float:
        return roof_top(x, y, hx, hy, z_eave, ridge_h)

    # Rows of half-round tiles down both slopes, each ending in a round eave tile.
    rows = int((width_x - 0.16) / 0.17)
    xs_tiles = [-(rows - 1) * 0.085 + i * 0.17 for i in range(rows)]
    for i, x in enumerate(xs_tiles):
        for side in (-1.0, 1.0):
            path = [(x, side * y, top(x, y) + 0.008, 0.034, 0.030) for y in (hy + 0.015, hy * 0.6, 0.07)]
            parts.append(make_swept_clump(f"{prefix}_row_{i}_{int(side)}", path, ring_segments=5, mat=mats["roof_trim" if i % 2 else "roof_slate"], smooth=False))
            cap = bmesh.new()
            z = top(x, hy) + 0.004
            ring = [cap.verts.new((x + 0.042 * math.cos(a), side * (hy + 0.032), z + 0.042 * math.sin(a))) for a in (math.radians(60 * k) for k in range(6))]
            cap.faces.new(ring if side < 0 else list(reversed(ring)))
            parts.append(make_bmesh_object(f"{prefix}_end_{i}_{int(side)}", cap, mat=mats["roof_trim"], smooth=False))
            # Rafter ends under the eaves, under every other row.
            if i % 2 == 0:
                parts.append(make_box(f"{prefix}_rafter_{i}_{int(side)}", (0.065, 0.20, 0.06), (x, side * (hy - 0.09), z_eave - 0.045), mat=mats["wood"]))

    # Barge boards along both gable ends, and an eave board under each slope.
    for end in (-1.0, 1.0):
        path = [(end * (hx + 0.01), y, top(end * hx, y) - 0.035, 0.030, 0.045) for y in (-hy, -hy * 0.6, 0.0, hy * 0.6, hy)]
        parts.append(make_swept_clump(f"{prefix}_barge_{int(end)}", path, ring_segments=4, mat=mats["wood_dark"], smooth=False))
    for side in (-1.0, 1.0):
        path = [(x, side * (hy - 0.005), top(x, hy) - 0.095, 0.022, 0.030) for x in (-hx, -hx * 0.55, 0.0, hx * 0.55, hx)]
        parts.append(make_swept_clump(f"{prefix}_fascia_{int(side)}", path, ring_segments=4, mat=mats["wood"], smooth=False))

    # The ridge, its ends turning up into two curled ornaments.
    z_ridge = z_eave + ridge_h + 0.03
    ridge = [(x, 0.0, z_ridge + 0.09 * (x / hx) ** 4, 0.062, 0.058) for x in (-hx - 0.04, -hx * 0.8, -hx * 0.4, 0.0, hx * 0.4, hx * 0.8, hx + 0.04)]
    parts.append(make_swept_clump(f"{prefix}_ridge", ridge, ring_segments=6, mat=mats["roof_trim"], smooth=False))
    for end in (-1.0, 1.0):
        curl = [
            (end * (hx + 0.02), 0.0, z_ridge + 0.09, 0.060, 0.050),
            (end * (hx + 0.13), 0.0, z_ridge + 0.17, 0.046, 0.040),
            (end * (hx + 0.12), 0.0, z_ridge + 0.27, 0.030, 0.026),
            (end * (hx + 0.04), 0.0, z_ridge + 0.29, 0.008, 0.008),
        ]
        parts.append(make_swept_clump(f"{prefix}_curl_{int(end)}", curl, ring_segments=5, mat=mats["roof_trim"], smooth=False))
    parts.append(make_ellipsoid(f"{prefix}_pearl", (0.07, 0.07, 0.085), (0.0, 0.0, z_ridge + 0.10), segments=8, rings=6, mat=mats["gold"], smooth=False))
    return parts


def stone_course(prefix: str, half_x: float, half_y: float, height: float, mats: dict[str, bpy.types.Material], courses: int = 2) -> list[bpy.types.Object]:
    """A plinth laid in blocks: a core, with staggered stones standing a little proud."""
    parts = [make_box(f"{prefix}_core", (half_x * 2 - 0.04, half_y * 2 - 0.04, height), (0.0, 0.0, height * 0.5), mat=mats["stone_dark"])]
    step = height / courses
    for c in range(courses):
        z = step * (c + 0.5)
        mat = mats["stone_mid" if c % 2 == 0 else "stone_light"]
        for axis, length, depth in (("x", half_x * 2, half_y), ("y", half_y * 2, half_x)):
            count = max(2, round(length / 0.36))
            size = length / count
            for side in (-1.0, 1.0):
                for i in range(count + (c % 2)):
                    a = -length * 0.5 + size * (i + 0.5 - 0.5 * (c % 2))
                    lo, hi = max(a - size * 0.5, -length * 0.5), min(a + size * 0.5, length * 0.5)
                    if hi - lo < 0.06:
                        continue
                    out = side * (depth - 0.035 + 0.012 * ((i * 7 + c * 3) % 3))
                    mid, span = (lo + hi) * 0.5, hi - lo - 0.018
                    if axis == "x":
                        parts.append(make_box(f"{prefix}_{c}x{int(side)}_{i}", (span, 0.07, step - 0.018), (mid, out, z), mat=mat))
                    else:
                        parts.append(make_box(f"{prefix}_{c}y{int(side)}_{i}", (0.07, span, step - 0.018), (out, mid, z), mat=mat))
    return parts


def lattice(prefix: str, width: float, height: float, center: tuple[float, float, float], mats: dict[str, bpy.types.Material], across: int = 3, down: int = 2) -> list[bpy.types.Object]:
    """Wooden glazing bars over a lit window that faces -Y."""
    cx, cy, cz = center
    parts = []
    for i in range(1, across + 1):
        x = cx - width * 0.5 + width * i / (across + 1)
        parts.append(make_box(f"{prefix}_v{i}", (0.024, 0.045, height), (x, cy, cz), mat=mats["wood"]))
    for i in range(1, down + 1):
        z = cz - height * 0.5 + height * i / (down + 1)
        parts.append(make_box(f"{prefix}_h{i}", (width, 0.04, 0.024), (cx, cy, z), mat=mats["wood"]))
    return parts


def turned(obj: bpy.types.Object, rot_deg: tuple[float, float, float], at: tuple[float, float, float]) -> bpy.types.Object:
    """Rotates a part built around the origin, then moves it into place."""
    obj.data.transform(Matrix.Translation(Vector(at)) @ Euler(tuple(math.radians(a) for a in rot_deg), "XYZ").to_matrix().to_4x4())
    obj.data.update()
    return obj




def compose(name: str, pieces: list[bpy.types.Object]) -> bpy.types.Object:
    """A named group of linked copies, so a variant shares its meshes instead of repeating them."""
    group = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(group)
    for index, piece in enumerate(pieces):
        # Parts made only to be hung on a group are parented as they are.
        own = piece.parent is None and piece.name.endswith("_part")
        child = piece if own else piece.copy()
        child.name = f"{name}_child_{index}"
        if child.name not in bpy.context.scene.collection.objects:
            bpy.context.scene.collection.objects.link(child)
        child.parent = group
    return group


def make_lumpy(name: str, radii: tuple[float, float, float], center: tuple[float, float, float], mat: bpy.types.Material,
               rough: float = 0.18, subdivisions: int = 2, flat_under: float | None = None, twist: float = 0.0) -> bpy.types.Object:
    """A faceted ball pushed in and out by noise: foliage clumps and boulders."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=1.0)
    seed = Vector((center[0] * 3.1 + twist, center[1] * 2.7, center[2] * 1.9))
    for vert in bm.verts:
        d = vert.co.normalized()
        push = 1.0 + rough * mathnoise.noise(d * 2.3 + seed) + rough * 0.6 * mathnoise.noise(d * 5.1 + seed)
        z = d.z * radii[2] * push + center[2]
        if flat_under is not None:
            z = max(z, flat_under)
        vert.co = Vector((d.x * radii[0] * push + center[0], d.y * radii[1] * push + center[1], z))
    return make_bmesh_object(name, bm, mat=mat, smooth=False)


def make_leaf(name: str, at: tuple[float, float, float], length: float, width: float, yaw: float, droop: float, mat: bpy.types.Material) -> bpy.types.Object:
    """One pointed leaf, a folded diamond."""
    stem = Vector(at)
    along = Vector((math.cos(yaw) * math.cos(droop), math.sin(yaw) * math.cos(droop), -math.sin(droop)))
    side = Vector((-math.sin(yaw), math.cos(yaw), 0.0)) * width * 0.5
    middle = stem + along * length * 0.45
    bm = bmesh.new()
    a, b, c, d = (bm.verts.new(p) for p in (stem, middle + side + Vector((0.0, 0.0, 0.012)), stem + along * length, middle - side + Vector((0.0, 0.0, 0.012))))
    bm.faces.new((a, b, c))
    bm.faces.new((a, c, d))
    return make_bmesh_object(name, bm, mat=mat, smooth=False)


def tiled_slope(prefix: str, width: float, y0: float, z0: float, y1: float, z1: float, mats: dict[str, bpy.types.Material], thick: float = 0.06) -> list[bpy.types.Object]:
    """A straight eave from the wall (y0, z0) out to its lip (y1, z1), laid with tile rows."""
    bm = bmesh.new()
    top = [bm.verts.new(p) for p in ((-width * 0.5, y0, z0), (width * 0.5, y0, z0), (width * 0.5, y1, z1), (-width * 0.5, y1, z1))]
    low = [bm.verts.new((v.co.x, v.co.y, v.co.z - thick)) for v in top]
    bm.faces.new(top)
    bm.faces.new(list(reversed(low)))
    for i in range(4):
        bm.faces.new((top[i], low[i], low[(i + 1) % 4], top[(i + 1) % 4]))
    parts = [make_bmesh_object(f"{prefix}_slab", bm, mat=mats["roof_slate"], smooth=False)]
    rows = int((width - 0.12) / 0.17)
    for i in range(rows):
        x = -(rows - 1) * 0.085 + i * 0.17
        path = [(x, y0, z0 + 0.012, 0.030, 0.026), (x, y1 + (y1 - y0) * 0.05, z1 + 0.012 + (z1 - z0) * 0.05, 0.032, 0.028)]
        parts.append(make_swept_clump(f"{prefix}_rib_{i}", path, ring_segments=5, mat=mats["roof_trim" if i % 2 else "roof_slate"], smooth=False))
    return parts


def build_stage_pad(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Round raised pad: radius 0.50 m, height 0.12 m, beveled rim."""
    base = make_lathe(
        "pad_base",
        [
            (0.50, 0.00),
            (0.50, 0.075),
            (0.47, 0.105),
            (0.44, 0.105),
        ],
        segments=28,
        mat=mats["stone_dark"],
        smooth=False,
    )
    rim = make_lathe(
        "pad_rim",
        [
            (0.495, 0.070),
            (0.500, 0.108),
            (0.472, 0.120),
            (0.415, 0.120),
            (0.405, 0.100),
        ],
        segments=28,
        mat=mats["gold"],
        smooth=True,
        cap_bottom=False,
        cap_top=False,
    )
    cap = make_lathe(
        "pad_cap",
        [(0.415, 0.092), (0.412, 0.108), (0.0, 0.108)],
        segments=28,
        mat=mats["stone_light"],
        smooth=False,
        cap_top=False,
    )
    parts = [base, rim, cap]
    # Cut stones round the foot and gold studs round the rim. (Not in the light
    # stone: the trail recolours that to show the stop's state.)
    for i in range(16):
        ang = math.tau * i / 16
        parts.append(make_box(f"pad_stone_{i}", (0.055, 0.165, 0.062), (0.505 * math.cos(ang), 0.505 * math.sin(ang), 0.034), rot_deg=(0.0, 0.0, math.degrees(ang)), mat=mats["stone_mid" if i % 2 else "stone_dark"]))
    for i in range(8):
        ang = math.tau * (i + 0.5) / 8
        parts.append(make_cylinder(f"pad_stud_{i}", 0.022, 0.014, 0.018, (0.446 * math.cos(ang), 0.446 * math.sin(ang), 0.116), segments=6, mat=mats["gold"]))
    return join_objects(parts, "stage_pad")


def build_stage_pad_boss(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Grand round boss arena: radius 1.40 m, raised with front stone steps, railing & 4 lantern posts."""
    parts = []
    # Main circular raised stone terrace (height 0.42 m, radius 1.40 m)
    plinth = make_lathe(
        "arena_plinth",
        [
            (1.44, 0.00),
            (1.42, 0.36),
            (1.46, 0.39),
            (1.40, 0.42),
            (0.00, 0.42),
        ],
        segments=32,
        mat=mats["stone_mid"],
        smooth=False,
        cap_top=False,
    )
    inlay_outer = make_lathe(
        "arena_ring_gold",
        [(1.16, 0.421), (1.16, 0.432), (1.06, 0.432), (1.06, 0.421)],
        segments=32,
        mat=mats["gold"],
        smooth=False,
        cap_bottom=False,
        cap_top=False,
    )
    inlay_floor = make_lathe(
        "arena_floor",
        [(1.06, 0.422), (1.06, 0.428), (0.0, 0.428)],
        segments=32,
        mat=mats["stone_light"],
        smooth=False,
        cap_top=False,
    )
    parts.extend([plinth, inlay_outer, inlay_floor])

    # Curved perimeter balustrade posts & top rail (leaving a 70° front opening at -Y for stairs)
    n_posts = 12
    post_angles = []
    for i in range(n_posts):
        ang = math.radians(-55.0 + i * (290.0 / (n_posts - 1)))  # avoids -90° (-Y) entrance
        post_angles.append(ang)
        px = 1.32 * math.cos(ang)
        py = 1.32 * math.sin(ang)
        parts.append(make_box(f"bal_post_{i}", (0.11, 0.11, 0.34), (px, py, 0.59), mat=mats["stone_light"]))
        parts.append(make_box(f"bal_cap_{i}", (0.14, 0.14, 0.05), (px, py, 0.77), mat=mats["stone_mid"]))
    # Connecting rail segments between consecutive balustrade posts
    for i in range(n_posts - 1):
        a0, a1 = post_angles[i], post_angles[i + 1]
        p0 = Vector((1.32 * math.cos(a0), 1.32 * math.sin(a0), 0.72))
        p1 = Vector((1.32 * math.cos(a1), 1.32 * math.sin(a1), 0.72))
        mid = (p0 + p1) * 0.5
        length = (p1 - p0).length
        yaw = math.degrees(math.atan2(p1.y - p0.y, p1.x - p0.x))
        parts.append(make_box(f"bal_rail_{i}", (length, 0.07, 0.06), tuple(mid), rot_deg=(0.0, 0.0, yaw), mat=mats["stone_light"]))
        parts.append(make_box(f"bal_mid_{i}", (length, 0.05, 0.05), (mid.x, mid.y, 0.56), rot_deg=(0.0, 0.0, yaw), mat=mats["stone_mid"]))

    # 4 corner wooden lantern poles around the back/sides of the arena with glowing lanterns
    for p_idx, deg in enumerate((-35.0, 35.0, 145.0, 215.0)):
        ang = math.radians(deg)
        px = 1.24 * math.cos(ang)
        py = 1.24 * math.sin(ang)
        parts.append(make_cylinder(f"arena_pole_{p_idx}", 0.055, 0.045, 1.32, (px, py, 0.42), segments=8, mat=mats["wood"]))
        # Short inward arm + hanging lantern
        in_x = px * 0.85
        in_y = py * 0.85
        parts.append(make_swept_clump(
            f"arena_arm_{p_idx}",
            [(px, py, 1.66, 0.025, 0.025), (in_x, in_y, 1.66, 0.022, 0.022)],
            ring_segments=6,
            mat=mats["wood"],
        ))
        parts.extend(make_mini_lantern(f"arena_lan_{p_idx}", (in_x, in_y, 1.48), 0.95, mats))

    # Cut stones round the terrace wall, a paved floor and a lotus at its heart.
    for i in range(28):
        ang = math.tau * i / 28
        if abs(math.degrees(ang) - 270.0) < 28.0:
            continue
        for course, z in enumerate((0.10, 0.27)):
            a = ang + (math.tau / 56 if course else 0.0)
            parts.append(make_box(f"arena_block_{i}_{course}", (0.07, 0.29, 0.15), (1.44 * math.cos(a), 1.44 * math.sin(a), z), rot_deg=(0.0, 0.0, math.degrees(a)), mat=mats["stone_light" if (i + course) % 3 == 0 else "stone_mid"]))
    for i in range(12):
        a0, a1 = math.tau * i / 12 + 0.012, math.tau * (i + 1) / 12 - 0.012
        bm = bmesh.new()
        ring = [bm.verts.new((r * math.cos(a), r * math.sin(a), 0.434)) for r, a in ((0.46, a0), (1.03, a0), (1.03, (a0 + a1) / 2), (1.03, a1), (0.46, a1))]
        bm.faces.new(ring)
        parts.append(make_bmesh_object(f"arena_slab_{i}", bm, mat=mats["stone_light" if i % 2 else "stone_mid"], smooth=False))
    parts.append(make_lathe("arena_heart", [(0.40, 0.430), (0.40, 0.440), (0.34, 0.440), (0.34, 0.430)], segments=24, mat=mats["gold"], smooth=False, cap_bottom=False, cap_top=False))
    for i in range(8):
        parts.append(make_leaf(f"arena_petal_{i}", (0.0, 0.0, 0.436), 0.30, 0.15, math.tau * i / 8, 0.0, mats["gold"]))
    parts.append(make_cylinder("arena_bud", 0.07, 0.04, 0.025, (0.0, 0.0, 0.432), segments=8, mat=mats["cinnabar"]))
    for i, ang in enumerate(post_angles):
        parts.append(make_ellipsoid(f"bal_ball_{i}", (0.045, 0.045, 0.052), (1.32 * math.cos(ang), 1.32 * math.sin(ang), 0.84), segments=6, rings=5, mat=mats["gold"], smooth=False))

    # 5 broad stone entrance steps descending toward -Y (y = -1.32 out to -2.02)
    step_count = 5
    for s in range(step_count):
        frac = (s + 1) / step_count
        h = 0.42 * (1.0 - s / step_count)
        y_pos = -1.36 - s * 0.16
        parts.append(make_box(f"arena_step_{s}", (1.10, 0.20, h), (0.0, y_pos, h * 0.5), mat=mats["stone_light"]))
    # Flanking cheek walls on the steps
    for sx in (-1.0, 1.0):
        parts.append(make_box(f"arena_cheek_{int(sx)}", (0.14, 0.86, 0.30), (sx * 0.60, -1.66, 0.15), rot_deg=(24.0, 0.0, 0.0), mat=mats["stone_mid"]))

    return join_objects(parts, "stage_pad_boss")


def _house_a_parts(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    """A riverside timber-frame house (~2.4 x 1.8 m, ~2.3 m tall), without its eaves lantern."""
    parts = stone_course("ha_plinth", 1.18, 0.88, 0.24, mats)
    # Warm plaster main walls
    parts.append(make_box("ha_walls", (2.18, 1.58, 1.24), (0.0, 0.0, 0.86), mat=mats["plaster"]))
    # Gable ends (the X sides), each with a round lit window.
    for sx in (-1.0, 1.0):
        bm_g = bmesh.new()
        x = sx * 1.09
        v0 = bm_g.verts.new((x, -0.79, 1.48))
        v1 = bm_g.verts.new((x,  0.79, 1.48))
        v2 = bm_g.verts.new((x,  0.00, 2.26))
        if sx > 0:
            bm_g.faces.new((v0, v1, v2))
        else:
            bm_g.faces.new((v1, v0, v2))
        parts.append(make_bmesh_object(f"ha_gable_{int(sx)}", bm_g, mat=mats["plaster"], smooth=False))
        tilt = (0.0, 90.0 * sx, 0.0)
        ring = make_lathe("ha_round_ring", [(0.17, 0.0), (0.17, 0.035), (0.125, 0.035), (0.125, 0.0)], segments=12, mat=mats["wood"], smooth=False, cap_bottom=False, cap_top=False)
        parts.append(turned(ring, tilt, (x, 0.0, 1.80)))
        pane = make_lathe("ha_round_glow", [(0.13, 0.0), (0.13, 0.012)], segments=12, mat=mats["lantern_paper"], smooth=False)
        parts.append(turned(pane, tilt, (x, 0.0, 1.80)))
        parts.append(make_box(f"ha_round_v{int(sx)}", (0.03, 0.025, 0.27), (x + sx * 0.026, 0.0, 1.80), mat=mats["wood"]))
        parts.append(make_box(f"ha_round_h{int(sx)}", (0.03, 0.27, 0.025), (x + sx * 0.026, 0.0, 1.80), mat=mats["wood"]))
        # Side wall: tie beam, middle post, dado rail and a small shuttered window.
        parts.append(make_box(f"ha_tie_{int(sx)}", (0.07, 1.66, 0.09), (x, 0.0, 1.47), mat=mats["wood"]))
        parts.append(make_box(f"ha_side_stud_{int(sx)}", (0.06, 0.08, 1.20), (x, 0.10, 0.85), mat=mats["wood"]))
        parts.append(make_box(f"ha_side_dado_{int(sx)}", (0.05, 1.56, 0.06), (x, 0.0, 0.54), mat=mats["wood"]))
        parts.append(make_box(f"ha_side_win_{int(sx)}", (0.05, 0.42, 0.40), (x, -0.36, 1.02), mat=mats["wood"]))
        parts.append(make_box(f"ha_side_glow_{int(sx)}", (0.05, 0.32, 0.30), (x + sx * 0.012, -0.36, 1.02), mat=mats["lantern_paper"]))
        parts.append(make_box(f"ha_side_bar_v{int(sx)}", (0.03, 0.025, 0.30), (x + sx * 0.040, -0.36, 1.02), mat=mats["wood"]))
        parts.append(make_box(f"ha_side_bar_h{int(sx)}", (0.03, 0.32, 0.025), (x + sx * 0.040, -0.36, 1.02), mat=mats["wood"]))

    # Dark timber corner posts & mid beams
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            parts.append(make_box(f"ha_post_{int(sx)}_{int(sy)}", (0.13, 0.13, 1.26), (sx * 1.08, sy * 0.78, 0.87), bevel=0.018, mat=mats["wood"]))
    parts.append(make_box("ha_beam_f", (2.26, 0.10, 0.10), (0.0, -0.79, 1.45), mat=mats["wood"]))
    parts.append(make_box("ha_beam_b", (2.26, 0.10, 0.10), (0.0,  0.79, 1.45), mat=mats["wood"]))
    for x, w in ((-0.94, 0.34), (0.52, 1.10)):
        parts.append(make_box(f"ha_dado_f{x}", (w, 0.05, 0.06), (x, -0.80, 0.54), mat=mats["wood"]))
    parts.append(make_box("ha_dado_b", (2.14, 0.05, 0.06), (0.0, 0.80, 0.54), mat=mats["wood"]))
    for x in (-0.50, 0.50):
        parts.append(make_box(f"ha_stud_b{x}", (0.08, 0.06, 1.20), (x, 0.795, 0.85), mat=mats["wood"]))
    parts.append(make_box("ha_stud_f", (0.07, 0.06, 1.18), (0.01, -0.795, 0.85), mat=mats["wood"]))

    # Door: two leaves with brass rings, a stone step, red couplets and a name board.
    parts.append(make_box("ha_door_frame", (0.58, 0.08, 0.94), (-0.42, -0.79, 0.71), mat=mats["wood"]))
    for side in (-1.0, 1.0):
        parts.append(make_box(f"ha_leaf_{int(side)}", (0.215, 0.05, 0.86), (-0.42 + side * 0.114, -0.815, 0.67), bevel=0.012, mat=mats["wood_dark"]))
        parts.append(make_ellipsoid(f"ha_knob_{int(side)}", (0.026, 0.020, 0.026), (-0.42 + side * 0.045, -0.848, 0.68), segments=6, rings=4, mat=mats["gold"], smooth=False))
        parts.append(make_box(f"ha_couplet_{int(side)}", (0.075, 0.018, 0.68), (-0.42 + side * 0.362, -0.818, 0.80), mat=mats["cinnabar"]))
    parts.append(make_box("ha_step", (0.76, 0.24, 0.09), (-0.42, -0.98, 0.045), bevel=0.02, mat=mats["stone_light"]))
    parts.append(make_box("ha_board", (0.44, 0.04, 0.15), (-0.42, -0.835, 1.27), mat=mats["wood_dark"]))
    parts.append(make_box("ha_board_gold", (0.34, 0.02, 0.07), (-0.42, -0.862, 1.27), mat=mats["gold"]))

    # Lit lattice window with a sill and its own little tiled hood.
    parts.append(make_box("ha_win_frame", (0.66, 0.08, 0.58), (0.50, -0.79, 0.96), mat=mats["wood"]))
    parts.append(make_box("ha_win_glow", (0.54, 0.05, 0.46), (0.50, -0.81, 0.96), mat=mats["lantern_paper"]))
    parts.extend(lattice("ha_win", 0.54, 0.46, (0.50, -0.838, 0.96), mats))
    parts.append(make_box("ha_sill", (0.74, 0.12, 0.05), (0.50, -0.83, 0.655), mat=mats["wood_dark"]))
    parts.append(make_box("ha_hood", (0.80, 0.24, 0.04), (0.50, -0.89, 1.31), rot_deg=(20.0, 0.0, 0.0), mat=mats["roof_slate"]))
    for i in range(5):
        parts.append(make_box(f"ha_hood_rib_{i}", (0.05, 0.24, 0.03), (0.20 + i * 0.15, -0.89, 1.34), rot_deg=(20.0, 0.0, 0.0), mat=mats["roof_trim"]))

    parts.extend(make_curved_gable_roof("ha_roof", 2.75, 2.20, 1.44, 0.88, mats))
    return parts


def build_house_a_frame(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """House A without the fixed eaves lantern (paired with a live hanging lantern)."""
    return join_objects(_house_a_parts(mats), "house_a_frame")


def build_house_a(frame: bpy.types.Object, mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """House A as the trail and the map use it: the frame plus its eaves lantern."""
    lantern = join_objects(make_mini_lantern("ha_lan", (-0.88, -0.92, 1.24), 0.85, mats), "house_a_lantern_part")
    return compose("house_a", [frame, lantern])


def _house_b_parts(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    """A two-tier riverside teahouse (~1.9 x 2.1 m, ~2.8 m tall), without its awning lanterns."""
    parts = stone_course("hb_plinth", 0.98, 1.03, 0.24, mats)
    parts.append(make_box("hb_wall1", (1.80, 1.88, 1.18), (0.0, 0.0, 0.83), mat=mats["plaster"]))
    parts.append(make_box("hb_wall2", (1.58, 1.66, 0.78), (0.0, 0.0, 1.80), mat=mats["plaster"]))
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            parts.append(make_box(f"hb_post1_{int(sx)}_{int(sy)}", (0.12, 0.12, 1.20), (sx * 0.89, sy * 0.93, 0.84), bevel=0.016, mat=mats["wood"]))
            parts.append(make_box(f"hb_post2_{int(sx)}_{int(sy)}", (0.11, 0.11, 0.80), (sx * 0.78, sy * 0.82, 1.80), bevel=0.014, mat=mats["wood"]))
        # Side walls: dado, middle post and a lit window on each floor.
        parts.append(make_box(f"hb_dado_{int(sx)}", (0.05, 1.86, 0.06), (sx * 0.905, 0.0, 0.54), mat=mats["wood"]))
        parts.append(make_box(f"hb_stud_{int(sx)}", (0.06, 0.08, 1.14), (sx * 0.90, 0.24, 0.82), mat=mats["wood"]))
        for z, w, y in ((0.98, 0.44, -0.34), (1.84, 0.40, 0.0)):
            x = sx * (0.905 if z < 1.4 else 0.795)
            parts.append(make_box(f"hb_swin_{int(sx)}_{z}", (0.05, w + 0.10, 0.40), (x, y, z), mat=mats["wood"]))
            parts.append(make_box(f"hb_sglow_{int(sx)}_{z}", (0.05, w, 0.30), (x + sx * 0.012, y, z), mat=mats["lantern_paper"]))
            for k in (-0.25, 0.25):
                parts.append(make_box(f"hb_sbar_{int(sx)}_{z}_{k}", (0.03, 0.024, 0.30), (x + sx * 0.040, y + k * w, z), mat=mats["wood"]))
            parts.append(make_box(f"hb_scross_{int(sx)}_{z}", (0.03, w, 0.024), (x + sx * 0.040, y, z), mat=mats["wood"]))
        # Gable under the upper roof.
        bm = bmesh.new()
        v = [bm.verts.new(p) for p in ((sx * 0.80, -0.83, 2.18), (sx * 0.80, 0.83, 2.18), (sx * 0.80, 0.0, 2.84))]
        bm.faces.new(v if sx > 0 else [v[1], v[0], v[2]])
        parts.append(make_bmesh_object(f"hb_gable_{int(sx)}", bm, mat=mats["plaster"], smooth=False))
        parts.append(make_box(f"hb_gtie_{int(sx)}", (0.06, 1.70, 0.08), (sx * 0.81, 0.0, 2.19), mat=mats["wood"]))
        parts.append(make_box(f"hb_gpost_{int(sx)}", (0.05, 0.08, 0.50), (sx * 0.81, 0.0, 2.45), mat=mats["wood"]))

    # Shop front: a long lattice window over a counter set with jars.
    parts.append(make_box("hb_win1_f", (1.28, 0.08, 0.62), (0.0, -0.94, 0.88), mat=mats["wood"]))
    parts.append(make_box("hb_win1_g", (1.14, 0.05, 0.50), (0.0, -0.96, 0.88), mat=mats["lantern_paper"]))
    parts.extend(lattice("hb_win1", 1.14, 0.50, (0.0, -0.988, 0.88), mats, across=5, down=2))
    parts.append(make_box("hb_counter", (1.40, 0.18, 0.06), (0.0, -1.02, 0.55), mat=mats["wood_dark"]))
    for i, x in enumerate((-0.48, -0.30, 0.36, 0.52)):
        parts.append(make_lathe(f"hb_jar_{i}", [(0.040, 0.0), (0.062, 0.045), (0.050, 0.095), (0.028, 0.115)], segments=8, center=(x, -1.04, 0.58), mat=mats["cinnabar" if i % 2 else "stone_dark"], smooth=False))
    for x in (-0.76, 0.76):
        parts.append(make_box(f"hb_sign_{x}", (0.15, 0.03, 0.56), (x, -0.965, 0.90), mat=mats["wood_dark"]))
        parts.append(make_box(f"hb_signg_{x}", (0.075, 0.02, 0.44), (x, -0.986, 0.90), mat=mats["gold"]))

    # Upper window and balcony rail.
    parts.append(make_box("hb_win2_f", (0.80, 0.08, 0.46), (0.0, -0.83, 1.86), mat=mats["wood"]))
    parts.append(make_box("hb_win2_g", (0.68, 0.05, 0.36), (0.0, -0.85, 1.86), mat=mats["lantern_paper"]))
    parts.extend(lattice("hb_win2", 0.68, 0.36, (0.0, -0.878, 1.86), mats, across=3, down=1))
    for x in (-0.58, 0.58):
        parts.append(make_box(f"hb_shutter_{x}", (0.20, 0.04, 0.46), (x, -0.84, 1.86), mat=mats["cinnabar"]))
    parts.append(make_box("hb_rail_top", (1.72, 0.06, 0.05), (0.0, -1.02, 1.66), mat=mats["wood"]))
    parts.append(make_box("hb_rail_low", (1.72, 0.04, 0.035), (0.0, -1.02, 1.50), mat=mats["wood"]))
    for i in range(11):
        parts.append(make_box(f"hb_baluster_{i}", (0.032, 0.032, 0.24), (-0.82 + i * 0.164, -1.02, 1.55), mat=mats["wood"]))

    # Eaves between the floors, then the upper roof.
    parts.extend(tiled_slope("hb_eave_f", 2.18, -0.80, 1.50, -1.28, 1.32, mats))
    parts.extend(tiled_slope("hb_eave_b", 2.18, 0.80, 1.50, 1.18, 1.34, mats))
    parts.extend(make_curved_gable_roof("hb_roof", 2.22, 2.22, 2.14, 0.76, mats))
    return parts


def build_house_b_frame(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """House B without its two fixed awning lanterns (paired with live hanging lanterns)."""
    return join_objects(_house_b_parts(mats), "house_b_frame")


def build_house_b(frame: bpy.types.Object, mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """House B as the trail and the map use it: the frame plus its two lanterns."""
    lanterns = [part for sx in (-1.0, 1.0) for part in make_mini_lantern(f"hb_lan_{int(sx)}", (sx * 0.78, -1.20, 1.10), 0.82, mats)]
    return compose("house_b", [frame, join_objects(lanterns, "house_b_lanterns_part")])


def build_pavilion(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Open-sided riverside tea pavilion (~2.1 x 2.1 m, ~2.6 m tall)."""
    parts = stone_course("pav_plinth", 1.075, 1.075, 0.16, mats, courses=1)
    parts.append(make_box("pav_base2", (1.92, 1.92, 0.12), (0.0, 0.0, 0.22), bevel=0.02, mat=mats["stone_light"]))
    parts.append(make_box("pav_step", (0.90, 0.36, 0.14), (0.0, -1.16, 0.07), bevel=0.02, mat=mats["stone_light"]))
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            at = (sx * 0.78, sy * 0.78)
            parts.append(make_cylinder(f"pav_drum_{int(sx)}_{int(sy)}", 0.12, 0.10, 0.09, (*at, 0.28), segments=8, mat=mats["stone_mid"]))
            parts.append(make_cylinder(f"pav_col_{int(sx)}_{int(sy)}", 0.075, 0.066, 1.42, (*at, 0.34), segments=8, mat=mats["cinnabar"]))
            parts.append(make_cylinder(f"pav_ring_{int(sx)}_{int(sy)}", 0.082, 0.082, 0.05, (*at, 1.50), segments=8, mat=mats["gold"]))
    for s_ in (-1.0, 1.0):
        parts.append(make_box(f"pav_beam_x_{int(s_)}", (1.72, 0.10, 0.11), (0.0, s_ * 0.78, 1.66), mat=mats["wood"]))
        parts.append(make_box(f"pav_beam_y_{int(s_)}", (0.10, 1.72, 0.11), (s_ * 0.78, 0.0, 1.66), mat=mats["wood"]))
        # Fretwork under the front and back beams.
        parts.append(make_box(f"pav_fret_{int(s_)}", (1.48, 0.035, 0.03), (0.0, s_ * 0.78, 1.48), mat=mats["wood"]))
        for i in range(9):
            parts.append(make_box(f"pav_fretv_{int(s_)}_{i}", (0.026, 0.03, 0.12), (-0.60 + i * 0.15, s_ * 0.78, 1.55), mat=mats["wood"]))
    # Seat rails with balusters on three sides.
    for axis, at in (("x", -0.78), ("x", 0.78), ("y", 0.78)):
        size = (0.09, 1.48, 0.055) if axis == "x" else (1.48, 0.09, 0.055)
        place = (at, 0.0, 0.76) if axis == "x" else (0.0, at, 0.76)
        parts.append(make_box(f"pav_seat_{axis}{at}", size, place, mat=mats["wood"]))
        for i in range(7):
            offset = -0.60 + i * 0.20
            xy = (at, offset) if axis == "x" else (offset, at)
            parts.append(make_box(f"pav_bal_{axis}{at}_{i}", (0.04, 0.04, 0.46), (*xy, 0.51), mat=mats["wood_dark"]))
    parts.append(make_lathe("pav_table", [(0.10, 0.0), (0.07, 0.05), (0.07, 0.28), (0.28, 0.30), (0.28, 0.345)], segments=10, center=(0.0, 0.05, 0.28), mat=mats["stone_mid"], smooth=False))
    parts.append(make_lathe("pav_pot", [(0.045, 0.0), (0.075, 0.05), (0.04, 0.10), (0.015, 0.12)], segments=8, center=(0.0, 0.05, 0.625), mat=mats["cinnabar"], smooth=False))
    for sx in (-1.0, 1.0):
        parts.append(make_lathe(f"pav_stool_{int(sx)}", [(0.09, 0.0), (0.12, 0.11), (0.10, 0.20)], segments=8, center=(sx * 0.44, -0.02, 0.28), mat=mats["stone_dark"], smooth=False))

    # A four-sided roof whose corners sweep up, laid with tile rows and hip ridges.
    levels = [(1.40, 1.72, 0.20), (1.02, 1.93, 0.07), (0.54, 2.26, 0.015), (0.07, 2.58, 0.0)]
    across = [-1.0, -0.6, -0.25, 0.25, 0.6, 1.0]

    def point(face: int, level: int, t: float, drop: float = 0.0) -> Vector:
        half, z, lift = levels[level]
        flare = 1.0 + 0.05 * abs(t) ** 4 * (1.0 if level == 0 else 0.0)
        local = Vector((t * half * flare, -half * flare, z + lift * abs(t) ** 3 - drop))
        return Matrix.Rotation(math.pi * 0.5 * face, 3, "Z") @ local

    bm = bmesh.new()
    for face in range(4):
        top = [[bm.verts.new(point(face, lv, t)) for t in across] for lv in range(len(levels))]
        for lv in range(len(levels) - 1):
            for i in range(len(across) - 1):
                bm.faces.new((top[lv][i], top[lv][i + 1], top[lv + 1][i + 1], top[lv + 1][i]))
        lip = [bm.verts.new(point(face, 0, t, 0.075)) for t in across]
        for i in range(len(across) - 1):
            bm.faces.new((top[0][i + 1], top[0][i], lip[i], lip[i + 1]))
        inner = [bm.verts.new(point(face, 2, t, 0.14)) for t in across]
        for i in range(len(across) - 1):
            bm.faces.new((lip[i + 1], lip[i], inner[i], inner[i + 1]))
    parts.append(make_bmesh_object("pav_roof", bm, mat=mats["roof_slate"], smooth=False))
    for face in range(4):
        for k, t in enumerate((-0.72, -0.48, -0.24, 0.0, 0.24, 0.48, 0.72)):
            path = []
            for lv in range(3):
                p = point(face, lv, t)
                path.append((p.x, p.y, p.z + 0.016, 0.030, 0.026))
            parts.append(make_swept_clump(f"pav_tile_{face}_{k}", path, ring_segments=5, mat=mats["roof_trim" if k % 2 else "roof_slate"], smooth=False))
        hip = [point(face, lv, 1.0) for lv in range(4)]
        tip = hip[0] + (hip[0] - hip[1]) * 0.28 + Vector((0.0, 0.0, 0.16))
        path = [(tip.x, tip.y, tip.z, 0.012, 0.012)] + [(p.x, p.y, p.z + 0.03, 0.05, 0.045) for p in hip]
        parts.append(make_swept_clump(f"pav_hip_{face}", path, ring_segments=5, mat=mats["roof_trim"], smooth=False))
    parts.append(make_cylinder("pav_neck", 0.09, 0.05, 0.09, (0.0, 0.0, 2.57), segments=8, mat=mats["gold"]))
    parts.append(make_ellipsoid("pav_finial", (0.075, 0.075, 0.11), (0.0, 0.0, 2.74), segments=8, rings=6, mat=mats["gold"], smooth=False))

    for sx in (-1.0, 1.0):
        parts.extend(make_mini_lantern(f"pav_lan_{int(sx)}", (sx * 0.94, -0.98, 1.50), 0.85, mats))
    return join_objects(parts, "pavilion")


def build_bridge_arch(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Curved stone arch bridge (~3.4 m span along X, ~1.35 m wide along Y, arch crown ~0.68 m)."""
    parts = []
    segs = 14
    span = 3.4
    half_w = 0.66

    def deck_z(x: float) -> float:
        t = x / (span * 0.5)
        return 0.08 + 0.58 * max(0.0, 1.0 - t * t)

    def arch_under_z(x: float) -> float:
        t = x / (span * 0.42)
        if abs(t) >= 1.0:
            return 0.0
        return 0.46 * math.sqrt(max(0.0, 1.0 - t * t))

    # Build arched bridge deck + underside arch solid via bmesh
    bm = bmesh.new()
    top_l, top_r, bot_l, bot_r = [], [], [], []
    for i in range(segs + 1):
        x = -span * 0.5 + span * (i / segs)
        zt = deck_z(x)
        zb = min(zt - 0.12, arch_under_z(x))
        top_l.append(bm.verts.new((x,  half_w, zt)))
        top_r.append(bm.verts.new((x, -half_w, zt)))
        bot_l.append(bm.verts.new((x,  half_w, zb)))
        bot_r.append(bm.verts.new((x, -half_w, zb)))
    for i in range(segs):
        bm.faces.new((top_r[i], top_r[i + 1], top_l[i + 1], top_l[i]))
        bm.faces.new((bot_l[i], bot_l[i + 1], bot_r[i + 1], bot_r[i]))
        bm.faces.new((top_l[i], top_l[i + 1], bot_l[i + 1], bot_l[i]))
        bm.faces.new((bot_r[i], bot_r[i + 1], top_r[i + 1], top_r[i]))
    bm.faces.new((top_l[0], bot_l[0], bot_r[0], top_r[0]))
    bm.faces.new((top_r[-1], bot_r[-1], bot_l[-1], top_l[-1]))
    parts.append(make_bmesh_object("bridge_span", bm, mat=mats["stone_mid"], smooth=False))

    # Curved side parapets + end stone bollards
    for side, sy in (("l", 1.0), ("r", -1.0)):
        y = sy * (half_w - 0.07)
        pts = []
        for i in range(segs + 1):
            x = -span * 0.5 + span * (i / segs)
            pts.append((x, y, deck_z(x) + 0.18, 0.065, 0.15))
        parts.append(make_swept_clump(f"bridge_wall_{side}", pts, ring_segments=4, mat=mats["stone_light"], smooth=False))
        for end_x in (-span * 0.48, 0.0, span * 0.48):
            parts.append(make_box(f"bridge_post_{side}_{end_x:.1f}", (0.16, 0.16, 0.44), (end_x, y, deck_z(end_x) + 0.22), mat=mats["stone_light"]))

    return join_objects(parts, "bridge_arch")


def _willow_trunk_parts(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    parts = []
    trunk_ctrl = [
        (0.00, 0.00, 0.00, 0.22, 0.20),
        (0.06, -0.04, 0.70, 0.15, 0.14),
        (0.14, -0.02, 1.45, 0.11, 0.11),
        (0.08,  0.04, 2.05, 0.07, 0.07),
    ]
    parts.append(make_swept_clump("willow_trunk", catmull_rom_samples(trunk_ctrl, 3), ring_segments=8, mat=mats["bark"], smooth=False))

    # 3 spreading limbs
    for b_idx, (bx, by, bz) in enumerate([(0.65, -0.35, 2.35), (-0.62, -0.25, 2.30), (0.05, 0.65, 2.38)]):
        b_ctrl = [
            (0.10, 0.02, 1.65, 0.08, 0.08),
            (bx * 0.55, by * 0.55, 2.05, 0.06, 0.06),
            (bx, by, bz, 0.03, 0.03),
        ]
        parts.append(make_swept_clump(f"willow_limb_{b_idx}", b_ctrl, ring_segments=6, mat=mats["bark"], smooth=False))
    # Roots gripping the bank.
    for k in range(5):
        a = math.tau * k / 5 + 0.4
        root = [(0.10 * math.cos(a), 0.10 * math.sin(a), 0.16, 0.085, 0.07), (0.26 * math.cos(a), 0.26 * math.sin(a), 0.05, 0.055, 0.04), (0.40 * math.cos(a), 0.40 * math.sin(a), 0.0, 0.015, 0.012)]
        parts.append(make_swept_clump(f"willow_root_{k}", root, ring_segments=5, mat=mats["bark"], smooth=False))
    return parts


def _willow_canopy_parts(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    parts = []
    # Upper crown foliage domes
    for c_idx, (cx, cy, cz, rx, rz) in enumerate([
        (0.05,  0.00, 2.55, 0.92, 0.48),
        (0.58, -0.32, 2.38, 0.62, 0.38),
        (-0.56, -0.22, 2.34, 0.64, 0.38),
        (0.08,  0.56, 2.40, 0.62, 0.38),
    ]):
        parts.append(make_lumpy(f"willow_dome_{c_idx}", (rx, rx * 0.94, rz), (cx, cy, cz), mats["willow_green"], rough=0.24, twist=c_idx))

    # 12 graceful drooping willow curtains hanging down around the crown
    for k in range(12):
        ang = 2.0 * math.pi * k / 12.0 + (0.15 if k % 2 else 0.0)
        rad = 0.78 + (0.14 if k % 3 == 0 else 0.0)
        z_top = 2.32 + 0.12 * math.sin(k * 1.7)
        z_bot = 0.78 + 0.28 * ((k % 3) / 2.0)
        x0, y0 = rad * math.cos(ang), rad * math.sin(ang)
        x1, y1 = (rad + 0.16) * math.cos(ang), (rad + 0.16) * math.sin(ang)
        ctrl = [
            (x0 * 0.85, y0 * 0.85, z_top, 0.13, 0.09),
            (x1, y1, (z_top + z_bot) * 0.55, 0.11, 0.08),
            (x1 * 1.03, y1 * 1.03, z_bot, 0.02, 0.02),
        ]
        mat = mats["willow_green"] if k % 2 == 0 else mats["willow_light"]
        parts.append(make_swept_clump(f"willow_drape_{k}", catmull_rom_samples(ctrl, 2), ring_segments=5, mat=mat, smooth=False))
    # Thin strands between the curtains, each hung with small leaves.
    for k in range(28):
        ang = math.tau * (k + 0.5) / 28
        rad = 0.62 + 0.42 * ((k * 7) % 11) / 10.0
        z_top = 2.36 + 0.14 * math.sin(k * 2.3)
        z_bot = 0.80 + 0.55 * ((k * 5) % 9) / 8.0
        mat = mats["willow_light"] if k % 3 else mats["willow_green"]
        path = [(rad * 0.86 * math.cos(ang), rad * 0.86 * math.sin(ang), z_top, 0.016, 0.016),
                (rad * 1.10 * math.cos(ang), rad * 1.10 * math.sin(ang), (z_top + z_bot) * 0.55, 0.011, 0.011),
                (rad * 1.12 * math.cos(ang), rad * 1.12 * math.sin(ang), z_bot, 0.004, 0.004)]
        parts.append(make_swept_clump(f"willow_strand_{k}", path, ring_segments=3, mat=mat, smooth=False))
        for j in range(6):
            t = (j + 0.7) / 6.5
            z = z_top + (z_bot - z_top) * t
            r = rad * (0.90 + 0.22 * math.sin(math.pi * min(t, 0.75) / 1.5))
            yaw = ang + (1.3 if j % 2 else -1.3)
            parts.append(make_leaf(f"willow_leaf_{k}_{j}", (r * math.cos(ang), r * math.sin(ang), z), 0.17, 0.05, yaw, 0.9, mat))
    return parts


def build_willow(trunk: bpy.types.Object, canopy: bpy.types.Object) -> bpy.types.Object:
    """Weeping willow tree (~3.0 m tall): the trunk and the canopy the street sways."""
    return compose("willow", [trunk, canopy])


def build_willow_trunk(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Static gnarled willow trunk & limbs (paired with wind-animated willow_canopy)."""
    return join_objects(_willow_trunk_parts(mats), "willow_trunk")


def build_willow_canopy(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Willow foliage crown & hanging curtains for vertex-shader wind animation."""
    return join_objects(_willow_canopy_parts(mats), "willow_canopy")


def _pine_trunk_parts(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    trunk = catmull_rom_samples([
        (0.00, 0.00, 0.00, 0.16, 0.15),
        (-0.08, 0.04, 0.75, 0.12, 0.11),
        (0.08, -0.04, 1.55, 0.09, 0.09),
        (0.02,  0.00, 2.35, 0.05, 0.05),
    ], 3)
    return [make_swept_clump("pine_trunk", trunk, ring_segments=7, mat=mats["bark"], smooth=False)]


def _pine_canopy_parts(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    parts = []
    # 5 layered sculpted pine needle cushions (flat bottoms, domed tops)
    pads = [
        (0.45, -0.20, 1.38, 0.62, 0.22),
        (-0.48, 0.18, 1.66, 0.66, 0.24),
        (0.32,  0.34, 1.98, 0.56, 0.22),
        (-0.24, -0.32, 2.24, 0.54, 0.22),
        (0.02,  0.00, 2.58, 0.62, 0.26),
    ]
    for idx, (px, py, pz, r, h) in enumerate(pads):
        parts.append(make_lumpy(f"pine_pad_{idx}", (r, r * 0.88, h), (px, py, pz), mats["pine_green"], rough=0.22, flat_under=pz - h * 0.25, twist=idx))
        # Short, broad needle fans round the rim, so the cushion's edge is not smooth.
        for k in range(18):
            a = math.tau * k / 18 + idx
            at = (px + r * 0.84 * math.cos(a), py + r * 0.74 * math.sin(a), pz + h * (0.10 if k % 2 == 0 else 0.34))
            parts.append(make_leaf(f"pine_fan_{idx}_{k}", at, 0.17, 0.15, a, -0.15 if k % 2 else 0.25, mats["willow_green" if k % 5 == 1 else "pine_green"]))
    return parts


def build_pine(trunk: bpy.types.Object, canopy: bpy.types.Object) -> bpy.types.Object:
    """Stylized East-Asian garden pine (~2.8 m tall) with layered cloud-like evergreen pads."""
    return compose("pine", [trunk, canopy])


def build_pine_trunk(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Static garden pine trunk (paired with wind-animated pine_canopy)."""
    return join_objects(_pine_trunk_parts(mats), "pine_trunk")


def build_pine_canopy(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Layered pine needle cushions for vertex-shader wind animation."""
    return join_objects(_pine_canopy_parts(mats), "pine_canopy")


def _lantern_post_frame_parts(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    parts = [
        make_box("lp_foot", (0.30, 0.30, 0.07), (0.0, 0.0, 0.035), bevel=0.015, mat=mats["stone_dark"]),
        make_cylinder("lp_base", 0.13, 0.095, 0.14, (0.0, 0.0, 0.06), segments=8, mat=mats["stone_mid"]),
        make_cylinder("lp_pole", 0.060, 0.050, 1.80, (0.0, 0.0, 0.18), segments=8, mat=mats["wood"]),
        make_cylinder("lp_ring_lo", 0.074, 0.074, 0.045, (0.0, 0.0, 0.34), segments=8, mat=mats["gold"]),
        make_cylinder("lp_ring_hi", 0.068, 0.068, 0.035, (0.0, 0.0, 1.62), segments=8, mat=mats["gold"]),
        make_box("lp_arm", (0.56, 0.07, 0.07), (0.20, 0.0, 1.84), bevel=0.012, mat=mats["wood"]),
        make_box("lp_brace", (0.34, 0.045, 0.045), (0.14, 0.0, 1.66), rot_deg=(0.0, -42.0, 0.0), mat=mats["wood_dark"]),
    ]
    scroll = [(0.46, 0.0, 1.85, 0.030, 0.030), (0.54, 0.0, 1.87, 0.024, 0.024), (0.55, 0.0, 1.93, 0.018, 0.018), (0.50, 0.0, 1.94, 0.007, 0.007)]
    parts.append(make_swept_clump("lp_scroll", scroll, ring_segments=5, mat=mats["wood_dark"], smooth=False))
    # A little tiled hat.
    parts.append(make_lathe("lp_cap", [(0.17, 1.98), (0.10, 2.04), (0.03, 2.09)], segments=8, mat=mats["roof_slate"], smooth=False))
    parts.append(make_ellipsoid("lp_knob", (0.028, 0.028, 0.040), (0.0, 0.0, 2.12), segments=6, rings=4, mat=mats["gold"], smooth=False))
    return parts


def build_lantern_post(frame: bpy.types.Object, mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Single wooden riverside lantern post (~1.95 m tall) with glowing hanging lantern."""
    lantern = join_objects(make_mini_lantern("lp_lan", (0.40, 0.0, 1.56), 1.05, mats), "lantern_post_lantern_part")
    return compose("lantern_post", [frame, lantern])


def build_lantern_post_frame(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Static lantern post without its hanging lantern (lantern attaches at (0.40, 0, 1.805))."""
    return join_objects(_lantern_post_frame_parts(mats), "lantern_post_frame")


def build_lantern_hanging(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Standalone swaying paper lantern with origin (0, 0, 0) at the top cord hook."""
    parts = []
    # Short dark hanging cord from z=0 down to top cap
    parts.append(make_cylinder("lh_cord", 0.010, 0.010, 0.12, (0.0, 0.0, -0.12), segments=6, mat=mats["wood_dark"]))
    # Lantern body centered at z = -0.23 below hook (matching post/string proportions)
    parts.extend(make_mini_lantern("lh", (0.0, 0.0, -0.23), 1.0, mats))
    return join_objects(parts, "lantern_hanging")


def _lantern_string_post_parts(mats: dict[str, bpy.types.Material]) -> list[bpy.types.Object]:
    parts = []
    for sx in (-1.0, 1.0):
        px = sx * 1.50
        parts.append(make_cylinder(f"ls_base_{int(sx)}", 0.12, 0.095, 0.16, (px, 0.0, 0.0), segments=8, mat=mats["stone_mid"]))
        parts.append(make_cylinder(f"ls_post_{int(sx)}", 0.06, 0.05, 2.15, (px, 0.0, 0.14), segments=8, mat=mats["wood"]))
        parts.append(make_cylinder(f"ls_ring_{int(sx)}", 0.072, 0.072, 0.045, (px, 0.0, 0.34), segments=8, mat=mats["gold"]))
        parts.append(make_cylinder(f"ls_collar_{int(sx)}", 0.068, 0.068, 0.04, (px, 0.0, 2.10), segments=8, mat=mats["cinnabar"]))
        parts.append(make_lathe(f"ls_hat_{int(sx)}", [(0.14, 2.28), (0.07, 2.33), (0.02, 2.36)], segments=8, center=(px, 0.0, 0.0), mat=mats["roof_slate"], smooth=False))
        parts.append(make_ellipsoid(f"ls_finial_{int(sx)}", (0.045, 0.045, 0.058), (px, 0.0, 2.40), segments=6, rings=5, mat=mats["gold"], smooth=False))
    return parts


def _lantern_string_rope_obj(mats: dict[str, bpy.types.Material], name: str = "ls_rope") -> bpy.types.Object:
    def rope_z(x: float) -> float:
        t = x / 1.5
        return 1.82 + 0.36 * (t * t)

    rope_pts = []
    for i in range(17):
        x = -1.5 + 3.0 * (i / 16.0)
        rope_pts.append((x, 0.0, rope_z(x), 0.014, 0.014))
    parts = [make_swept_clump(f"{name}_cord", rope_pts, ring_segments=5, mat=mats["wood_dark"])]
    # Small paper flags between the lanterns, riding the same rope.
    for i in range(17):
        x = -1.36 + i * 0.17
        if min(abs(x - (-1.0 + 0.5 * k)) for k in range(5)) < 0.11:
            continue
        z = rope_z(x) - 0.012
        bm = bmesh.new()
        flag = [bm.verts.new(p) for p in ((x - 0.045, 0.0, z), (x + 0.045, 0.0, z), (x, 0.006, z - 0.115))]
        bm.faces.new(flag)
        bm.faces.new([bm.verts.new((v.co.x, v.co.y - 0.004, v.co.z)) for v in reversed(flag)])
        parts.append(make_bmesh_object(f"{name}_flag_{i}", bm, mat=mats["cinnabar" if i % 2 else "gold"], smooth=False))
    return join_objects(parts, name)


def build_lantern_string(posts: bpy.types.Object, rope: bpy.types.Object, mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Two wooden posts exactly 3.0 units apart (-1.5 to +1.5) with a sagging rope & 5 glowing lanterns."""
    # One lantern's mesh, hung five times.
    lantern = join_objects(make_mini_lantern("ls_lan", (0.0, 0.0, 0.0), 0.92, mats), "lantern_string_lantern")
    hung = []
    for i in range(5):
        x = -1.0 + 2.0 * (i / 4.0)
        copy = lantern.copy()
        copy.name = f"ls_lantern_{i}_part"
        copy.location = (x, 0.0, 1.82 + 0.36 * (x / 1.5) ** 2 - 0.18)
        bpy.context.scene.collection.objects.link(copy)
        hung.append(copy)
    bpy.data.objects.remove(lantern, do_unlink=True)
    return compose("lantern_string", [posts, rope, *hung])


def build_lantern_string_posts(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Static side posts of lantern_string (paired with live rope and swaying lanterns)."""
    return join_objects(_lantern_string_post_parts(mats), "lantern_string_posts")


def build_lantern_string_rope(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Standalone sagging catenary rope (-1.5 to +1.5) for breeze sway animation."""
    return _lantern_string_rope_obj(mats, "lantern_string_rope")


def build_street_banner(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Wall-mounted vertical cloth shop pennant with origin (0, 0, 0) at the wall bracket.

    Timber rod extends along +X (0.0 -> 0.64 m); subdivided cloth hangs from z=-0.04
    down to z=-1.04 so a vertex-shader wind ripple bends it cleanly while the top rod
    stays rigidly fixed to the house wall.
    """
    parts = []
    # Wall mount plate + horizontal timber rod + small brace + gold tip finial
    parts.append(make_box("sb_mount", (0.05, 0.10, 0.28), (0.025, 0.0, -0.09), mat=mats["wood_dark"]))
    parts.append(make_cylinder("sb_rod", 0.022, 0.018, 0.64, (0.0, 0.0, 0.0), segments=6, mat=mats["wood"]))
    # Rotate rod from +Z to +X around Y
    rod = parts[-1]
    rot_m = Euler((0.0, math.radians(90.0), 0.0), "XYZ").to_matrix().to_4x4()
    rod.data.transform(rot_m)
    rod.data.update()
    parts.append(make_box("sb_brace", (0.28, 0.03, 0.03), (0.11, 0.0, -0.11), rot_deg=(0.0, -42.0, 0.0), mat=mats["wood_dark"]))
    parts.append(make_ellipsoid("sb_finial", (0.038, 0.038, 0.038), (0.65, 0.0, 0.0), segments=8, rings=6, mat=mats["gold"]))

    # Subdivided vertical hanging cloth sheet (4 cols x 10 rows) with gentle swallowtail notch
    bm = bmesh.new()
    nx, nz = 4, 10
    x0, x1 = 0.15, 0.55
    z_top, z_bot = -0.03, -1.03
    grid = []
    for iz in range(nz + 1):
        v = iz / nz  # 0 at rod, 1 at bottom hem
        row = []
        for ix in range(nx + 1):
            u = ix / nx  # 0..1 across width
            x = x0 + (x1 - x0) * u
            # Subtle swallowtail indent at center of bottom hem
            center_factor = 1.0 - abs(u - 0.5) * 2.0
            notch = 0.12 * center_factor * (v ** 3)
            z = z_top + (z_bot - z_top) * v + notch
            # Slight natural resting S-curve along Y so it reads 3D even at rest
            y = 0.018 * math.sin(v * math.pi)
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for iz in range(nz):
        for ix in range(nx):
            bm.faces.new((grid[iz][ix], grid[iz][ix + 1], grid[iz + 1][ix + 1], grid[iz + 1][ix]))
    parts.append(make_bmesh_object("sb_cloth", bm, mat=mats["banner_cinnabar"], smooth=True))
    # Gold borders and a diamond, cut in the same steps as the cloth so they bend with it.
    for side, (u0, u1) in enumerate(((0.07, 0.13), (0.87, 0.93))):
        for face in (-0.006, 0.006):
            strip = bmesh.new()
            rows = []
            for iz in range(nz + 1):
                v = iz / nz
                row = []
                for u in (u0, u1):
                    notch = 0.12 * (1.0 - abs(u - 0.5) * 2.0) * (v ** 3)
                    row.append(strip.verts.new((x0 + (x1 - x0) * u, 0.018 * math.sin(v * math.pi) + face, z_top + (z_bot - z_top) * v * 0.94 + notch)))
                rows.append(row)
            for a, b in zip(rows, rows[1:]):
                strip.faces.new((a[0], a[1], b[1], b[0]))
            parts.append(make_bmesh_object(f"sb_border_{side}_{face}", strip, mat=mats["gold"], smooth=False))
    for face in (-0.008, 0.008):
        diamond = bmesh.new()
        diamond.faces.new([diamond.verts.new((0.35 + dx, 0.018 * math.sin(v * math.pi) + face, z_top + (z_bot - z_top) * v)) for dx, v in ((0.0, 0.26), (0.09, 0.40), (0.0, 0.54), (-0.09, 0.40))])
        parts.append(make_bmesh_object(f"sb_diamond_{face}", diamond, mat=mats["gold"], smooth=False))

    # Gold header strip + bottom corner tassels (tassels move with cloth hem via vertex shader)
    parts.append(make_box("sb_trim_top", (0.42, 0.032, 0.055), (0.35, 0.0, -0.045), mat=mats["gold"]))
    for tx in (0.17, 0.53):
        parts.append(make_cylinder(f"sb_tassel_{tx:.2f}", 0.022, 0.009, 0.11, (tx, 0.0, -1.14), segments=6, mat=mats["gold"]))

    return join_objects(parts, "street_banner")


def build_rock_a(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Faceted mossy river boulder cluster."""
    parts = [
        make_lumpy("ra_0", (0.42, 0.34, 0.30), (0.0, 0.0, 0.20), mats["stone_mid"], rough=0.30, flat_under=0.0),
        make_lumpy("ra_1", (0.26, 0.22, 0.19), (0.34, -0.15, 0.12), mats["stone_dark"], rough=0.30, subdivisions=1, flat_under=0.0, twist=1.0),
        make_lumpy("ra_2", (0.22, 0.18, 0.16), (-0.31, 0.13, 0.10), mats["stone_light"], rough=0.30, subdivisions=1, flat_under=0.0, twist=2.0),
        make_lumpy("ra_moss", (0.28, 0.22, 0.09), (-0.03, 0.02, 0.43), mats["grass_light"], rough=0.35, subdivisions=1, flat_under=0.38),
    ]
    for k in range(5):
        a = math.tau * k / 5
        parts.append(make_lumpy(f"ra_pebble_{k}", (0.075, 0.065, 0.045), (0.50 * math.cos(a), 0.40 * math.sin(a), 0.02), mats["stone_light" if k % 2 else "stone_mid"], rough=0.3, subdivisions=1, flat_under=0.0, twist=k))
    return join_objects(parts, "rock_a")


def build_rock_b(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Flat layered riverside slate rock ledge with subtle moss cap."""
    parts = [
        make_lumpy("rb_1", (0.56, 0.42, 0.20), (0.0, 0.0, 0.14), mats["stone_dark"], rough=0.22, flat_under=0.0),
        make_lumpy("rb_2", (0.38, 0.30, 0.14), (-0.18, 0.10, 0.28), mats["stone_mid"], rough=0.22, flat_under=0.18, twist=3.0),
        make_lumpy("rb_moss", (0.30, 0.22, 0.075), (-0.16, 0.08, 0.40), mats["grass_light"], rough=0.35, subdivisions=1, flat_under=0.36),
    ]
    for k in range(7):
        a = k * 0.9
        base = (0.50 + 0.10 * (k % 2)) * math.cos(a), (0.38 + 0.08 * (k % 3)) * math.sin(a), 0.0
        for j in range(3):
            parts.append(make_leaf(f"rb_grass_{k}_{j}", base, 0.17, 0.032, a + (j - 1) * 0.8, -1.05, mats["grass_light"]))
    return join_objects(parts, "rock_b")


def build_bush(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Cozy multi-lobe garden shrub, in leaf and flower."""
    parts = []
    blobs = [
        (0.00,  0.00, 0.28, (0.32, 0.30, 0.27), "willow_green"),
        (0.28, -0.10, 0.19, (0.23, 0.21, 0.20), "willow_light"),
        (-0.26, -0.08, 0.20, (0.24, 0.22, 0.20), "pine_green"),
        (0.10,  0.23, 0.19, (0.22, 0.21, 0.19), "willow_green"),
        (-0.15, 0.20, 0.17, (0.20, 0.19, 0.17), "willow_light"),
    ]
    for i, (x, y, z, rad, mkey) in enumerate(blobs):
        parts.append(make_lumpy(f"bush_{i}", rad, (x, y, z), mats[mkey], rough=0.24, subdivisions=1 if i else 2, flat_under=0.0, twist=i))
        # Leaves standing out of each lobe.
        for k in range(11):
            a = k * 2.399 + i
            up = 0.15 + 0.8 * ((k * 5) % 11) / 10.0
            side = math.sqrt(max(0.0, 1.0 - up * up))
            at = (x + rad[0] * side * math.cos(a), y + rad[1] * side * math.sin(a), z + rad[2] * up)
            parts.append(make_leaf(f"bush_leaf_{i}_{k}", at, 0.13, 0.065, a, -0.35, mats["willow_light" if mkey != "willow_light" else "willow_green"]))
        if i % 2 == 0:
            for k in range(3):
                a = k * 2.2 + i * 1.3
                at = (x + rad[0] * 0.62 * math.cos(a), y + rad[1] * 0.62 * math.sin(a), z + rad[2] * 0.92)
                parts.append(make_ellipsoid(f"bush_bloom_{i}_{k}", (0.042, 0.042, 0.028), at, segments=5, rings=3, mat=mats["cinnabar" if i else "gold"], smooth=False))
    return join_objects(parts, "bush")


def build_stairs(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Chunky carved stone staircase (1.4 m wide, 1.5 m deep, 0.75 m rise, 6 treads + side walls)."""
    parts = []
    n = 6
    total_d = 1.50
    total_h = 0.75
    tread_d = total_d / n
    for i in range(n):
        h = total_h * (i + 1) / n
        y = -total_d * 0.5 + (i + 0.5) * tread_d
        parts.append(make_box(f"st_tread_{i}", (1.16, tread_d + 0.02, h), (0.0, y, h * 0.5), mat=mats["stone_mid"]))
        for k in range(3):
            parts.append(make_box(f"st_stone_{i}_{k}", (0.375, tread_d - 0.01, 0.035), (-0.385 + k * 0.385, y - 0.012, h + 0.006), bevel=0.01, mat=mats["stone_light"]))
    # Flanking low stone side walls sloping UP along +Y matching the steps
    for sx in (-1.0, 1.0):
        parts.append(make_box(f"st_wall_{int(sx)}", (0.16, total_d + 0.04, 0.36), (sx * 0.64, 0.0, total_h * 0.50), rot_deg=(26.0, 0.0, 0.0), mat=mats["stone_mid"]))
        parts.append(make_box(f"st_post_lo_{int(sx)}", (0.20, 0.20, 0.34), (sx * 0.64, -total_d * 0.5, 0.17), mat=mats["stone_mid"]))
        parts.append(make_box(f"st_post_hi_{int(sx)}", (0.20, 0.20, total_h + 0.22), (sx * 0.64, total_d * 0.5, (total_h + 0.22) * 0.5), mat=mats["stone_mid"]))
    return join_objects(parts, "stairs")


def build_dock(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Riverside wooden pier/dock (~1.5 m wide x 2.2 m long, deck height 0.32 m)."""
    parts = []
    # 6 pilings
    for sx in (-0.64, 0.64):
        for sy in (-0.96, 0.0, 0.96):
            h = 0.54 if abs(sy) > 0.5 else 0.30
            parts.append(make_cylinder(f"dock_pile_{sx:.1f}_{sy:.1f}", 0.075, 0.068, h, (sx, sy, 0.0), segments=8, mat=mats["wood_dark"]))
    # Longitudinal stringers
    for sx in (-0.52, 0.52):
        parts.append(make_box(f"dock_str_{sx:.1f}", (0.11, 2.14, 0.09), (sx, 0.0, 0.25), mat=mats["wood_dark"]))
    # 9 weathered timber deck planks
    for i in range(9):
        y = -0.96 + i * 0.24
        parts.append(make_box(f"dock_plank_{i}", (1.48, 0.20, 0.06), (0.0, y, 0.32), mat=mats["wood"]))
    return join_objects(parts, "dock")


def build_ground_tile(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """4x4 m stylized grass ground tile with soft beveled mossy-earth rim."""
    bm = bmesh.new()
    # Grid 8x8 on top (4.0 x 4.0) tapering gently down to 4.18 x 4.18 at Z = 0.0
    n = 8
    size = 4.0
    half = size * 0.5
    top_h = 0.14
    top_grid = []
    for iy in range(n + 1):
        row = []
        y = -half + size * (iy / n)
        for ix in range(n + 1):
            x = -half + size * (ix / n)
            # Soft rounded edge drop on outer perimeter, gentle organic ripple inside
            edge_dist = min(half - abs(x), half - abs(y))
            edge_drop = 0.0 if edge_dist > 0.3 else -0.04 * (1.0 - edge_dist / 0.3)
            ripple = 0.025 * math.sin(x * 1.4) * math.cos(y * 1.4) if edge_dist > 0.35 else 0.0
            row.append(bm.verts.new((x, y, top_h + edge_drop + ripple)))
        top_grid.append(row)

    for iy in range(n):
        for ix in range(n):
            bm.faces.new((top_grid[iy][ix], top_grid[iy][ix + 1], top_grid[iy + 1][ix + 1], top_grid[iy + 1][ix]))

    # Soft beveled earth skirt down to Z = 0.0
    perimeter_top = (
        [top_grid[0][ix] for ix in range(n)]
        + [top_grid[iy][n] for iy in range(n)]
        + [top_grid[n][ix] for ix in range(n, 0, -1)]
        + [top_grid[iy][0] for iy in range(n, 0, -1)]
    )
    perimeter_bot = [bm.verts.new((v.co.x * 1.04, v.co.y * 1.04, 0.0)) for v in perimeter_top]
    m = len(perimeter_top)
    for i in range(m):
        j = (i + 1) % m
        bm.faces.new((perimeter_top[i], perimeter_bot[i], perimeter_bot[j], perimeter_top[j]))
    bm.faces.new(list(reversed(perimeter_bot)))

    tile = make_bmesh_object("ground_tile", bm, mat=mats["grass"], smooth=False)
    return tile


# Pieces whose origin is a hook or a wall mount, so there is no ground under them.
HANGING = {"lantern_hanging", "street_banner"}


def unique_meshes() -> list[bpy.types.Object]:
    """One object per mesh: linked copies share their data and its shading."""
    seen: dict[str, bpy.types.Object] = {}
    for obj in bpy.context.scene.collection.objects:
        if obj.type == "MESH":
            seen.setdefault(obj.data.name, obj)
    return list(seen.values())


def main() -> None:
    clear_scene()
    mats = {
        "stone_dark": make_material("kit_stone_dark", "#3f4756", roughness=0.86),
        "stone_mid": make_material("kit_stone_mid", "#646d7a", roughness=0.84),
        "stone_light": make_material("kit_stone_light", "#9ca2a8", roughness=0.82),
        "gold": make_material("kit_gold", "#dfb14c", roughness=0.60),
        "wood": make_material("kit_wood", "#8a5634", roughness=0.80),
        "wood_dark": make_material("kit_wood_dark", "#543521", roughness=0.84),
        "plaster": make_material("kit_plaster", "#dfd3bc", roughness=0.86),
        "roof_slate": make_material("kit_roof_slate", "#414c61", roughness=0.78),
        "roof_trim": make_material("kit_roof_trim", "#58657d", roughness=0.76),
        "cinnabar": make_material("kit_cinnabar", "#c8423b", roughness=0.66),
        "banner_cinnabar": make_material("banner_cinnabar", "#c8423b", roughness=0.78),
        "lantern_paper": make_material("lantern_paper", "#ffd578", roughness=0.62, emission_hex="#ffba42", emission_strength=1.2),
        "bark": make_material("kit_bark", "#6b4932", roughness=0.88),
        "willow_green": make_material("kit_willow_green", "#497d4c", roughness=0.82),
        "willow_light": make_material("kit_willow_light", "#699c58", roughness=0.80),
        "pine_green": make_material("kit_pine_green", "#34664d", roughness=0.84),
        "grass": make_material("kit_grass", "#5c7e44", roughness=0.88),
        "grass_light": make_material("kit_grass_light", "#789c54", roughness=0.86),
    }

    house_a_frame = build_house_a_frame(mats)
    house_b_frame = build_house_b_frame(mats)
    willow_trunk, willow_canopy = build_willow_trunk(mats), build_willow_canopy(mats)
    pine_trunk, pine_canopy = build_pine_trunk(mats), build_pine_canopy(mats)
    post_frame = build_lantern_post_frame(mats)
    string_posts, string_rope = build_lantern_string_posts(mats), build_lantern_string_rope(mats)
    pieces = {
        "stage_pad": build_stage_pad(mats),
        "stage_pad_boss": build_stage_pad_boss(mats),
        "house_a": build_house_a(house_a_frame, mats),
        "house_b": build_house_b(house_b_frame, mats),
        "pavilion": build_pavilion(mats),
        "bridge_arch": build_bridge_arch(mats),
        "willow": build_willow(willow_trunk, willow_canopy),
        "pine": build_pine(pine_trunk, pine_canopy),
        "lantern_post": build_lantern_post(post_frame, mats),
        "lantern_string": build_lantern_string(string_posts, string_rope, mats),
        "rock_a": build_rock_a(mats),
        "rock_b": build_rock_b(mats),
        "bush": build_bush(mats),
        "stairs": build_stairs(mats),
        "dock": build_dock(mats),
        "ground_tile": build_ground_tile(mats),
        # Modular living-street pieces (split static frames + animated props)
        "lantern_hanging": build_lantern_hanging(mats),
        "lantern_post_frame": post_frame,
        "lantern_string_posts": string_posts,
        "lantern_string_rope": string_rope,
        "street_banner": build_street_banner(mats),
        "house_a_frame": house_a_frame,
        "house_b_frame": house_b_frame,
        "willow_trunk": willow_trunk,
        "willow_canopy": willow_canopy,
        "pine_trunk": pine_trunk,
        "pine_canopy": pine_canopy,
    }

    # Mesh names stay clear of node names, which the app looks pieces up by.
    for obj in unique_meshes():
        obj.data.name = f"{obj.data.name}_mesh"
        bake_corner_shading(obj, ground=obj.name not in HANGING)

    tris = count_triangles(unique_meshes())
    print(f"Lantern Haven kit triangle count: {tris} (budget < 35000)")
    assert tris < 35000, f"Exceeded 35k triangle budget: {tris}"

    # Temporarily arrange the kit pieces tightly on a clean showcase grid for visual inspection
    gallery_pos = {
        "ground_tile":          (-4.5,  3.8, 0.0),
        "stage_pad_boss":       (-0.2,  3.8, 0.0),
        "house_a":              ( 3.2,  3.8, 0.0),
        "house_b":              ( 6.1,  3.8, 0.0),
        "pavilion":             (-4.5,  0.0, 0.0),
        "bridge_arch":          (-0.8,  0.0, 0.0),
        "willow":               ( 2.6,  0.0, 0.0),
        "pine":                 ( 5.4,  0.0, 0.0),
        "lantern_string":       (-4.0, -3.6, 0.0),
        "dock":                 (-0.6, -3.6, 0.0),
        "stairs":               ( 2.0, -3.6, 0.0),
        "stage_pad":            ( 4.0, -3.4, 0.0),
        "lantern_post":         ( 5.4, -3.4, 0.0),
        "rock_a":               ( 6.6, -2.8, 0.0),
        "rock_b":               ( 6.6, -4.2, 0.0),
        "bush":                 ( 4.0, -4.7, 0.0),
        "street_banner":        ( 8.2,  0.4, 1.5),
        "lantern_hanging":      ( 8.2, -1.2, 1.0),
        "lantern_post_frame":   ( 8.2, -3.4, 0.0),
        "lantern_string_posts": (-4.0, -6.6, 0.0),
        "lantern_string_rope":  (-4.0, -6.6, 0.0),
        "house_a_frame":        ( 3.2,  7.2, 0.0),
        "house_b_frame":        ( 6.1,  7.2, 0.0),
        "willow_trunk":         ( 0.0, -6.6, 0.0),
        "willow_canopy":        ( 2.6, -6.6, 0.0),
        "pine_trunk":           ( 5.0, -6.6, 0.0),
        "pine_canopy":          ( 7.0, -6.6, 0.0),
    }
    for name, pos in gallery_pos.items():
        pieces[name].location = Vector(pos)

    paths = render_turntable_previews(
        out_dir=PREVIEW_DIR,
        target_center=(0.9, 0.1, 0.9),
        distance=25.0,
        bg_hex="#7c8ea3",
        dark_studio=False,
        resolution=768,
        extra_views=[("top_angle", 25.0, 42.0)],
    )
    make_contact_sheet(paths, os.path.join(PREVIEW_DIR, "contact.png"), cols=2)

    # Reset every piece back to origin (0, 0, 0) at base center before GLB export!
    for obj in pieces.values():
        obj.location = Vector((0.0, 0.0, 0.0))

    export_glb(OUT_GLB, export_animations=False, vertex_colors=True)
    slim_glb(OUT_GLB)
    summary = inspect_glb(OUT_GLB)
    assert summary["triangles"] < 35000, f"GLB tris exceeded 35k: {summary['triangles']}"
    expected_nodes = set(pieces.keys())
    assert expected_nodes.issubset(set(summary["nodes"])), f"Missing nodes: {expected_nodes - set(summary['nodes'])}"
    assert any(m["name"] == "lantern_paper" for m in summary["materials"]), "Missing lantern_paper material"
    print("Lantern Haven kit export verified successfully!")


if __name__ == "__main__":
    main()
