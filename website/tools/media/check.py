"""Looks at every picture of the finished films: black or empty ones, sudden flashes, a jump where the film loops.

    python check.py [film.mp4 ...]     without names: all films in website/media"""

import subprocess
import sys
from pathlib import Path

import numpy as np

W, H = 160, 90
bad = 0
for f in [Path(a) for a in sys.argv[1:]] or sorted((Path(__file__).resolve().parents[2] / 'media').glob('**/*.mp4')):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-vf', f'scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True, check=True)
    v = np.frombuffer(raw.stdout, np.uint8).reshape(-1, H, W).astype(np.float32)
    light = v.mean((1, 2))
    black = int((light < 0.25 * np.median(light)).sum())
    # a flash: one picture much lighter or darker than both its neighbours
    a, b, c = light[:-2], light[1:-1], light[2:]
    flash = int((np.minimum(abs(b - a), abs(b - c)) * (np.sign(b - a) == np.sign(b - c)) > 6).sum())
    step = np.abs(np.diff(v, axis=0)).mean((1, 2))
    loop = float(np.abs(v[0] - v[-1]).mean())
    wrong = bool(raw.stderr or black or flash or loop > max(6, 2.5 * step.max()))
    bad += wrong
    print(f"{'LOOK' if wrong else 'good'}  {f.name:20} {len(v):4} pictures, black {black}, flashes {flash}, largest step {step.max():.1f}, at the loop {loop:.1f}")
sys.exit(bad > 0)
