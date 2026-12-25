import sys, os
from PIL import Image
sys.path.insert(0,'.')
from cut import cutout, trim, components
os.makedirs('../public/spr',exist_ok=True)
K=['tomato','cucumber','pepper','eggplant','tangerine','watermelon','strawberry','cheese','olive','honey']
parts=components(cutout('raw/st2.png'),10)
for k,p in zip(K,parts):
    im=Image.fromarray(p); im.thumbnail((300,300),Image.LANCZOS); im.save(f'../public/spr/s_{k}.webp',quality=90); print('s',k,im.size)
parts=components(cutout('raw/ic.png'),10)
for k,p in zip(K,parts):
    im=Image.fromarray(p); im.thumbnail((96,96),Image.LANCZOS); im.save(f'../public/spr/p_{k}.webp',quality=90)
parts=components(cutout('raw/cu1.png'),8)
for i,p in enumerate(parts):
    im=Image.fromarray(p); im.thumbnail((130,180),Image.LANCZOS); im.save(f'../public/spr/c{i}.webp',quality=90); print('c',i,im.size)
bg=Image.open('raw/bg.png').convert('RGB'); print(bg.size); bg=bg.resize((720,int(720*bg.height/bg.width)),Image.LANCZOS); bg.save('../public/spr/bg.jpg',quality=82)
