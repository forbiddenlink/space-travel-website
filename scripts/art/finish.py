"""Put the rendered worlds on the site background with stars and write WebP files.

Usage: uv run --with pillow --with numpy scripts/art/finish.py <render dir> <out dir>
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
VOID = np.array([0x0A, 0x0F, 0x1C], float)


def stars(w, h, seed):
    rng = np.random.default_rng(seed)
    sky = np.zeros((h, w), float)
    n = int(w * h / 5200)
    x, y = rng.integers(1, w - 1, n), rng.integers(1, h - 1, n)
    mag = rng.pareto(2.6, n).clip(0, 6) * 34 + 14
    sky[y, x] = mag
    img = Image.fromarray(sky.clip(0, 255).astype("uint8"))
    glow = np.asarray(img.filter(ImageFilter.GaussianBlur(0.8 * w / 2400)), float) * 2.4
    return (sky * 0.55 + glow).clip(0, 230)


for p in sorted(SRC.glob("*.png")):
    im = Image.open(p).convert("RGBA")
    kind = p.stem.split("-")[0]
    if kind == "globe":
        # The 144 px copy is for the small globes on the departures board.
        for size, name in ((720, p.stem), (144, f"{p.stem}-144")):
            im.resize((size, size), Image.LANCZOS).save(OUT / f"{name}.webp", quality=84, method=6)
        continue
    a = np.asarray(im, float)
    alpha = a[..., 3:] / 255
    h, w = alpha.shape[:2]
    bg = VOID + stars(w, h, sum(map(ord, p.stem)))[..., None] * np.array([1, 0.97, 0.92])
    full = Image.fromarray((a[..., :3] * alpha + bg * (1 - alpha)).clip(0, 255).astype("uint8"))
    for size in (2400, 1440) if kind == "hero" else (1080, 720):
        if size <= w:
            full.resize((size, round(size * h / w)), Image.LANCZOS).save(
                OUT / f"{p.stem}-{size}.webp", quality=80, method=6
            )
