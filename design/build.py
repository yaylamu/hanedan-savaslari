import sys, numpy as np, cv2, os
from PIL import Image
sys.path.insert(0,'.')
from cut import cutout, trim, components
os.makedirs('../public/spr',exist_ok=True)
rgba = cutout('raw/tile2.jpg')
parts = components(rgba, 6)
names = ['red','orange','yellow','green','blue','purple']
for n,p in zip(names,parts):
    im = Image.fromarray(p)
    # kareye oturt
    s = max(im.size); c = Image.new('RGBA',(s,s),(0,0,0,0)); c.paste(im,((s-im.width)//2,(s-im.height)//2),im)
    c = c.resize((128,128), Image.LANCZOS); c.save(f'../public/spr/t_{n}.webp', quality=92); print(n, im.size)
bg = Image.open('raw/bg2.png').convert('RGB'); bg = bg.resize((900, int(900*bg.height/bg.width)), Image.LANCZOS); bg.save('../public/spr/bg.jpg', quality=82); print(bg.size)
# ikon
im=Image.open('raw/ic2.jpg').convert('RGB'); print(im.size, [im.getpixel((d,d)) for d in (60,120,180,240)])
