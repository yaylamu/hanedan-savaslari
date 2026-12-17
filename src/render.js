// Şehir ve dünya haritası çizimi (izometrik)
import { S, now, lv, pending, prodPerHour, isVisible, visibleRadius, marchPos, objById, HOME } from './state.js';
import { BUILDINGS, PLOTS, CITY_W, CITY_H, WORLD_W, WORLD_H, NODE_TYPES, RIVALS, HEROES } from './data.js';
import { spr, iconImg } from './sprites.js';

export const TW = 64, TH = 32;
export const cam = { x: 0, y: 0, z: 1 };
export const toScreen = (gx, gy) => ({ x: (gx - gy) * TW / 2, y: (gx + gy) * TH / 2 });
export function toGridF(wx, wy) { return { x: (wy / (TH / 2) + wx / (TW / 2)) / 2, y: (wy / (TH / 2) - wx / (TW / 2)) / 2 }; }
export function screenToWorld(sx, sy, W, H) { return { x: (sx - W / 2) / cam.z + cam.x, y: (sy - H / 2) / cam.z + cam.y }; }
export function worldToScreen(wx, wy, W, H) { return { x: (wx - cam.x) * cam.z + W / 2, y: (wy - cam.y) * cam.z + H / 2 }; }

function diamond(c, gx, gy, w = 1, h = 1) {
  const a = toScreen(gx, gy), b = toScreen(gx + w, gy), d = toScreen(gx + w, gy + h), e = toScreen(gx, gy + h);
  c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(d.x, d.y); c.lineTo(e.x, e.y); c.closePath();
}
export const SIZE = k => (k === 'kale' ? 3 : 2);
const TOPS = new Map();
export function topOf(key) { return TOPS.get(key); }

function tileSprite(c, key, gx, gy, size, scale = 1, alpha = 1) {
  const s = spr(key); if (!s) return null;
  const k = (size * TW * scale) / s.tw;
  const b = toScreen(gx + size, gy + size);
  const x = b.x - s.cx * k, y = b.y - s.by * k + s.slab * k * 0.55;
  if (alpha < 1) c.globalAlpha = alpha;
  c.drawImage(s.im, x, y, s.w * k, s.h * k);
  c.globalAlpha = 1;
  return y + s.top * k;
}
function freeSprite(c, key, gx, gy, width) {
  const s = spr(key); if (!s) return null;
  const k = width / s.w; const m = toScreen(gx + 0.5, gy + 0.5);
  const y = m.y + 8 - s.h * k;
  c.drawImage(s.im, m.x - s.w * k / 2, y, s.w * k, s.h * k);
  return y;
}
export function drawIcon(c, key, x, y, size) {
  const im = iconImg(key); if (!im) return;
  const k = size / Math.max(im.width, im.height);
  c.drawImage(im, x - im.width * k / 2, y - im.height * k / 2, im.width * k, im.height * k);
}
function bubble(c, x, y, icon, t) {
  const r = 17 + Math.sin(t * 5) * 1.2;
  c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.arc(x + 1, y + 2, r, 0, 7); c.fill();
  c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.beginPath(); c.moveTo(x - 6, y + r - 3); c.lineTo(x, y + r + 7); c.lineTo(x + 6, y + r - 3); c.fill();
  drawIcon(c, icon, x, y, 26);
}
function bar(c, x, y, p, col = '#7cd651') {
  c.fillStyle = 'rgba(0,0,0,.55)'; c.beginPath(); c.roundRect(x - 26, y - 5, 52, 10, 5); c.fill();
  c.fillStyle = col; c.beginPath(); c.roundRect(x - 25, y - 4, 50 * Math.max(0.04, Math.min(1, p)), 8, 4); c.fill();
}
function badge(c, x, y, text, col = '#2a3f6b') {
  c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = Math.max(20, c.measureText(text).width + 10);
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.roundRect(x - w / 2 + 1, y - 8, w, 18, 9); c.fill();
  c.fillStyle = col; c.strokeStyle = '#f5d27a'; c.lineWidth = 2; c.beginPath(); c.roundRect(x - w / 2, y - 9, w, 18, 9); c.fill(); c.stroke();
  c.fillStyle = '#fff'; c.fillText(text, x, y + 0.5);
}

let GP = { pat: null, ctx: null };
function ground(c, w, h, dark) {
  const g = spr('grass');
  if (g) {
    if (!GP.pat || GP.ctx !== c) { GP.pat = c.createPattern(g.im, 'repeat'); GP.pat.setTransform(new DOMMatrix().scale(0.3)); GP.ctx = c; }
    diamond(c, -8, -8, w + 16, h + 16); c.fillStyle = GP.pat; c.fill();
    if (dark) { c.fillStyle = 'rgba(10,25,5,.35)'; c.fill(); diamond(c, 0, 0, w, h); c.fillStyle = GP.pat; c.fill(); }
  } else { diamond(c, 0, 0, w, h); c.fillStyle = '#6c9a3c'; c.fill(); }
}

/* ---------------- ŞEHİR ---------------- */
export function cityHit(gx, gy) {
  for (const k of Object.keys(PLOTS)) { const [x, y] = PLOTS[k], s = SIZE(k); if (gx >= x && gx < x + s && gy >= y && gy < y + s) return k; }
  return null;
}
export function drawCity(c, W, H, opts) {
  const t = now(), anim = performance.now() / 1000, d = S.data;
  c.save(); c.translate(W / 2, H / 2); c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y);
  ground(c, CITY_W, CITY_H, true);
  // Yollar: kaleden binalara
  c.strokeStyle = 'rgba(196,164,112,.75)'; c.lineWidth = 10; c.lineCap = 'round';
  const hub = toScreen(PLOTS.kale[0] + 1.5, PLOTS.kale[1] + 1.5);
  for (const k of Object.keys(PLOTS)) { if (k === 'kale') continue; const [x, y] = PLOTS[k]; const p = toScreen(x + 1, y + 1); c.beginPath(); c.moveTo(hub.x, hub.y); c.lineTo(p.x, hub.y + (p.y - hub.y) * 0.5); c.lineTo(p.x, p.y); c.stroke(); }
  // Surlar (kale seviyesi kadar güçlü görünür)
  const keys = Object.keys(PLOTS).sort((a, b) => (PLOTS[a][0] + PLOTS[a][1] + SIZE(a)) - (PLOTS[b][0] + PLOTS[b][1] + SIZE(b)));
  const hall = lv('kale');
  for (const k of keys) {
    const [x, y] = PLOTS[k], s = SIZE(k), l = d.b[k], B = BUILDINGS[k];
    const q = d.builders.find(b => b && b.key === k);
    let top;
    if (l > 0 || q) {
      top = tileSprite(c, k, x, y, s, k === 'kale' ? 1.05 : 1.08, l === 0 ? 0.55 : 1);
    } else {
      const avail = B.unlock <= hall;
      diamond(c, x + 0.1, y + 0.1, s - 0.2, s - 0.2); c.fillStyle = avail ? 'rgba(150,110,60,.55)' : 'rgba(60,60,60,.35)'; c.fill();
      c.strokeStyle = avail ? 'rgba(255,230,150,.9)' : 'rgba(255,255,255,.25)'; c.setLineDash([5, 4]); c.lineWidth = 2; c.stroke(); c.setLineDash([]);
      const m = toScreen(x + s / 2, y + s / 2);
      if (avail) { c.fillStyle = '#f5b923'; c.beginPath(); c.arc(m.x, m.y - 6, 13 + Math.sin(anim * 4) * 1.5, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 20px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('+', m.x, m.y - 5); }
      else { c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.arc(m.x, m.y - 6, 12, 0, 7); c.fill(); c.fillStyle = '#ddd'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.fillText(B.unlock, m.x, m.y - 5); }
      top = m.y - 24;
    }
    const m = toScreen(x + s / 2, y + s / 2);
    TOPS.set(k, top ?? m.y - 40);
    if (opts.highlight === k) { diamond(c, x, y, s, s); c.strokeStyle = `rgba(255,240,120,${0.5 + Math.sin(anim * 6) * 0.4})`; c.lineWidth = 4; c.stroke(); }
    if (l > 0) badge(c, toScreen(x + s, y + s / 2).x - 4, toScreen(x + s, y + s / 2).y + 4, String(l));
  }
  // Durum balonları
  for (const k of keys) {
    const [x, y] = PLOTS[k], s = SIZE(k), m = toScreen(x + s / 2, y + s / 2);
    const top = Math.min(TOPS.get(k) ?? m.y - 40, m.y - 30);
    const q = d.builders.find(b => b && b.key === k);
    if (q) { bar(c, m.x, top - 8, 1 - (q.endAt - t) / q.dur, '#f5b923'); drawIcon(c, 'hourglass', m.x - 34, top - 8, 20); continue; }
    const B = BUILDINGS[k];
    if (B.kind === 'prod' && lv(k) > 0) {
      const p = pending(k);
      if (p >= Math.max(30, prodPerHour(k) * 0.08)) bubble(c, m.x, top - 18, B.res, anim + x);
    }
    const tr = d.training[k];
    if (tr) { bar(c, m.x, top - 8, 1 - (tr.endAt - t) / tr.dur); drawIcon(c, 'shield', m.x - 34, top - 8, 20); }
    if (k === 'sifahane' && d.healing) { bar(c, m.x, top - 8, 1 - (d.healing.endAt - t) / d.healing.dur, '#4fc3f7'); }
    if (k === 'akademi' && d.researching) { bar(c, m.x, top - 8, 1 - (d.researching.endAt - t) / d.researching.dur, '#b388ff'); drawIcon(c, 'scroll', m.x - 34, top - 8, 20); }
  }
  // Uçan ödüller
  if (opts.floaters) for (const f of opts.floaters) {
    c.globalAlpha = Math.max(0, 1 - f.age / f.life);
    drawIcon(c, f.icon, f.x, f.y - f.age * 45, 28);
    if (f.text) { c.font = 'bold 16px sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.65)'; c.strokeText(f.text, f.x + 16, f.y - f.age * 45); c.fillStyle = '#fff'; c.fillText(f.text, f.x + 16, f.y - f.age * 45); }
    c.globalAlpha = 1;
  }
  c.restore();
}

/* ---------------- DÜNYA ---------------- */
export function objSprite(o) {
  if (o.kind === 'node') return NODE_TYPES[o.type].sprite;
  if (o.kind === 'barb') return 'm_barb';
  if (o.kind === 'city') return RIVALS[o.ri].sprite;
  if (o.kind === 'fort') return 'sur';
  if (o.kind === 'boss') return 'm_boss';
  return null;
}
export function objSize(o) { return o.kind === 'boss' ? 2 : 1; }
export function worldHit(wx, wy) {
  const g = toGridF(wx, wy);
  const gx = Math.floor(g.x), gy = Math.floor(g.y);
  if (Math.abs(gx - HOME[0]) <= 1 && Math.abs(gy - HOME[1]) <= 1) return { kind: 'home' };
  let best = null, bd = 9;
  for (const o of S.data.world.objs) {
    const s = objSize(o); const cx = o.x + s / 2, cy = o.y + s / 2;
    const dd = Math.hypot(g.x - cx, g.y - cy) / s;
    if (dd < 0.85 && dd < bd) { bd = dd; best = o; }
  }
  // Seferler
  for (const m of S.data.marches) { const [x, y] = marchPos(m); if (Math.hypot(g.x - x, g.y - y) < 0.7) return { kind: 'march', m }; }
  return best;
}
export function drawWorld(c, W, H, opts) {
  const anim = performance.now() / 1000, d = S.data;
  c.save(); c.translate(W / 2, H / 2); c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y);
  ground(c, WORLD_W, WORLD_H, false);
  // Görünür bölge dışını karart
  const all = [];
  for (const [x, y, k] of d.world.deco) all.push({ x, y, s: 1, deco: k });
  for (const o of d.world.objs) all.push({ x: o.x, y: o.y, s: objSize(o), o });
  all.push({ x: HOME[0] - 1, y: HOME[1] - 1, s: 3, home: true });
  all.sort((a, b) => (a.x + a.y + a.s) - (b.x + b.y + b.s));
  for (const it of all) {
    if (it.deco) { const w = it.deco === 't_mountain' ? 78 : it.deco === 't_pines' || it.deco === 't_oak' ? 54 : 64; freeSprite(c, it.deco, it.x, it.y, w); continue; }
    if (it.home) { tileSprite(c, 'kale', it.x, it.y, 3, 1.05); const m = toScreen(HOME[0] + 0.5, HOME[1] + 2.2); badge(c, m.x, m.y, 'Lv ' + lv('kale'), '#1e6b3a'); continue; }
    const o = it.o, vis = isVisible(o.x, o.y);
    const top = tileSprite(c, objSprite(o), o.x, o.y, it.s, o.kind === 'city' || o.kind === 'fort' ? 1.25 : 1.1, vis ? 1 : 0.85);
    if (!vis) continue;
    const m = toScreen(o.x + it.s / 2, o.y + it.s);
    const col = o.kind === 'node' ? '#5a4a2a' : o.kind === 'barb' ? '#8a2b1b' : o.kind === 'city' ? '#5b2d8a' : o.kind === 'boss' ? '#000' : '#8a5a1b';
    const beaten = (o.kind === 'city' && o.beatenAt && now() - o.beatenAt < 1800);
    badge(c, m.x, m.y + 2, (o.kind === 'node' ? '' : 'Lv ') + o.lv, beaten ? '#666' : col);
    if (opts.selected === o.id) { diamond(c, o.x, o.y, it.s, it.s); c.strokeStyle = '#ffe680'; c.lineWidth = 3; c.stroke(); }
    if (d.marches.some(mm => mm.target === o.id && mm.phase === 'gather')) { const p = toScreen(o.x + it.s / 2, o.y); drawIcon(c, NODE_TYPES[o.type]?.res || 'shield', p.x, (top ?? p.y) - 10 + Math.sin(anim * 3) * 2, 24); }
  }
  // Sis
  const r = visibleRadius();
  const hc = toScreen(HOME[0] + 0.5, HOME[1] + 0.5);
  c.save();
  diamond(c, -8, -8, WORLD_W + 16, WORLD_H + 16);
  c.ellipse(hc.x, hc.y, r * TW / 2 * Math.SQRT2, r * TH / 2 * Math.SQRT2, 0, 0, Math.PI * 2, true);
  c.fillStyle = 'rgba(20,24,40,.55)'; c.fill('evenodd');
  c.restore();
  // Seferler
  for (const m of d.marches) {
    const [x, y] = marchPos(m);
    const a = toScreen(HOME[0] + 0.5, HOME[1] + 0.5), b = toScreen(m.tx + 0.5, m.ty + 0.5), p = toScreen(x + 0.5, y + 0.5);
    c.strokeStyle = m.phase === 'back' ? 'rgba(120,220,255,.8)' : 'rgba(255,220,90,.9)'; c.lineWidth = 3; c.setLineDash([8, 6]); c.lineDashOffset = -anim * 30;
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(p.x, p.y + 4, 16, 7, 0, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y - 14, 18, 0, 7); c.fill();
    drawIcon(c, HEROES[m.hero].portrait, p.x, p.y - 14, 34);
  }
  c.restore();
}
export function centerOn(gx, gy) { const s = toScreen(gx, gy); cam.x = s.x; cam.y = s.y; }
