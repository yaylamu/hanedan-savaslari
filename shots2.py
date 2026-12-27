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
import sys
APPS=sys.argv[1:]
def it(n,a,done=False,q='',p=0): return {'id':n,'n':n,'q':q,'p':p,'a':a,'done':done}
SEED['alisveris']={'lists':[{'id':1,'name':'Market','items':[it('Domates','meyve',q='1 kg',p=45),it('Muz','meyve',p=70),it('Tavuk göğüs','et',q='1 kg',p=210),it('Süt','sut',q='2 lt',p=80,done=True),it('Yumurta','sut',q='30 adet',p=165),it('Ekmek','firin',done=True,p=15),it('Makarna','kuru',q='2 paket',p=50),it('Bulaşık deterjanı','temizlik',p=120),it('Diş macunu','kisisel',p=75)]},{'id':2,'name':'Pazar','items':[it('Elma','meyve'),it('Ispanak','meyve')]}],'active':1,'freq':{'süt':{'n':'Süt','c':9},'ekmek':{'n':'Ekmek','c':12},'yumurta':{'n':'Yumurta','c':6},'peynir':{'n':'Peynir','c':5},'çay':{'n':'Çay','c':3}}}
def bi(n,g,d=False): return {'id':n,'n':n,'g':g,'done':d}
SEED['bavul']={'active':1,'trips':[{'id':1,'name':'Antalya','date':iso(9),'items':[bi('Kimlik / pasaport','Belgeler',True),bi('Bilet / biniş kartı','Belgeler',True),bi('Otel rezervasyonu','Belgeler'),bi('Telefon şarj aleti','Elektronik',True),bi('Powerbank','Elektronik'),bi('Mayo / bikini','Deniz / tatil',True),bi('Güneş kremi','Deniz / tatil'),bi('Güneş gözlüğü','Deniz / tatil',True),bi('Şapka','Deniz / tatil'),bi('Plaj havlusu','Deniz / tatil')]},{'id':2,'name':'Uludağ','date':iso(40),'items':[bi('Mont','Kış / kayak')]}]}
SEED['elektrik']={'price':3.2,'dev':[{'id':1,'n':'Buzdolabı (A++)','w':150,'hrs':8,'cnt':1},{'id':2,'n':'Çamaşır makinesi','w':2000,'hrs':1,'cnt':1},{'id':3,'n':'Klima (12.000 BTU)','w':1100,'hrs':4,'cnt':1},{'id':4,'n':'Televizyon (LED)','w':100,'hrs':5,'cnt':1},{'id':5,'n':'LED ampul','w':9,'hrs':5,'cnt':8},{'id':6,'n':'Termosifon','w':2000,'hrs':1.5,'cnt':1}],'meter':[]}
def dk(off=0):
    t=time.localtime(now/1000+off*86400); return f"{t.tm_year}-{t.tm_mon}-{t.tm_mday}"
SEED['su']={'p':{'kg':72,'active':True,'hot':False},'cup':330,'rem':{'on':True,'start':'09:00','end':'22:00','every':90},'log':{dk(0):[{'t':now-3600000*k,'ml':m} for k,m in enumerate([330,200,500,330,200])],**{dk(-i):[{'t':now-i*86400000,'ml':v}] for i,v in [(1,2600),(2,1900),(3,2900),(4,2400),(5,1500),(6,2700)]}}}
SEED['ilac']={'meds':[{'id':1,'name':'Vitamin D','dose':'1 damla','times':['09:00'],'stock':24,'color':'#f59e0b','on':True,'note':'Tok karnına'},{'id':2,'name':'Omega 3','dose':'1 kapsül','times':['09:00','21:00'],'stock':4,'color':'#3b82f6','on':True,'note':''},{'id':3,'name':'Demir','dose':'1 tablet','times':['13:00'],'stock':30,'color':'#ef4444','on':True,'note':'Aç karnına'}],'taken':{dk(0):{'1@09:00':'ok','2@09:00':'ok'},dk(-1):{'1@09:00':'ok','2@09:00':'ok','2@21:00':'ok','3@13:00':'skip'}}}
SEED['abonelik']={'subs':[{'id':1,'name':'Netflix','price':229.99,'cycle':'m','day':5,'month':1,'cat':'dizi','remind':True},{'id':2,'name':'Spotify','price':99.99,'cycle':'m','day':12,'month':1,'cat':'muzik','remind':True},{'id':3,'name':'Ev interneti','price':449,'cycle':'m','day':20,'month':1,'cat':'internet','remind':True},{'id':4,'name':'Spor salonu','price':1500,'cycle':'m','day':1,'month':1,'cat':'spor','remind':False},{'id':5,'name':'iCloud+','price':39.99,'cycle':'m','day':28,'month':1,'cat':'bulut','remind':True},{'id':6,'name':'Xbox Game Pass','price':329,'cycle':'m','day':15,'month':1,'cat':'oyun','remind':True}]}
SEED['borc']={'recs':[{'id':1,'who':'Ahmet','amt':1500,'dir':'in','note':'Ödünç','at':now-9*86400000,'due':iso(5),'paid':[{'amt':500,'at':now-2*86400000}]},{'id':2,'who':'Zeynep','amt':750,'dir':'out','note':'Kira payı','at':now-4*86400000,'due':'','paid':[]},{'id':3,'who':'Mehmet','amt':320,'dir':'in','note':'Market','at':now-86400000,'due':'','paid':[]},{'id':4,'who':'Ayşe','amt':200,'dir':'in','note':'Yemek','at':now-20*86400000,'due':'','paid':[{'amt':200,'at':now-10*86400000}]}]}
SEED['kronometre']={'sw':{'acc':227340,'run':False,'t0':0,'laps':[227340,171200,112900,58300]},'tm':{'rest':540,'run':False,'end':0,'label':'🥚 Katı yumurta'}}
SEED['kira']={'c':[{'id':1,'name':'Kadıköy daire','rent':28000,'date':iso(-340)},{'id':2,'name':'Dükkan','rent':45000,'date':iso(-200)}]}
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
