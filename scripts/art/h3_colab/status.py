# Runs on the Colab VM: how far the art run is.
import json, subprocess
from pathlib import Path

jobs = json.loads(Path("/content/jobs.json").read_text())
made = [j for j in jobs if (Path("/content/out") / f"{j['name']}.png").exists()]
running = subprocess.run(["pgrep", "-f", "/content/generate.py"], capture_output=True).returncode == 0
lines = Path("/content/gen.log").read_text().splitlines() if Path("/content/gen.log").exists() else []
bad = [line for line in lines if any(word in line for word in ("FAILED", "ERROR", "REJECTED", "TIMED OUT", "SKIPPED", "LOST"))]
print(f"STATUS made={len(made)} of={len(jobs)} running={int(running)} bad={len(bad)}")
for line in bad[-5:] + lines[-3:]:
    print(line[:600])
