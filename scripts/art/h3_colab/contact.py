# Runs on the Colab VM: contact sheets of pictures for review.
# /content/contact.json: {"names": [...], "columns": 6, "cell": 384, "folder": "out"|"cut", "out": "contact.jpg"}
# Matted pictures are laid over a dark and a light half, so edges show either way.
import json
from pathlib import Path

from PIL import Image, ImageDraw

ask = json.loads(Path("/content/contact.json").read_text())
names, columns, cell = ask["names"], ask.get("columns", 6), ask.get("cell", 384)
folder = ask.get("folder", "out")
rows = (len(names) + columns - 1) // columns
sheet = Image.new("RGB", (columns * cell, rows * (cell + 22)), (255, 255, 255))
draw = ImageDraw.Draw(sheet)
for index, name in enumerate(names):
    x, y = (index % columns) * cell, (index // columns) * (cell + 22)
    draw.text((x + 4, y + 4), name, fill=(0, 0, 0))
    path = Path("/content") / folder / f"{name}.png"
    if not path.exists():
        continue
    image = Image.open(path)
    image.thumbnail((cell - 4, cell - 4))
    if folder == "cut":
        back = Image.new("RGB", (cell - 4, cell - 4), (28, 40, 62))
        ImageDraw.Draw(back).rectangle([(cell - 4) // 2, 0, cell, cell], fill=(224, 222, 214))
        back.paste(image, (0, 0), image.convert("RGBA"))
        sheet.paste(back, (x + 2, y + 20))
    else:
        sheet.paste(image.convert("RGB"), (x + 2, y + 20))
sheet.save(Path("/content") / ask.get("out", "contact.jpg"), quality=85)
print("sheet", len(names))
