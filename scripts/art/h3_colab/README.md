# MiniMax-H3-Image on Colab

Paints the Express world art for every chapter of every world. `chapters.py`
describes the 75 chapters, `jobs.py` turns them into prompts, the VM scripts paint
and cut them, and `pack_chapters.py` packs the result into `public/world/painted/`.

The model's community licence excludes the EU, UK, South Korea and the US for the
model and its outputs. The owner accepted it on 2026-11-29; check again before
publishing or public hosting.

## The run

```bash
colab new --gpu G4 -s h3        # A100 works too: setup.py picks the smaller int8 model
colab exec -s h3 -f scripts/art/h3_colab/setup.py --timeout 2400    # ComfyUI and models
colab exec -s h3 -f scripts/art/h3_colab/serve.py --timeout 420

python3 scripts/art/h3_colab/jobs.py jobs.json --style
colab upload -s h3 style.png /content/ComfyUI/input/style.png       # painting style reference
colab upload -s h3 jobs.json /content/jobs.json
colab upload -s h3 scripts/art/h3_colab/generate.py /content/generate.py
colab upload -s h3 scripts/art/h3_colab/matte.py /content/matte.py
colab exec -s h3 -f scripts/art/h3_colab/start.py --timeout 600     # generate.py, detached
colab exec -s h3 -f scripts/art/h3_colab/status.py --timeout 240    # how far it is
# when generate.py has finished: cut the backgrounds (stop ComfyUI first, it fills the GPU)
#     python -u /content/matte.py
colab stop -s h3                                                    # always: the session bills

python3 scripts/art/h3_colab/pack_chapters.py ART_DIR               # ART_DIR holds cut/ and raw/
python3 scripts/art/h3_colab/provenance.py NOTES_DIR OUT_DIR        # prompts and seeds
```

`generate.py` skips a picture that was made from the same prompt and seed, so to
repaint something, change its words in `chapters.py` or `jobs.py`, upload the new
`jobs.json` and start it again.

`contact.py` makes a contact sheet of pictures (or of mattes over a dark and a
light half) to review them. Run it as a subprocess on the VM: run inside the
notebook kernel, it took the kernel down.

`style.png` is the Lantern Haven house sprite
(`express-art-inbox/painted-lantern-haven/set1/house.png` at 768 px).

## What the prompts have to avoid

- "Seamless tileable texture" gets a picture of copied tiles. Ask for one plain
  surface; `pack_chapters.py` makes it wrap.
- A palette that names things (sails, roof tiles) paints them into textures and
  props. Textures get no palette; objects use a colour-only `tones` list.
- Cut-outs stand on a flat grey ground (darker for pale subjects) and are matted
  with rembg's `birefnet-general`.
- A calm boss is an edit of the fierce one that keeps what it holds.

`MiniMax_H3_Image_ComfyUI_Colab.ipynb` is the same setup as a notebook, following
the owner's Qwen notebook cell for cell without tokens, Civitai or the Drive mount.
