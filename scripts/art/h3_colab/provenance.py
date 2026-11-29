"""Record what every generated picture was made from.

    python3 scripts/art/h3_colab/provenance.py NOTES_DIR OUT_DIR

NOTES_DIR holds the NAME.png.json files generate.py wrote beside each picture.
OUT_DIR gets one <world>.json per world: the model, and each picture's prompt,
seed, size and reference pictures. <style.png> is the Lantern Haven house sprite
(express-art-inbox/painted-lantern-haven/set1/house.png at 768 px).
"""

import argparse
import json
from collections import defaultdict
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("notes", type=Path)
    parser.add_argument("out", type=Path)
    args = parser.parse_args()

    worlds: dict[str, dict] = defaultdict(lambda: {"tools": set(), "pictures": {}})
    for note in sorted(args.notes.glob("*.png.json")):
        data = json.loads(note.read_text())
        job = data["job"]
        name = job["name"]
        # `~` marks a comparison picture that was never shipped.
        if "~" in name:
            continue
        world = worlds[name.split("__")[0]]
        world["tools"].add(data["tool"])
        world["pictures"][name] = {key: job[key] for key in ("prompt", "seed", "width", "height", "refs") if key in job}

    args.out.mkdir(parents=True, exist_ok=True)
    for world_id, world in worlds.items():
        record = {"tools": sorted(world["tools"]), "pictures": world["pictures"]}
        (args.out / f"{world_id}.json").write_text(json.dumps(record, indent=1, sort_keys=True) + "\n")
        print(world_id, len(world["pictures"]), "pictures")


if __name__ == "__main__":
    main()
