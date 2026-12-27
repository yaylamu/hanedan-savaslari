import asyncio, sys, subprocess, os, time
from playwright.async_api import async_playwright
APPS=sys.argv[1:]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for i,a in enumerate(APPS):
            port=5600+i
            srv=subprocess.Popen(['python3','-m','http.server',str(port),'-d',f'/home/claude/apps/{a}/dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            time.sleep(0.6)
            ctx=await b.new_context(viewport={'width':405,'height':720},device_scale_factor=2.6667,locale='tr-TR')
            pg=await ctx.new_page(); errs=[]
            pg.on('pageerror',lambda e: errs.append(str(e)))
            pg.on('console',lambda m: errs.append('console:'+m.text) if m.type=='error' else None)
            await pg.goto(f'http://localhost:{port}/'); await pg.wait_for_timeout(800)
            n=await pg.locator('.tab').count()
            for t in range(max(1,n)):
                if n: await pg.locator('.tab').nth(t).click(); await pg.wait_for_timeout(300)
                # tüm butonlara bas (kura vb.), sonra ekran görüntüsü
                await pg.screenshot(path=f'/home/claude/store/{a}_ss{t}.png')
            print(a,n,'errors:',[e for e in errs if 'favicon' not in e][:3])
            await ctx.close(); srv.terminate()
        await b.close()
asyncio.run(main())
