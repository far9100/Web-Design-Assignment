"""聲音頁的金色台階：預先渲染成圖片。

    python screens/menu/dev/render_stairs.py

用 Chrome 打開 dev/sound-planks.html，一次畫一階（透明背景），裁成 SoundStairs.box() 的範圍截圖，
存成 images/menu/stairs/plank-0.webp … plank-7.webp（2 倍解析度，網頁上縮成設計座標的大小）。

為什麼要預先渲染：台階原本是網頁即時畫的 SVG（漸層、兩種高斯模糊、遮罩、混色、一道一直在移動的反光），
反光每動一格、音量每改一次亮度，整片 SVG 都要重畫；內顯上每格 35–50 ms，靜止只有 30 fps 左右，拖音量時更慢。
變成圖片之後，亮度只是改圖片的不透明度、反光只是平移一塊漸層，都交給 GPU 合成，不用重畫。

台階的位置在 screens/menu/js/sound-stairs.js（網頁和這裡共用），改了那裡要重跑這個腳本。
需要 Playwright（用電腦上已安裝的 Chrome）和 Pillow。"""
import io, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[3]
PAGE = pathlib.Path(__file__).resolve().parent / 'sound-planks.html'
OUT = ROOT / 'images' / 'menu' / 'stairs'
SCALE = 2

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome')
        pg = b.new_page(viewport={'width': 1672, 'height': 941}, device_scale_factor=SCALE)
        pg.goto(PAGE.as_uri())
        boxes = pg.evaluate('BOXES')
        for k, bx in enumerate(boxes):
            pg.goto(PAGE.as_uri() + '?k=%d' % k)
            png = pg.screenshot(omit_background=True, clip={'x': bx['x'], 'y': bx['y'], 'width': bx['w'], 'height': bx['h']})
            im = Image.open(io.BytesIO(png)).convert('RGBA')
            dst = OUT / ('plank-%d.webp' % k)
            im.save(dst, quality=92, method=6)
            print(dst.relative_to(ROOT), im.size, bx)
        b.close()

if __name__ == '__main__':
    main()
