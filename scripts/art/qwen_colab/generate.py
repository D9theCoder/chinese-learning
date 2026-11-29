# Submit /content/jobs.json to ComfyUI's API, one image per job, sampler settings
# from the official Qwen-Image 2.1 template (25 steps, cfg 1, euler/simple).
import json, shutil, time, requests
from pathlib import Path

API = "http://127.0.0.1:8188"
out = Path("/content/out"); out.mkdir(exist_ok=True)

def graph(job):
    nodes = {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "qwen_image_2.1_bf16.safetensors", "weight_dtype": "default"}},
        "2": {"class_type": "CLIPLoaderGGUF", "inputs": {"clip_name": "qwen3vl_8b_heretic-Q4_K_M.gguf", "type": "qwen_image"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "qwen_image_2.1_vae_bf16.safetensors"}},
        "4": {"class_type": "TextEncodeQwenImage21", "inputs": {"clip": ["2", 0], "vae": ["3", 0], "prompt": job["prompt"], "negative_prompt": "", "resolution": 1024}},
        "5": {"class_type": "EmptyLatentImage", "inputs": {"width": job.get("width", 1024), "height": job.get("height", 1024), "batch_size": 1}},
        "6": {"class_type": "KSampler", "inputs": {"model": ["1", 0], "seed": job["seed"], "steps": job.get("steps", 25), "cfg": 1, "sampler_name": "euler", "scheduler": "simple", "positive": ["4", 0], "negative": ["4", 1], "latent_image": ["5", 0], "denoise": 1}},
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
    prompt = graph(job)
    started = time.time()
    reply = requests.post(f"{API}/prompt", json={"prompt": prompt}, timeout=60).json()
    if "prompt_id" not in reply:
        print(job["name"], "REJECTED", json.dumps(reply)[:1500]); continue
    while True:
        done = requests.get(f"{API}/history/{reply['prompt_id']}", timeout=30).json().get(reply["prompt_id"])
        if done:
            break
        print(".", end="", flush=True); time.sleep(10)
    images = done.get("outputs", {}).get("8", {}).get("images", [])
    if not images:
        print("\n", job["name"], "FAILED", json.dumps(done.get("status"))[:1800]); continue
    shutil.copy(Path("/content/ComfyUI/output") / images[0]["subfolder"] / images[0]["filename"], out / f"{job['name']}.png")
    (out / f"{job['name']}.png.json").write_text(json.dumps({"tool": "ComfyUI, Qwen-Image 2.1 bf16 (Qwen Research License), qwen3vl_8b_heretic-Q4_K_M text encoder", "api_prompt": prompt}, indent=1))
    print(f"\n{job['name']} done in {time.time() - started:.0f}s")
