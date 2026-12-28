"""Bake only the spark silhouette. All light diffusion comes from KL Bloom."""
from pathlib import Path
from PIL import Image

path = Path(__file__).resolve().parent / 'Assets/Filament.png'
path.parent.mkdir(exist_ok=True)
w, h = 192, 64
mask = Image.new('L', (w, h))
for y in range(h):
    for x in range(w):
        u, v = (x + .5) * 2 / w - 1, abs((y + .5) * 2 / h - 1)
        edge = max(0, 1 - abs(u / .965) ** 1.55) ** .78 * (.76 + .19 * u)
        mask.putpixel((x, y), round(max(0, min(1, (edge - v) * 3.6)) * 255))
l, t, r, b = mask.getbbox()
assert t > 0 and b < h and l > 0 and r < w
Image.merge('RGBA', (mask,) * 4).save(path)
