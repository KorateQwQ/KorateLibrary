"""Package the current offline FNA captures, never a second typeset mock-up."""
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

from PIL import Image, ImageChops, ImageOps


here = Path(__file__).resolve().parent
textures = here / 'Textures'
out = here.parents[1] / '.vissandbox' / 'rune-reveal'
ready = out / 'Ready'
ready.mkdir(exist_ok=True)
catalog = json.loads((textures / 'index.json').read_text(encoding='utf-8'))
# F4 and its archive contain only environment drops. Keep the archived index self-contained.
index = {key: item for key, item in catalog.items() if item['theme'] not in ('Prismatic', 'Formless')}
samples = json.loads((out / 'play/Art/cards.json').read_text(encoding='utf-8'))['Papers']
if list(index) != [c['Icon'] for c in samples]:
    raise ValueError('预览与贴图索引不同，请依次重建贴图和预览')

manifest = out / 'index.json'
manifest.write_bytes((json.dumps(index, ensure_ascii=False, indent=2) + '\n').encode('utf-8'))
files = {'Textures/index.json': manifest}
assets = here.parents[1] / 'RoguelikeSystem/RunePlaques/Assets'


def verify_header(key, record, card, flat):
    icon_path = Path(record['icon'])
    source = (assets / icon_path).read_bytes()
    if any((root / icon_path).read_bytes() != source for root in (textures, out / 'play/Art')):
        raise ValueError(f'{key} 的正式、导出与预览图标不同步')
    icon = Image.open(assets / icon_path).convert('RGBA')
    paper = Image.open(textures / record['frame']).convert('RGBA')
    star = Image.open(textures / record['star']).getchannel('A')
    stars = Image.new('L', paper.size)
    for side in (-1, 1):
        stars.paste(star, (51 + side * record['high'], 14))
        stars.paste(star, (51 + side * 26, 36))
    # FNA truncates the RGB premultiplication, then rounds the blended paper.
    # Check every hole too. Only the separate animated stars vary with time.
    header = (31, 12, 74, 53)
    if icon.size != (43, 41) or flat.size != (105, 139):
        raise ValueError(f'{key} 的图标或牌面尺寸不符')
    expected = paper.crop(header).convert('RGB')
    dynamic = stars.crop(header)
    if ImageChops.multiply(dynamic, icon.getchannel('A')).getbbox():
        raise ValueError(f'{key} 图标遮住了闪星')
    for y in range(icon.height):
        for x in range(icon.width):
            *rgb, alpha = icon.getpixel((x, y))
            bg = expected.getpixel((x, y))
            expected.putpixel((x, y), tuple(c * alpha // 255 + (b * (255 - alpha) + 127) // 255
                                             for c, b in zip(rgb, bg)))
    for name, actual in (('合成牌', flat.crop(header)), ('FNA', card.crop(tuple(v * 4 for v in header)))):
        ref = expected.resize(actual.size, Image.Resampling.NEAREST)
        diff = ImageChops.difference(ref, actual.convert('RGB'))
        diff.paste((0, 0, 0), (0, 0, *actual.size), dynamic.resize(actual.size, Image.Resampling.NEAREST))
        if diff.getbbox():
            raise ValueError(f'{key} 的{name}与分层像素稿不一致，差异范围 {diff.getbbox()}')


rows = {}
for key, record in index.items():
    for part in ('icon', 'card', 'frame', 'star'):
        file = record[part]
        files['Textures/' + file] = textures / file
    # Match the 4× grid precisely. A stale capture, a missing or displaced icon
    # or an unexpected sampling mode must fail before a new archive is written.
    with Image.open(out / f'{key}-1920-1.png') as shot:
        card = shot.crop((750, 262, 1170, 818)).convert('RGBA')
    with Image.open(textures / record['card']) as flat:
        verify_header(key, record, card, flat)
        mask = flat.getchannel('A').resize(card.size, Image.Resampling.NEAREST)
    clean = Image.new('RGBA', card.size)
    clean.paste(card, mask=mask)
    path = ready / f"{record['place']}·{record['name']}.png"
    clean.save(path)
    files['Ready/' + path.name] = path

    # Review-only miniature: join the illustrated header with the original
    # lower seal. The distributable 43×41 art never contains lettering.
    mini = clean.crop((0, 0, 420, 320))
    mini.paste(clean.crop((0, 512, 420, 556)), (0, 276))
    rows.setdefault(record['theme'], []).append(mini.resize((210, 160), Image.Resampling.BOX))

gap = 12
pitch_x, pitch_y = 210 + gap, 160 + gap
size = max(map(len, rows.values())) * pitch_x + gap, len(rows) * pitch_y + gap
sky = ImageOps.fit(Image.open(out / 'play/Art/sky.png').convert('RGB'), size, Image.Resampling.NEAREST)
gallery = Image.blend(sky, Image.new('RGB', size, '#080c21'), 0.68)
for y, group in enumerate(rows.values()):
    left = (gallery.width - len(group) * pitch_x + gap) // 2
    for x, tile in enumerate(group):
        gallery.paste(tile, (left + pitch_x * x, gap + pitch_y * y), tile)
gallery.save(out / 'gallery.png')

pages = sorted((out / 'Sheets').glob('[0-9][0-9].png'))
with Image.open(pages[0]) as page:
    sheet = Image.new('RGB', (page.width, page.height * len(pages)))
for i, path in enumerate(pages):
    with Image.open(path) as page:
        sheet.paste(page, (0, page.height * i))
    files['Sheets/' + path.name] = path
sheet.save(out / 'environments.png')

for name in ('gallery.png', 'marks.png', 'environments.png'):
    files[name] = out / name
archive = out / 'environment-cards.zip'
with ZipFile(archive, 'w', compression=ZIP_DEFLATED) as bundle:
    for name, path in files.items():
        bundle.write(path, name)
with ZipFile(archive) as bundle:
    if bundle.testzip() is not None or bundle.namelist() != list(files):
        raise ValueError('压缩包校验失败')
print(f'PASS {len(index)} 张图标与实际绘制逐像素一致，{len(files)} 个文件：{archive}')
