import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
D=86400000
now=int(time.time()*1000)
def iso(off): return time.strftime('%Y-%m-%d', time.localtime(now/1000+off*86400))
SEED={
 'gunsayaci': {'events':[{'id':1,'name':'Annemin doğum günü','date':iso(12),'yearly':True,'emo':'🎂'},{'id':2,'name':'Yaz tatili','date':iso(180),'yearly':False,'emo':'🏖️'},{'id':3,'name':'Evlilik yıldönümü','date':iso(64),'yearly':True,'emo':'💍'},{'id':4,'name':'Mezuniyet','date':iso(150),'yearly':False,'emo':'🎓'},{'id':5,'name':'Sigarayı bıraktım','date':iso(-41),'yearly':False,'emo':'⭐'}]},
 'kura': {'draw':{'text':'Ayşe\nMehmet\nZeynep\nAli\nElif\nBurak\nDeniz\nCan','k':1,'rep':False},'team':{'text':'Ayşe\nMehmet\nZeynep\nAli\nElif\nBurak\nDeniz\nCan','mode':'n','n':2},'hist':[{'at':now-3600000,'win':['Zeynep']},{'at':now-86400000,'win':['Ali','Elif']}]},
 'hesapbol': {'group':{'people':['Ali','Ayşe','Mehmet','Zeynep'],'exps':[{'id':1,'desc':'Otel','amt':9600,'by':'Ali','for':['Ali','Ayşe','Mehmet','Zeynep']},{'id':2,'desc':'Benzin','amt':2400,'by':'Mehmet','for':['Ali','Ayşe','Mehmet','Zeynep']},{'id':3,'desc':'Akşam yemeği','amt':3200,'by':'Ayşe','for':['Ali','Ayşe','Mehmet','Zeynep']},{'id':4,'desc':'Market','amt':1150,'by':'Zeynep','for':['Ayşe','Zeynep']}]}},
 'indirim': {'cart':[{'id':1,'name':'Kaban','price':3499,'pct':40,'qty':1},{'id':2,'name':'Kazak','price':899,'pct':30,'qty':2},{'id':3,'name':'Bot','price':2299,'pct':25,'qty':1}]},
 'vki': {'log':[{'at':now-d*D,'kg':78-d*0.0+0,'b':0} for d in []]},
 'yakit': {'log':[{'at':now-k*7*D,'odo':48200-k*520,'L':36+(k%3),'tl':(36+(k%3))*45} for k in range(6)]},
 'mesai': {'log':[{'id':k,'date':iso(-k*2),'h':[2,3,1.5,4,2,8][k%6],'type':['fm','fm','fm','fm','fm','ht'][k%6],'note':''} for k in range(8)]},
}
SEED['vki']['log']=[{'at':now-k*7*D,'kg':round(76.5+k*0.6,1),'b':round((76.5+k*0.6)/1.75**2,1)} for k in range(8)]
APPS='indirim vki kalori ortalama hesapbol yakit mevduat gebelik gunsayaci karmarji mesai beden kura'.split()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for i,a in enumerate(APPS):
            port=5700+i
            srv=subprocess.Popen(['python3','-m','http.server',str(port),'-d',f'/home/claude/apps/{a}/dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.5)
            ctx=await b.new_context(viewport={'width':405,'height':720},device_scale_factor=2.6667,locale='tr-TR')
            if a in SEED: await ctx.add_init_script(f"localStorage.setItem('{a}_v1', {json.dumps(json.dumps(SEED[a]))})")
            pg=await ctx.new_page()
            await pg.goto(f'http://localhost:{port}/'); await pg.wait_for_timeout(700)
            n=await pg.locator('.tab').count()
            for t in range(n):
                await pg.locator('.tab').nth(t).click(); await pg.wait_for_timeout(300)
                if a=='kura' and t in (0,1):
                    await pg.locator('.btn').first.click(); await pg.wait_for_timeout(1700)
                    await pg.evaluate("document.querySelector('#main').scrollTop=9999")
                if a=='hesapbol' and t==2: await pg.evaluate("document.querySelector('#main').scrollTop=735")
                if a=='indirim' and t==3: await pg.evaluate("document.querySelector('#main').scrollTop=380")
                await pg.screenshot(path=f'{a}_ss{t}.png')
            await ctx.close(); srv.terminate()
        await b.close()
asyncio.run(main())
