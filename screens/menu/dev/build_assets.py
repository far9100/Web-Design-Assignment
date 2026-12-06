"""選單（screens/menu/）的素材：背景縮圖、語言畫面布料上的字、互動畫面的水晶碎片、標題字型。

    python screens/menu/dev/build_assets.py            # 全部重做
    python screens/menu/dev/build_assets.py --preview  # 另外把布料上的字疊回背景，存到 dev/build/ 看效果

來源都在 dev/src/（使用者給的原圖，檔名改成英文）；圖片輸出到專案根目錄的 images/menu/，字型輸出到 screens/menu/fonts/：
  title.jpg        主選單背景（2730×1536）          → images/menu/title.jpg（1920×1080）
  title-mockup.png 主選單的版面草圖（只用來對位置，不輸出）
  settings-clean.webp 設定（去背、去刀光的刻晴，1672×941）→ images/menu/settings.webp（原檔；刀光由 settings.js 畫）
  settings.webp    舊的設定圖（有刀光，1456×819），只留作量刀光位置的參考
  language.png     語言（三面布料，1672×941）       → images/menu/language.jpg、lang-zh/ja/en.png
  sound.png        舊的聲音背景（sound-stairs.zip 裡的 bg，夜空和光帶），只留作參考，不輸出
  sound-ribbons.webp 聲音的背景：角色和光帶（使用者去背的圖，1500×844）
                   → images/menu/sound-ribbons.webp（1672×941；網頁上疊在純深色上，依音量調不透明度）
  interaction.png  互動（伸手的角色與碎片）         → images/menu/interaction.jpg、shard-0…3.png
  bodoni-moda.ttf  Bodoni Moda（SIL OFL 1.1）       → fonts/bodoni-moda.woff2（只留拉丁字母）
  about-interaction.webp 簡介的交互頁（螢幕堆，牆透明、七個螢幕挖空，1672×941）→ images/menu/about-interaction.webp（原檔）
  about.webp       簡介（伸手的銀髮角色，透明背景，1672×941）→ images/menu/about.webp（刮畫畫風）
  art.webp         簡介的美術頁（兩手貼在玻璃上的角色，透明背景，1672×941）→ images/menu/art.webp（毛玻璃）、art-ascii.webp

    python screens/menu/dev/build_assets.py --about    # 只重做簡介的背景
    python screens/menu/dev/build_assets.py --art      # 只重做簡介美術頁的毛玻璃背景
    python screens/menu/dev/build_assets.py --sound    # 只重做聲音頁的角色和光帶圖

布料上的字（lang-*.png）：先把字畫平，再用「位移貼圖」的做法貼到布上——
  1. 位移：布的明暗（模糊過）當成高度，字往亮暗變化的方向推幾 px，所以會跟著皺褶彎；
  2. 明暗：墨色乘上布在那裡的相對亮度（皺褶的暗面字也暗）；
  3. 布紋：墨的不透明度跟著布紋的細節起伏一點點，看起來像印上去、吃進布裡；
  4. 外面一圈淡淡的深色（同一塊布的暗色），在花紋很多的布上也讀得出來；
  5. 只留在那面布的範圍裡（多邊形）。
輸出和背景同大小的透明 PNG，網頁直接疊在背景上；選中、懸停只用 CSS 改不透明度。
只用 numpy、Pillow、scipy、fontTools。
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi

DEV = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(DEV, 'src')
OUT = os.path.normpath(os.path.join(DEV, '..', '..', '..', 'images', 'menu'))   # 圖片：專案根目錄的 images/menu/
FONTS = os.path.normpath(os.path.join(DEV, '..', 'fonts'))                       # 字型：screens/menu/fonts/
BUILD = os.path.join(DEV, 'build')
WINFONTS = os.path.join(os.environ.get('WINDIR', 'C:/Windows'), 'Fonts')


def font(path, size, variation=None):
    f = ImageFont.truetype(path, size)
    if variation:
        f.set_variation_by_axes(variation)
    return f


# ---------- 背景 ----------
def backgrounds():
    Image.open(os.path.join(SRC, 'title.jpg')).convert('RGB').resize((1920, 1080), Image.LANCZOS) \
        .save(os.path.join(OUT, 'title.jpg'), quality=86, optimize=True, progressive=True)
    # 原檔照搬：設定的刻晴、簡介交互頁的螢幕堆（使用者調好的圖，牆透明、七個螢幕挖空）
    for src, dst in [('settings-clean.webp', 'settings.webp'), ('about-interaction.webp', 'about-interaction.webp')]:
        with open(os.path.join(SRC, src), 'rb') as f, open(os.path.join(OUT, dst), 'wb') as g:
            g.write(f.read())
    for src, dst in [('language.png', 'language.jpg'), ('interaction.png', 'interaction.jpg')]:
        Image.open(os.path.join(SRC, src)).convert('RGB').save(os.path.join(OUT, dst), quality=88, optimize=True, progressive=True)


# ---------- 聲音：角色和光帶 ----------
def sound():
    """使用者去背的圖放大成舞台的大小。網頁上它疊在純深色上（沒有夜空），不透明度跟著音量。"""
    lay = Image.open(os.path.join(SRC, 'sound-ribbons.webp')).convert('RGBA').resize((1672, 941), Image.LANCZOS)
    lay.save(os.path.join(OUT, 'sound-ribbons.webp'), quality=90)


# ---------- 語言：布料上的字 ----------
def flat_text(size, text, fnt, center, angle=0.0, vertical=False, spacing=0.0):
    """把字畫成一張和背景一樣大的灰階遮罩（0–1）。vertical：直書（一個字一行）"""
    W, H = size
    big = Image.new('L', (W * 2, H * 2), 0)
    d = ImageDraw.Draw(big)
    cx, cy = W, H
    if vertical:
        asc, desc = fnt.getmetrics()
        step = (asc + desc) * (1 + spacing)
        y = cy - step * len(text) / 2
        for ch in text:
            d.text((cx, y + step / 2), ch, font=fnt, fill=255, anchor='mm')
            y += step
    else:
        d.text((cx, cy), text, font=fnt, fill=255, anchor='mm')
    big = big.rotate(angle, resample=Image.BICUBIC, center=(cx, cy))
    big = big.crop((cx - center[0], cy - center[1], cx - center[0] + W, cy - center[1] + H))
    return np.asarray(big).astype(np.float32) / 255


def warp(mask, disp_x, disp_y):
    H, W = mask.shape
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    return ndi.map_coordinates(mask, [yy - disp_y, xx - disp_x], order=1, mode='constant')


def poly_mask(size, pts, feather=2.0):
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    m = np.asarray(m).astype(np.float32) / 255
    return ndi.gaussian_filter(m, feather) if feather else m


def print_on_cloth(bg, text_mask, region, push=(8.0, 5.0), fold=(18, 18), ink=(0.97, 0.95, 0.90), edge_dark=0.30):
    """bg：背景 0–1；text_mask：畫平的字；region：布的多邊形；
    fold：找皺褶時模糊的尺度（y, x），要大到把印花、格紋本身抹掉，只剩皺褶的明暗。回傳 RGBA（0–1）"""
    H, W, _ = bg.shape
    L = bg @ np.array([0.299, 0.587, 0.114], np.float32)
    cloth = poly_mask((W, H), region)
    # 1. 位移：大尺度明暗的起伏（扣掉更大範圍的平均），正規化到大約 -1…1
    hi = ndi.gaussian_filter(L, fold)
    lo = ndi.gaussian_filter(L, (fold[0] * 4, fold[1] * 4))
    d = hi - lo
    d = d / (np.percentile(np.abs(d[cloth > 0.5]), 95) + 1e-6)
    d = np.clip(d, -1.5, 1.5)
    t = warp(text_mask, push[0] * d, push[1] * d)
    # 2. 明暗：皺褶的相對亮度
    shade = hi / (lo + 1e-3)
    shade = np.clip(shade / np.percentile(shade[cloth > 0.5], 60), 0.72, 1.06)
    # 3. 布紋：細節（高頻）讓墨的不透明度起伏
    tex = L - ndi.gaussian_filter(L, 1.5)
    tex = np.clip(1 + 1.8 * tex, 0.80, 1.0)
    a_ink = np.clip(t * tex, 0, 1) * cloth
    rgb_ink = np.clip(np.array(ink, np.float32)[None, None, :] * shade[..., None], 0, 1)
    # 4. 外圈：同一塊布的暗色
    ring = np.clip(ndi.gaussian_filter(ndi.grey_dilation(t, size=(5, 5)), 1.6) * 1.15, 0, 1) * cloth
    rgb_ring = np.clip(ndi.gaussian_filter(bg, (12, 12, 0)) * edge_dark, 0, 1)
    a_ring = ring * 0.55
    # 疊起來（字在外圈上面）
    a = a_ink + a_ring * (1 - a_ink)
    rgb = (rgb_ink * a_ink[..., None] + rgb_ring * (a_ring * (1 - a_ink))[..., None]) / np.maximum(a, 1e-6)[..., None]
    return np.dstack([rgb, a])


# 三面布的範圍（語言.png 的座標，1672×941）：左邊的花布、後面的青海波、右邊的格子布
CLOTH_LEFT = [(0, 0), (500, 0), (515, 360), (440, 380), (420, 560), (505, 700), (520, 941), (0, 941)]
CLOTH_BACK = [(658, 62), (1068, 0), (1090, 0), (1085, 120), (660, 135)]      # 只取頭頂上方那一條
CLOTH_RIGHT = [(1196, 0), (1672, 0), (1672, 941), (1186, 941)]


def language():
    bg = np.asarray(Image.open(os.path.join(SRC, 'language.png')).convert('RGB')).astype(np.float32) / 255
    H, W, _ = bg.shape
    kai = os.path.join(WINFONTS, 'kaiu.ttf')
    serif_tc = os.path.join(WINFONTS, 'NotoSerifTC-VF.ttf')
    bodoni = os.path.join(SRC, 'bodoni-moda.ttf')
    jobs = {
        # 中文：左邊的花布，直書，標楷體
        'zh': (flat_text((W, H), '中文', font(kai, 210), (236, 450), angle=-5, vertical=True, spacing=-0.12),
               CLOTH_LEFT, (7, 5), (22, 22), 0.30),
        # 日本語：後面青海波的上緣，順著布邊斜一點；宋體（明朝體）粗
        'ja': (flat_text((W, H), '日本語', font(serif_tc, 60, [900]), (912, 70), angle=8.3),
               CLOTH_BACK, (2, 2), (14, 14), 0.25),
        # English：右邊的格子布，Bodoni
        'en': (flat_text((W, H), 'English', font(bodoni, 104, [800, 96]), (1436, 470), angle=0),
               CLOTH_RIGHT, (9, 2), (60, 16), 0.22),
    }
    out = {}
    for k, (mask, region, push, fold, dark) in jobs.items():
        rgba = print_on_cloth(bg, mask, region, push=push, fold=fold, edge_dark=dark)
        im = Image.fromarray((np.clip(rgba, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
        im.save(os.path.join(OUT, 'lang-%s.png' % k), optimize=True)
        out[k] = rgba
    return bg, out


# ---------- 互動：水晶碎片 ----------
# 選四片位置分開、夠大的碎片（interaction.png 的座標）。每片輸出一張只有碎片本身的透明 PNG（和背景同位置），
# 網頁用 CSS 讓它變亮（開）或變暗（關）。
SHARDS = [(179, 597), (62, 569), (343, 841), (706, 646)]


def shards():
    im = Image.open(os.path.join(SRC, 'interaction.png')).convert('RGB')
    a = np.asarray(im).astype(np.float32) / 255
    L = a.mean(2)
    lab, n = ndi.label(ndi.binary_closing(L > 0.55, iterations=2))
    boxes = []
    for i, (sx, sy) in enumerate(SHARDS):
        k = lab[sy, sx]
        if k == 0:                                     # 中心剛好落在暗處：找最近的亮塊
            d = ndi.distance_transform_edt(lab == 0, return_indices=True)[1]
            k = lab[d[0][sy, sx], d[1][sy, sx]]
        m = ndi.binary_dilation(lab == k, iterations=4).astype(np.float32)
        m = ndi.gaussian_filter(m, 1.5)
        ys, xs = np.nonzero(m > 0.02)
        x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        crop = np.dstack([a[y0:y1, x0:x1], m[y0:y1, x0:x1]])
        Image.fromarray((crop * 255 + 0.5).astype(np.uint8), 'RGBA').save(os.path.join(OUT, 'shard-%d.png' % i))
        boxes.append((int(x0), int(y0), int(x1 - x0), int(y1 - y0)))
    return boxes


# ---------- 字型 ----------
def font_subset():
    from fontTools import subset
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.layout_features = ['kern', 'liga']
    opts.name_IDs = ['*']
    f = subset.load_font(os.path.join(SRC, 'bodoni-moda.ttf'), opts)
    s = subset.Subsetter(opts)
    s.populate(unicodes=list(range(0x20, 0x7F)) + [0xB7, 0x2013, 0x2014, 0x2019, 0x201C, 0x201D, 0x2190, 0x2192])
    s.subset(f)
    subset.save_font(f, os.path.join(FONTS, 'bodoni-moda.woff2'), opts)
    with open(os.path.join(SRC, 'bodoni-moda-OFL.txt'), 'rb') as a, open(os.path.join(FONTS, 'OFL.txt'), 'wb') as b:
        b.write(a.read())


# ---------- 簡介：刮畫畫風的背景 ----------
# 照偏振片 polar-craft 第 4 級「刮畫」的算法（screens/polarizer/dev/gen_craft.py 的 scratch_art），只由原圖算出來：
# 全黑的底，描線和亮部用細線刮出來（亮部是斜向排線，越亮越密），刮出來的顏色是彩虹漸層。和 scratch_art 的差別：
#   - 透明的地方當作「沒有背景」＝刮畫紙的全黑；描線是把角色疊在白底上找的，深色手套的輪廓才找得到
#   - 多一層很疏的排線給中間偏暗的地方（手套），不然整隻手只剩輪廓
#   - 彩虹只鋪在角色的範圍（手指的黃綠 → 綠 → 藍 → 紫 → 頭髮的洋紅）
# 簡介背景的色相：(位置 t, 色相)，t = x/W × 0.9 + y/H × 0.1；about-card.js 的 HUE_STOPS 要跟著改。
# 照真的繞射膜（刮畫紙底下那層彩虹）在「光從觀眾這側照過來」時的樣子：比較正對觀眾的（近的、畫面左邊）偏藍紫，
# 斜著倒向遠處的（遠的、畫面右邊）偏紅（紅光波長最長，要偏比較大的角度才看得到）。
ABOUT_HUE = [(0, 0.80), (0.12, 0.70), (0.26, 0.60), (0.4, 0.5), (0.52, 0.36), (0.64, 0.17), (0.76, 0.09), (0.88, 0.02), (1.0, -0.04)]


def about():
    sys.path.insert(0, os.path.normpath(os.path.join(DEV, '..', '..', 'polarizer', 'dev')))
    from common import W, H, img, lum, blur, mix, lines, drop_small, paper
    from gen_craft import hsv_to_rgb_img
    im = Image.open(os.path.join(SRC, 'about.webp')).convert('RGBA')
    if im.size != (W, H):
        im = im.resize((W, H), Image.LANCZOS)
    x = np.asarray(im).astype(np.float32) / 255
    al = x[..., 3]
    on_white = x[..., :3] * al[..., None] + (1 - al[..., None])
    fg = blur(al, 0.8)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    # 彩虹鋪滿整個畫面、由左（近）往右（遠）：左邊的字是藍紫，往手的方向變青、綠，角色是黃、橙，最右邊的頭髮是紅。
    # 簡介的字也照同一個函式上色（about-card.js 的 hueAt）。HSV 的色相是等分的，綠、青看起來特別寬，ABOUT_HUE 把紅、橙拉寬一點。
    t = np.clip(xx / W * 0.9 + yy / H * 0.1, 0, 1)
    hue = np.interp(t, [p[0] for p in ABOUT_HUE], [p[1] for p in ABOUT_HUE]) % 1.0
    rainbow = hsv_to_rgb_img(np.stack([hue, np.full_like(hue, 0.85), np.ones_like(hue)], -1))
    e = lines(on_white, sigma=0.9)
    e = np.clip((e - 0.25) / 0.45, 0, 1)
    e = e * drop_small(e > 0.15, 30)
    Ls = blur(lum(x[..., :3]), 1.5)

    def hatch(angle, gap, width):
        t = np.deg2rad(angle)
        d = np.abs(((xx * np.cos(t) + yy * np.sin(t)) % gap) - gap / 2)
        return np.clip(width / 2 - d + 0.5, 0, 1)

    h0 = hatch(35, 10, 0.9) * np.clip((Ls - 0.16) / 0.10, 0, 1) * 0.45
    h1 = hatch(35, 7, 1.1) * np.clip((Ls - 0.62) / 0.10, 0, 1)
    h2 = hatch(-35, 7, 1.1) * np.clip((Ls - 0.84) / 0.08, 0, 1)
    cov = np.clip(np.maximum.reduce([e, h0, h1 * 0.85, h2 * 0.85]), 0, 1) * fg
    base = np.full((H, W, 3), 0.035, np.float32) * paper(61, amp=0.25, fiber=0.2)[..., None]
    img(np.clip(mix(base, rainbow * 0.95, cov), 0, 1)).save(os.path.join(OUT, 'about.webp'), quality=90)


# ---------- 簡介的美術頁：趴在試算表上的角色 ----------
# 角色兩手貼在一張試算表上（src/art.webp，透明背景，1672×941）；試算表像一片白色的毛玻璃，我們從另一面看。
# 照真的毛玻璃（磨砂玻璃）的樣子，只由原圖算出來：
#   - 貼在玻璃上的東西是清楚的，離玻璃越遠越模糊：兩隻手掌（ART_PALMS，量的多邊形）是 0，
#     往外照距離變模糊（ART_BLUR_R 處到最大 ART_BLUR_MAX）；她整個人往前靠，臉（ART_FACE，量的橢圓）
#     只比手掌遠一點（當成離手掌 ART_FACE_FAR px 那麼遠），所以臉只比手模糊一點；
#   - 磨砂面把光打散：每個像素往隨機方向偏一點再取樣，偏的距離也跟著模糊程度變大；
#   - 底色是試算表的白；離玻璃越遠，顏色越被玻璃的白蓋掉一點。
# 濾鏡刻意調得很輕（最模糊 4 px、白霧最多一成）：太重的話臉認不出來、頭髮和衣服的顏色也被洗掉（試過 9 px、24%）。
# 不加原圖沒有的東西（沒有反光條、水珠、手印）。格線和畫風的名字是網頁上的 <table>（about-art.js），不畫在圖上。
# 另外輸出 images/menu/art-ascii.webp 給 about-art.js 用：ASCII 文字畫沒有現成的圖（網頁上是用字元即時畫的），
# 拿畫風交換的預覽圖（screens/swap/dev/preview/hutao-2-ascii-noname.png，由 screens/swap/dev/preview.py 截的）轉存一張。
ART_PALMS = [
    [(215, 640), (225, 575), (260, 535), (300, 540), (330, 560), (360, 600), (385, 650), (380, 720), (350, 780), (310, 790), (270, 760), (240, 720)],
    [(1005, 200), (1015, 80), (1050, 30), (1090, 30), (1130, 40), (1170, 60), (1195, 110), (1195, 200), (1185, 270), (1150, 300), (1100, 300), (1050, 270)],
]
ART_FACE = (660, 320, 110, 125)          # 臉：橢圓的中心 x、y，半徑 x、y
ART_FACE_FAR = 60
ART_BLUR_R, ART_BLUR_MAX = 300, 4.0


def art():
    im = Image.open(os.path.join(SRC, 'art.webp')).convert('RGBA')
    W, H = im.size
    x = np.asarray(im).astype(np.float32) / 255
    al = x[..., 3:4]
    sheet = np.array([1.0, 1.0, 1.0], np.float32)
    rgb = x[..., :3] * al + sheet * (1 - al)              # 角色後面是白的
    m = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(m)
    for p in ART_PALMS:
        d.polygon(p, fill=255)
    palm = (np.asarray(m) > 0) & (x[..., 3] > 0.5)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    fx, fy, frx, fry = ART_FACE
    face = (((xx - fx) / frx) ** 2 + ((yy - fy) / fry) ** 2 <= 1) & (x[..., 3] > 0.5)
    dist = np.minimum(ndi.distance_transform_edt(~palm), ndi.distance_transform_edt(~face) + ART_FACE_FAR)
    far = np.clip(dist / ART_BLUR_R, 0, 1)
    sig = ART_BLUR_MAX * far ** 0.75
    # 不同模糊程度的幾張，照每個像素的 sig 內插
    levels = [0, 1, 2, 3, ART_BLUR_MAX]
    stack = [rgb if s == 0 else np.stack([ndi.gaussian_filter(rgb[..., c], s) for c in range(3)], -1) for s in levels]
    out = np.zeros_like(rgb)
    for i in range(len(levels) - 1):
        a, b = levels[i], levels[i + 1]
        w = np.clip((sig - a) / (b - a), 0, 1)
        sel = ((sig >= a) & (sig <= b))[..., None]
        out = np.where(sel, stack[i] * (1 - w[..., None]) + stack[i + 1] * w[..., None], out)
    # 磨砂：隨機偏移取樣（貼著玻璃的手只偏 0.35 px，最模糊的地方偏到約 1.5 px）
    rng = np.random.default_rng(7)
    amp = 0.35 + sig * 0.3
    dy, dx = rng.normal(0, 1, (2, H, W)).astype(np.float32) * amp
    out = np.stack([ndi.map_coordinates(out[..., c], [yy + dy, xx + dx], order=1, mode='nearest') for c in range(3)], -1)
    # 玻璃的白：離玻璃越遠蓋掉越多
    k = (0.02 + 0.08 * far)[..., None]
    out = out * (1 - k) + sheet * k
    Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, 'art.webp'), quality=90)

    prev = os.path.normpath(os.path.join(DEV, '..', '..', 'swap', 'dev', 'preview', 'hutao-2-ascii-noname.png'))
    Image.open(prev).convert('RGB').save(os.path.join(OUT, 'art-ascii.webp'), quality=88)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    if '--about' in sys.argv:
        about()
        sys.exit()
    if '--art' in sys.argv:
        art()
        sys.exit()
    if '--sound' in sys.argv:
        sound()
        sys.exit()
    os.makedirs(FONTS, exist_ok=True)
    backgrounds()
    sound()
    bg, layers = language()
    boxes = shards()
    font_subset()
    about()
    art()
    print('碎片位置（x, y, w, h）：', boxes)
    if '--preview' in sys.argv:
        os.makedirs(BUILD, exist_ok=True)
        comp = bg.copy()
        for k, rgba in layers.items():
            comp = comp * (1 - rgba[..., 3:]) + rgba[..., :3] * rgba[..., 3:]
        Image.fromarray((np.clip(comp, 0, 1) * 255).astype(np.uint8)).save(os.path.join(BUILD, 'language-preview.jpg'), quality=90)
        print('預覽', os.path.join(BUILD, 'language-preview.jpg'))
    for p in [os.path.join(d, f) for d in (OUT, FONTS) for f in sorted(os.listdir(d))]:
        f = os.path.basename(p)
        if os.path.isfile(p):
            print('%-18s %6.0f KB' % (f, os.path.getsize(p) / 1024))
