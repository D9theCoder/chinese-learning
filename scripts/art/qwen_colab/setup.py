# Cells 1, 4 and the Hugging Face part of 5 from the owner's notebook (v3 compact).
# No Drive mount, no tokens, no Civitai download.
import shutil, subprocess, sys
from pathlib import Path

COMFY = Path("/content/ComfyUI")
MODELS = COMFY / "models"
NODES = COMFY / "custom_nodes"

def run(cmd, cwd=None):
    result = subprocess.run([str(c) for c in cmd], cwd=cwd, capture_output=True, text=True)
    if result.returncode:
        print(result.stdout[-2000:], result.stderr[-2000:])
        raise RuntimeError(f"failed: {' '.join(map(str, cmd))}")

subprocess.run(["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader"])
print("disk free GiB:", round(shutil.disk_usage("/content").free / 1024**3, 1))

run([sys.executable, "-m", "pip", "install", "-q", "-U", "huggingface_hub", "requests"])
for url, path in [
    ("https://github.com/comfyanonymous/ComfyUI.git", COMFY),
    ("https://github.com/city96/ComfyUI-GGUF.git", NODES / "ComfyUI-GGUF"),
    ("https://github.com/pottokao-dotcom/ComfyUI-GGUF-Qwen3VL-TE.git", NODES / "ComfyUI-GGUF-Qwen3VL-TE"),
]:
    if not (path / ".git").exists():
        run(["git", "clone", "--depth", "1", url, path])
    print("cloned", path.name, subprocess.check_output(["git", "rev-parse", "--short", "HEAD"], cwd=path, text=True).strip())
for req in [COMFY / "requirements.txt", NODES / "ComfyUI-GGUF" / "requirements.txt", NODES / "ComfyUI-GGUF-Qwen3VL-TE" / "requirements.txt"]:
    if req.exists():
        run([sys.executable, "-m", "pip", "install", "-q", "-r", req])
print("installed")

from huggingface_hub import hf_hub_download
for repo, name, folder in [
    ("Comfy-Org/Qwen-Image-2.1", "diffusion_models/qwen_image_2.1_bf16.safetensors", ""),
    ("Comfy-Org/Qwen-Image-2.1", "vae/qwen_image_2.1_vae_bf16.safetensors", ""),
    ("pottokao/Qwen-Image-2.1-Text-Encoder-Heretic-GGUF", "qwen3vl_8b_heretic-Q4_K_M.gguf", "text_encoders"),
    ("pottokao/Qwen-Image-2.1-Text-Encoder-Heretic-GGUF", "mmproj-qwen3vl_8b_heretic-f16.gguf", "text_encoders"),
]:
    path = Path(hf_hub_download(repo_id=repo, filename=name, local_dir=MODELS / folder))
    print(f"{path.relative_to(MODELS)}  {path.stat().st_size / 1024**3:.2f} GiB")
print("disk free GiB:", round(shutil.disk_usage("/content").free / 1024**3, 1))
