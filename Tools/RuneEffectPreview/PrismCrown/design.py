"""虹冕 · 静态像素设定稿。运行：python design.py（Pillow，Noto Sans SC）。

画面简报：六瓣水晶拱成一顶悬空的冠；倒三角主棱镜、金托、脚底薄镜是识别点。
悬停外接框控制在 96 × 76 格内，一格对应游戏 2 × 2 像素。光从左上方来，
深靛单格轮廓，玻璃按青白、蓝紫、玫红分面，金色集中在镶托。人物仅作比例尺。
所有姿态共用同一组部件。图中光路是分镜示意，不是游戏或 FNA 渲染截图。
"""
from functools import lru_cache
from math import cos, sin, pi, radians, tau
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps


OUT = Path(__file__).resolve().parent / 'Reference'
NN = Image.Resampling.NEAREST
PAPER, INK, TEXT, RULE, NIGHT = '#f1f0eb', '#29273e', '#6d6a79', '#d2cfcd', '#222238'
EDGE, INDIGO, BLUE, CYAN, ICE = '#262344', '#473585', '#4471d6', '#39c5ef', '#95f7ff'
MILK, MIST, LILAC, VIOLET = '#ffffff', '#d9e5ff', '#ac91fa', '#7650de'
PINK, BLUSH, BRONZE, GOLD, CREAM = '#ed65ae', '#ffb6cd', '#aa5a40', '#ffb853', '#fff2ad'
SLATE, GREY, SILVER, SHADE = '#4b486a', '#777796', '#b2b5c9', '#353150'
SPECTRUM = [PINK, '#ffad6b', '#ffe68d', '#62f5d2', '#54dfff', '#ad8aff']


def point(x, y, angle, r):
    return round(x + cos(angle)*r), round(y + sin(angle)*r)


def empty(w, h):
    return Image.new('RGBA', (w, h))


def put(bg, piece, x, y, zoom=1):
    if zoom != 1:
        piece = piece.resize((piece.width*zoom, piece.height*zoom), NN)
    bg.paste(piece, (round(x-piece.width/2), round(y-piece.height/2)), piece)


def dot(d, x, y, color, size=1):
    d.rectangle((x, y, x+size-1, y+size-1), color)


def glint(d, x, y, col, radius=1):
    d.line([(x-radius, y), (x+radius, y)], col)
    d.line([(x, y-radius), (x, y+radius)], col)


def facet(d, points, color, border=None):
    d.polygon(points, color)
    if border:
        d.line([*points, points[0]], border)


def petal(angle=0, face='front'):
    """镜瓣以金托末端为原点，角度 0 时竖直朝上；轮廓和切面共用顶点。"""
    pic = empty(61, 61)
    d = ImageDraw.Draw(pic)
    a = radians(angle)

    def xy(x, y):
        return (30+round(x*cos(a)+y*sin(a)), 30+round(x*sin(a)-y*cos(a)))

    def shape(col, *pts, outline=None):
        facet(d, [xy(*v) for v in pts], col, outline)

    def line(col, *pts):
        d.line([xy(*v) for v in pts], col)

    if face == 'edge':
        shape(INDIGO, (0, 25), (2, 11), (2, 4), (0, 0), (-2, 5), (-2, 11), outline=EDGE)
        shape(LILAC, (0, 21), (1, 11), (1, 6), (-1, 9))
        line(ICE, (0, 19), (-1, 11), (-1, 8))
        shape(GOLD, (-2, 10), (2, 6), (0, 1), (-2, 5), outline=EDGE)
        line(CREAM, (-1, 7), (0, 5))
        return pic

    tip, left, right, joint = (0, 25), (-6, 10), (6, 10), (0, 3)
    shape(INDIGO, tip, left, joint, right, outline=EDGE)
    if face == 'back':
        shape(VIOLET, (0, 22), (-5, 10), (0, 5), (5, 10))
        shape(LILAC, (0, 22), (-5, 10), (0, 12))
        shape(MIST, (0, 22), (-3, 12), (0, 15))
        shape(INDIGO, (0, 12), (5, 10), (0, 5), (-4, 9))
        line(PINK, (0, 20), (3, 11), (1, 8))
        line(EDGE, (0, 13), (0, 6))
    else:
        shape(CYAN, (0, 23), (-5, 10), (0, 5), (5, 10))
        shape(ICE, (0, 23), (-5, 10), (-2, 12), (0, 18))
        shape(MILK, (0, 23), (-2, 12), (-1, 9), (0, 12))
        shape(BLUE, (0, 19), (5, 10), (2, 10))
        shape(VIOLET, (0, 5), (5, 10), (1, 10), (-3, 7))
        shape(LILAC, (-5, 10), (0, 5), (0, 9))
        shape(MIST, (-5, 10), (-1, 12), (0, 9), (-2, 8))
        line(PINK, (4, 10), (1, 7))
        line(BLUSH, (3, 10), (2, 9))
        line(MILK, (-4, 10), (-2, 11), (-1, 14))
    line(EDGE, left, tip, right)
    # 两爿托爪，中间是可从正反面辨认的深紫菱扣。
    for k in (-1, 1):
        shape(BRONZE, (0, 0), (5*k, 4), (7*k, 10), (3*k, 6), (0, 5), outline=EDGE)
        line(GOLD, (k, 2), (4*k, 5), (5*k, 7))
        line(CREAM, (k, 4), (3*k, 5))
    shape(GOLD, (0, 0), (-3, 4), (0, 8), (3, 4), outline=EDGE)
    shape(INDIGO, (0, 2), (-1, 4), (0, 6), (1, 4))
    line(MILK if face=='front' else PINK, (0, 4), (0, 5))
    return pic


def source():
    pic = empty(21, 19)
    d = ImageDraw.Draw(pic)
    facet(d, [(0, 2), (20, 2), (20, 5), (10, 18), (0, 5)], EDGE)
    facet(d, [(1, 3), (19, 3), (10, 16)], INDIGO)
    facet(d, [(1, 3), (18, 3), (14, 6), (5, 6)], LILAC)
    facet(d, [(2, 3), (15, 3), (10, 5), (4, 5)], MILK)
    facet(d, [(1, 4), (6, 6), (10, 15)], CYAN)
    facet(d, [(3, 5), (6, 6), (8, 11)], ICE)
    facet(d, [(18, 4), (14, 6), (10, 15)], PINK)
    d.line([(18, 4), (14, 6), (12, 10)], BLUSH)
    facet(d, [(6, 6), (14, 6), (10, 13)], INDIGO)
    d.line([(9, 13), (10, 15), (11, 13)], LILAC)
    for x, sign in ((0, 1), (20, -1)):
        facet(d, [(x, 1), (x+sign*6, 1), (x+sign*2, 5), (x, 7)], GOLD, EDGE)
        d.line([(x+sign, 3), (x+sign, 2), (x+3*sign, 2)], CREAM)
    facet(d, [(10, 0), (12, 3), (10, 5), (8, 3)], GOLD, EDGE)
    dot(d, 10, 2, CREAM)
    facet(d, [(10, 5), (11, 7), (13, 8), (11, 9), (10, 11), (9, 9), (7, 8), (9, 7)], MILK)
    return pic


def wizard(flying=False):
    """原创小人，落脚点 (17, 28)，只标示装配比例。"""
    pic = empty(33, 31)
    d = ImageDraw.Draw(pic)
    if flying:
        facet(d, [(15, 13), (10, 12), (7, 13), (1, 11), (4, 15), (9, 15), (12, 18), (0, 19), (7, 22), (15, 21)], SLATE, EDGE)
        d.line([(2, 12), (6, 14), (10, 13), (15, 14)], SILVER)
        d.line([(5, 20), (12, 19), (15, 17)], GREY)
    else:
        facet(d, [(15, 12), (11, 14), (10, 17), (6, 19), (9, 20), (12, 18)], GREY, EDGE)
    for x, y in ((13, 28), (19, 27)):
        d.rectangle((x, 22, x+3, y), EDGE)
        d.rectangle((x+1, 23, x+2, y-2), GREY)
        d.line([(x+1, y-1), (x+3, y-1)], SLATE)
    facet(d, [(13, 12), (21, 12), (21, 18), (25, 23), (19, 24), (17, 22), (12, 24), (7, 23), (12, 18)], SLATE, EDGE)
    facet(d, [(14, 13), (17, 16), (13, 22), (9, 22)], GREY)
    d.line([(11, 22), (15, 21), (16, 19)], SILVER)
    facet(d, [(18, 14), (20, 14), (20, 19), (23, 22), (20, 21), (18, 22)], SILVER)
    d.line([(16, 17), (20, 17)], SHADE)
    dot(d, 18, 17, GOLD)
    facet(d, [(21, 13), (24, 15), (26, 12), (28, 13), (25, 17), (21, 17)], GREY, EDGE)
    d.line([(26, 13), (27, 12)], SILVER)
    facet(d, [(12, 7), (22, 7), (22, 11), (19, 14), (12, 13)], EDGE)
    d.line([(20, 10), (20, 11)], CREAM)
    facet(d, [(11, 8), (17, 8), (16, 11), (14, 12), (14, 15), (11, 14), (9, 15), (12, 11)], GREY, SHADE)
    d.line([(14, 9), (14, 11), (12, 12)], SILVER)
    d.line([(16, 13), (18, 14), (20, 13)], GOLD)
    facet(d, [(6, 8), (12, 5), (15, 1), (20, 0), (19, 2), (22, 6), (26, 7), (26, 8), (13, 9)], SLATE, EDGE)
    facet(d, [(12, 6), (16, 2), (18, 2), (16, 5), (20, 6)], GREY)
    d.line([(10, 7), (17, 6), (23, 7)], SILVER)
    dot(d, 19, 5, CREAM, 2)
    return pic


def circle(d, x, y, rx, ry, start, stop, col, tilt=0):
    d.line([(round(x+rx*cos(t/180*pi)), round(y+ry*sin(t/180*pi)+rx*tilt*cos(t/180*pi)))
            for t in range(start, stop+1, 2)], col)


def seat(pic, x, y, flying, front):
    d = ImageDraw.Draw(pic)
    slope = .19 if flying else 0
    def p(u, v):
        return (x+u, round(y+v+slope*u))
    if not front:
        for dx, length, col, hi in [(-20, 8, VIOLET, LILAC), (-14, 11, BLUE, CYAN), (-8, 9, CYAN, ICE),
                                    (0, 13, CYAN, ICE), (8, 9, GOLD, CREAM), (14, 11, PINK, BLUSH), (20, 8, VIOLET, LILAC)]:
            if flying:
                end = x-47-length*2+dx//2, y+9+dx//4
                facet(d, [p(dx-4, -1), p(dx+2, 2), end], col)
                d.line([p(dx-1, 2), end], hi)
            else:
                facet(d, [p(dx-3, 0), p(dx+3, 0), p(dx, length)], hi)
                d.line([p(dx-1, 0), p(dx, length-2)], col)
        circle(d, x, y, 25, 5, 180, 360, INDIGO, slope)
        circle(d, x, y, 22, 3, 180, 360, CYAN, slope)
        circle(d, x, y, 18, 2, 0, 360, LILAC, slope)
        return
    for w, h, shift, color in [(25, 5, 1, EDGE), (25, 5, 0, GOLD), (24, 4, 0, CREAM), (21, 3, 0, VIOLET), (19, 2, 0, ICE)]:
        circle(d, x, y+shift, w, h, 0, 180, color, slope)
    for u, v in [(-25, 0), (-15, 4), (0, 5), (15, 4), (25, 0)]:
        a, b = p(u, v)
        facet(d, [(a-3, b), (a, b-2), (a+3, b), (a, b+3)], GOLD, EDGE)
        d.line([(a-1, b), (a, b-1)], CREAM)
        dot(d, a, b+1, VIOLET)


def crown(pose='hover', actor=True, glass=True):
    pic = empty(197, 133)
    d = ImageDraw.Draw(pic)
    x, y = 98, 71
    flying = pose == 'glide'
    if pose != 'idle':
        seat(pic, x, y+15, flying, False)
    if pose == 'hover':
        for radius, color, end in [(22, INDIGO, 11), (23, GOLD, 10), (25, INDIGO, 1)]:
            circle(d, x, y, radius, radius, 180-end, 360+end, color)
        for side in (-1, 1):
            for angle in (-46, -8):
                px, py = point(x, y, radians(angle if side==1 else 180-angle), 24)
                facet(d, [(px, py-3), (px+2, py), (px, py+3), (px-2, py)], GOLD, EDGE)
                dot(d, px, py, CREAM)
            for deg in (33, 65, 98):
                px, py = point(x, y, radians(deg*side-90), 22)
                piece = petal(deg)
                put(pic, piece if side>0 else ImageOps.mirror(piece), px+.5, py+.5)
        put(pic, source(), x+.5, y-28.5)
    elif pose == 'idle':
        for side in (-1, 1):
            for dx, dy, angle in [(8, -6, 144), (10, -10, 159), (14, -12, 176)]:
                piece = petal(angle, 'edge' if angle==180 else 'back')
                put(pic, piece if side>0 else ImageOps.mirror(piece), x+side*dx+.5, y+dy+.5)
        put(pic, source(), x+.5, y-27.5)
    elif flying:
        for i in range(6):
            xx, yy = x-17+i*2, y+6-i*4
            put(pic, petal(-94+9*i, 'edge' if i%2==0 else 'front'), xx+.5, yy+.5)
        put(pic, source(), x-1.5, y-27.5)
    elif pose == 'cast':
        put(pic, source(), x+.5, y-27.5)
        if glass:
            for i in range(6):
                d.line([(x+5, y-28), (x+50, y-28+(i-2)*3)], SPECTRUM[i])
            put(pic, lens(43), x+50.5, y-27.5)
    if actor:
        put(pic, wizard(flying), x-.5, y-.5 if pose=='idle' else y-1.5)
    if pose != 'idle':
        seat(pic, x, y+15, flying, True)
    return pic


def lens(tilt=0):
    """六枚镜瓣围绕中央通光孔，正视、斜视、侧视共用同一组构件。"""
    a = empty(81, 81)
    d = ImageDraw.Draw(a)
    for r, co in [(29, EDGE), (28, GOLD), (25, LILAC), (13, EDGE), (12, GOLD), (11, CREAM), (9, CYAN), (8, ICE)]:
        circle(d, 40, 40, r, r, 0, 360, co)
    for k in range(6):
        u, v = point(40, 40, -pi/2 + k*tau/6, 12)
        put(a, petal(k*60), u+.5, v+.5)
    if not tilt:
        return a
    side = empty(81, 81)
    slim = a.resize((tilt, 81), NN)
    dark = Image.new('RGBA', slim.size, INDIGO)
    dark.putalpha(slim.getchannel('A'))
    for dx in (4, 3, 2, 1):
        put(side, dark, 40.5-dx, 40.5)
    put(side, slim, 40.5, 40.5)
    return side


@lru_cache(maxsize=None)
def font(size, weight):
    f = ImageFont.truetype('NotoSansSC-VF.ttf', size)
    f.set_variation_by_axes([weight])
    return f


def label(d, x, y, text, size=26, weight=480, color=INK, anchor='lm'):
    d.text((x, y), text, color, font(size, weight), anchor)


def leader(d, text, x, y, points, right=False):
    label(d, x, y, text, 26, 510, INK, 'rm' if right else 'lm')
    d.line(points, TEXT, 2)
    u, v = points[-1]
    d.ellipse((u-4, v-4, u+4, v+4), TEXT, outline=PAPER, width=1)


def trimmed(img):
    return img.crop(img.getbbox())


def target():
    a = empty(29, 29)
    d = ImageDraw.Draw(a)
    for r, col in [(14, '#100f27'), (12, '#74374a'), (11, '#ed7942'), (9, '#ffb958'), (7, '#ffeab0'), (5, '#5b2546')]:
        facet(d, [(14-r, 14), (14-r+4, 14-r+3), (14, 14-r), (14+r-4, 14-r+3),
                  (14+r, 14), (14+r-4, 14+r-3), (14, 14+r), (14-r+4, 14+r-3)], col)
    facet(d, [(8, 14), (14, 10), (20, 14), (14, 18)], '#461e39')
    d.line([(14, 12), (14, 16)], CREAM)
    dot(d, 13, 13, MILK, 2)
    return a


def curve(p0, p1, p2, p3):
    result = []
    for j in range(101):
        t = j/100
        s = 1-t
        result.append(tuple(round(a*s**3+3*b*t*s**2+3*c*t**2*s+e*t**3) for a,b,c,e in zip(p0,p1,p2,p3)))
    return result


def ribbon(d, points, col, thickness):
    d.line(points, col, thickness+2, joint='curve')
    d.line(points, MILK, thickness, joint='curve')


def angle_lens(pic, x, y, mode, scale):
    """投影后的镜瓣以整像素排列。聚焦时靠拢，分光时张开，追踪时逐对偏转。"""
    part = empty(81, 91)
    d = ImageDraw.Draw(part)
    cx, cy = 40, 45
    rx = [8, 12, 14][mode]
    ry = [24, 30, 30][mode]
    for delta, col in [(-3, INDIGO),(-2, VIOLET),(-1, GOLD),(0, CREAM)]:
        circle(d, cx+delta, cy, rx, ry, 0, 360, col)
    for i in (2, 9):
        circle(d, cx, cy, rx-3, ry-i, 0, 360, CYAN if i==2 else LILAC)
    # Side projection of the front and back pairs; the clear aperture remains visible.
    for side in (-1, 1):
        for j in (-1, 1):
            x0, y0 = cx+j*(rx-4), cy+side*(ry-10)
            dx, dy = j*(5+mode), side*(1+mode*2)
            facet(d, [(x0-dx,y0-dy),(x0+dx,y0-5),(x0+dx*2,y0+dy),(x0+dx,y0+6)], INDIGO, EDGE)
            facet(d, [(x0,y0),(x0+dx,y0-4),(x0+dx*2-j,y0+dy)], CYAN)
            d.line([(x0+dx, y0-3), (x0+dx*2-j, y0+dy)], ICE)
            facet(d, [(x0, y0-4), (x0+3,y0), (x0,y0+4), (x0-3,y0)], GOLD, EDGE)
            dot(d, x0, y0, CREAM)
        gem = petal(mode*10 if side==-1 else 180-mode*10)
        put(part, gem, cx+.5, cy+side*(ry-13)+.5)
    put(pic, part, x, y, scale)


def diagram(mode):
    scene = Image.new('RGB', (684, 278), NIGHT)
    d = ImageDraw.Draw(scene)
    x, y = 77, 134
    aperture = 258
    # The incident ray is always the same six-colour fan.
    put(scene, crown('cast', glass=False), x, y+46, 2)
    for i, hue in enumerate(SPECTRUM):
        h = i-2.5
        d.line([(x+12, y+h*1.6), (aperture, y+round(h*7.4))], hue, 3)
    angle_lens(scene, aperture, y, mode, 2)
    if mode == 0:
        for t, color in [(28, VIOLET), (24, PINK), (19, BLUSH), (15, MILK)]:
            facet(d, [(aperture, y), (aperture+18, y-t+4), (aperture+44, y-t),
                      (658, y-t), (658, y+t), (aperture+44, y+t), (aperture+18, y+t-4)], color)
        facet(d, [(aperture, y), (aperture+27, y+17), (658, y+17), (658, y+24), (aperture+39, y+24)], CYAN)
        d.line([(aperture+49,y+15),(658,y+15)], ICE, 4)
        d.line([(aperture+30,y-20),(380,y-20),(434,y-18)], CREAM, 3)
        for i, color in enumerate([ICE, MILK]):
            circle(d, aperture+45+i*4, y, 11, 43, -90, 90, color)
        for j, color in enumerate([PINK,ICE,CREAM, LILAC]):
            glint(d, aperture+38+29*j, y+(-1)**j*(39-j*3), color, 5-j//2)
        put(scene, target(), 564, y, 2)
    elif mode == 1:
        for i, hue in enumerate(SPECTRUM):
            t = i-2.5
            ribbon(d, [(aperture, y+round(t*7.4)), (652, y+round(t*41))], hue, 4)
        for i, tx in [(0,570), (2,483), (5,602)]:
            span = 7.4 + (tx-aperture)/(652-aperture)*(41-7.4)
            put(scene, target(), tx, y+round((i-2.5)*span), 2)
    else:
        # The rays overshoot the aim line, then bend *towards* the moving targets.
        targets = [(598, 81), (554, 196)]
        rays = [(0,-145,-80), (0,-118,15), (0,-89,-60), (1,-80,96), (0,-43,73), (0,-16,-12),
                (1,16,16), (0,43,-69), (1,67,-52), (1,91,22), (1,117,50), (1,146,76)]
        for i, (end, bend, turn) in enumerate(rays):
            t = i-5.5
            to = targets[end]
            pts = curve((aperture,y+round(t*3.3)), (343,y+bend),
                        (to[0]-116, to[1]+turn), to)
            hue = SPECTRUM[(i*5+4)%6]
            ribbon(d, pts, hue, 2 if i%3 else 3)
            glint(d, *pts[35+(i*9)%45], MILK, 4)
        for pos in targets:
            put(scene, target(), *pos, 2)
    glint(d, aperture, y, MILK, 12)
    return scene


def header(d, subtitle):
    label(d, 70, 78, '虹冕', 78, 850)
    label(d, 258, 94, subtitle, 35, 470, TEXT)
    for i, (hue, name) in enumerate([(MILK,'霜白'),(ICE,'冰青'),(CYAN,'湖蓝'),(VIOLET,'晶紫'),(PINK,'绯光'),(GOLD,'鎏金')]):
        x = 1062+176*i
        d.rectangle((x,61,x+48,109), hue)
        label(d, x+65, 85, name, 25)
    d.line((72,154,2088,154), RULE, 2)


def sheet():
    page = Image.new('RGB', (2160, 1440), PAPER)
    d = ImageDraw.Draw(page)
    header(d, '法师棱镜设定')
    hover = trimmed(crown())
    put(page, hover, 647, 447, 7)
    leader(d, '主棱镜', 115, 201, [(115,226), (356,226), (405,184), (555,184), (609,256)])
    leader(d, '金托', 126, 429, [(126,456), (329,456), (454,432)])
    leader(d, '镜瓣', 1190, 253, [(1190,280), (1064,280), (899,383)], True)
    leader(d, '悬浮底镜', 1190, 603, [(1190,630), (984,630), (818,596)], True)
    for i, (pose, note, scale) in enumerate([('idle','落地收拢',4), ('glide','倾镜横飞',4), ('cast','六瓣合镜',3)]):
        u = [209, 587, 1049][i]
        put(page, trimmed(crown(pose)), u, 833, scale)
        label(d, u, 994, note, 28, 510, INK, 'mm')

    x = 1330
    label(d, x, 220, '镜瓣翻面', 36, 760)
    label(d, x, 280, '六枚镜瓣在身后排成冠，施法时飞到前方拼成透镜。', 25, 460, TEXT)
    for i, (face, name) in enumerate([('front', '正面'),('edge', '侧面'),('back', '背面')]):
        u = x+61+i*157
        put(page, trimmed(petal(0,face)), u, 416, 7)
        label(d, u, 558, name, 24, 470, TEXT, 'mm')
    d.line([(x+483,413),(x+554,413)], TEXT, 3)
    d.line([(x+539,401),(x+554,413),(x+539,425)], TEXT, 3)
    put(page, trimmed(lens()), 1986, 412, 3)
    label(d, 1986, 558, '合镜', 24, 470, TEXT,'mm')
    d.line((x,610,2088,610), RULE, 2)
    put(page, source(), x+90, 722, 8)
    label(d, x+233, 669, '主棱镜', 32, 750)
    label(d, x+233, 729, '六色光从头顶射出，穿镜后改变轨迹。', 25, 470, TEXT)
    label(d, x+233, 770, '底镜始终留在脚下，施法时仍可飞行。', 25, 470, TEXT)
    d.line((x,832,2088,832), RULE, 2)
    label(d, x, 897, '原尺寸对照', 28, 740)
    label(d, x, 944, '单位为像素', 21, 450, TEXT)
    for u, tile in [(1666, hover), (1861, trimmed(petal())), (2018, trimmed(lens()))]:
        put(page, tile, u, 918, 2)
        label(d, u, 1010, f'{tile.width*2} × {tile.height*2}', 21, 500, TEXT, 'mm')

    d.rectangle((0,1042,2159,1439), NIGHT)
    for i, text in enumerate(['聚焦贯穿', '扇面分光', '追踪光雨']):
        page.paste(diagram(i), (18+i*720, 1082))
        label(d, 360+i*720, 1381, text, 30, 500, MILK, 'mm')
    return page


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    sheet().save(OUT / 'PixelDesign.png', optimize=True)
