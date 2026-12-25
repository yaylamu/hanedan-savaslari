import sys, numpy as np, cv2
from PIL import Image
sys.path.insert(0,'.')
from cut import cutout, trim, components
import os
os.makedirs('../public/spr',exist_ok=True)
# yolcular
rgba = cutout('raw/pas1.png')
parts = components(rgba, 6)
names = ['red','blue','green','yellow','purple','orange']
for n,p in zip(names,parts):
    im = Image.fromarray(p); im.thumbnail((160,220), Image.LANCZOS); im.save(f'../public/spr/p_{n}.webp', quality=90)
    print(n, im.size)
# dolmuş
b = trim(cutout('raw/bus1.png'))
im = Image.fromarray(b); im.thumbnail((420,300), Image.LANCZOS); im.save('../public/spr/bus.png'); print('bus', im.size)
# arka plan
bg = Image.open('raw/bg1.png').convert('RGB'); bg = bg.resize((900, int(900*bg.height/bg.width)), Image.LANCZOS); bg.save('../public/spr/bg.jpg', quality=82); print(bg.size)
