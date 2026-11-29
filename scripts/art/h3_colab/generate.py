# Submit /content/jobs.json to ComfyUI's API, one image per job, with the sampler
# settings of the official MiniMax-H3-Image template (6 steps, cfg 1, euler/simple).
# A job: {"name", "prompt", "seed", "width", "height", "refs": ["file.png", "out:NAME"]}
# Refs are <Picture 1>, <Picture 2>, ... in the prompt, in order.
import json, shutil, time, requests
from pathlib import Path

API = "http://127.0.0.1:8188"
out = Path("/content/out"); out.mkdir(exist_ok=True)
MODEL = "minimax_h3_image_pruned_bf16.safetensors"
TEXT = "qwen3vl_32b_minimax_h3_int8_convrot.safetensors"
VAE = "minimax_h3_image_vae_fp16.safetensors"

def graph(job):
    nodes = {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": MODEL, "weight_dtype": "default"}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": TEXT, "type": "minimax"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": VAE}},
        "4": {"class_type": "MiniMaxH3ImageConditioning", "inputs": {"clip": ["2", 0], "vae": ["3", 0], "prompt": job["prompt"], "width": job.get("width", 2048), "height": job.get("height", 2048)}},
        "5": {"class_type": "ConditioningZeroOut", "inputs": {"conditioning": ["4", 0]}},
        "6": {"class_type": "KSampler", "inputs": {"model": ["1", 0], "seed": job["seed"], "steps": job.get("steps", 6), "cfg": 1, "sampler_name": "euler", "scheduler": "simple", "positive": ["4", 0], "negative": ["5", 0], "latent_image": ["4", 1], "denoise": 1}},
        "7": {"class_type": "VAEDecode", "inputs": {"samples": ["6", 0], "vae": ["3", 0]}},
        "8": {"class_type": "SaveImage", "inputs": {"images": ["7", 0], "filename_prefix": job["name"]}},
    }
    for index, ref in enumerate(job.get("refs", []), start=1):
        if ref.startswith("out:"):
            name = ref[4:] + "_ref.png"
            shutil.copy(out / f"{ref[4:]}.png", Path("/content/ComfyUI/input") / name)
            ref = name
        nodes[str(10 + index)] = {"class_type": "LoadImage", "inputs": {"image": ref}}
        nodes["4"]["inputs"][f"images.image_{index}"] = [str(10 + index), 0]
    return nodes

for job in json.loads(Path("/content/jobs.json").read_text()):
    target = out / f"{job['name']}.png"
    if target.exists() and not job.get("redo"):
        print(job["name"], "kept"); continue
    prompt = graph(job)
    started = time.time()
    reply = requests.post(f"{API}/prompt", json={"prompt": prompt}, timeout=60).json()
    if "prompt_id" not in reply:
        print(job["name"], "REJECTED", json.dumps(reply)[:1500]); continue
    while True:
        done = requests.get(f"{API}/history/{reply['prompt_id']}", timeout=30).json().get(reply["prompt_id"])
        if done:
            break
        time.sleep(3)
    images = done.get("outputs", {}).get("8", {}).get("images", [])
    if not images:
        print(job["name"], "FAILED", json.dumps(done.get("status"))[:1800]); continue
    shutil.copy(Path("/content/ComfyUI/output") / images[0]["subfolder"] / images[0]["filename"], target)
    (out / f"{job['name']}.png.json").write_text(json.dumps({"tool": "ComfyUI, MiniMax-H3-Image pruned bf16 (MiniMax-H3-Image Community License), Qwen3-VL 32B int8 text encoder", "api_prompt": prompt}, indent=1))
    print(f"{job['name']} done in {time.time() - started:.0f}s", flush=True)
