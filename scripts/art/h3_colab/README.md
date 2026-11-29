# MiniMax-H3-Image on Colab

`MiniMax_H3_Image_ComfyUI_Colab.ipynb` follows the owner's Qwen notebook cell for
cell (GPU check, settings, optional Drive, ComfyUI, models, check, workflow, start,
open) without tokens, Civitai or the Drive mount by default. The three scripts run
the same steps headless from the Colab CLI.

The model's community licence excludes the EU, UK, South Korea and the US for the
model and its outputs. The owner accepted it on 2026-11-29; check again before
publishing or public hosting.

```bash
colab new --gpu G4 -s h3
colab exec -s h3 -f scripts/art/h3_colab/setup.py --timeout 2400    # ComfyUI and ~68 GB of models
colab exec -s h3 -f scripts/art/h3_colab/serve.py --timeout 420
colab upload -s h3 style.png /content/ComfyUI/input/style.png       # reference images
colab upload -s h3 jobs.json /content/jobs.json
colab exec -s h3 -f scripts/art/h3_colab/generate.py --timeout 3600
colab download -s h3 /content/out/NAME.png NAME.png                # and NAME.png.json
colab stop -s h3                                                   # always: the session bills
```

`jobs.json` is a list of `{"name", "prompt", "seed", "width", "height", "refs"}`.
The model is distilled to 6 steps; no turbo LoRA is needed. Paint cut-outs on flat
magenta (green for red, pink or violet art, blue for both) and cut them with
`scripts/art/cut_painted_sprites.py`.
