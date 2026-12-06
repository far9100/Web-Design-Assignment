"""參考頁（references.html）的漫畫格：裁每一格的圖、寫出每一格的 HTML。

    python screens/menu/dev/build_refs.py

- 原圖放在 screens/menu/dev/src/refs/（pixiv 下載的原檔，檔名開頭是作品編號）。
- 每一格照格子的形狀從原圖裁一塊（只裁切、縮小，不改原圖的顏色和內容；這頁是註明出處，要放原作的樣子），
  存成 images/menu/refs/<key>.webp。
- 每一格的 HTML 寫進 references.html 裡 <!-- refs:begin --> 和 <!-- refs:end --> 之間（整段換掉），
  所以要改格子的位置、裁切、文字，改這支程式再跑一次，不要直接改 HTML 裡那一段。
- 座標是設計座標：一頁 1672 × 941（和選單的舞台一樣），畫格排在 x 30–1642、y 30–860，下面留給頁尾。

版面：三頁，依作品在專案裡用在哪裡分組（選單＋畫風交換、偏振片、Cut-in）。
每頁先畫幾條斜的分隔線（中線），格子就是被分隔線圍起來的四邊形；分隔線兩側各退 GUT / 2，留出白色的格線間隔。
格子的寬窄照原圖的長寬比排，原圖要裁掉的部分才少。
"""
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..'))
SRC = os.path.join(HERE, 'src', 'refs')
OUT = os.path.join(ROOT, 'images', 'menu', 'refs')
HTML = os.path.join(ROOT, 'references.html')

X0, X1, Y0, Y1 = 30, 1642, 30, 860   # 畫格的範圍
GUT = 16                              # 格線間隔
SCALE = 1.6                           # 輸出的圖是格子大小的幾倍（大螢幕、高 DPI 也夠清楚）；原圖不夠大就用原圖的大小


# ---------- 線：用兩點表示 ----------
def vline(xt, xb):
    """由上到下的分隔線：上緣在 x = xt、下緣在 x = xb"""
    return ((xt, Y0), (xb, Y1))


def hline(p, q):
    """左右方向的分隔線：通過 p、q 兩點"""
    return (p, q)


def shift(line, d):
    """把線平移 d：直的線往右、橫的線往下（d 可以是負的）"""
    (ax, ay), (bx, by) = line
    if abs(bx - ax) < abs(by - ay):
        return ((ax + d, ay), (bx + d, by))
    return ((ax, ay + d), (bx, by + d))


def meet(l1, l2):
    (x1, y1), (x2, y2) = l1
    (x3, y3), (x4, y4) = l2
    den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
    a = x1 * y2 - y1 * x2
    b = x3 * y4 - y3 * x4
    return ((a * (x3 - x4) - (x1 - x2) * b) / den, (a * (y3 - y4) - (y1 - y2) * b) / den)


LEFT, RIGHT = vline(X0, X0), vline(X1, X1)
TOP, BOTTOM = hline((X0, Y0), (X1, Y0)), hline((X0, Y1), (X1, Y1))
H = GUT / 2


def quad(l, r, t, b):
    """左、右、上、下四條邊圍出的格子，回傳四個角（左上、右上、右下、左下）"""
    return [meet(t, l), meet(t, r), meet(b, r), meet(b, l)]


def L_(line):   # 分隔線左邊（上面）那格的邊
    return shift(line, -H)


def R_(line):   # 分隔線右邊（下面）那格的邊
    return shift(line, H)


# ---------- 作品 ----------
# key：輸出檔名；src：原圖；work：作品頁；user：畫師主頁；artist：畫師名字
# char：角色名字（中、日、英）；focus：裁切的中心（原圖的比例 0–1）；zoom：1 = 照格子形狀能裁到最大的一塊，越大裁越小
# cap：說明框放哪個角（bl 左下、br 右下、tl 左上、tr 右上）
PX = 'https://www.pixiv.net/'
WORKS = {
    'keqing':    dict(src='90015173_p0_master1200.jpg',  work=PX + 'artworks/90015173',  user=PX + 'users/4346254',   artist='Vardan',
                      char=('刻晴', '刻晴', 'Keqing'), focus=(0.5, 0.42), zoom=1.0, cap='bl'),
    'ineffa':    dict(src='133249331_p0_master1200.jpg', work=PX + 'artworks/133249331', user=PX + 'users/22662626',  artist='碳基马克兔',
                      char=('伊涅芙', 'イネファ', 'Ineffa'), focus=(0.5, 0.6), zoom=1.15, cap='bl'),
    'hutao':     dict(src='144864757_p0_master1200.jpg', work=PX + 'artworks/144864757', user=PX + 'users/96316285',  artist='まぐねっと',
                      char=('胡桃', '胡桃', 'Hu Tao'), focus=(0.48, 0.5), zoom=1.0, cap='bl'),
    'vesna':     dict(src='149453497_p0_master1200.jpg', work=PX + 'artworks/149453497', user=PX + 'users/119184943', artist='もちもちマンゴー',
                      char=('Vesna', 'ヴェスナ', 'Vesna'), focus=(0.5, 0.42), zoom=1.0, cap='bl'),
    'mizuki':    dict(src='151644677_p0_master1200.jpg', work=PX + 'artworks/151644677', user=PX + 'users/103904168', artist='りちぃ',
                      char=('夢見月瑞希', '夢見月瑞希', 'Yumemizuki Mizuki'), focus=(0.42, 0.5), zoom=1.0, cap='bl'),
    'ganyu':     dict(src='97059528_p0_master1200.jpg',  work=PX + 'artworks/97059528',  user=PX + 'users/27350443',  artist='Leviathan',
                      char=('甘雨', '甘雨', 'Ganyu'), focus=(0.5, 0.5), zoom=1.0, cap='bl'),
    'shenhe':    dict(src='95598924_p0_master1200.jpg',  work=PX + 'artworks/95598924',  user=PX + 'users/27350443',  artist='Leviathan',
                      char=('申鶴', '申鶴', 'Shenhe'), focus=(0.55, 0.5), zoom=1.0, cap='bl'),
    'sandrone':  dict(src='147179441_p0_master1200.jpg', work=PX + 'artworks/147179441', user=PX + 'users/84513919',  artist='梦爱酱',
                      char=('桑多涅', 'サンドローネ', 'Sandrone'), focus=(0.5, 0.6), zoom=1.0, cap='bl'),
    'columbina': dict(src='145931813_p0_master1200.jpg', work=PX + 'artworks/145931813', user=PX + 'users/52834410',  artist='葉鶏(ばとり)',
                      char=('哥倫比婭', 'コロンビーナ', 'Columbina'), focus=(0.58, 0.24), zoom=1.5, cap='bl'),
    'citlali':   dict(src='151344860_p0.webp',           work=PX + 'artworks/151344860', user=PX + 'users/97217031',  artist='砂粒shali',
                      char=('茜特菈莉', 'シトラリ', 'Citlali'), focus=(0.5, 0.36), zoom=1.0, cap='bl'),
    'kokomi':    dict(src='152778619_p2_master1200.jpg', work=PX + 'artworks/152778619', user=PX + 'users/131560613', artist='一米八的长腿咸鱼',
                      char=('珊瑚宮心海', '珊瑚宮心海', 'Sangonomiya Kokomi'), focus=(0.5, 0.48), zoom=1.0, cap='tl'),
    'lauma':     dict(src='152778619_p3_master1200.jpg', work=PX + 'artworks/152778619', user=PX + 'users/131560613', artist='一米八的长腿咸鱼',
                      char=('菈烏瑪', 'ラウマ', 'Lauma'), focus=(0.5, 0.48), zoom=1.0, cap='tl'),
}


# ---------- 三頁的版面 ----------
def page1():
    v1, v2 = vline(508, 488), vline(1100, 1120)
    h2 = hline((500, 506), (1110, 526))           # 中間那欄的上下分界
    h3 = hline((1110, 316), (X1, 296))            # 右邊那欄的上下分界
    return [
        ('hutao',  quad(LEFT, L_(v1), TOP, BOTTOM)),
        ('vesna',  quad(R_(v1), L_(v2), TOP, L_(h2))),
        ('ineffa', quad(R_(v1), L_(v2), R_(h2), BOTTOM)),
        ('keqing', quad(R_(v2), RIGHT, TOP, L_(h3))),
        ('mizuki', quad(R_(v2), RIGHT, R_(h3), BOTTOM)),
    ]


def page2():
    v1, v2 = vline(330, 350), vline(790, 770)
    h = hline((780, 470), (X1, 448))              # 右邊上下分界
    v3 = vline(1226, 1206)                        # 右下兩格的分界（只用到 h 下面那段）
    return [
        ('ganyu',     quad(LEFT, L_(v1), TOP, BOTTOM)),
        ('shenhe',    quad(R_(v1), L_(v2), TOP, BOTTOM)),
        ('sandrone',  quad(R_(v2), RIGHT, TOP, L_(h))),
        ('columbina', quad(R_(v2), L_(v3), R_(h), BOTTOM)),
        ('citlali',   quad(R_(v3), RIGHT, R_(h), BOTTOM)),
    ]


def page3():
    v1, v2 = vline(518, 498), vline(1000, 1020)
    h = hline((1010, 446), (X1, 424))
    return [
        ('kokomi', quad(LEFT, L_(v1), TOP, BOTTOM)),
        ('lauma',  quad(R_(v1), L_(v2), TOP, BOTTOM)),
        ('@video', quad(R_(v2), RIGHT, TOP, L_(h))),
        ('@note',  quad(R_(v2), RIGHT, R_(h), BOTTOM)),
    ]


# 每頁的名字（選單・畫風交換、偏振片、Cut-in）寫在 references.html 的頁尾（.rf-ch），不在這裡
PAGES = [page1(), page2(), page3()]


# ---------- 裁圖 ----------
def crop(key, w, h):
    wk = WORKS[key]
    im = Image.open(os.path.join(SRC, wk['src'])).convert('RGB')
    iw, ih = im.size
    a = w / h
    cw, ch = (iw, iw / a) if iw / ih < a else (ih * a, ih)    # 格子形狀能裁到最大的一塊
    cw, ch = cw / wk['zoom'], ch / wk['zoom']
    fx, fy = wk['focus']
    x = min(max(fx * iw - cw / 2, 0), iw - cw)
    y = min(max(fy * ih - ch / 2, 0), ih - ch)
    ow = round(min(w * SCALE, cw))
    oh = round(ow / a)
    out = im.crop((round(x), round(y), round(x + cw), round(y + ch))).resize((ow, oh), Image.LANCZOS)
    os.makedirs(OUT, exist_ok=True)
    out.save(os.path.join(OUT, key + '.webp'), quality=84, method=6)
    return ow, oh


# ---------- HTML ----------
def esc(s):
    return s.replace('&', '&amp;').replace('"', '&quot;').replace('<', '&lt;')


def tr(t, tag='span', cls=None):
    c = ' class="%s"' % cls if cls else ''
    return '<%s%s data-ja="%s" data-en="%s">%s</%s>' % (tag, c, esc(t[1]), esc(t[2]), esc(t[0]), tag)


def box(pts):
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    x, y = int(min(xs)), int(min(ys))
    w, h = int(max(xs) + 0.999) - x, int(max(ys) + 0.999) - y
    loc = [(px - x, py - y) for px, py in pts]
    return x, y, w, h, loc


def poly_css(loc):
    return 'polygon(%s)' % ', '.join('%.1fpx %.1fpx' % p for p in loc)


def poly_svg(loc):
    return ' '.join('%.1f,%.1f' % p for p in loc)


def cap_pos(loc, w, h, corner):
    """說明框貼著格子的哪個角：回傳 CSS（在格子的座標裡）"""
    m = 14
    if corner == 'bl':
        return 'left:%dpx;bottom:%dpx' % (round(loc[3][0]) + m, round(h - loc[3][1]) + m)
    if corner == 'br':
        return 'right:%dpx;bottom:%dpx' % (round(w - loc[2][0]) + m, round(h - loc[2][1]) + m)
    if corner == 'tl':
        return 'left:%dpx;top:%dpx' % (round(loc[0][0]) + m, round(loc[0][1]) + m)
    return 'right:%dpx;top:%dpx' % (round(w - loc[1][0]) + m, round(loc[1][1]) + m)


def page_cap(loc, x, y, w, h, corner):
    """cap_pos 換到頁面座標（說明框和格子是兄弟元素，不能放在格子裡：格子本身是 <a>，<a> 裡不能再放 <a>）"""
    css = []
    for part in cap_pos(loc, w, h, corner).split(';'):
        k, v = part.split(':')
        n = int(v[:-2])
        css.append('%s:%dpx' % (k, {'left': x + n, 'top': y + n, 'right': 1672 - (x + w) + n, 'bottom': 941 - (y + h) + n}[k]))
    return ';'.join(css)


VIDEO = dict(work='https://www.bilibili.com/video/BV15EHe6yEYs', user='https://space.bilibili.com/1229245441', artist='笨蛋星神')


def panel(key, pts, ind):
    x, y, w, h, loc = box(pts)
    frame = ('<svg class="rf-frame" viewBox="0 0 %d %d" aria-hidden="true"><polygon points="%s"/></svg>' % (w, h, poly_svg(loc)))
    pos = 'left:%dpx;top:%dpx;width:%dpx;height:%dpx' % (x, y, w, h)
    clip = 'clip-path:' + poly_css(loc)
    s = ind
    if key == '@video':
        s += ('<a class="rf-p rf-video" href="%s" target="_blank" rel="noopener" style="%s;%s" '
              'aria-label="bilibili 影片 BV15EHe6yEYs（笨蛋星神）" data-aria-ja="bilibili 動画 BV15EHe6yEYs（笨蛋星神）" '
              'data-aria-en="bilibili video BV15EHe6yEYs (笨蛋星神)">' % (VIDEO['work'], pos, clip))
        s += ('<span class="rf-play" aria-hidden="true"></span>'
              '<span class="rf-vid-id">BV15EHe6yEYs</span>' + tr(('姿勢參考', 'ポーズの参考', 'Pose reference'), cls='rf-vid-what')
              + frame + '</a>\n')
        s += ind + ('<a class="rf-cap" href="%s" target="_blank" rel="noopener" style="%s"><b>%s</b><i>bilibili</i></a>\n'
                    % (VIDEO['user'], page_cap(loc, x, y, w, h, 'bl'), VIDEO['artist']))
        return s
    if key == '@note':
        s += '<div class="rf-p rf-note" style="%s;%s">' % (pos, clip)
        s += ('<p data-ja="Cut-in のほかのキャラクター（雷電将軍、神里綾華、宵宮、ニィロウ、エスコフィエ）は AI ツールで生成し、ポーズは上の動画を参考にしました。" '
              'data-en="The other Cut-in characters (Raiden Shogun, Kamisato Ayaka, Yoimiya, Nilou, Escoffier) were generated with AI tools, with poses based on the video above.">'
              'Cut-in 的其他角色（雷電將軍、神里綾華、宵宮、妮露、愛可菲）以 AI 工具生成，姿勢參考上面的影片。</p>')
        s += ('<p data-ja="構図だけを参考にしてキャラクターを入れ替えたところは、キャラクターの姿を『原神』の公式立ち絵に合わせています。" '
              'data-en="Where only the composition was borrowed and the character swapped, the character follows the official Genshin Impact artwork.">'
              '只參考構圖、換了角色的地方，角色的樣子參考《原神》的官方立繪。</p>')
        s += ('<p class="rf-fine" data-ja="キャラクターの著作権は HoYoverse／miHoYo に帰属します。非営利の授業課題です。" '
              'data-en="Characters © HoYoverse / miHoYo. A non-commercial class assignment.">'
              '角色著作權屬於 HoYoverse／米哈遊。本作品為非營利課堂作業。</p>')
        s += frame + '</div>\n'
        return s
    wk = WORKS[key]
    ow, oh = crop(key, w, h)
    s += ('<a class="rf-p" href="%s" target="_blank" rel="noopener" style="%s;%s" '
          'aria-label="%s（%s）" data-aria-ja="%s（%s）" data-aria-en="%s (%s)">' % (
              wk['work'], pos, clip, esc(wk['char'][0]), esc(wk['artist']), esc(wk['char'][1]), esc(wk['artist']),
              esc(wk['char'][2]), esc(wk['artist'])))
    s += '<img src="images/menu/refs/%s.webp" width="%d" height="%d" alt="" decoding="async">' % (key, ow, oh)
    s += frame + '</a>\n'
    css = page_cap(loc, x, y, w, h, wk['cap'])
    s += ind + ('<a class="rf-cap" href="%s" target="_blank" rel="noopener" style="%s">%s<b>%s</b><i>pixiv</i></a>\n' % (
        wk['user'], css, tr(wk['char'], cls='rf-char'), esc(wk['artist'])))
    return s


def build():
    ind = '        '
    out = []
    n = len(PAGES)
    for i, panels in enumerate(PAGES):
        out.append('      <div class="rf-page%s" data-page="%d">\n' % (' on' if i == 0 else '', i + 1))
        for key, pts in panels:
            out.append(panel(key, pts, ind))
        out.append('      </div>\n')
    block = ''.join(out)
    with open(HTML, 'rb') as f:
        doc = f.read().decode('utf-8')
    a, b = '<!-- refs:begin -->', '<!-- refs:end -->'
    i, j = doc.index(a), doc.index(b)
    nl = '\r\n' if '\r\n' in doc else '\n'
    block = block.replace('\n', nl)
    doc = doc[:i + len(a)] + nl + block + '      ' + doc[j:]
    with open(HTML, 'wb') as f:
        f.write(doc.encode('utf-8'))
    print('wrote %d pages into references.html' % n)


if __name__ == '__main__':
    build()
