"""万仞的直通色图集。仅含剑、光学截面与碎晶，不含任何演出帧。"""
from io import BytesIO
from math import exp, sin, pi
from pathlib import Path

from PIL import Image
from resvg_py import svg_to_bytes

root = Path(__file__).resolve().parent
atlas = Image.new('RGBA', (1024, 1024))


def svg(text):
    return Image.open(BytesIO(svg_to_bytes(svg_string=text, zoom=4, skip_system_fonts=True))).convert('RGBA')


def tile(x, y, w, h, color):
    # 像素中心对称采样。保留实体剑的遮挡，光学元件交给顶点色选择叠色与覆盖度。
    def rgba(u, v):
        return tuple(round(max(0, min(1, c))*255) for c in color(u, v))
    image = Image.new('RGBA', (w, h))
    image.putdata([rgba((i+.5)/w, (2*j+1)/h-1) for j in range(h) for i in range(w)])
    atlas.paste(image, (x, y))


def spectrum(t):
    # 同一片白光拆成冷暖两侧。沿纵向错开放紫、浅金、冰青，避免大面积品红。
    stops = ((.28,.53,1),(.49,.86,1),(.18,1,.95),(.84,1,.93),
             (1,.79,.51),(1,.48,.72),(.68,.56,1),(.28,.53,1))
    x = (t % 1)*(len(stops)-1)
    i = int(x)
    return tuple(a+(b-a)*(x-i) for a, b in zip(stops[i], stops[i+1]))


def prism(u, v):
    # 白芯透明薄膜：斜切高光与两侧色散。避免把每一剑染成整条彩虹。
    d = abs(v)
    b = .5+.5*sin(22*u+2.3*v+1.5*sin(9*u))
    f = .5+.5*sin(47*u-3*v+sin(17*u+5*v))
    a = (.08+.27*b*b+.55*f**9+.52*d**4)*min(1, (1-d)*16)*sin(pi*u)**.8
    return *spectrum(.91*u+.145*v+.092*b), a


def nacre(u, v):
    # 刃间的珠母层。斜向色散穿过起伏的白色丝光，外沿收暗，给两片白锋留出明度差。
    wave = sin(31*u+1.3*sin(17*u))
    hue = 6.3*u+.14*v+.11*wave+.045*sin(65*u-3*v)
    silk = exp(-46*(v-.38*wave)**2)
    facet = (.5+.5*sin(83*u-5*v+2*wave))**6
    white = .15+.48*silk+.32*facet
    light = .84-.28*v*v+.16*silk
    rgb = spectrum(hue)
    peak = max(rgb)
    return *(light*(white+(1-white)*(c/peak)**1.55) for c in rgb), min(1, (1-abs(v))*8)


blade = svg((root/'Blade.svg').read_text(encoding='utf8'))
for i, w in enumerate((512, 192, 112, 76)):
    atlas.paste(blade.resize((w, w//4), Image.Resampling.LANCZOS),
                [(0, 0), (0, 136), (200, 136), (320, 136)][i])
tile(0, 200, 512, 80, prism)
tile(0, 288, 512, 48, lambda u, v: (1, 1, 1, sin(pi*u)**1.25*exp(-8*v*v)))
tile(0, 344, 512, 64, lambda u, v: (*spectrum(.72*u-.13*v), sin(pi*u)**1.1*exp(-6*v*v)))
tile(0, 416, 512, 88, lambda u, v: (*spectrum(.08+.34*v+.17*sin(6*u)),
                                    sin(pi*u)**.6*(.24*exp(-4*v*v)+.63*exp(-70*(v-.36*sin(7*u))**2))))
tile(520, 0, 256, 256, lambda u, v: (1, 1, 1, exp(-6.7*((2*u-1)**2+v*v))))
tile(784, 0, 224, 224, lambda u, v: (1, 1, 1, max(0, 1-abs(2*u-1)**.53-abs(v)**.53)**1.4))
tile(520, 264, 32, 128, lambda u, v: (1, 1, 1, exp(-6*v*v)))
tile(560, 264, 32, 128, lambda u, v: (*spectrum(.41+.49*v), exp(-1.3*v*v)*(1-v*v)))
tile(600, 264, 32, 128, lambda u, v: (1, 1, 1, max(0, 1-abs(v)*1.08)))
tile(520, 400, 504, 104, nacre)
face = svg((root/'Sweep.svg').read_text(encoding='utf8')).resize((1024,512),Image.Resampling.LANCZOS)
for y in (0,168,336):
    alpha = face.crop((0,y,1024,y+160)).getchannel('A')
    assert alpha.getextrema() == (0,255) and alpha.getbbox()[3] < 160
atlas.paste(face,(0,512))
# 比对各处真实覆盖宽度；刀尾不能靠降低整段透明度伪装成尖端。
wash = face.getchannel('A')
widths = [sum(wash.getpixel((x,y)) > 36 for y in range(160)) for x in (10,90,275,540,760,940)]
assert widths[0] <= 2 and widths[-1] >= 100 and all(a < b for a,b in zip(widths,widths[1:])), widths
chip = svg('''<svg xmlns="http://www.w3.org/2000/svg" width="128" height="80">
  <path fill="#f6ffff" d="M4 43 86 9 124 37 60 71Z"/><path fill="#84b7ff" d="M4 43 70 34 60 71Z"/>
  <path fill="#ffdeed" d="M70 34 124 37 60 71Z"/><path fill="#b8fdff" d="M70 34 86 9 124 37Z"/>
</svg>''')
atlas.paste(chip.resize((64, 40), Image.Resampling.LANCZOS), (640, 264))
atlas.save(root/'Glass.png')
