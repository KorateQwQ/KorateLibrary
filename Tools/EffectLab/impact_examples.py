"""Make the README examples from check.cjs --export; never used by the renderer."""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont


HERE = Path(__file__).resolve().parent
EXPORT = HERE.parents[1] / '.vissandbox/effect-lab/tail'
EXAMPLES = HERE / 'Examples'
EXAMPLES.mkdir(exist_ok=True)
FONT = ImageFont.truetype('msyh.ttc', 16)
BG = '#111d2a'


def crop(kind, tick, box, color=BG):
    with Image.open(EXPORT / f'{kind}-{tick}.png') as frame:
        rgb = frame.convert('RGB').crop(box)
        return ImageChops.screen(rgb, Image.new('RGB', rgb.size, color))


def gif():
    # The same 60 Hz captures at half speed. Use one palette to avoid color pumping.
    panels = [('impact', '命中反喷', (358, 0)), ('lightning', '落雷反喷', (362, 16)),
              ('muzzle', '喷口前射', (384, 0))]
    frames = []
    for kind, label, (x, y) in panels:
        for tick in range(28):
            im = crop(kind, tick, (x, y, x+720, y+720))
            draw = ImageDraw.Draw(im)
            draw.text((24, 21), label, '#c6e6ec', FONT)
            draw.text((690, 21), '0.5×', '#78efc6', FONT, anchor='ra')
            frames.append(im)
    samples = Image.new('RGB', (180 * 3, 180 * 7))
    for i, im in enumerate(frames[::4]):
        samples.paste(im.resize((180, 180)), (i%3*180, i//3*180))
    palette = samples.quantize(256)
    frames = [im.quantize(palette=palette, dither=Image.Dither.NONE) for im in frames]
    frames[0].save(EXAMPLES/'impact.gif', save_all=True, append_images=frames[1:],
                   duration=[30, 30, 40] * (len(frames)//3), loop=0, optimize=False)


def breakdown():
    sheet = Image.new('RGB', (1320, 724), BG)
    draw = ImageDraw.Draw(sheet)
    draw.text((127, 19), '消融顺序  ·  青线是当前切口', '#87efcf', FONT)
    draw.text((745, 19), '同帧结果  ·  08 的 B 通道轮廓', '#e6f3fb', FONT)
    for row, tick in enumerate([5, 10, 14, 17]):
        y = 57 + 164 * row
        for col, x in enumerate((24, 744)):
            sheet.paste(crop('compare', tick, (x, 302, x+612, 464)), (66 + col * 620, y))
        draw.text((17, y+68), f'F{tick}', '#a6bdcd', FONT)
    sheet.save(EXAMPLES/'impact-clock.png')
    # Bright-background inspection is a local diagnostic, not another runtime asset.
    bright = Image.new('RGB', (1440, 660), '#9cabbd')
    for i, tick in enumerate([5, 10, 15]):
        bright.paste(crop('impact', tick, (478, 22, 958, 682), '#9cabbd'), (480*i, 0))
    bright.save(EXPORT/'impact-bright.png')


if __name__ == '__main__':
    gif()
    breakdown()
