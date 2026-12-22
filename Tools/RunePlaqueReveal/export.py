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
index = json.loads((textures / 'index.json').read_text(encoding='utf-8'))
samples = json.loads((out / 'play/Art/cards.json').read_text(encoding='utf-8'))['Papers']
if list(index) != [c['Icon'] for c in samples]:
    raise ValueError('预览与贴图索引不同，请依次重建贴图和预览')

files = {'Textures/index.json': textures / 'index.json'}
rows = {}
for key, record in index.items():
    for part in ('icon', 'card', 'frame', 'star'):
        file = record[part]
        files['Textures/' + file] = textures / file
    # Match the 4× grid precisely. A stale capture, a missing or displaced icon
    # or an unexpected sampling mode must fail before a new archive is written.
    with Image.open(out / f'{key}-1920-1.png') as shot:
        card = shot.crop((750, 262, 1170, 818)).convert('RGBA')
    icon = Image.open(textures / record['icon']).resize((172, 164), Image.Resampling.NEAREST)
    actual = card.crop((124, 48, 296, 212))
    diff = ImageChops.difference(icon.convert('RGB'), actual.convert('RGB'))
    if Image.composite(diff, Image.new('RGB', icon.size), icon.getchannel('A')).getbbox():
        raise ValueError(f'{key}: FNA 图标和像素稿不一致，请检查预览和截图尺寸')
    mask = Image.open(textures / record['card']).getchannel('A').resize(card.size, Image.Resampling.NEAREST)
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
