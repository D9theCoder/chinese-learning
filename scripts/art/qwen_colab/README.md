# Qwen-Image 2.1 on Colab (headless)

The owner's ComfyUI notebook (`Qwen_Image_2_1_ComfyUI_Colab_REVISED_v3_COMPACT.ipynb`),
driven from the Colab CLI without its browser UI, Google Drive mount, tokens or LoRAs.
The model's licence (Qwen Research License) allows research or evaluation only.

```bash
colab new --gpu L4 -s art
colab exec -s art -f scripts/art/qwen_colab/setup.py --timeout 1200   # ComfyUI and ~20 GB of models
colab exec -s art -f scripts/art/qwen_colab/serve.py --timeout 420
colab upload -s art style-reference.png /content/ComfyUI/input/style-reference.png
colab upload -s art jobs.json /content/jobs.json
colab exec -s art -f scripts/art/qwen_colab/generate.py --timeout 900
colab download -s art /content/out/NAME.png NAME.png                  # and NAME.png.json
colab stop -s art                                                     # always: the session bills
```

`jobs.json` is a list of `{"name", "prompt", "seed", "refs": ["style-reference.png"]}`;
a ref of `out:NAME` edits an image made earlier in the same run. Paint cut-outs on flat
magenta, on green for anything red, pink or violet, and on blue when both appear, then
cut them with `scripts/art/cut_painted_sprites.py`.
