"""Read a local texture collection. All diagnostic images stay outside the lab assets."""
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont


OUT = Path(__file__).resolve().parents[2] / '.vissandbox/effect-lab/streaks'
BG, TILE, WHITE, MUTED, MINT = '#0b121a', '#111e29', '#edf6fa', '#a1b6c8', '#73e5bf'
TITLE = ImageFont.truetype('msyhbd.ttc', 27)
LABEL = ImageFont.truetype('msyhbd.ttc', 18)
NOTE = ImageFont.truetype('msyh.ttc', 16)


def load(root, name):
    stem = name if name.startswith('Eff_') else 'Eff_Streak_' + name
    with Image.open(root / (stem + '.png')) as im:
        return np.asarray(im.convert('RGBA'))


def sheet(title, note, labels, rows, height):
    canvas = Image.new('RGB', (1512, 146 + rows * height), BG)
    d = ImageDraw.Draw(canvas)
    d.text((27, 17), title, WHITE, TITLE)
    d.text((28, 64), note, MUTED, NOTE)
    for j, name in enumerate(labels):
        d.text((358 + 254 * j, 106), name, MINT, LABEL, anchor='mm')
    for i in range(rows):
        y = 134 + height * i
        d.rounded_rectangle((16, y, 1495, y + height - 7), 10, TILE)
    return canvas, d


def channels(root):
    # RGB must be read without multiplying by alpha. The last column is the raw A plane.
    examples = [('08', '两种不同的尖刺'), ('20', '硬轮廓与柔光'), ('512', '填充、描边、网点'),
                ('515', '轮廓在 A'), ('520', '锯齿状明暗分布'), ('06_ds', '只有 A 在变化'),
                ('15_2', '蓝紫色，编码未定'), ('Eff_Normal_01', '法线对照')]
    canvas, d = sheet('打击粒子   /   贴图拆解', '按原始数值分通道显示，不用 Alpha 遮住 RGB。编号省略 Eff_Streak_ 前缀。',
                      ('原始 RGB', 'R', 'G', 'B', 'A'), len(examples), 150)
    for i, (name, note) in enumerate(examples):
        data = load(root, name)
        y = 134 + 150 * i
        d.text((32, y + 42), name, WHITE, LABEL)
        d.text((32, y + 77), note, MUTED, NOTE)
        for j, channel in enumerate([data[:, :, :3], *np.moveaxis(data, 2, 0)]):
            patch = Image.fromarray(channel)
            patch.thumbnail((244, 132), Image.Resampling.LANCZOS)
            canvas.paste(patch, (358 + 254 * j - patch.width // 2, y + 71 - patch.height // 2))
    canvas.save(OUT / 'channels.png')


def threshold_test(root):
    # Four static, unlit mask experiments. No claim about the source game's material bindings.
    r8, g8, b8, _ = np.moveaxis(load(root, '08') / 255., 2, 0)
    r520, g520, _, _ = np.moveaxis(load(root, '520') / 255., 2, 0)
    strip = load(root, '06_ds')[:, :, 3].T / 255.
    h, w = b8.shape
    u = (np.arange(w) + .5) / w
    assert strip.shape == b8.shape
    rows = [
        ('08  ·  G + R', '亮处晚退，先丢尖端', g8, r8),
        ('08  ·  G + (1 − R)', '反过来，但切面较平', g8, 1 - r8),
        ('520  ·  G + R', '从根部咬出不规则缺口', g520, r520),
        ('08  ·  B + 06_ds  ·  A', '横向进度，灰度扰动', b8, u - .29 * strip * np.sin(np.pi * u)),
    ]
    steps = (0, .25, .50, .70, .90)
    canvas, d = sheet('遮罩试切   /   根在左，尖在右', '白色为保留区域。固定轮廓，只提高消融阈值。下列组合是实验用法，不代表原作材质。',
                      [f'{p:.0%}' for p in steps], len(rows), 146)
    for i, (name, note, shape, field) in enumerate(rows):
        y = 134 + 146 * i
        d.text((32, y + 40), name, WHITE, LABEL)
        d.text((32, y + 75), note, MUTED, NOTE)
        for j, t in enumerate(steps):
            kept = (shape >= .5) & (field >= t)
            patch = Image.fromarray(kept.astype('uint8') * 255).resize((244, 122), Image.Resampling.LANCZOS)
            canvas.paste(patch, (236 + j * 254, y + 8))
    canvas.save(OUT / 'thresholds.png')


def compare(root):
    samples = load(root, '08')
    for c, name, k in [(2, '515', 3), (2, '512', 0), (1, '508', 3)]:
        a = samples[:, :, c] >= 128
        b = load(root, name)[:, :, k] >= 128
        print(f"08.{'RGBA'[c]} vs {name}.{'RGBA'[k]}: IoU = {(a & b).sum() / (a | b).sum():.4%}")
    for name in ('Eff_Normal_01', '08', '20', '512', '520', '15_2'):
        image = load(root, name)
        rgb = image[:, :, :3]
        visible = (image[:, :, 3] > 20) & (rgb.max(axis=2) > 20)
        xyz = rgb[visible] / 127.5 - 1
        positive_unit = (abs(np.linalg.norm(xyz, axis=1) - 1) < .05) & (xyz[:, 2] > 0)
        print(f'{name}: positive near-unit RGB normals = {positive_unit.mean():.2%}')


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    folder = parser.parse_args().directory
    OUT.mkdir(parents=True, exist_ok=True)
    compare(folder)
    channels(folder)
    threshold_test(folder)
    print(OUT)
