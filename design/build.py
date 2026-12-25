import sys, os
sys.path.insert(0,'.')
from cut import cutout, trim, components
from PIL import Image, ImageEnhance
os.makedirs('../public/spr',exist_ok=True); os.makedirs('../store',exist_ok=True)
def save(arr,name,size):
    im=Image.fromarray(arr) if not isinstance(arr,Image.Image) else arr; im.thumbnail(size,Image.LANCZOS); im.save(f'../public/spr/{name}.webp',quality=90)
a=cutout('raw/en.png'); H,W=a.shape[:2]
cell=lambda r,c: trim(a[int(r*H/4):int((r+1)*H/4), int(c*W/8):int((c+1)*W/8)])
for k,(r,c) in {'goblin':(0,0),'wolf':(0,2),'orc':(0,4),'bat':(0,6),'troll':(2,0),'skeleton':(2,2),'imp':(2,4)}.items(): save(cell(r,c),'e_'+k,(150,150))
og=components(a[int(2*H/4):, int(5*W/8):],2)[0]; save(og,'e_ogre',(260,260))
t=components(cutout('raw/tw.png'),8)
for k,p in zip(['t_wood','t_stone','t_bronze','t_iron','t_arcane','t_ice','t_catapult','t_royal'],t): save(p,k,(170,200))
d=components(cutout('raw/dec.jpg'),8)
for k,p in zip(['d_tree','d_pine','d_rock','d_bush','d_pond','d_flowers','d_stump','d_gate'],d): save(p,k,(200,200))
g=Image.open('raw/grass.jpg').convert('RGB').resize((512,512),Image.LANCZOS)
g=ImageEnhance.Color(g).enhance(0.75); g=ImageEnhance.Brightness(g).enhance(0.82); g.save('../public/spr/grass.jpg',quality=85)
ic=Image.open('raw/ic1.png').convert('RGB'); c=int(ic.width*0.083); ic=ic.crop((c,c,ic.width-c,ic.height-c)).resize((1024,1024),Image.LANCZOS)
ic.save('../store/icon1024.png'); ic.resize((512,512),Image.LANCZOS).save('../store/icon512.png'); ic.resize((400,400),Image.LANCZOS).save('../public/spr/hero.webp',quality=88)
f=Image.open('raw/feat.png').convert('RGB'); w,h=f.size; cw=int(h*9/16); f.crop((w-cw-int(w*0.08),0,w-int(w*0.08),h)).resize((540,960),Image.LANCZOS).save('../public/spr/feat_bg.jpg',quality=80)
