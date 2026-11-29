# Cell 9: start ComfyUI on the VM's loopback and wait until it answers.
import subprocess, sys, time, requests
log = open("/content/comfyui.log", "ab")
subprocess.Popen([sys.executable, "main.py", "--listen", "127.0.0.1", "--port", "8188"], cwd="/content/ComfyUI", stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
for _ in range(180):
    try:
        if requests.get("http://127.0.0.1:8188/system_stats", timeout=2).ok:
            break
    except requests.RequestException:
        time.sleep(2)
else:
    print(open("/content/comfyui.log").read()[-3000:])
    raise RuntimeError("ComfyUI did not start")
info = requests.get("http://127.0.0.1:8188/object_info", timeout=60).json()
for node in ["UNETLoader", "CLIPLoaderGGUF", "VAELoader", "TextEncodeQwenImage21", "EmptyLatentImage", "LoadImage", "KSampler", "VAEDecode", "SaveImage"]:
    spec = info.get(node)
    if not spec:
        print(node, "MISSING")
        continue
    inputs = spec["input"]
    print(node, "| required:", list(inputs.get("required", {})), "| optional:", list(inputs.get("optional", {})), "| out:", spec.get("output"))
print("clip types:", [t for t in info.get("CLIPLoaderGGUF", {}).get("input", {}).get("required", {}).get("type", [[]])[0] if "qwen" in t])
print(str(info.get("TextEncodeQwenImage21", {}).get("input", {}))[:1500])
