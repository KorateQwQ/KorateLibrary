"""Adapt the four selected local PNGs to the same material as the drawn spikes."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

from bake_impact import WIDTH, HEIGHT, SCALE


ASSETS = Path(__file__).resolve().parent / 'Assets'


def read(name, channel):
    with Image.open(ASSETS / 'Streak' / f'Eff_Streak_{name}.png') as im:
        return np.asarray(im.getchannel(channel), dtype=np.float32) / 255


def sample(plane, u, v):
    """Linear clamp, including cells outside the silhouette."""
    h, w = plane.shape
    x, y = (u * w - .5).clip(0, w - 1), (v * h - .5).clip(0, h - 1)
    i, j = x.astype(int), y.astype(int)
    right = (i + 1).clip(max=w - 1)

    def row(k):
        return plane[k, i] + (x - i) * (plane[k, right] - plane[k, i])

    a = row(j)
    return a + (y - j) * (row((j + 1).clip(max=h - 1)) - a)


def distance_to(mask):
    # Separable squared Euclidean distance, truncated to the material's 12-unit range.
    radius = 12 * SCALE
    d = np.where(mask, 0, radius**2).astype('int16')
    for _ in range(2):
        d = d.T.copy()
        padded = np.pad(d, ((0, 0), (radius, radius)), mode='edge')
        for offset in range(-radius, radius + 1):
            start = radius + offset
            np.minimum(d, padded[:, start:start + d.shape[1]] + offset**2, out=d)
    return np.sqrt(d.astype('float32'))


def bake():
    # Rows follow the lab's texture selector. Align each root and tip to the flight axis.
    shapes = [('08_05', 'G', 132, 136, 55), ('08', 'B', 116, 143, 56),
              ('08', 'G', 132, 152, 54), ('520', 'G', 136, 139, 46)]
    serration, stripe = read('520', 'R'), read('06_ds', 'A')
    y, x = (np.indices((HEIGHT * SCALE, WIDTH * SCALE)) + .5) / SCALE
    u = (x - 10) / 300
    tiles = []
    for name, channel, root, tip, span in shapes:
        source = read(name, channel)
        sy, sx = np.nonzero(source >= .5)
        v = (y - HEIGHT / 2) / span
        a = (sx.min() + u * (sx.max() - sx.min() + 1)) / source.shape[1]
        b = (root + u * (tip - root) + v * (sy.max() - sy.min() + 1)) / source.shape[0]
        coverage = sample(source, a, b)
        inside = coverage >= .5
        assert not (inside[[0, -1]].any() or inside[:, [0, -1]].any())
        d = np.where(inside, distance_to(~inside) - .5, .5 - distance_to(inside))
        d = np.where((coverage > .05) & (coverage < .95), coverage - .5, d)

        # The 520 red channel gets brighter towards its tips. 06_ds is white RGB;
        # sample its alpha across the flight axis so the center can break first.
        # The point of 520 lies on row 139, not in the vertical center.
        ridge = sample(serration, a, b) if name == '520' else sample(serration, .03 + .90*u, 139/256 + .32*v)
        base = .43 * ridge + .57 * u
        # Keep a broad V behind the moving point; finer cuts detach short splinters.
        notch = (1 - np.abs(v + .055*np.sin(13*u)) / .22).clip(0, 1)
        base -= .135 * notch * (1 - u)
        amplitude = .24 * np.sin(np.pi * u.clip(0, 1))
        early = base - amplitude * sample(stripe, .51 + .70*v, u)
        late = base - amplitude * sample(stripe, .47 - .62*v, 1-u)
        tile = np.stack((.5 + d / (24 * SCALE), early, late), axis=-1)
        raw = Image.fromarray(np.rint(tile.clip(0, 1) * 255).astype('uint8'))
        tiles.append(np.asarray(raw.filter(ImageFilter.GaussianBlur(.8))))
    Image.fromarray(np.concatenate(tiles)).save(ASSETS / 'ImpactStreaks.png')


if __name__ == '__main__':
    bake()
