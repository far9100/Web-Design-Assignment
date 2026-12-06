"""Bake every art style for each character.

Run: python screens/cutin/dev/build_assets.py [id ...]   (from anywhere; no id = all characters)

Input : dev/src/<id>.png   transparent, any size, 16:9
Output: images/cutin/<id>-<style>.webp (the images/ folder at the project root), 8 per character
          main panel (click the middle to cycle, dark / light alternating):
            gray   黑底      grayscale + accent colours kept
            full   原圖
            poster 色調分離  4 flat inks
            line   線稿      ink lines on paper, accent as a wash
            dots   網點      theme-coloured dots on dark, line art carved through
            riso   孔版錯印  two inks, second one misregistered
          side panels:
            duo    代表色    previous character (top)
            neon   霓虹      next character (bottom)
        dev/build/<id>-preview.png contact sheet for checking (not shipped)

Background and text colours of each style live in screens/cutin/js/styles.js;
the preview here uses the same rules so what you check is what the page shows.
file:// forbids reading canvas pixels, so every per-pixel step lives here.
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

W, H = 1600, 900
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # screens/cutin
DEV = os.path.join(ROOT, 'dev')
IMAGES = os.path.normpath(os.path.join(ROOT, '..', '..', 'images', 'cutin'))   # all page images live in images/ at the project root

# theme: side-panel colour, also drives every style's text/background.
# hues = list of (centre_deg, half_width_deg, sat_lo, sat_hi[, lum_lo, lum_hi]): pixels of that hue
#        whose HSV saturation passes the ramp sat_lo..sat_hi keep their colour.
#        Darker than the lum ramp stays gray (default 0.12..0.25, so dark lineart is not tinted);
#        give a lower ramp when the accent itself is dark (navy cloth), or it comes out patchy.
#        Keep the sat ramp clear of the accent's own saturation for the same reason.
# crop  = optional (x0, y0, w), fractions of the source: keep the 16:9 window whose left/top corner is
#         (x0, y0) and whose width is w of the source width, and enlarge it to fill the frame.
#         For art drawn full-body: the others are bust-up close-ups, so the legs are cropped away.
#         Text positions in js/chars.js are in frame coordinates and do not change.
# castorice / silverwolf / firefly / hyacine are no longer in the Cut-in roster (js/chars.js),
# but the menu pages still use their images, so they stay here.
CHARS = {
    'castorice':  dict(theme=(176, 60, 230), hues=[(275, 40, 0.30, 0.48), (342, 16, 0.13, 0.22)]),
    'silverwolf': dict(theme=(98, 84, 214), hues=[(255, 25, 0.35, 0.50)]),
    'firefly':    dict(theme=(30, 214, 168), hues=[(170, 30, 0.28, 0.45)]),
    'hyacine':    dict(theme=(255, 78, 140), hues=[(348, 14, 0.55, 0.70)]),
    'raiden':     dict(theme=(150, 70, 235), hues=[(335, 20, 0.45, 0.60), (283, 9, 0.40, 0.55)]),
    'kokomi':     dict(theme=(255, 120, 150), hues=[(240, 20, 0.32, 0.42, 0.04, 0.10)]),
    'ayaka':      dict(theme=(80, 150, 255), hues=[(225, 22, 0.42, 0.58)]),
    'yoimiya':    dict(theme=(255, 104, 40), hues=[(2, 12, 0.60, 0.75), (35, 9, 0.65, 0.80)]),
    'lauma':      dict(theme=(30, 190, 200), hues=[(197, 20, 0.22, 0.32)]),
    'nilou':      dict(theme=(225, 50, 60), hues=[(205, 16, 0.55, 0.70)], crop=(0.38, 0.14, 0.62)),
    'escoffier':  dict(theme=(240, 180, 40), hues=[(335, 14, 0.50, 0.65), (183, 10, 0.40, 0.55)], crop=(0.346, 0.328, 0.474)),
}
ORDER = ['gray', 'full', 'poster', 'line', 'dots', 'riso', 'duo', 'neon']
QUALITY = {'dots': 85, 'line': 85, 'neon': 85}          # fine-grained textures; the rest 92
PAPER = np.array([0.96, 0.94, 0.89], np.float32)


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    a, b = np.asarray(a, np.float32), np.asarray(b, np.float32)
    return a + (b - a) * (t[..., None] if np.ndim(t) else t)


def is_reddish(th):
    """theme hue in the red/pink range -> riso second ink must be blue, not pink"""
    r, g, b = th
    mx, mn = max(th), min(th)
    if mx - mn < 1e-3:
        return False
    h = (((g - b) / (mx - mn)) % 6 if mx == r else (b - r) / (mx - mn) + 2 if mx == g else (r - g) / (mx - mn) + 4) * 60
    return h >= 320 or h <= 20


def riso_ink2(th):
    return np.array((0.2, 0.45, 1.0) if is_reddish(th) else (1.0, 0.33, 0.62), np.float32)


def remove_specks(mask, min_px):
    lab, n = ndimage.label(mask)
    if n == 0:
        return mask
    size = ndimage.sum(mask, lab, np.arange(1, n + 1))
    keep = np.zeros(n + 1, bool)
    keep[1:] = size >= min_px
    return keep[lab]


def build(cid, cfg):
    im = Image.open(os.path.join(DEV, 'src', cid + '.png')).convert('RGBA')
    box = None
    if cfg.get('crop'):
        x0, y0, cw = cfg['crop']
        ch = cw * im.width * H / W                          # window height in source px (16:9)
        box = (x0 * im.width, y0 * im.height, (x0 + cw) * im.width, y0 * im.height + ch)
        assert box[2] <= im.width + 0.5 and box[3] <= im.height + 0.5, cid + ': crop window leaves the source'
    im = im.resize((W, H), Image.LANCZOS, box=box)
    a = np.asarray(im).astype(np.float32) / 255.0
    rgb, al = a[..., :3], a[..., 3]
    al = np.clip((al * 255 - 12) / (240 - 12), 0, 1)       # generated art has alpha=253 noise and faint halos

    lum = rgb @ np.array([0.299, 0.587, 0.114], np.float32)
    mx, mn = rgb.max(-1), rgb.min(-1)
    sat = np.where(mx > 1e-4, (mx - mn) / np.maximum(mx, 1e-4), 0)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    d = np.maximum(mx - mn, 1e-4)
    hue = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60

    acc = np.zeros_like(sat)
    for c, w, s0, s1, *lm in cfg['hues']:
        l0, l1 = lm or (0.12, 0.25)                        # very dark pixels stay gray (lineart)
        dh = np.abs((hue - c + 180) % 360 - 180)
        acc = np.maximum(acc, (1 - smooth(w * 0.6, w, dh)) * smooth(s0, s1, sat) * smooth(l0, l1, lum))
    acc = ndimage.binary_opening(acc > 0.5, iterations=1) * acc
    acc = ndimage.gaussian_filter(acc, 0.8)
    A = acc[..., None]
    # strong accent: only clearly saturated pixels. Pale accent hues (e.g. castorice's pink flowers)
    # also catch skin blush, which shows as specks once the rest of the image is stylised
    acs = acc * smooth(0.30, 0.45, sat)
    AS = acs[..., None]
    th = np.array(cfg['theme'], np.float32) / 255.0

    # shared line art (XDoG on a median-filtered luminance: flat midtones don't break into specks)
    lm = ndimage.median_filter(lum, 3)
    g1 = ndimage.gaussian_filter(lm, 0.9)
    g2 = ndimage.gaussian_filter(lm, 0.9 * 1.6)
    dd = g1 - 0.985 * g2
    ink = np.where(dd > -0.004, 1.0, 1 + np.tanh(180 * (dd + 0.004)))       # 1 paper, 0 line
    edge = ndimage.gaussian_filter(al, 1.0)
    rim = np.clip(np.hypot(ndimage.sobel(edge, 0), ndimage.sobel(edge, 1)) * 1.6, 0, 1)
    ink = np.clip(ink * (1 - rim), 0, 1)
    line_m = 1 - ink                                                         # 1 = line

    out = {}

    # gray: punchy grayscale + accent colour
    gray = np.clip((lum - 0.06) / 0.88, 0, 1) ** 1.15
    out['gray'] = (np.repeat(gray[..., None], 3, -1) * (1 - A) + rgb * A, al)

    out['full'] = (rgb, al)

    # poster: 4 flat inks (black / dark theme / theme / cream), accent kept
    lv = ndimage.gaussian_filter(lum, 1.0)
    q = np.digitize(lv, [0.22, 0.45, 0.70])
    pal = np.array([[0.03, 0.03, 0.04], th * 0.45, th, [0.98, 0.96, 0.90]], np.float32)
    out['poster'] = (pal[q] * (1 - AS) + rgb * AS, al)

    # line: ink lines on paper, accent as a watercolour wash
    paper = np.array([0.96, 0.95, 0.92], np.float32)
    la = paper * ink[..., None]
    wash = paper * (1 - 0.55 * A) + rgb * 0.55 * A
    la = la * (1 - A * 0.9) + wash * ink[..., None] * A * 0.9
    out['line'] = (la, al)

    # dots: dot size follows brightness; line art carved through so the face reads
    cell, ang = 11, np.radians(45)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u = xx * np.cos(ang) + yy * np.sin(ang)
    v = -xx * np.sin(ang) + yy * np.cos(ang)
    du = (u % cell) - cell / 2
    dv = (v % cell) - cell / 2
    dist = np.sqrt(du * du + dv * dv)
    br = ndimage.uniform_filter(np.clip((lum - 0.04) / 0.9, 0, 1), cell)
    rad = cell * 0.5 * np.sqrt(np.clip(br * 1.15, 0, 1)) * 1.1
    cov = smooth(rad + 0.8, rad - 0.8, dist)
    lines_solid = np.maximum(line_m, smooth(0.30, 0.12, lum))                 # contours + deep shadows stay dark
    cov = cov * (1 - lines_solid)
    dark_bg = th * 0.08
    dots = mix(dark_bg, mix(th, 1, 0.18), cov)
    out['dots'] = (dots * (1 - AS) + rgb * AS, al)

    # riso: two inks multiplied on paper, second ink off-register by (9, -6) px
    ink1 = th * 0.85
    ink2 = riso_ink2(th)
    d1 = smooth(0.0, 0.6, 1 - lum) ** 0.7 * al
    d2 = smooth(0.45, 0.75, 1 - lum) * al
    d2 = ndimage.shift(d2, (-6, 9), order=1)
    rr = PAPER * (1 - d1[..., None] * (1 - ink1)) * (1 - d2[..., None] * (1 - ink2))
    ra = np.maximum(al, ndimage.shift(al, (-6, 9), order=1) * (d2 > 0.01))
    out['riso'] = (rr, ra)

    # duo: highlights -> theme colour, shadows -> near black
    t = np.clip((lum - 0.05) / 0.9, 0, 1) ** 1.6
    out['duo'] = (th * 0.10 + (th - th * 0.10) * t[..., None], al)

    # neon: glowing theme-coloured line art on a very dark theme background.
    # dimmer than the main panel; small fragments removed; face lines a bit brighter
    nl = remove_specks(line_m > 0.35, 24) * line_m
    nl = np.maximum(nl, rim * 0.8)
    glow = ndimage.gaussian_filter(nl, 3.5) * 1.1
    core = mix(th, 1, 0.35)
    neon = th * 0.08 + th * np.clip(glow, 0, 1)[..., None] * 0.75 + core * nl[..., None] * 0.62
    face = smooth(0.55, 0.85, lum) * (1 - acs)                                 # bright skin keeps a faint fill
    neon = neon + th * 0.16 * face[..., None]
    out['neon'] = (neon * (1 - AS) + np.clip(rgb * 1.1, 0, 1) * AS * 0.9, al)

    for k in ORDER:
        c, alpha = out[k]
        arr = np.dstack([np.clip(c, 0, 1), np.clip(alpha, 0, 1)])
        Image.fromarray((arr * 255 + 0.5).astype(np.uint8), 'RGBA').save(
            os.path.join(IMAGES, f'{cid}-{k}.webp'), quality=QUALITY.get(k, 92), method=6)

    preview(cid, cfg, out)
    print(cid, 'accent px:', int((acc > 0.5).sum()), ' riso ink2:', 'blue' if is_reddish(th) else 'pink')


# ---------------------------------------------------------------- preview
# Same background / text colour rules as js/styles.js
def bg_and_text(k, th):
    w = lambda c, t: mix(c, 1, t)
    return {
        'gray':   ((0.024,) * 3, th, th),
        'full':   ((0.914, 0.914, 0.922), th, th),
        'poster': (th * 0.22, th * 0.5, w(th, 0.3)),
        'line':   ((0.953, 0.945, 0.918), w(th, 0.55), th),
        'dots':   (th * 0.08, th * 0.35, w(th, 0.15)),
        'riso':   (PAPER, th * 0.85, riso_ink2(th) * 0.9),
        'duo':    (th, th * 0.42, w(th, 0.25)),
        'neon':   (th * 0.08, th * 0.28, th * 0.85),
    }[k]


def preview(cid, cfg, out):
    try:
        font = ImageFont.truetype('C:/Windows/Fonts/BOD_B.TTF', 300)
        lbl = ImageFont.truetype('C:/Windows/Fonts/msjhbd.ttc', 40)
    except OSError:
        font = lbl = ImageFont.load_default()
    th = np.array(cfg['theme'], np.float32) / 255.0
    tiles = []
    for k in ORDER:
        bg, ct, cb = (np.asarray(x, np.float32) for x in bg_and_text(k, th))
        img = Image.new('RGBA', (W, H), tuple(int(v * 255) for v in bg) + (255,))
        ImageDraw.Draw(img).text((-60, 300), 'ABCDEFG', font=font, fill=tuple(int(v * 255) for v in ct), anchor='ls')
        c, alpha = out[k]
        img.alpha_composite(Image.fromarray((np.dstack([np.clip(c, 0, 1), np.clip(alpha, 0, 1)]) * 255).astype(np.uint8), 'RGBA'))
        ImageDraw.Draw(img).text((-60, 875), 'HIJKLMN', font=font, fill=tuple(int(v * 255) for v in cb), anchor='ls')
        t = img.convert('RGB').resize((W // 2, H // 2), Image.LANCZOS)
        ImageDraw.Draw(t).rectangle([0, 0, 220, 54], fill=(0, 0, 0))
        ImageDraw.Draw(t).text((10, 4), k, font=lbl, fill=(255, 255, 255))
        tiles.append(t)
    sheet = Image.new('RGB', (W, H // 2 * 4))
    for i, t in enumerate(tiles):
        sheet.paste(t, ((i % 2) * (W // 2), (i // 2) * (H // 2)))
    sheet.save(os.path.join(DEV, 'build', f'{cid}-preview.png'))


if __name__ == '__main__':
    os.makedirs(IMAGES, exist_ok=True)
    os.makedirs(os.path.join(DEV, 'build'), exist_ok=True)
    for cid, cfg in CHARS.items():
        if len(sys.argv) > 1 and cid not in sys.argv[1:]:
            continue
        if not os.path.exists(os.path.join(DEV, 'src', cid + '.png')):
            print(cid, 'skipped: dev/src/%s.png not found' % cid)
            continue
        build(cid, cfg)
