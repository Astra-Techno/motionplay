"""Skybound's camera runs through veils of mist. In a silent film each veil looks like a flash: the picture
goes pale and is clear again at once. This takes the veil out of the pictures just before each such place.

    python mist.py <film.mp4> <new.mp4>"""

import json
import subprocess
import sys

import numpy as np
from cut import encode

MIST = np.array([200, 198, 190], np.float32)


def read(path, w=0, h=0):
    size = ['-vf', f'scale={w}:{h}'] if w else []
    s = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'stream=width,height', '-of', 'json', path]))['streams'][0]
    w, h = w or s['width'], h or s['height']
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', path, *size, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])
    return np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3)


def veils(small):
    """How thick the veil is in each picture: from the darkest parts, which it lifts."""
    dark = np.percentile(small.mean(3).reshape(len(small), -1), 2, axis=1)
    light = small.mean((1, 2, 3))
    thick = np.zeros(len(small), np.float32)
    for t in np.nonzero((np.diff(light) < -4) & (np.diff(dark) < -5))[0]:
        last = 1.0
        for k in range(t, max(-1, t - 12), -1):
            now = min(last, (dark[k] - dark[t + 1]) / (195 - dark[t + 1]))
            if now <= 0.004 or thick[k]:
                break
            thick[k] = last = now
    return thick


if __name__ == '__main__':
    from PIL import Image

    source, new = sys.argv[1:3]
    from pathlib import Path

    thick = veils(read(source, 160, 90).astype(np.float32))
    print('veils:', {int(i): round(float(a), 2) for i, a in enumerate(thick) if a})
    out = []
    for im, a in zip(read(source), thick):
        if a:
            im = np.clip((im - MIST * a) / (1 - a) + 0.5, 0, 255).astype('u1')
        out.append(Image.fromarray(im))
    encode(out, Path(new), out[0].width, out[0].height, 2.6e6, 30)
