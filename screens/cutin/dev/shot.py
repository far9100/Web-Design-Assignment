"""Headless check of the cut-in screen: python screens/cutin/dev/shot.py /abs/D2_index.html /abs/out/prefix"""
import asyncio, sys, json
from playwright.async_api import async_playwright

PAGE, OUT = sys.argv[1], sys.argv[2]
W, H = 1600, 900


async def stage_xy(pg, x, y):
    r = await pg.evaluate("(()=>{const b=document.getElementById('cutin-stage').getBoundingClientRect();return [b.left,b.top,b.width,b.height]})()")
    return r[0] + x * r[2] / W, r[1] + y * r[3] / H


async def settle(pg, ms=1600):
    await pg.wait_for_timeout(ms)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome',
                                    args=['--allow-file-access-from-files'])
        errs = []
        for name, vw, vh in [('169', 1600, 900), ('32', 1200, 800), ('wide', 1800, 700)]:
            pg = await b.new_page(viewport={'width': vw, 'height': vh})
            pg.on('pageerror', lambda e: errs.append('pageerror ' + str(e)))
            pg.on('console', lambda m: m.type in ('error', 'warning') and errs.append(m.type + ' ' + m.text))
            await pg.goto('file://' + PAGE)
            await pg.evaluate("localStorage.clear()")
            await pg.reload()
            await settle(pg, 3800)
            await pg.screenshot(path=f'{OUT}-{name}-a.png')
            if name != '169':
                await pg.close(); continue

            # click main -> colour
            x, y = await stage_xy(pg, 1150, 470)
            await pg.mouse.click(x, y); await settle(pg)
            await pg.screenshot(path=f'{OUT}-{name}-b-color.png')
            # click bottom -> next, mid-transition shot
            x, y = await stage_xy(pg, 300, 860)
            await pg.mouse.click(x, y); await pg.wait_for_timeout(110)
            await pg.screenshot(path=f'{OUT}-{name}-c-mid.png')
            await settle(pg)
            await pg.screenshot(path=f'{OUT}-{name}-d-next.png')
            # hover top panel + open Q panel
            await pg.keyboard.press('q')
            x, y = await stage_xy(pg, 900, 80)
            await pg.mouse.move(x, y); await settle(pg, 400)
            await pg.screenshot(path=f'{OUT}-{name}-e-dev.png')
            # drag upper ray
            x0, y0 = await stage_xy(pg, 1200, 470 - 1240 * 0.2867)
            x1, y1 = await stage_xy(pg, 1200, 120)
            await pg.mouse.move(x0, y0); await pg.mouse.down()
            await pg.mouse.move(x1, y1, steps=8); await pg.mouse.up()
            await settle(pg, 400)
            st = await pg.evaluate("JSON.stringify(M._debug.st())")
            print('state after ray drag', st)
            await pg.screenshot(path=f'{OUT}-{name}-f-ray.png')
            # fps during continuous transitions
            fps = await pg.evaluate("""new Promise(r=>{let n=0,t0=performance.now();
              const iv=setInterval(()=>M._debug.go(1),250);
              function f(){n++; if(n<120) requestAnimationFrame(f); else {clearInterval(iv); r(120000/(performance.now()-t0));}}
              requestAnimationFrame(f);})""")
            print('fps during transitions %.1f' % fps)
            await pg.close()
        await b.close()
        print('errors:', json.dumps(errs, ensure_ascii=False, indent=1) if errs else 'none')

asyncio.run(main())
