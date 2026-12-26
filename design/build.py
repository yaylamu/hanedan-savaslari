import sys, os
from PIL import Image
sys.path.insert(0,'.')
from cut import cutout, components
os.makedirs('../public/spr',exist_ok=True)
K=['tea','coffee','simit','lokum','ayran','sahlep','baklava','juice']
for name,pref,size,n in [('raw/it.png','i_',(120,120),8),('raw/st.png','s_',(180,150),8)]:
    parts=components(cutout(name),n)
    for k,p in zip(K,parts):
        im=Image.fromarray(p); im.thumbnail(size,Image.LANCZOS); im.save(f'../public/spr/{pref}{k}.webp',quality=90)
parts=components(cutout('raw/cu.png'),8)
for i,p in enumerate(parts):
    im=Image.fromarray(p); im.thumbnail((180,220),Image.LANCZOS); im.save(f'../public/spr/c{i}.webp',quality=90)
bg=Image.open('raw/bg.png').convert('RGB'); bg=bg.resize((720,int(720*bg.height/bg.width)),Image.LANCZOS); bg.save('../public/spr/bg.jpg',quality=82)
a=Image.open('raw/ic2.png').convert('RGB'); c=int(a.width*0.083)
ic=a.crop((c,c,a.width-c,a.height-c)).resize((1024,1024),Image.LANCZOS)
os.makedirs('../store',exist_ok=True); ic.save('../store/icon1024.png'); ic.resize((512,512),Image.LANCZOS).save('../store/icon512.png')
ic.resize((400,400),Image.LANCZOS).save('../public/spr/hero.webp',quality=88)
