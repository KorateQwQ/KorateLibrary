"""Offline pixel paintings for the codex. Run with Python, Pillow and NumPy."""
from math import cos, sin, pi, exp
from pathlib import Path
from random import Random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter


OUT = Path(__file__).with_name('art')
R = Random()
W, H = 192, 84


def rgb(s):
    return np.array(tuple(bytes.fromhex(s)), dtype=float)


def mix(a, b, t):
    return tuple(np.clip(a + (b - a) * t, 0, 255).astype(int))


def paint(array):
    return Image.fromarray(np.clip(array, 0, 255).astype('uint8'))


def palette(s, amount):
    colors = np.array([rgb(c) for c in s.split()])
    t = np.linspace(0, 1, len(colors))
    return np.stack([np.interp(amount, t, ch) for ch in colors.T], axis=2)


def noise(w, h, sx, sy, layers=5):
    # Low-resolution turbulence. Keep edges at the final pixel grid, including clouds.
    total = 0
    for i in range(layers):
        size = max(2, round(w/sx)), max(2, round(h/sy))
        tex = Image.frombytes('L', size, R.randbytes(size[0] * size[1]))
        total += (np.asarray(tex.resize((w, h), Image.Resampling.BICUBIC)) / 255 - .5) * .63**i
        sx, sy = sx/2, sy/2
    return total


def glow(x, y, sx, sy, color):
    return np.exp(-((x/sx)**2 + (y/sy)**2))[..., None] * rgb(color)


def bloom(im, amount=.45):
    lights = paint(np.maximum(np.array(im, dtype=float) - 120, 0) * 2)
    return paint(np.array(im) + amount * (np.array(lights.filter(ImageFilter.GaussianBlur(2)), dtype=float) +
                                        np.array(lights.filter(ImageFilter.GaussianBlur(6)))))


def spark(d, x, y, s, color):
    if s:
        d.line((x-s, y, x+s, y), color)
        d.line((x, y-s-1, x, y+s+1), color)
    d.point((x, y), '#fffbec' if s else color)


def dust(im, n, colors, y_max, size=1):
    d = ImageDraw.Draw(im)
    for _ in range(n):
        x, y = R.randrange(im.width), R.randrange(y_max)
        spark(d, x, y, R.randint(1, size) if R.random() < .06 else 0, '#'+R.choice(colors.split()))


def ridge(im, height, amp, color, detail=1, center=False):
    w, h = im.size
    path = noise(w, 1, w//7, 1, 6)[0]
    xs = np.arange(w)
    profile = np.round(height + amp*path + detail*noise(w, 1, 6, 1, 3)[0]).astype(int)
    if center:
        profile -= np.round(amp*1.25*(2*xs/w-1)**2).astype(int)
    ImageDraw.Draw(im).polygon([(0, h), *zip(xs.tolist(), profile.tolist()), (w-1, h)], color)
    return profile


def pine(d, x, y, height, color):
    d.line((x, y, x, y-height), color)
    for dy in range(2, height-1, 2):
        a = dy//5 + 1
        top = y-height+dy
        for side in [-1, 1]:
            edge = x + side*R.randint(max(1, a//2), a)
            d.polygon([(x, top-2), (edge, top+2), (x, top+R.randint(1, 4))], color)
            if R.random() < .6:
                d.point((edge+side, top+3), color)


def castle(d, x, y, wall, shade, rim, glass):
    def tower(cx, base, h, w, roof, flag=False):
        top = base-h
        d.rectangle((cx-w, top, cx+w, base), shade)
        d.rectangle((cx-w, top, cx-1, base), wall)
        d.line((cx-w, top, cx-w, base), rim)
        d.rectangle((cx-w-1, top-2, cx+w+1, top+1), shade)
        d.line((cx-w-1, top-1, cx, top-1), rim)
        if roof:
            peak = top-roof-2
            d.polygon([(cx-w-2, top-2), (cx, peak), (cx+w+2, top-2)], shade)
            d.polygon([(cx-w-2, top-2), (cx, peak), (cx-1, top-4)], wall)
            d.line((cx-w-2, top-2, cx, peak), rim)
            d.line((cx, peak, cx, peak-4), shade)
            if flag:
                d.polygon([(cx, peak-5), (cx+9, peak-4), (cx+6, peak-3), (cx+10, peak-2), (cx, peak-2)], '#baa2bd')
        else:
            for i in range(cx-w-1, cx+w+2, 3):
                d.point((i, top-3), shade)
        for k in range(top+3, base-1, 5):
            for u in range(cx-w+2, cx+w, 3):
                d.line((u, k, u, k+1), glass if R.random()<.47 else shade)

    for dx, height, width, roof in [(3, 34, 4, 14), (-6, 27, 3, 8), (12, 23, 3, 10), (-14, 17, 2, 7),
                                    (0, 18, 10, 0), (18, 12, 3, 5), (-22, 8, 2, 0), (-10, 13, 3, 9), (7, 10, 3, 6)]:
        tower(x+dx, y+abs(dx)//4, height, width, roof, height == 34)
    for a in range(70):
        dx = R.randint(-37, 39)
        top = y+abs(dx)//4+R.randint(-3, 4)
        d.rectangle((x+dx, top, x+dx+2, y+15), shade)
        if R.random() < .3:
            d.point((x+dx+1, top+1), glass)


def landscape():
    R.seed(42)
    w, h = 960, 96
    y, x = np.mgrid[:h, :w]
    dx, dy = x-541, y-33
    haze = noise(w, h, 75, 16)
    band = y+12*np.cos(x*.013)-x*.03
    sky = palette('0a0f26 182451 344884 977dac ffbb96', (y + haze*7)/92)
    sky += glow(dx, dy, 119, 50, '103d61') + glow(dx, dy, 42, 29, '457794')
    sky += glow(x-405, y-14+haze*19, 133, 11, '2d1e51')
    sky += glow(x-271, band-9+haze*15, 143, 15, '0a3051')
    im = paint(sky)
    d = ImageDraw.Draw(im)
    dust(im, 570, '425281 6b82ba a6bdeb a69bcd f4ebd9', 70)
    for i, j, length in [(427, 11, 37), (708, 17, 24), (287, 38, 18), (87, 25, 44), (903, 12, 32)]:
        for t in range(length):
            q = (i+t, j-int(t*.36))
            if q[1] >= 0:
                d.point(q, mix(rgb('d6edff'), np.array(im.getpixel(q)), (t/length)**.65))
        spark(d, i, j, 1, '#b2d4fa')
    r = np.hypot(dx, dy)
    craters = noise(w, h, 6, 4, 3)
    moon = palette('498cd4 88cefa f2f7e4 fffff5', np.round(6*(.54-.012*dx-.007*dy+.46*craters))/6)
    im.paste(paint(moon), mask=Image.fromarray(r <= 18.3))
    d = ImageDraw.Draw(im)
    d.ellipse((523, 15, 559, 51), outline='#ecfcff')
    # Wisps cross the moon and turn to warm backlit banks near the horizon.
    cloud = noise(w, h, 42, 5, 5)
    cover = cloud + (y-55)/68 + .1*np.sin(x/25)
    rims = (cover > .22) & (np.roll(cover, 1, axis=0) <= .22)
    mist = palette('575c9a c69ec0 ffe1bd', y/108 + .15*(r<66))
    mist[rims] += [36, 40, 35]
    im.paste(paint(mist), mask=Image.fromarray(np.uint8((cover>.22) * 148)))
    for level, color, light in [(62, '#56578c', '#9b83a8'), (73, '#303865', '#69639a')]:
        heights = ridge(im, level, 28, color, 5)
        for i, j in enumerate(heights):
            if (heights[i-4]-j)*(1 if i>541 else -1) > 3:
                d.line((i, j, i+R.randrange(3), j+R.randrange(1, 5)), light)
    # The high keep stands on its own outcrop above the valley.
    for i in range(437, 701):
        j = 64 + int(min(33, abs(i-602)**1.35*.12)) + R.randint(-1, 2)
        d.line((i, j, i, h), '#1b2149')
        if R.random() < .7:
            d.line((i, j+1, i, j+R.randint(3, 19)), R.choice(['#333566', '#222553', '#514773']))
        if 20 < abs(i-602) < 63 and R.random() < .3:
            pine(d, i, j+4, R.randint(6, 13), '#20234b')
    castle(d, 602, 61, '#343768', '#171e42', '#7082b2', '#ffda95')
    for level, color, size in [(87, '#181f40', 12), (98, '#0e142c', 16), (105, '#090f20', 20)]:
        heights = ridge(im, level, 12, color, 5)
        for i in range(w):
            j = int(heights[i]+2-23*exp(-((i-381)/57)**2)-17*exp(-((i-702)/65)**2))
            j -= int(43*exp(-((i-42)/51)**2)+35*exp(-((i-928)/64)**2))
            d.line((i, j, i, h), color)
            if R.random() < .48:
                pine(d, i, j+2, R.randint(5, size+int((abs(i-530)/100)**2)), color)
    im = bloom(im, .067)
    light = .4+.6*np.exp(-((x-544)/187)**2)-.19*np.exp(-((x-197)/109)**2)
    light *= 1-.64*(y/h)**6
    paint(np.array(im)*light[..., None] + rgb('060916')).save(OUT/'horizon.png')


def star(im, cx, cy, r, hues, rays=8):
    d = ImageDraw.Draw(im)
    for k, c in enumerate(hues.split()):
        size = r*(1-k*.19)
        path = []
        for i in range(rays*2):
            a = i*pi/rays
            dist = size*(.18 if i%2 else .44 if i%4 and rays==8 else 1)
            path.append((round(cx+cos(a)*dist*.86), round(cy+sin(a)*dist)))
        d.polygon(path, '#'+c)


def orbit(im, cx, cy, w, h, tilt, color, start=0, end=2*pi, broken=0):
    d = ImageDraw.Draw(im)
    for t in np.linspace(start, end, int(w*8)):
        x = w*cos(t)
        y = h*sin(t)
        if not broken or sin(t*broken) > -.3:
            d.point((round(cx+x*cos(tilt)-y*sin(tilt)), round(cy+y*cos(tilt)+x*sin(tilt))), color)


def king(x, y):
    mist = noise(W, H, 25, 9)
    sky = palette('100f29 351d63 8946b1 e477e0', .78-.008*np.hypot(x*.81, y-21)+mist*.31)
    sky += glow(x, y-6, 33, 29, '6c42a5')
    sky += glow(x, y-23+mist*4, 80, 6, '9246a6')
    for u in [-26, -15, 9, 24, 34]:
        sky += glow(x-u-y*.19, y, R.uniform(.7, 4), 40, '211438')
    im = paint(sky)
    d = ImageDraw.Draw(im)
    for level, color in [(53, '#4f2d80'), (62, '#2b1b58')]:
        edge = ridge(im, level, 24, color, 7, True)
        for i in range(2, W, 4):
            if abs(i-W//2)>34 and R.random()<.56:
                j = int(edge[i])
                height = R.randint(7, 23)
                d.polygon([(i-3, j+7), (i-1, j-height), (i+2, j-height+3), (i+3, j+3)], color)
                d.line((i+2, j-height+3, i+2, j), '#74449a')
                if R.random()<.5:
                    d.line((i, j-height+7, i, j-height+9), '#e699ff')
    for i in [13, 35, 160, 180]:
        j = 35 if 22<i<175 else 18
        for width, a, b in [(4, j, 78), (7, j-3, j), (5, j-6, j-4), (6, j+3, j+4), (5, 55, 61)]:
            d.rectangle((i-width, a, i+width, b), '#1c143a')
            d.line((i+width, a, i+width, b), '#9557c8')
            d.line((i-width+2, a, i-width+2, b), '#452268')
    ridge(im, 74, 20, '#120f2d', 7, True)
    # Obsidian, gold leaf, enamel and an amethyst, with a thin backlight.
    crown = Image.new('RGBA', (69, 60))
    c = ImageDraw.Draw(crown)
    def shape(points, color, outline=None):
        c.polygon([(34+u, v) for u, v in points], '#'+color, outline)
    def pair(points, color):
        for s in (-1, 1):
            shape([(u*s,v) for u,v in points], color)
    pair([(0, 23), (14, 10), (17, 25), (22, 29), (19, 38), (0, 45)], '191026')
    pair([(6, 28), (14, 10), (14, 19)], 'ffdf8e')
    pair([(14, 10), (18, 27), (14, 21)], 'b26344')
    for s in (-1, 1):
        shape([(s*29, 16), (s*19, 24), (s*13, 33), (s*5, 21), (0, 2), (0, 53), (s*21, 47)], '150f2b', '#ffdd93')
    pair([(0, 6), (6, 24), (14, 32), (28, 17), (21, 41), (0, 47)], '4b215a')
    pair([(0, 24), (15, 36), (23, 31), (20, 44), (0, 48)], '251638')
    pair([(28, 17), (23, 33), (16, 38), (20, 30)], 'e8a957')
    pair([(27, 19), (22, 29), (19, 31)], 'ffefab')
    pair([(0, 2), (7, 25), (16, 35), (8, 32), (0, 21)], 'f1ab57')
    pair([(0, 5), (4, 24), (9, 28), (0, 21)], 'ffedaa')
    pair([(0, 12), (2, 22), (0, 20)], 'aa5361')
    for j, color in [(41, 'a45453'), (43, 'ffe399'), (44, 'b06746'), (46, '592d40'), (48, 'f4ac63'), (49, 'ffeb99'), (50, '96514d')]:
        for s in [-1, 1]:
            c.line((34, j+2, 34+s*21, j-3), '#'+color)
    for dx in [-14, 14]:
        for h, color in [(4, 'f5a255'), (3, '601e94'), (1, 'ffaeff')]:
            shape([(dx, 38-h), (dx+h-1, 38), (dx, 38+h), (dx-h+1, 38)], color)
    for w, h, color in [(10, 17, '4a193d'), (9, 15, 'ffe386'), (7, 13, '773652'), (6, 11, 'bf40fa'), (4, 8, 'ff95ff'), (2, 6, 'fff6dc')]:
        shape([(-w, 37), (0, 37-h), (w, 37), (0, 37+h)], color)
    pair([(1, 36), (5, 38), (0, 47)], '9728dc')
    pair([(0, 40), (2, 38), (0, 44)], 'ec7aff')
    crown = crown.rotate(-8, resample=Image.Resampling.NEAREST)
    im.paste(crown, (62, 9), crown)
    for i, j in [(96, 11), (121, 30), (81, 51), (111, 55), (64, 23)]:
        spark(d, i, j, 2, '#ffe7ad')
    dust(im, 123, 'faadff f3b2ff ab51fe 8e59ee b473fe', 77, 2)
    return bloom(im, .24)


def fixed_star(x, y):
    r, a = np.hypot(x, y), np.arctan2(y, x)
    clouds = noise(W, H, 23, 13)
    shafts = (np.cos(16*a)+np.sin(35*a)+np.sin(60*a))*.06
    field = .55 - np.hypot(x*.59, y)*.009 + .34*clouds + shafts
    sky = palette('101022 3c2134 924024 ffa53b fff58b', np.round(field*18)/18)
    sky += glow(x, y+x*.24+clouds*8, 76, 10, '733312')
    sky += glow(x, y, 16, 16, 'e49a35')
    sky += glow(x, y, 112, .72, 'cf8931')
    im = paint(sky)
    for n in [23, 28, 31, 36]:
        orbit(im, 96, 40, n, n, 0, '#eba356' if n%2 else '#b97343', broken=18 if n==31 else 0)
    for j in range(16):
        t = pi*j/8
        d = ImageDraw.Draw(im)
        d.line((96+28*cos(t), 40+28*sin(t), 96+32*cos(t), 40+32*sin(t)), '#ffda84')
        if j%2==0:
            spark(d, round(96+36*cos(t)), round(40+36*sin(t)), 1, '#ffe88c')
    for width, tilt, color in [(65, -.24, '#ffc74a'), (60, .33, '#d67533'), (53, -.3, '#ffe5a0')]:
        orbit(im, 96, 40, width, 12, tilt, color)
    star(im, 96, 40, 37, 'ffcd4e fff678 fffbd4 ffffff')
    dust(im, 163, 'f07d41 ffaf35 db9562 fff9af ffcc61', 80, 2)
    return bloom(im, .27)


def eclipse(x, y):
    r, a = np.hypot(x, y), np.arctan2(y, x)
    flare = noise(W, H, 6, 5, 4)
    clouds = noise(W, H, 27, 10, 5)
    warp = flare*5 + 3*np.sin(11*a+r*.32) + 2*np.cos(7*a+r*.3) + clouds*6
    field = np.clip(1 - (r-19+warp)*.033 + clouds*.12, .15+.25*clouds, 1)
    sky = palette('100e1d 56132b b52025 f74216 ffa228 fff6b5', np.floor(field*14)/14)
    sky += glow(x, y+3*np.sin(x/11)+clouds*5, 80, 9, 'be2913')
    sky += glow(x, y, 72, .8, 'ff8c1b')
    sky += glow(r-22-.9*flare, y, 1.6, 80, 'ffe994')
    mask = r < 21.7+flare*.5
    sky[mask] = palette('090813 100915 240e1b 922122', (r/22)**7 + clouds*.12)[mask]
    im = paint(sky)
    for level, col in [(64, '#551028'), (75, '#230f21'), (83, '#100e1c')]:
        ridge(im, level, 19, col, 9, True)
    for k in range(5):
        orbit(im, 96, 40, 51+k*3, 6+k, -.22, ['#ff5a24', '#ffaa25', '#ffe27b', '#f7521d', '#d03a27'][k], .04, pi-.07)
    for _ in range(120):
        i, j = R.randrange(W), R.randrange(H)
        if r[j, i] > 23:
            ImageDraw.Draw(im).line((i, j, i+R.choice([0, 0, 1, 2, 3]), j-1), R.choice(['#ffa835', '#ff421d', '#ffd48c']))
    return bloom(im, .33)


def twins(x, y):
    clouds = noise(W, H, 24, 12)
    sky = palette('090f29 161f4d 2d296f 6d40b6', .63-np.hypot(x*.55, y)*.009+clouds*.42)
    for s, color in [(-1, '036edf'), (1, 'ae218b')]:
        dx, dy = x-23*s, y+9*s
        sky += glow(dx, dy, 20, 20, color)
        sky += glow(dx, dy+.42*dx+clouds*6, 51, 8, color)*.41
        sky += glow(dx, dy, 8, 8, 'a5bdff')
    im = paint(sky)
    dust(im, 157, '7356ce 79dfff eaabff a992ff c5cfff', H, 2)
    d = ImageDraw.Draw(im)
    for sign, colors in [(-1, '39adff 75e9ff b8ffff 3291fa'), (1, 'c86dff ffa4fc ffd5f6 f268ee')]:
        for k, c in enumerate(colors.split()):
            for u in np.arange(0, 1, .001):
                t = u*1.55*pi
                i = 29+33*sin(t)-6*cos(t)-18*u**2
                j = -27+18*cos(t)+13*u+4*sin(t)
                i += k*u*5*sin(t)
                j += k*(cos(t)-1)*1.8+20*u**2
                if u > .64 and R.random() < (u-.64)*2.5:
                    continue
                d.point((round(96+sign*i), round(40+sign*j)), '#'+c)
    for n, color in [(62, '#489aff'), (68, '#b960ff')]:
        orbit(im, 96, 40, n, 20, -.38, color, broken=6)
    star(im, 73, 49, 27, '55bcff 84ffff e2fffe ffffff')
    star(im, 119, 31, 25, 'f883ff ffb5f3 fff2ff ffffff')
    return bloom(im, .29)


def book():
    im = Image.new('RGBA', (48, 44))
    d = ImageDraw.Draw(im)
    for sign in (-1, 1):
        def page(xy, fill, edge=None):
            d.polygon([(23.5+sign*x, y) for x,y in xy], '#'+fill, edge)
        page([(0, 22), (17, 15), (21, 17), (23, 34), (8, 37), (3, 40), (0, 40)], '19152f', '#180e22')
        page([(0, 24), (20, 16), (22, 33), (6, 37), (3, 39), (0, 39)], '644135', '#eda553')
        for k, color in [(4, 'a26948'), (2, 'e3a450'), (0, 'fff1ad')]:
            page([(0, 19+k), (6, 15+k), (12, 13+k), (17, 12+k), (20, 28+k), (9, 30+k), (0, 36+k)], color, '#734137')
        page([(0, 20), (6, 16), (9, 29), (1, 34)], 'e2a760')
        page([(1, 19), (8, 15), (5, 17), (2, 31)], 'fff9ce')
        for k in range(4):
            page([(5, 20+k*3), (13+k, 17+k*3), (12+k, 18+k*3)], 'bc7b49')
        page([(0, 28), (9, 12), (6, 23)], 'fdf2c9')
        page([(0, 27), (3, 15), (6, 21)], '70c8ff')
    d.polygon([(18, 37), (23, 32), (29, 37), (24, 42)], '#ffdc7a', '#673931')
    d.polygon([(21, 37), (24, 34), (26, 37), (24, 40)], '#2b99ea', '#36457c')
    d.point((24, 36), '#eaffff')
    star(im, 24, 10, 10, 'fdab41 fff8a7 fff9e1', 4)
    for i,j in [(10, 6), (37, 8), (32, 3), (14, 13), (19, 4), (31, 14)]:
        spark(d, i, j, int(i in [10, 37]), '#ffdc80')
    im.save(OUT/'book.png')


BIOMES = {
    'Corruption': '100c28 28114d 60329c 9e56d9 e095ff',
    'Hallow': '191638 323261 705094 c888bb ffe1b9',
    'Crimson': '1c0b22 4d0f30 982340 ed4855 ffb38b',
    'Jungle': '071923 0a343b 096653 35aa6b d2ef7a',
    'Blizzard': '0d1938 213665 34669c 83c4dd ddfaff',
    'Sandstorm': '271328 622c3e a75538 e39845 ffdf84',
    'Underworld': '190f22 48102b a52225 fd5118 ffd453',
    'Ocean': '0a1434 112d5d 116895 3ec6d4 ffe1b3',
    'Dungeon': '091122 1a2541 215168 278a92 9effd5',
    'Sky': '1a2153 32488c 537bc4 93d6fa fff7dd',
}


def biome(name, colors):
    h = 66
    y, x = np.mgrid[:h, :W]
    c = ['#'+s for s in colors.split()]
    cloud = noise(W, h, 25, 8)
    field = 1-np.hypot((x-96)*.008, (y-43)*.017)+cloud*.23
    sky = palette(colors, np.round(field*16)/16)
    if name == 'Hallow':
        arc = np.hypot(x-33, y-104)
        for k, hue in enumerate(['fc6699', 'ffbb73', '8cfca7', '51d7ee', 'af71ff']):
            sky += glow(arc-84+k*2, y, 1.6, 66, hue)*.47
    if name == 'Blizzard':
        sky += glow(x-92, y-10-9*np.sin(x/28)+2*cloud, 74, 8, '186158')
    im = paint(sky)
    d = ImageDraw.Draw(im)
    dust(im, 74, '7589ad bddbe8 feefa8', 55)
    if name in ('Crimson', 'Sandstorm', 'Ocean'):
        sun = (137, 21) if name=='Crimson' else (47, 27)
        d.ellipse((sun[0]-11, sun[1]-11, sun[0]+11, sun[1]+11), c[4])
        for i in range(16):
            u, v = sun[0]+R.randint(-30, 18), sun[1]+R.randint(-6, 16)
            d.line((u, v, u+R.randint(6, 25), v), c[3])
    for i in (2, 1):
        ridge(im, 52-4*i, 20, c[i], 3, True)

    if name in ('Corruption', 'Crimson', 'Underworld'):
        # Clusters of crystal shards, hooked thorns and broken basalt.
        for i in range(125):
            u = R.randrange(W)
            if abs(u-96)<26:
                continue
            v = R.randint(38, 65)
            s = 1 if u<96 else -1
            a = R.randint(2, 7)
            b = R.randint(6, 27)
            if name=='Crimson':
                curve = [(u+s*int((j*.15+sin(j/7)*5)), v-j) for j in range(b)]
                d.line(curve, c[0], R.randint(1, 3))
                for t, z in curve[::7]:
                    d.polygon([(t, z), (t+3*s, z-4), (t, z-3)], c[0])
            else:
                tip = (u+R.randint(-2, 11)*s, v-b)
                d.polygon([(u-a, v+4), (u-a, v-4), tip, (u+a, v-3), (u+a, v+4)], c[0])
                d.polygon([tip, (u, v-4), (u+a*s, v-3)], c[1])
                d.line((tip, (u+a*s, v-3)), R.choice(c[1:4]))
        if name=='Underworld':
            lava = palette(colors, .81+cloud*.33+noise(W, h, 8, 1)*.36)
            im.paste(paint(lava), mask=Image.fromarray(y>51+cloud*5))
            for u in [34, 38, 142, 159, 161]:
                d.line((u, 3, u, 53), c[3], 2)
                d.line((u+1, 19, u+1, 53), c[4])
            for i in range(W):
                d.line((i, 0, i, int(8+5*sin(i*.4)+3*cos(i/8)+R.randint(-2, 2))), c[0])
    elif name in ('Jungle', 'Hallow'):
        if name=='Hallow':
            castle(d, 51, 55, c[2], c[1], c[3], c[4])
        else:
            for u in [41, 62, 131, 150]:
                v = R.randint(11, 27)
                d.rectangle((u, v, u+6, h), c[1])
                d.rectangle((u-2, v, u+8, v+3), c[2])
                for z in range(v, 58, 8):
                    d.line((u+1, z, u+6, z), c[0])
            for u in [52, 55, 142]:
                d.line((u, 33, u-2, 62), '#69eecd', 2)
        for u in [7, 16, 31, 152, 167, 183, 192]:
            v = R.randint(8, 34)
            d.line((u, v, u+R.randint(-6, 6), h), c[0], 4)
            for j in range(64):
                i, z = u+R.randint(-16, 16), v+R.randint(-7, 7)
                shade = R.choice([0, 1, 1, 2]) if z>v else R.choice([1, 2, 2, 3])
                d.ellipse((i-4, z-2, i+4, z+3), c[shade])
                d.line((i-1, z-3, i+2, z-3), c[shade+1])
        if name=='Jungle':
            for u in range(0, W, 3):
                height = R.randint(1, 14) if 55<u<140 else R.randint(4, 38)
                d.line((u, 0, u, height), c[0])
                for j in range(0, height, 4):
                    d.line((u, j, u+R.choice([2,-2]), j+2), c[1], 2)
            d.arc((31,-36,110,14), 0, 180, c[0], 2)
    elif name=='Blizzard':
        for u, v in [(22, 14), (152, 8), (50, 23)]:
            d.polygon([(u-31, 51), (u, v), (u+34, 51)], c[1])
            d.polygon([(u-8, v+10), (u, v), (u+11, v+10), (u+2, v+6), (u, v+10), (u-4, v+7)], c[4])
        for u in range(0, W, 3):
            pine(d, u, R.randint(47, 62), R.randint(6, 24), c[0])
        for _ in range(90):
            u, v = R.randrange(W), R.randrange(h)
            d.line((u, v, u+2, v-1), c[4])
    elif name=='Sandstorm':
        for u,v in [(153, 11), (26, 22), (123, 26)]:
            d.polygon([(u-37, 52), (u, v), (u+42, 52)], c[1])
            d.polygon([(u-37, 52), (u, v), (u-8, 52)], c[2])
        for j in range(5):
            d.polygon([(u, int(43+j*5+6*sin(u*.052+j))) for u in range(W)]+[(W, h), (0, h)], c[2-j%2])
    elif name=='Ocean':
        ocean = palette(colors, .52+(47-y)*.014+noise(W, h, 12, 1)*.45+np.exp(-((x-47)/14)**2)*.45)
        im.paste(paint(ocean), mask=Image.fromarray(y>36))
        for i in range(6):
            u, v = R.randint(123,165), R.randint(12,29)
            d.line((u-3,v-1,u,v+1,u+3,v-1), c[1])
    elif name=='Dungeon':
        for u in range(-11, W, 43):
            for r in range(23, 16, -1):
                d.arc((u-r, 29-r, u+r, 29+r), 180, 360, c[1 if r%3 else 0])
            for j in range(28, 60, 6):
                d.rectangle((u+17,j,u+25,j+5), c[1], c[0])
            d.rectangle((u+14,25,u+28,28), c[1],c[0])
            d.polygon([(u+18,33), (u+21,23), (u+24,33), (u+21,36)], c[4])
        d.rectangle((0, 0, W, 6), c[0])
    elif name=='Sky':
        for u, v, w in [(47,30,23),(138,19,13),(159,38,24)]:
            for j in range(8):
                pine(d, u+R.randint(-w+5,w-5), v, R.randint(7,16), c[1])
            for a in range(-w, w):
                b = int(v+(.7*R.random()+.25)*(w-abs(a)))
                d.line((u+a, v, u+a, b), c[0])
                d.point((u+a, v-1), c[4])
            d.line((u-6, v, u-6, v+27), c[3], 2)
        for _ in range(86):
            u, v = R.randrange(W), R.randint(40, 70)
            d.ellipse((u-14, v-5, u+14, v+7), R.choice(c[2:4]))
    ridge(im, 67, 12, c[0], 5, True)
    dust(im, 52, ' '.join(colors.split()[3:]), h)
    return bloom(im,.34)


def sigils():
    for name, colors in [('prismatic','5e52b6 a089ff eaa3ff 81c5ff 8affea fff1ba'),
                         ('ordinary','374774 6c82ac a7b5d3 9baeca cbdaef ecf9ff')]:
        im = Image.new('RGBA',(24,24))
        d = ImageDraw.Draw(im)
        p = ['#'+c for c in colors.split()]
        a,b,c,e,f,g = (2,9),(7,4),(16,4),(21,9),(12,21),(12,10)
        for n, path in enumerate([(a,g,f),(a,b,g),(b,c,g),(g,e,f),(c,e,g),(a,b,c)]):
            d.polygon(path,p[n])
        d.line((a,g,e),p[5]); d.line((g,(12,17)),p[2]); spark(d,17,5,2,'#fffff1')
        im.save(OUT/(name+'.png'))
    im = Image.new('RGBA',(24,24))
    d = ImageDraw.Draw(im)
    for x,y in [(5,8),(18,7),(11,2)]:
        for dy in [4,7,10]:
            w = dy//2
            d.polygon([(x, y+dy-5), (x-w,y+dy+3), (x+w,y+dy+3)], '#39a299')
            d.polygon([(x, y+dy-5), (x-w,y+dy+3), (x,y+dy+2)], '#81f4c0')
        d.line((x,y+13,x,y+15),'#dda578')
    im.save(OUT/'environment.png')


def main():
    OUT.mkdir(exist_ok=True)
    landscape()
    book()
    sigils()
    for n, (name, colors) in enumerate(BIOMES.items()):
        R.seed(500+n)
        biome(name, colors).save(OUT/(name+'.png'))
    y, x = np.mgrid[:H, :W]
    for n, fn in enumerate([king, fixed_star, eclipse, twins]):
        R.seed(70+n)
        fn(x-96, y-40).save(OUT/(fn.__name__+'.png'))


if __name__ == '__main__':
    main()
