# Runs on the Colab VM: start generate.py detached (it survives this call), and
# install the matting library beside it.
import subprocess, sys

log = open("/content/gen.log", "ab")
subprocess.Popen([sys.executable, "-u", "/content/generate.py"], stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
done = subprocess.run([sys.executable, "-m", "pip", "install", "-q", "rembg[gpu]"], capture_output=True, text=True)
print("rembg install", done.returncode, done.stderr[-600:])
