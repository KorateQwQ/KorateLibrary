"""32×32 掉落物：一套薄纸魔法牌。21×29 的竖牌，单格墨线与角花。

十二款共用牌式，各用不超过 12 种实色，牌心 15×17。
丛林用两片舒展的翠叶托起粉色花苞，花心留一粒金光，叶柄在下方收尖。
暴风雪用横掠的风痕衬六角冰晶，沙尘暴用断开的金色卷带向下收尖。
地狱用炽黄焰心和分叉的橙红外焰，海洋让白色浪冠卷向一颗暖色珍珠。
地牢用青焰眼窝和断齿骨面，高空用上扬的白翼托起蓝色魂光，下拖弯曲的尾迹。
无相用石板灰底、银色断环与一颗小星，环心大幅留空，不用宝石和虹彩。
棱彩保留原来的银边墨底和五色菱印，七彩星轨只属于这张自选牌。
左上入光，明暗以平涂色块分开；保留牌心周围的留白，不画倒角或刻槽反光。
"""

import math
from pathlib import Path

from PIL import Image, ImageColor, ImageDraw


ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / 'RoguelikeSystem' / 'RunePlaques' / 'Assets'
PARTICLES = OUTPUT / 'RunePlaqueParticles.png'
REVIEW = ROOT / '.vissandbox' / 'rune-plaque-pixel'

# o 墨线，dfm 底色与暗纹，gh 印边，abc 主纹，xy 辅色，w 星光。
KEYS = 'odfmghabcxyw'
PALETTES = {
    '腐化': '1c1434 302057 482f73 7351a9 b38ddb ffdbaf 8956d6 d49bff fdd4ff 96c754 d2ff86 fff4da',
    '神圣': '201c40 29396d 3e5993 6182bc e8ba75 fff2b7 e59c4a ffd362 fff6bd 599ee1 90ffef fffdf0',
    '猩红': '2c152e 521837 782142 a83951 f38a81 ffd88d cc2851 ff4765 ff9188 f8795f ffd184 ffeabf',
    '丛林': '112334 103c3e 195546 318256 a8dd80 ffe289 2aa25e 70eb67 d6ff8b e74a88 ff93b9 fffed6',
    '暴风雪': '151b40 283674 405397 657bca 9fcaff edffff 589cef 82e3ff e0fbff 8da4fa c3ccff ffffff',
    '沙尘暴': '301a29 633229 8e492c b56434 eca851 ffe5a0 d07433 ffb644 ffeb93 f48b44 ffda69 fffbd1',
    '地狱': '210f21 370f25 581528 94253a f25932 ffaf49 c92829 ff541b ff9c1d ffca36 fff083 ffffd7',
    '海洋': '0d1837 0a3655 0b526c 17879a 44d5ce fff0bd 137abb 17c9d5 85ffef ff9879 ffd3a0 f6fffe',
    '地牢': '121023 231e39 39334e 595577 9a93af e6d8c3 796e89 c4b4b5 fff0d3 24c99f 7fffd6 f8ffeb',
    '高空': '102644 12538a 237bb5 48a8da 86e7ff fffbd3 59adff 90f5ff efffff 38dfff c7fffc ffffff',
    '无相': '161d2b 293445 3a495d 526479 929fae c8d2d9 73879e a6bbca d3e0e6 899bae b1c4d6 e1ebf1',
    '棱彩': '100f21 1e1b32 34304b 625d7d b9b6d6 fff1cc b08bff 64ddff 77f5bf ff849d ffcd68 fffbff',
}

# 21×29 的一层印边；上、下端对称。点号透出底层。
CAP = (
    '..ooooooooooooooooo..',
    '.ogggggggghggggggggo.',
    'oghhh...gg.gg...hhhgo',
    'ogh..m.g..h..g.m..hgo',
    'ogh...m..g.g..m...hgo',
    'og..m.....h.....m..go',
    'og.m.............m.go',
)
FRAME = CAP + ('og.................go',) * 15 + CAP[::-1]

# 15×17，主纹和各自的星屑一起排在牌心。
RUNES = {
    '腐化': (
        '...............',
        '......cc.......',
        '....bcc....h...',
        '...bcc....hwh..',
        '..bcc......h...',
        '.bcc....a.a.a..',
        '.bcba..bbbbba..',
        'bcbb..cyyoyyb..',
        'bcbb.byyyoyyyb.',
        'bbba..axxoxxa..',
        '.bbba..aaaaa...',
        '.abbbb........b',
        '..abbbbb...bbb.',
        '...aabbbbbbba..',
        '.....aaaaaa....',
        '...............',
        '...............',
    ),
    '神圣': (
        '...............',
        '.......c.......',
        '...h...c...h...',
        '.......c.......',
        'y.....bcb.....y',
        'yyy...bcb...yyy',
        'xyyy.bc.cb.yyyx',
        '.x..bc...cb..x.',
        '..bcw..y..wcb..',
        'y...bc...cb...y',
        '.yyy.bc.cb.yyy.',
        '.xxyy.bcb.yyxx.',
        '..yxx.bcb.xxy..',
        '...y...c...y...',
        '.......b.......',
        '.......a.......',
        '...............',
    ),
    '猩红': (
        '...............',
        '.......y.......',
        '...h..xyx..h...',
        '...............',
        '...ccb...ccb...',
        '..ccbbb.bbbbb..',
        '..cbbbbbbbbbb..',
        'y.bbbbbwbbbba.y',
        'x.abbywwwbbaa.x',
        '.x.abbbwbbba.x.',
        '.x..abbybba..x.',
        'xy...abbba...yx',
        '..yx..aba..xy..',
        '...mxx.a.xxm...',
        '...............',
        '.......b.......',
        '...............',
    ),
    '丛林': (
        '...............',
        '.......y.......',
        '......yyx......',
        '..yy..yyx..yx..',
        '..yyyxyhxyyxx..',
        '...yyyhwhyyx...',
        '..c.xxyhyxx.b..',
        '..bc..xxx..bb..',
        'c..abc...bba..b',
        'cc...abcba...bb',
        '.bcb...b...bbb.',
        '.abccb.b.bbbaa.',
        '...abbcccbba...',
        '.....aabaa.....',
        '...............',
        '.......h.......',
        '...............',
    ),
    '暴风雪': (
        '...............',
        '.......c.......',
        '.....b.c.b.....',
        '..c...bcb...c..',
        '..c....c....b..',
        'abcc...b...cbba',
        '....cbcbcbb....',
        'xx...bc.cb..xyy',
        '...xbc.w.cb....',
        'yyx..bc.cb..xx.',
        '....bbcbcbc....',
        'abbc...b...ccba',
        '..b....c....c..',
        '..b...bcb...b..',
        '.....b.c.b.....',
        '.......b.......',
        '...............',
    ),
    '沙尘暴': (
        '...............',
        '....ccccccb....',
        '..ccb.....abb..',
        '.cb..xyyy...ab.',
        'cb..yb...b...bb',
        'bba..abbb...bcb',
        '.bbb.....bbccba',
        '...bbccccbba...',
        '.y.......aab..y',
        '...abbbyccba...',
        '.....bba....x..',
        '..x..abbcb.....',
        '.......aba..y..',
        '......bcb......',
        '.....bb...x....',
        '...yba.........',
        '...............',
    ),
    '地狱': (
        '...............',
        '.......c.......',
        '.......cb...b..',
        '..b...ccbb.....',
        '.....bccbb..b..',
        '..b..bcccb..bb.',
        '.bb.bccxccb.bb.',
        '.bcbbccxxcbbcb.',
        '.bccbcxyxcbbcb.',
        '.accbcxyycccca.',
        '.abccxywyxcxba.',
        '..bbxxywwyxcba.',
        '..abccywwyccb..',
        '...abbxyyxba...',
        '.....abxba.....',
        '.......a.......',
        '...............',
    ),
    '海洋': (
        '...............',
        '....c..........',
        '......cwwwc....',
        '..w..wwccbcw..c',
        '....wccbbbbcw..',
        '...wccba..abc..',
        '...ccba....ac..',
        '..wcbba.....w..',
        '..ccbaa..wy....',
        '.wcbbaa.yyyx..c',
        'ccbbaaa.xyx..wc',
        'bbbaabbb...bcca',
        'aaabcccbbbbcba.',
        '.bccaabcccca...',
        '...aabbbbaa....',
        '...............',
        '...............',
    ),
    '地牢': (
        '...............',
        '......ccc......',
        '....cccccbb....',
        '...cccbbbbbb...',
        '..cccbbbbbbba..',
        '..ccbbbbbbbbb..',
        '..ccoobbboobb..',
        '..booobbbooob..',
        '..boyxbbbxyob..',
        'x.booobobooob.x',
        'y..bbbooobba..y',
        'xy...bbbbb...yx',
        '.x...c.b.b...x.',
        '..xx.a.a.a.xx..',
        '....x.....x....',
        '.......y.......',
        '...............',
    ),
    '高空': (
        '...............',
        '..h.........h..',
        '.......b.......',
        'c......yb.....c',
        'cc....by.....cc',
        'bcc...yb.b..ccb',
        '.bcc.byyxb.ccb.',
        'c..b.bywyb.b..c',
        '.cc..xywyx..cc.',
        '..bcb.byb.bcb..',
        '.c..b..b..b..c.',
        '..bbc..xb.cbb..',
        '......byb......',
        '.....byb...h...',
        '....bx.........',
        '.....b.........',
        '...............',
    ),
    '无相': (
        '...............',
        '...............',
        '.....cccb......',
        '...ccbb....a...',
        '..ccb.......b..',
        '..cb........ba.',
        '.cb..........a.',
        '.cb....y.......',
        '.bb...ywy...ab.',
        '.ba....y....bb.',
        '..a........ab..',
        '...a......abb..',
        '.........abb...',
        '.....aabbbb....',
        '......aaa......',
        '...............',
        '...............',
    ),
    '棱彩': (
        '...............',
        '.......w.......',
        '...a..awa..x...',
        '.....aa.xx.....',
        '....aa.w.xx....',
        '...aa..w..xx...',
        '..bb..w.w..xx..',
        '.bb..w...w..yy.',
        'wb.ww.....ww.yw',
        '.bb..w...w..yy.',
        '..bb..w.w..yy..',
        '...bc..w..yy...',
        '....cc.w.cy....',
        '.....cc.cc.....',
        '...c..cwc..y...',
        '.......w.......',
        '...............',
    ),
}


def plaque(theme):
    colors = dict(zip(KEYS, (ImageColor.getrgb('#' + h) for h in PALETTES[theme].split()), strict=True))
    image = Image.new('RGBA', (32, 32))

    def stamp(x, y, rows):
        for j, row in enumerate(rows):
            for i, ink in enumerate(row):
                if ink != '.':
                    image.putpixel((x + i, y + j), colors[ink])

    # 斜分两块大色面，不沿边缘逐圈加深。
    for y in range(3, 28):
        for x in range(7, 24):
            image.putpixel((x, y), colors['f' if x + 2 * y < 46 else 'd'])
    assert len(FRAME) == 29 and all(len(row) == 21 for row in FRAME)
    stamp(5, 1, FRAME)
    rune = RUNES[theme]
    assert len(rune) == 17 and all(len(row) == 15 for row in rune)
    stamp(8, 7, rune)
    return image


def particle_atlas():
    # 与 RuneParticle 同序，每格 16×16，图形外围留空以隔开相邻采样。
    factor = 16
    width = 9 * 16
    mask = Image.new('L', (width * factor, 16 * factor))
    draw = ImageDraw.Draw(mask)

    def polygon(cx, points, value=255):
        draw.polygon([((cx + x) * factor, (8 + y) * factor) for x, y in points], fill=value)

    polygon(8, [(0, -5.76), (2.16, -2.16), (1.19, 2.59), (0, 5.76), (-2.16, 1.15)])
    polygon(24, [(0, -5.5), (1.2, -1.2), (5.5, 0), (1.2, 1.2),
                 (0, 5.5), (-1.2, 1.2), (-5.5, 0), (-1.2, -1.2)])
    draw.ellipse(tuple(round(v * factor) for v in (36.8, 3.44, 43.2, 12.56)), fill=255)
    # 叶尖朝右，叶柄与收窄的叶脉共线。保留原有五格的索引。
    polygon(88, [(-6.5, 2.5), (-4.5, 0.8), (-3.5, -1.8), (-1.2, -3.2), (2, -3.4),
                 (6.5, -2.6), (4.2, 0.8), (2, 2.8), (-1, 3.3), (-4, 2), (-6.2, 3.4)])
    polygon(88, [(-4.5, 1), (0, -0.6), (4.5, -1.8), (0, 0.6), (-4, 2)], 112)
    # 雪晶、气泡和飞羽。缩到世界粒子尺寸后，仍给泡心和羽片缺口留出空白。
    for i in range(3):
        angle = i * math.pi / 3
        dx, dy = 6.4 * math.sin(angle), 6.4 * math.cos(angle)
        draw.line(((104 - dx) * factor, (8 - dy) * factor, (104 + dx) * factor, (8 + dy) * factor),
                  fill=255, width=2 * factor)
    draw.ellipse(tuple(v * factor for v in (114, 2, 126, 14)), outline=210, width=2 * factor)
    draw.ellipse(tuple(v * factor for v in (116, 4, 119, 7)), fill=255)
    polygon(136, [(-6.5, 4.5), (-4, 2), (-3, -1), (0, -3.8), (5, -4.5), (6, -5.5),
                  (5.3, -1.8), (1, 0), (4, -0.2), (1.5, 2), (-3, 2.7), (-5.5, 5.5)])
    polygon(136, [(-4, 2.5), (-1, -0.6), (4, -3.2), (-1, 0.7)], 100)
    mask = mask.resize((width, 16), Image.Resampling.BOX)
    for y in range(16):
        for x in range(16):
            r2 = ((x - 7.5) ** 2 + (y - 7.5) ** 2) / 64
            mask.putpixel((48 + x, y), round(255 * math.exp(-7.5 * r2)))
    mask.paste(255, (68, 4, 76, 12))
    # tML 的 PNG → rawimg 保留半透明像素的 RGB，直接存预乘白色遮罩。
    return Image.merge('RGBA', (mask,) * 4)


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    REVIEW.mkdir(parents=True, exist_ok=True)
    columns = math.ceil(len(PALETTES) / 2)
    rows = math.ceil(len(PALETTES) / columns)
    sheet = Image.new('RGB', (columns * 264, 2 * rows * 300))
    backgrounds = ('#171624', '#e6ded3')
    for i, bg in enumerate(backgrounds):
        sheet.paste(bg, (0, i * rows * 300, sheet.width, (i + 1) * rows * 300))
    for index, theme in enumerate(PALETTES):
        row, column = divmod(index, columns)
        icon = plaque(theme)
        assert set(icon.getchannel('A').tobytes()) == {0, 255}
        icon.save(OUTPUT / f'{theme}铭牌.png')
        print(theme, icon.size, icon.getbbox(), len(icon.getcolors()) - 1)
        for i in range(len(backgrounds)):
            x, y = column * 264, (rows * i + row) * 300
            if row == rows - 1:
                x += (rows * columns - len(PALETTES)) * 132
            for dx, dy, scale, flipped in [(4, 0, 8, False), (86, 260, 1, False), (146, 260, 1, True)]:
                tile = icon.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if flipped else icon
                tile = tile.resize((32 * scale, 32 * scale), Image.Resampling.NEAREST)
                sheet.paste(tile, (x + dx, y + dy), tile)
    sheet.save(REVIEW / '铭牌预览.png')
    atlas = particle_atlas()
    PARTICLES.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(PARTICLES)
    print(PARTICLES.name, atlas.size)


if __name__ == '__main__':
    main()
