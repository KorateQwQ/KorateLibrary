"""虹冕：带透明边缘的光学元件。SVG 坐标是局部设计坐标，不含预览时间轴。"""
from io import BytesIO
from pathlib import Path
from math import exp

from PIL import Image
from resvg_py import svg_to_bytes


sheet = Image.new('RGBA', (2048, 1536))


def gradient(name, stops, radial=False, vertical=False):
    kind = 'radialGradient' if radial else 'linearGradient'
    axis = 'x2="0" y2="1"' if vertical else ''
    return f'<{kind} id="{name}" {axis}>' + ''.join(
        f'<stop offset="{t}" stop-color="#{rgb}" stop-opacity="{a}"/>'
        for t, rgb, a in stops) + f'</{kind}>'


defs = ''.join([
    gradient('opal', [(0,'dcffff',.35),(.18,'f8ffff',.86),(.42,'beecff',.76),
                      (.61,'92eaff',.62),(.84,'60dfff',.67),(1,'c7fffe',.84)]),
    gradient('shade', [(0,'46c7ff',.08),(.39,'adb5ff',.3),(.78,'00b8ff',.54),(1,'36fff6',.14)]),
    gradient('vein', [(0,'ffffff',.15),(.27,'ffffff',.94),(.8,'f4ffff',.82),(1,'8affff',0)]),
    gradient('ice', [(0,'74ffff',.44),(.3,'eaffff',.77),(.63,'cbeaff',.53),(1,'7dcfff',.14)]),
    gradient('rim', [(0,'9bf2ff',.9),(.36,'ffffff',1),(.66,'99b9ff',.36),(1,'82faff',.92)]),
    gradient('glass', [(0,'42faff',.18),(.3,'60e4ff',.11),(.63,'2574c9',.2),
                       (.84,'5a86ff',.32),(.934,'b7f5ff',.54),(.953,'88ecff',.24),(1,'519bff',.06)], radial=True),
    gradient('flame', [(0,'ffffff',1),(.24,'ffffff',.68),(.6,'ffffff',.21),(1,'ffffff',0)], radial=True),
    gradient('flare', [(0,'ffffff',1),(.38,'ffffff',.99),(1,'ffffff',0)], radial=True),
    gradient('tail', [(0,'ffffff',0),(.33,'ffffff',.2),(.65,'ffffff',.78),(.83,'ffffff',1),(1,'ffffff',0)]),
    gradient('facet', [(0,'ecffff',1),(.49,'65ffff',1),(.5,'23cfff',1),(1,'5382ff',.8)], vertical=True),
])


def tile(x, y, w, h, svg, origin=(0, 0)):
    text = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">
      <defs>{defs}</defs><g transform="translate({origin[0]} {origin[1]})" fill="none"
      stroke-linecap="round" stroke-linejoin="round">{svg}</g></svg>'''
    img = Image.open(BytesIO(svg_to_bytes(svg_string=text, zoom=3, skip_system_fonts=True)))
    img = img.convert('RGBA').resize((w, h), Image.Resampling.LANCZOS)
    sheet.paste(img, (x, y))


# 一片相连的翼根。长羽的上缘向外舒展，外侧收尖；内缘的折角留出背景。
tile(0, 0, 800, 448, '''
  <path fill="url(#ice)" stroke="#bbfaff" stroke-width="2" d="M7 2Q63 -26 123 -98C194 -176 217 -207 252 -287
    Q264 -211 202 -141L165 -98Q230 -142 285 -197Q297 -202 308 -211Q362 -246 432 -337
    Q398 -214 302 -151L245 -115 164 -77 104 -31 21 4Z"/>
  <path fill="url(#shade)" d="M110 -39L276 -157L309 -163Q392 -241 432 -337Q383 -217 253 -173L206 -131Z"/>
  <path stroke="#e5ffff" stroke-width="2.3" d="M172 -80L270 -159L300 -166 371 -236M167 -119Q222 -177 246 -241"/>
  <path fill="url(#opal)" stroke="url(#rim)" stroke-width="2.8" d="M-8 12C37 -11 80 -90 166 -117L269 -143 312 -171
    Q410 -207 520 -251L566 -258Q652 -292 735 -361C685 -270 635 -208 556 -167L462 -116
    424 -114 346 -90 289 -88Q225 -75 181 -49L269 -63 321 -61 391 -77Q454 -78 501 -111
    C469 -63 372 -31 295 -25L231 -28 185 -18Q102 -16 46 15L4 20Z"/>
  <path fill="url(#shade)" d="M9 9L172 -89 287 -110 355 -146 505 -198 573 -209 706 -318Q633 -202 556 -167L462 -116
    424 -114 346 -90 289 -88 184 -50 130 -27Z"/>
  <path fill="#ffffff" opacity=".30" d="M32 -3L162 -103 273 -139 313 -166 479 -236 422 -205 344 -161 285 -135 168 -92Z"/>
  <path fill="#f8feff" opacity=".36" d="M470 -124L549 -164Q657 -221 735 -361L624 -226Z"/>
  <path fill="#78daff" opacity=".43" d="M111 -19L277 -42 365 -43 434 -70 370 -35 288 -25 224 -27Z"/>
  <path stroke="url(#vein)" stroke-width="3" d="M36 -5L154 -76 276 -107 338 -143 410 -162 439 -182 539 -219 566 -222 696 -320
    M277 -107L320 -108 357 -124 386 -124 472 -158 497 -158 600 -211M79 -6L171 -33 264 -50 310 -47 404 -64"/>
  <path stroke="#fcffff" opacity=".92" stroke-width="2" d="M313 -171Q431 -215 520 -251L566 -258Q654 -294 735 -361M465 -179L540 -205 580 -208 672 -277"/>
  <path fill="#efffff" d="M154 -81l16 1 -16 9 -9 -1ZM410 -165l15 -6 -7 8 -13 4ZM294 -51l14 3 -13 1 -6 -2Z"/>
  ''', (32, 384))

tile(0, 448, 800, 384, '''
  <path fill="url(#ice)" stroke="url(#rim)" stroke-width="2.4" d="M0 -5Q69 1 141 36L200 85 251 117 296 167
    Q361 224 427 236C287 237 223 184 167 132L125 100Q159 168 201 196Q128 184 86 114L68 73 19 19Z"/>
  <path fill="url(#shade)" d="M13 3L132 63 243 151Q306 206 391 232Q270 221 167 132L125 100 93 94Z"/>
  <path fill="url(#opal)" stroke="url(#rim)" stroke-width="2.6" d="M-7 -12C70 -47 127 -30 205 -21L308 -6 353 -12
    Q511 14 729 -52Q659 26 538 51L476 57 441 65 353 55 314 41 245 36 311 62 397 77
    Q525 117 676 82Q568 143 414 139L358 130 294 99 228 80 297 127Q403 193 540 189
    Q392 230 245 153L188 112Q121 55 48 31L-4 10Z"/>
  <path fill="url(#shade)" d="M56 -6L190 5 251 18 371 17 438 32Q519 29 636 -9L729 -52Q631 51 476 57L441 65 353 55 314 41 245 36Z"/>
  <path fill="#ecffff" opacity=".35" d="M31 5L139 -16 281 6 350 1 450 8 638 -25 473 18 358 11 275 16 136 -4Z"/>
  <path fill="url(#shade)" d="M147 37L336 86 412 114Q552 135 676 82Q542 173 358 130L294 99 220 75Z"/>
  <path fill="#adccff" opacity=".4" d="M193 101L282 144Q403 210 540 189Q351 240 193 101Z"/>
  <path stroke="url(#vein)" stroke-width="2.8" d="M17 2L109 8 196 5 279 24 367 22 432 37 493 35 592 13 620 -1 699 -34M279 24L326 33 358 33 384 42 435 43 532 30
    M13 6L142 29 220 58 312 83 359 106 417 118 556 120M134 57L193 80 244 121 292 143 323 165 434 193M98 84L148 110 202 153 250 181"/>
  <path fill="#f3ffff" d="M172 2l21 3 -14 4 -11 -2ZM418 34l14 3 -13 3 -8 -2ZM298 76l16 7 -8 1 -15 -6Z"/>
  <path stroke="#bfffff" stroke-width="2" d="M308 -6L353 -12Q511 14 729 -52M188 112Q329 229 519 192"/>
  ''', (32, 80))

# 中层游羽穿过上下两簇，覆盖关节，不再有实体羽座或金托。
tile(0, 832, 800, 704, '''
  <path fill="url(#ice)" stroke="url(#rim)" stroke-width="1.6" d="M-4 6Q98 -53 210 -24L305 2 401 9Q303 22 223 2L158 0
  215 20 271 50Q334 79 389 75Q303 102 174 44L111 25 157 69Q192 101 249 116Q142 107 75 43L-5 12Z"/>
  <path fill="url(#opal)" d="M23 -6L95 -31 147 -63 276 -73 195 -48 146 -21 112 -19 50 1Z"/>
  <path stroke="#c5ffff" stroke-width="2" d="M17 1L117 -15 204 -12 300 6M47 7L141 13 224 44 271 51M57 12L120 40 162 72"/>
  <path fill="#aaffff" d="M235 -229L292 -275 270 -247ZM335 -218L401 -295 370 -248ZM525 -144L614 -204 572 -166Z
    M550 -32L758 -76 655 -45ZM569 62L702 34 661 49ZM478 158L597 134 546 154ZM217 206L286 244 251 232Z"/>
  <path stroke="url(#rim)" stroke-width="1.6" opacity=".8" d="M520 -270Q647 -305 712 -371M530 74Q639 65 750 -7M346 171Q465 208 576 182"/>
  ''', (32, 384))

tile(800, 0, 512, 512, '''
  <circle r="246" fill="url(#glass)"/>
  <circle r="233" stroke="url(#rim)" stroke-width="4.5"/>
  <circle r="222" stroke="#c6e8ff" stroke-width="2" opacity=".53"/>
  <path fill="#a5e6ff" opacity=".1" d="M-222 -45Q-156 -265 70 -215L-141 177Q-220 112 -222 -45ZM149 -170L169 -151 -45 221 -79 212Z"/>
  <path fill="#e4ffff" opacity=".39" d="M-231 20A232 232 0 0 0 75 219Q-183 263 -231 20M-168 -157A230 230 0 0 1 215 -80Q55 -314 -168 -157"/>
  ''', (256, 256))
tile(1312, 0, 512, 512, ''.join(f'''
  <g transform="rotate({i*60})">
    <path fill="url(#rim)" d="M-83 -235Q-38 -252 15 -248L32 -243 74 -238 38 -237 16 -241Q-28 -245 -83 -235"/>
    <path stroke="#7ae8ff" stroke-width="3" d="M-55 -206Q-22 -215 35 -211"/>
    <path fill="#baffff" d="M-6 -223L0 -233 6 -223 0 -205Z"/>
  </g>''' for i in range(6)), (256, 256))
tile(800, 512, 192, 192, '''
  <circle r="83" fill="url(#glass)" stroke="#b8fcff" stroke-width="8"/>
  <circle r="66" stroke="#5edcff" stroke-width="4"/>
  <circle r="49" stroke="url(#rim)" stroke-width="9" stroke-dasharray="181 24 66 37"/>
  <circle r="34" fill="#47eaff" opacity=".32"/>
  <path fill="#cfffff" d="M0 -40L19 0 0 40 -19 0Z"/>
  ''', (96, 96))
tile(1024, 528, 96, 128, '''
  <path fill="url(#facet)" stroke="#c4feff" stroke-width="3" d="M0 -58L38 6 0 58 -38 6Z"/>
  <path fill="white" opacity=".7" d="M0 -58L9 6 -38 6Z"/>
  <path fill="#b0ffff" opacity=".57" d="M9 6L38 6 0 58Z"/>
  ''', (48, 64))
tile(1152, 512, 192, 192, '''
  <path fill="url(#flare)" d="M0 -94Q3 -5 11 -5L95 0Q6 4 5 10L0 94Q-4 6 -11 5L-95 0Q-6 -3 -5 -11Z"/>
  <circle r="32" fill="url(#flame)"/>''', (96, 96))
tile(1344, 512, 256, 256, '<circle cx="128" cy="128" r="126" fill="url(#flame)"/>')
tile(1664, 512, 384, 96, '''
  <path fill="url(#tail)" d="M2 48Q183 44 298 20Q335 13 382 48Q333 82 298 76Q183 52 2 48Z"/>
  <ellipse cx="309" cy="48" rx="71" ry="44" fill="url(#flame)"/>
  <path fill="white" d="M170 48L306 30 366 48 306 66Z"/>''')

# 线条与贯穿光柱的横截面。后者只在局部极薄的外缘保留色散。
def profile(x, y, h, fn):
    im = Image.new('RGBA', (1, h))
    for j in range(h):
        rgb, a = fn((j+.5)*2/h-1)
        im.putpixel((0, j), (*bytes.fromhex(rgb), round(a*255)))
    sheet.paste(im.resize((64, h)), (x, y))


profile(1600, 512, 128, lambda v: ('ffffff', exp(-v*v*7)))


def spectrum(v):
    q = abs(v)
    if q < .29:
        return ('f8ffff', .98)
    if q < .46:
        return ('94fdff', .92 - (q-.29)*2)
    if q < .59:
        return ('57dfff', .6 - (q-.46)*2.7)
    if .59 < q < .625:
        return ('f3cdff' if v < 0 else 'a2ffed', .86)
    if .655 < q < .684:
        return ('f581ff' if v < 0 else '7583ff', .73)
    return ('488cff', .32 * (1-q)/.38)


profile(1536, 832, 256, spectrum)
# 预先做面积滤波，避免原尺寸下的翼纹、镜边和光瞳随着亚像素移动闪断。
quarters = sheet.resize((512, 384), Image.Resampling.LANCZOS)
eighths = sheet.resize((256, 192), Image.Resampling.LANCZOS)
sheet.paste(quarters, (800, 1120))
sheet.paste(eighths, (1320, 1120))
# EffectLab 的摇曳粒子已预乘。只取遮罩，和其余光学元件一同按直通色保存。
with Image.open(Path(__file__).resolve().parents[2] / 'EffectLab/Assets/Filament.png') as filament:
    assert filament.size == (192, 64)
    mark = Image.new('RGBA', filament.size, 'white')
    mark.putalpha(filament.getchannel('A'))
    sheet.paste(mark, (1664, 640))
# 单发残屑的彩晕。窄峰贴着白芯，宽峰向外缓慢衰减，边界透明。
halo = Image.new('RGBA', (192, 128), 'white')
for y in range(halo.height):
    for x in range(halo.width):
        u, v = (x+.5)*2/halo.width-1, (y+.5)*2/halo.height-1
        alpha = .68*exp(-11*u*u-54*v*v) + .32*exp(-6*(u*u+v*v))
        halo.putpixel((x, y), (255, 255, 255, round(255*alpha)))
sheet.paste(halo, (1664, 720))
sheet.save(Path(__file__).with_name('Optics.png'), optimize=True)
