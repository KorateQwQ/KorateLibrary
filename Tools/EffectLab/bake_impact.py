"""Bake four forked silhouettes and their local erosion clocks, not animation frames."""
from math import hypot, sin
from pathlib import Path

from PIL import Image


# Author in a 320 × 96 box, from the contact at the left towards the tip at the right.
# The spurs belong to the silhouette: they can separate when the root is eaten away.
SHAPES = [
    [(10, 48), (70, 21), (54, 35), (149, 15), (105, 34), (310, 46),
     (83, 65), (112, 77), (44, 60), (52, 70)],
    [(10, 48), (67, 24), (53, 38), (98, 27), (310, 49), (97, 58),
     (186, 76), (61, 62), (81, 77), (23, 54)],
    [(10, 48), (97, 16), (67, 32), (136, 26), (112, 34), (310, 47),
     (71, 67), (92, 80), (36, 60), (60, 63)],
    [(10, 48), (59, 29), (44, 39), (173, 18), (109, 34), (310, 48),
     (121, 58), (142, 65), (63, 61), (89, 75)],
]
WIDTH, HEIGHT, SCALE = 320, 96, 2


def distance(x, y, edges):
    """Signed distance, positive inside. Reserve padding for the colored fringe."""
    inside, nearest = False, 12.0
    for ax, ay, bx, by in edges:
        dx, dy = bx - ax, by - ay
        if (ay > y) != (by > y) and x < ax + (y - ay) * dx / dy:
            inside = not inside
        px, py = x - ax, y - ay
        t = min(1, max(0, (px * dx + py * dy) / (dx * dx + dy * dy)))
        nearest = min(nearest, hypot(px - t * dx, py - t * dy))
    return nearest if inside else -nearest


def clock(u, v, phase):
    # A deep moving V, with smaller slanting cuts that can run ahead and detach a sliver.
    seam = .26 * sin(7 * u + phase) + .085 * sin(21 * u - phase)
    notch = max(0, 1 - abs(v - seam) * 1.8)
    shear = u + .045 * v
    crack = max(0, sin(28 * shear + phase)) ** 4
    grain = .021 * sin(51 * shear - 3 * v) + .009 * sin(89 * u + 5 * v + phase)
    return (.155 + .82 * u + (1 - .57 * u) *
            (.06 * abs(v) - .21 * notch - .135 * crack + grain))


def channel(x):
    return round(255 * min(1, max(0, x)))


def bake():
    w, h = WIDTH * SCALE, HEIGHT * SCALE
    atlas = Image.new('RGB', (w, h * len(SHAPES)))
    for i, points in enumerate(SHAPES):
        edges = [(*a, *b) for a, b in zip(points, points[1:] + points[:1])]
        for j in range(h):
            y = (j + .5) / SCALE
            for k in range(w):
                x = (k + .5) / SCALE
                d = distance(x, y, edges)
                # Extend the clock into the gutter so its derivative stays continuous.
                u, v = (x - 10) / 300, (y - 48) / 18
                atlas.putpixel((k, i * h + j), (channel(.5 + d / 24),
                    channel(clock(u, v, i * 2.3)), channel(clock(u, -v, i * 2.3 + 1.4))))
    mask = atlas.getchannel('R').point(lambda value: 255 if value >= 128 else 0)
    for row in range(len(SHAPES)):
        l, t, r, b = mask.crop((0, row * h, w, (row + 1) * h)).getbbox()
        assert l > 0 and t > 0 and r < w and b < h
    atlas.save(Path(__file__).resolve().parent / 'Assets/ImpactSpikes.png')


if __name__ == '__main__':
    bake()
