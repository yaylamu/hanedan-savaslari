import sys, json, os
sys.path.insert(0, '.')
from cut import *
import numpy as np
from PIL import Image, ImageEnhance
OUT = '/home/claude/hanedan/public'
os.makedirs(OUT + '/spr', exist_ok=True); os.makedirs(OUT + '/ic', exist_ok=True)
man = {'sprites': {}, 'icons': []}
def largest(rgba):
    comps = components(rgba, 1)
    return comps[0]
def save_sprite(name, rgba, maxw=360, tile=True):
    im = Image.fromarray(rgba)
    if im.width > maxw: im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
    a = np.array(im)[:, :, 3]
    h, w = a.shape
    ys, xs = np.where(a > 40)
    by = int(ys.max())
    meta = {'w': w, 'h': h, 'top': int(ys.min()), 'by': by}
    if tile:
        # karo genişliği: alt %35'teki opak piksellerin yatay yayılımı
        band = a[int(by - (by - ys.min()) * 0.35):by + 1]
        cols = np.where((band > 40).any(0))[0]
        meta['tw'] = int(cols.max() - cols.min()); meta['cx'] = float((cols.max() + cols.min()) / 2)
        # karo kalınlığı: en alt satırdan yukarı, genişliğin %90'ına ulaşana kadar
        slab = 0
        for y in range(by, int(ys.min()), -1):
            row = np.where(a[y] > 40)[0]
            if len(row) and row.max() - row.min() > meta['tw'] * 0.92: slab = by - y; break
        # alt köşeden yukarı, tam genişliğe ulaşılan satır = karonun yan köşeleri; üst yüzeyin alt köşesi ≈ by - slab
        meta['slab'] = 0
        # basit tahmin: elmasın yarı yüksekliği tw/4, alt köşe ile kenar satırı arası tw/4 olmalı; fazlası kalınlık
        meta['slab'] = max(0, int(slab - meta['tw'] / 4))
    if tile and h / w < 0.75:
        meta.update(tw=w, cx=w / 2, slab=int((h - w / 2) * 0.8))
    im.save(f'{OUT}/spr/{name}.webp', quality=88, method=6)
    man['sprites'][name] = meta
def save_icon(name, rgba):
    im = Image.fromarray(rgba); im.thumbnail((160, 160), Image.LANCZOS)
    im.save(f'{OUT}/ic/{name}.webp', quality=90, method=6); man['icons'].append(name)

single = ['kale','ciftlik','kereste','tasocagi','altinmadeni','kisla','okcu','ahir','atolye','sifahane','depo','akademi','kule','sur','han']
SOFT = ('kisla',)
for n in single:
    f = f'raw/{n}.img'
    if not os.path.exists(f): print('eksik', n); continue
    save_sprite(n, largest(cutout(f, soft=n in SOFT)), maxw=360)
sheets = {
 'sheet_map': (['m_food','m_wood','m_stone','m_gold','m_barb','m_boss'], 'tile'),
 'sheet_cities': (['c_red','c_green','c_purple','c_orange'], 'tile'),
 'sheet_terrain': (['t_mountain','t_hill','t_pines','t_oak','t_pond','t_ruins'], 'free'),
 'sheet_icons': (['food','wood','stone','gold','gem','hourglass','power','shield','scroll'], 'icon'),
 'sheet_units': (['u_mizrak','u_kilic','u_okcu','u_arbalet','u_atli','u_sovalye','u_mancinik','u_kocbasi'], 'icon'),
 'sheet_cmd': (['h_leyla','h_doruk','h_kaan','h_ela','h_burak','h_nur','h_karahan','h_emir'], 'icon'),
}
for sh, (names, kind) in sheets.items():
    f = f'raw/{sh}.img'
    if not os.path.exists(f): print('eksik', sh); continue
    parts = components(cutout(f), len(names))
    if len(parts) != len(names): print('UYARI', sh, len(parts))
    for n, p in zip(names, parts):
        if kind == 'icon': save_icon(n, p)
        else: save_sprite(n, p, maxw=260, tile=(kind == 'tile'))
# çim dokusu
if os.path.exists('raw/grass.img'):
    ImageEnhance.Color(ImageEnhance.Contrast(Image.open('raw/grass.img').convert('RGB')).enhance(0.75)).enhance(0.8).resize((512, 512), Image.LANCZOS).save(f'{OUT}/spr/grass.webp', quality=85)
    man['sprites']['grass'] = {'w': 512, 'h': 512}
json.dump(man, open('/home/claude/hanedan/src/sprites.json', 'w'))
print(len(man['sprites']), 'sprite', len(man['icons']), 'ikon')
