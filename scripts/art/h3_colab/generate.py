# Submit /content/jobs.json to ComfyUI's API, one image per job, with the sampler
# settings of the official MiniMax-H3-Image template (6 steps, cfg 1, euler/simple).
# A job: {"name", "prompt", "seed", "width", "height", "refs": ["file.png", "out:NAME"]}
# Refs are <Picture 1>, <Picture 2>, ... in the prompt, in order.
# Made for unattended runs: a job whose picture was made from the same prompt and
# seed is skipped (so editing a prompt remakes just that picture), and one that
# fails is logged and left for the next pass. Run it detached on the VM:
#     nohup python -u /content/generate.py >> /content/gen.log 2>&1 &
import json, shutil, time, requests
from pathlib import Path

API = "http://127.0.0.1:8188"
out = Path("/content/out"); out.mkdir(exist_ok=True)
CHOICE = Path("/content/model.txt")
MODEL = CHOICE.read_text().strip() if CHOICE.exists() else "minimax_h3_image_pruned_bf16.safetensors"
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

def run(job):
    target = out / f"{job['name']}.png"
    missing = [ref for ref in job.get("refs", []) if ref.startswith("out:") and not (out / f"{ref[4:]}.png").exists()]
    if missing:
        print(job["name"], "SKIPPED, no source", missing); return
    prompt = graph(job)
    started = time.time()
    reply = requests.post(f"{API}/prompt", json={"prompt": prompt}, timeout=60).json()
    if "prompt_id" not in reply:
        print(job["name"], "REJECTED", json.dumps(reply)[:1500]); return
    done, errors = None, 0
    while not done:
        time.sleep(3)
        try:
            done = requests.get(f"{API}/history/{reply['prompt_id']}", timeout=60).json().get(reply["prompt_id"])
        except requests.RequestException as error:
            errors += 1
            if errors > 40:
                print(job["name"], "LOST", error); return
        if time.time() - started > 900:
            print(job["name"], "TIMED OUT"); return
    images = done.get("outputs", {}).get("8", {}).get("images", [])
    if not images:
        print(job["name"], "FAILED", json.dumps(done.get("status"))[:1800]); return
    shutil.copy(Path("/content/ComfyUI/output") / images[0]["subfolder"] / images[0]["filename"], target)
    (out / f"{job['name']}.png.json").write_text(json.dumps({"tool": f"ComfyUI, {MODEL} (MiniMax-H3-Image Community License), Qwen3-VL 32B int8 text encoder", "seconds": round(time.time() - started), "job": job, "api_prompt": prompt}, indent=1))
    print(f"{job['name']} done in {time.time() - started:.0f}s", flush=True)

def current(job):
    """Whether the picture on disk was made from this prompt and seed."""
    note = out / f"{job['name']}.png.json"
    if not (out / f"{job['name']}.png").exists() or not note.exists():
        return False
    made_from = json.loads(note.read_text())["job"]
    return (made_from["prompt"], made_from["seed"]) == (job["prompt"], job["seed"])

jobs = json.loads(Path("/content/jobs.json").read_text())
remade = set()
for number, job in enumerate(jobs, start=1):
    # An edit of a picture that was just remade has to be made again too.
    stale = any(ref[4:] in remade for ref in job.get("refs", []) if ref.startswith("out:"))
    if current(job) and not stale and not job.get("redo"):
        continue
    remade.add(job["name"])
    print(f"[{number}/{len(jobs)}]", end=" ", flush=True)
    try:
        run(job)
    except Exception as error:  # one bad job must not stop the rest
        print(job["name"], "ERROR", repr(error)[:600], flush=True)
print("ALL DONE", len(list(out.glob("*.png"))), "pictures", flush=True)
