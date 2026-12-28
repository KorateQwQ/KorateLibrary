"""Bake the preview mask, render the EffectLab prototype with FNA and assemble the study."""
import argparse
import math
import os
from pathlib import Path
import subprocess

from PIL import Image, ImageChops

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
ATLAS = HERE.parent / 'EffectLab/Assets/StrikeSparks.png'
WORK = ROOT / '.vissandbox/strike-sparks'


def bake():
    # The tML rawimg path keeps RGB for nonzero alpha. Store premultiplied white.
    w, h = 192, 64
    mask = Image.new('L', (w, 2 * h))
    for j in range(h):
        y = (j + .5) * 2 / h - 1
        for i in range(w):
            x = (i + .5) * 2 / w - 1
            # A slightly fuller leading half; avoid the uniform width of a capsule.
            radius = .92 * max(0, 1 - abs(x / .97) ** 1.85) ** .67 * (1 + .38 * x)
            edge = min(1, max(0, (radius - abs(y) - .05) / .66))
            mask.putpixel((i, j), round(255 * edge * (2 - edge) * (1 - .34 * x * x)))
            halo = max(0, math.exp(-5.5 * x * x - 6 * y * y) - .006)
            mask.putpixel((i, j + h), round(255 * halo))
    for row in (0, h):
        x0, y0, x1, y1 = mask.crop((0, row, w, row + h)).getbbox()
        assert 0 < x0 < x1 < w and 0 < y0 < y1 < h
    return Image.merge('RGBA', (mask,) * 4)


def render(tml):
    def run(command):
        result = subprocess.run(command, cwd=HERE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                env={**os.environ, 'DOTNET_CLI_UI_LANGUAGE': 'en-US'},
                                creationflags=subprocess.CREATE_NO_WINDOW)
        print(result.stdout.decode('utf-8').strip().replace('\r', ''))
        result.check_returncode()

    cmd = ['dotnet', 'build', 'Preview.csproj', '-c', 'Release', '--nologo', '-v:q']
    if tml:
        cmd.append(f'-p:TmlPath={Path(tml).resolve()}')
    run(cmd)
    run(['dotnet', HERE / 'bin/Release/net8.0/Preview.dll', ROOT, WORK])


def assemble():
    end, follow, last = map(int, (WORK / 'ticks.txt').read_text().split())

    def read(name, tick):
        with Image.open(WORK / f'{name}-{tick:02}.png') as frame:
            return frame.convert('RGB')

    dark = [read('dark', t) for t in range(end + 1)]
    double = [read('double', t) for t in range(last + 1)]
    # Dark ground: hot cores lift blue; cooling fragments still lift red.
    def hot_pixels(t):
        return sum(dark[t].getchannel('B').histogram()[165:])

    if not hot_pixels(6) > hot_pixels(10) > hot_pixels(15) > hot_pixels(24) == 0:
        raise ValueError('白芯退热顺序改变。')
    if not sum(dark[24].getchannel('R').histogram()[130:]):
        raise ValueError('白芯消退后缺少橙红余星。')
    for t, frame in enumerate(double):
        bounds = ImageChops.difference(frame, dark[0]).getbbox()
        if bounds and (min(bounds[:2]) <= 0 or bounds[2] >= frame.width or bounds[3] >= frame.height):
            raise ValueError(f'第 {t} 帧碰到画布边界：{bounds}')
        if t <= follow and frame.tobytes() != dark[t].tobytes():
            raise ValueError('第二击提前出现。')
    if double[last].tobytes() != dark[0].tobytes():
        raise ValueError('连击结束后仍有残光。')
    diff = ImageChops.difference(double[follow + 3], dark[follow + 3])
    if not diff.getbbox() or not ImageChops.difference(dark[follow + 3], dark[0]).getbbox():
        raise ValueError('两击未重叠。')

    # 30 fps; round cumulative timestamps to GIF centiseconds, not each delay separately.
    frames, delays = [], []
    for sequence in (dark, double):
        for i, frame in enumerate(sequence[::2]):
            frames.append(frame)
            delays.append(10 * (round((i + 1) * 100 / 30) - round(i * 100 / 30)))
        frames.append(dark[0])
        delays.append(330)
    # Move the first blank interval to the loop seam for viewers showing a still thumbnail.
    delays[-1] += delays[0]
    frames[1].save(HERE / 'sparks.gif', save_all=True, append_images=frames[2:],
                   duration=delays[1:], loop=0, optimize=False)

    # Keep the same camera as the particles leave the impact.
    strip = Image.new('RGB', (3 * 504 + 4, 2 * 320 + 2), (76, 77, 83))
    for col, t in enumerate((6, 10, 15)):
        for row, frame in enumerate((dark[t], read('light', t))):
            strip.paste(frame.crop((38, 28, 542, 348)), (506 * col, 322 * row))
    strip.save(HERE / 'cooling.png')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--bake', action='store_true')
    parser.add_argument('--tml')
    args = parser.parse_args()
    mask = bake()
    if args.bake:
        ATLAS.parent.mkdir(exist_ok=True)
        mask.save(ATLAS)
    with Image.open(ATLAS) as source:
        if source.size != mask.size or source.tobytes() != mask.tobytes():
            raise ValueError('请先核对贴图与生成器，确认后使用 --bake 重建。')
    render(args.tml)
    assemble()
