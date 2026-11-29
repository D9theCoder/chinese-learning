"""Turn chapters.py into the jobs generate.py runs.

    python3 scripts/art/h3_colab/jobs.py OUT.json [--only SUBSTRING ...] [--style]

A job is {"name", "prompt", "seed", "width", "height", "refs", "kind"}. `name` is
<world>__<chapter or shared>__<asset>. `kind` tells matte.py what to do with the
picture: "cut" (one object on a plain background), "sheet" (four objects, two by
two) or "plate" (kept whole). Seeds come from the name, so a job repeats exactly;
`name~2` asks for a second take.
"""

import argparse
import json
import sys
import zlib
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from chapters import CHAPTERS, WORLDS  # noqa: E402

STYLE = (
    "Hand painted 2.5D art for a cute mobile adventure game: confident clean dark outlines, soft cel shading "
    "with warm rim light, chunky rounded readable shapes, tidy detail, rich harmonious colour."
)
NO_TEXT = (
    "There is absolutely no text, no letters, no numbers, no writing and no calligraphy anywhere; every sign, "
    "banner, tag, scroll, dial and stone is blank."
)
STYLE_REF = "Copy only the painting style of <Picture 1> (outline weight and soft shading), never its subject, objects or colours."
EDIT_KEEP = (
    "Edit <Picture 1>. Keep exactly the same {what} with the identical design, colours, size, position and framing, "
    "and the same flat plain background. Change only this: {change}."
)

# Pale or see-through subjects stand on a darker ground, so their edge can be found.
DARK_GROUND = ("salt", "paper crane", "snowman", "cocoon", "fog", "mist", "ghost", "jelly", "silk wraith", "white", "snow")


def background(subject: str) -> str:
    return "dark grey" if any(word in subject.lower() for word in DARK_GROUND) else "light grey"


def seed(name: str) -> int:
    return zlib.crc32(name.encode())


def job(name: str, prompt: str, size: int, kind: str, refs: list[str] | None = None) -> dict:
    return {"name": name, "prompt": prompt, "seed": seed(name), "width": size, "height": size, "refs": refs or [], "kind": kind}


def plain(colour: str) -> str:
    return (
        f"The background is one completely flat, plain, even {colour} colour with no gradient, no floor, "
        "no cast shadow and no scenery."
    )


def single(name: str, subject: str, palette: str, light: str, size: int, refs: list[str]) -> dict:
    prompt = (
        f"{STYLE} {STYLE_REF + ' ' if refs else ''}A single isolated game sprite of {subject}. Slightly raised "
        f"three-quarter view. The whole object is visible and centred with a wide empty margin on every side. "
        f"{plain(background(subject))} Colour palette: {palette}. Colour mood of {light}, while the object itself "
        f"stays clearly lit and readable. {NO_TEXT}"
    )
    return job(name, prompt, size, "cut", refs)


def sheet(name: str, items: tuple, palette: str, light: str, refs: list[str]) -> dict:
    corners = ("Top left", "Top right", "Bottom left", "Bottom right")
    listing = " ".join(f"{corner}: {item}." for corner, item in zip(corners, items))
    prompt = (
        f"{STYLE} {STYLE_REF + ' ' if refs else ''}A game sprite sheet of exactly four separate objects in a two by "
        f"two grid, one object centred in each quarter of the picture, with wide empty gaps so that no object "
        f"touches another or the edges. {listing} All four are drawn in the same slightly raised three-quarter view "
        f"and painting style. {plain(background(' '.join(items)))} There are no grid lines. Colour palette: {palette}. "
        f"Colour mood of {light}, while the objects stay clearly lit and readable. {NO_TEXT}"
    )
    return job(name, prompt, 2048, "sheet", refs)


def texture(name: str, subject: str, extra: str) -> dict:
    prompt = (
        f"A seamless tileable texture for a hand painted game: {subject}. Viewed straight down from directly above, "
        f"filling the whole picture edge to edge, flat even lighting, no shadows, no horizon, no perspective, no "
        f"objects larger than small details, detail spread evenly with no central focus. {extra} Soft painted shapes. {NO_TEXT}"
    )
    return job(name, prompt, 1024, "plate")


def backdrop(name: str, world: dict, scene: str, light: str, ground: str) -> dict:
    prompt = (
        f"{STYLE} A scenic background painting for a level of the game, set in {world['name']}: {scene}. Time and "
        f"weather: {light}. Colour palette: {world['palette']}. Composition: the main landmark stands in the middle "
        f"of the upper half; the lower third is a calm, flat, open stretch of {ground} with nothing standing on it, "
        f"kept free for game characters; scenery frames the left and right sides; seen from a slightly raised "
        f"viewpoint with a clear horizon. No people, no characters. {NO_TEXT}"
    )
    return job(name, prompt, 1536, "plate")


def boss(prefix: str, creature: str, palette: str, refs: list[str]) -> list[dict]:
    fierce = (
        f"{STYLE} {STYLE_REF + ' ' if refs else ''}A single boss monster character for a cute game: {creature}. "
        f"Chibi proportions with a big head and large expressive eyes, fierce determined angry eyebrows, a bold "
        f"standing pose, facing the viewer. The full body is visible and centred with a wide empty margin on every "
        f"side. {plain(background(creature))} No aura. Accent colours from: {palette}. {NO_TEXT}"
    )
    calm = EDIT_KEEP.format(
        what="character",
        change="its mood is now calm, friendly and happy, with soft closed smiling eyes, a warm smile and relaxed arms",
    )
    return [
        job(f"{prefix}__boss", fierce, 1536, "cut", refs),
        job(f"{prefix}__boss_calm", calm, 1536, "cut", [f"out:{prefix}__boss"]),
    ]


def shared(world_id: str, refs: list[str]) -> list[dict]:
    world = WORLDS[world_id]
    prefix = f"{world_id}__shared"
    jobs = [texture(f"{prefix}__water", world["water"], f"Colour palette: {world['palette']}.")]
    if world_id == "hsk-1":
        return jobs
    light = "soft daylight"
    off, on = world["marker"]
    jobs += [
        texture(f"{prefix}__path", world["path"], f"Colour palette: {world['palette']}."),
        single(
            f"{prefix}__pad",
            f"one flat round stepping stone made of {world['stone']}: a low thick circular disc whose flat, plain, empty top face appears as a wide ellipse",
            world["palette"], light, 1024, refs,
        ),
        single(
            f"{prefix}__platform",
            f"one large round raised arena platform made of {world['stone']}, with a carved rim and a flat empty top face that appears as a wide ellipse",
            world["palette"], light, 1536, refs,
        ),
        single(f"{prefix}__marker_off", off, world["palette"], light, 1024, refs),
        job(f"{prefix}__marker_on", EDIT_KEEP.format(what="object", change=on), 1024, "cut", [f"out:{prefix}__marker_off"]),
        sheet(f"{prefix}__clutter", world["clutter"], world["palette"], light, refs),
        sheet(f"{prefix}__extras", world["extras"], world["palette"], light, refs),
    ]
    return jobs


def chapter(world_id: str, row: tuple, refs: list[str]) -> list[dict]:
    world = WORLDS[world_id]
    cid, _title, _boss, light, ground, scene, landmark, house, hut, plant, prop, creature = row
    prefix = f"{world_id}__{cid}"
    jobs = [backdrop(f"{prefix}__backdrop", world, scene, light, ground)]
    # The Hello Gate keeps the painted set it already has.
    if prefix == "hsk-1__r01":
        return jobs
    jobs += [
        texture(f"{prefix}__ground", ground, f"Colours muted so that game sprites placed on it stand out. Colour mood of {light}."),
        single(f"{prefix}__landmark", landmark, world["palette"], light, 1536, refs),
        sheet(f"{prefix}__props", (house, hut, plant, prop), world["palette"], light, refs),
        *boss(prefix, creature, world["palette"], refs),
    ]
    return jobs


def all_jobs(style: bool) -> list[dict]:
    refs = ["style.png"] if style else []
    jobs: list[dict] = []
    for world_id, rows in CHAPTERS.items():
        jobs += shared(world_id, refs)
        for row in rows:
            jobs += chapter(world_id, row, refs)
    return jobs


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("out", type=Path)
    parser.add_argument("--only", nargs="*", help="keep jobs whose name contains any of these")
    parser.add_argument("--first", nargs="*", default=[], help="do jobs whose name contains any of these before the rest")
    parser.add_argument("--style", action="store_true", help="pass input/style.png as a painting style reference")
    args = parser.parse_args()
    jobs = all_jobs(args.style)
    if args.only:
        jobs = [j for j in jobs if any(part in j["name"] for part in args.only)]
    jobs.sort(key=lambda j: not any(part in j["name"] for part in args.first))
    args.out.write_text(json.dumps(jobs, indent=1))
    print(f"{len(jobs)} jobs -> {args.out}")


if __name__ == "__main__":
    main()
