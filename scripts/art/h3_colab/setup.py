# Cells 1, 4 and 5 of MiniMax_H3_Image_ComfyUI_Colab.ipynb, for the Colab CLI.
# No Drive mount, no tokens. Re-running skips what is already there.
import shutil, subprocess, sys
from pathlib import Path

COMFY = Path("/content/ComfyUI")
MODELS = COMFY / "models"

def run(cmd, cwd=None):
    result = subprocess.run([str(c) for c in cmd], cwd=cwd, capture_output=True, text=True)
    if result.returncode:
        print(result.stdout[-2000:], result.stderr[-2000:])
        raise RuntimeError(f"failed: {' '.join(map(str, cmd))}")

gpu = subprocess.run(["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader,nounits"], capture_output=True, text=True).stdout.strip()
print("GPU", gpu)
print("disk free GiB:", round(shutil.disk_usage("/content").free / 1024**3, 1))

run([sys.executable, "-m", "pip", "install", "-q", "-U", "huggingface_hub", "requests"])
if not (COMFY / ".git").exists():
    run(["git", "clone", "--depth", "1", "https://github.com/comfyanonymous/ComfyUI.git", COMFY])
print("ComfyUI", subprocess.check_output(["git", "rev-parse", "--short", "HEAD"], cwd=COMFY, text=True).strip())
run([sys.executable, "-m", "pip", "install", "-q", "-r", COMFY / "requirements.txt"])
print("installed", flush=True)

from huggingface_hub import hf_hub_download

# The pruned BF16 image model (37 GB) fits a 96 GB card with room to spare; a
# smaller card (A100, 40 GB) takes the int8 one. generate.py reads the choice.
model = "minimax_h3_image_pruned_bf16.safetensors" if int(gpu.split(",")[-1]) > 70000 else "minimax_h3_image_pruned_int8_convrot.safetensors"
Path("/content/model.txt").write_text(model)
FILES = [
    ("Comfy-Org/MiniMax-H3-Image", f"diffusion_models/{model}"),
    ("Comfy-Org/MiniMax-H3-Image", "text_encoders/qwen3vl_32b_minimax_h3_int8_convrot.safetensors"),
    ("Comfy-Org/MiniMax-H3-Image", "vae/minimax_h3_image_vae_fp16.safetensors"),
]
for repo, name in FILES:
    path = Path(hf_hub_download(repo_id=repo, filename=name, local_dir=MODELS))
    print(f"{path.relative_to(MODELS)}  {path.stat().st_size / 1024**3:.2f} GiB", flush=True)
print("disk free GiB:", round(shutil.disk_usage("/content").free / 1024**3, 1))
