import sys
import unittest
from pathlib import Path

try:
    import numpy as np
    from PIL import Image

    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts/art/h3_colab"))
    from pack_chapters import seamless
except ImportError:  # the art tools need numpy and Pillow
    seamless = None


@unittest.skipIf(seamless is None, "numpy or Pillow is not installed")
class SeamlessTile(unittest.TestCase):
    def test_a_ramp_wraps_with_no_hard_step_anywhere(self):
        # A diagonal ramp is the worst case: every edge differs from its opposite.
        y, x = np.mgrid[0:512, 0:512]
        ramp = ((x + y) / 1022 * 255).astype(np.uint8)
        out = np.asarray(seamless(Image.fromarray(np.dstack([ramp] * 3))), dtype=np.int16)[..., 0]
        wrapped = np.pad(out, 1, mode="wrap")
        steps = max(np.abs(np.diff(wrapped, axis=0)).max(), np.abs(np.diff(wrapped, axis=1)).max())
        self.assertLessEqual(int(steps), 4)


if __name__ == "__main__":
    unittest.main()
