import sys, os, numpy as np, cv2
from PIL import Image
sys.path.insert(0,'.')
from cut import cutout, trim, components
SPR='../public/spr'; IC='../public/ic'
os.makedirs(SPR,exist_ok=True); os.makedirs(IC,exist_ok=True)
def save(rgba, path, maxw=None, maxh=None):
    im = Image.fromarray(rgba)
    if maxw and im.width > maxw: im = im.resize((maxw, round(im.height*maxw/im.width)), Image.LANCZOS)
    if maxh and im.height > maxh: im = im.resize((round(im.width*maxh/im.height), maxh), Image.LANCZOS)
    im.save(path, 'WEBP', quality=86, method=6)
    return im.size
info={}
for k in ['hall','goldmine','farm','goldstore','foodstore','barracks','camp','archer','cannon','catapult','wall','builder','mage']:
    info[k]=save(trim(cutout(f'raw/{k}.img')), f'{SPR}/{k}.webp', maxw=420 if k!='wall' else 160)
for k in ['t_warrior','t_archer','t_brute','t_bomber','t_knight']:
    info[k]=save(trim(cutout(f'raw/{k}.img', soft=True)), f'{SPR}/{k}.webp', maxh=150)
props = components(trim(cutout('raw/props.img', soft=True)), 6)
for k,r in zip(['tree','pine','pine2','rock','bush','crates'], props): info[k]=save(r, f'{SPR}/{k}.webp', maxh=200)
icons = components(trim(cutout('raw/icons.img')), 8)
for k,r in zip(['gold','food','gem','shield','star','hammer','trophy','time'], icons): save(r, f'{IC}/{k}.webp', maxh=128)
im = Image.open('raw/grass.img').convert('RGB').resize((256,256), Image.LANCZOS)
a=np.array(im).astype(np.float32); g=a.mean(2,keepdims=True); a=g+(a-g)*0.85; a=a*0.95+8
Image.fromarray(a.clip(0,255).astype(np.uint8)).save(f'{SPR}/grass.webp','WEBP',quality=82)
for k,v in info.items(): print(k,v)
