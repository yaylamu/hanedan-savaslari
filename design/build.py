import sys, numpy as np, cv2
from PIL import Image
sys.path.insert(0,'.')
from cut import cutout, trim, components
import os
SPR='../public/spr'; IC='../public/ic'
os.makedirs(SPR,exist_ok=True); os.makedirs(IC,exist_ok=True)
def save(rgba, path, maxh):
    im = Image.fromarray(rgba)
    if im.height > maxh: im = im.resize((round(im.width*maxh/im.height), maxh), Image.LANCZOS)
    im.save(path, 'WEBP', quality=88, method=6)
for k,h in [('p_sword',160),('p_archer',160),('p_knight',200),('p_lord',200),('e_axe',160),('e_archer',160),('boss',360),('fort',420),('gate_b',300),('gate_r',300)]:
    save(trim(cutout(f'raw/{k}.img', soft=k.startswith('p_') or k.startswith('e_') or k=='boss')), f'{SPR}/{k}.webp', h)
props = components(trim(cutout('raw/props.img', soft=True)), 6)
for k,r in zip(['tree','pine','rock','spikes','barrels','tower'], props): save(r, f'{SPR}/{k}.webp', 260)
icons = components(trim(cutout('raw/icons.img')), 8)
for k,r in zip(['coin','gem','sword','shield','heart','troops','crown','chest'], icons): save(r, f'{IC}/{k}.webp', 128)
for k in ['road','grass']:
    im = Image.open(f'raw/{k}.img').convert('RGB').resize((512,512), Image.LANCZOS)
    if k=='grass':
        a=np.array(im).astype(np.float32); g=a.mean(2,keepdims=True); a=g+(a-g)*0.8; im=Image.fromarray(a.clip(0,255).astype(np.uint8))
    im.save(f'{SPR}/{k}.webp','WEBP',quality=85)
print('ok')
