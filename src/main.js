// Pazar Tezgâhı — ana oyun
import './style.css';
import './pazar.css';
import { CONFIG } from './config.js';
import { tx, setLang, detectLang, getLang, nm } from './i18n.js';
import { loadSave, writeSave, haptic, nativeSetup, onBack, onPause, iap } from './platform.js';
import { sfx, setMusic, unlockAudio, audio } from './audio.js';
import { STALLS, upCost, bulkCost, maxAffordable, priceOf, serveOf, restockOf, capOf, apprenticeCost, GLOBAL, globalCost, fmt, RANKS, RANK_TR, RANK_EN, milestone } from './data.js';

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, ST = 0, SB = 0;
const OFFLINE_MAX = 4 * 3600;

/* ---------------- Kayıt ---------------- */
const fresh = () => ({ coins: 0, gems: 15, total: 0, stalls: STALLS.map((s, i) => ({ lv: i === 0 ? 1 : 0, app: false, stock: i === 0 ? s.cap : 0 })),
  global: [0, 0, 0], boostUntil: 0, double: false, rank: 0, lastSeen: Date.now(), lastGift: 0, buyMode: 1,
  sound: true, music: true, haptic: true, lang: null, tut: 0 });
let S = fresh();
async function save() { S.lastSeen = Date.now(); await writeSave(S); }

/* ---------------- Görseller ---------------- */
const IMG = {};
function loadImg(k, src) { return new Promise(r => { const i = new Image(); i.onload = () => { IMG[k] = i; r(); }; i.onerror = () => r(); i.src = src; }); }

/* ---------------- Çalışma durumu ---------------- */
const RT = STALLS.map(() => ({ queue: [], serveT: 0, restockT: -1, pulse: 0 }));
const customers = [];
const floaters = [];
let spawnT = 1, scrollY = 0, scrollV = 0, maxScroll = 0;
const earnLog = []; let incomeRate = 0;

const mult = () => (S.double ? 2 : 1) * (Date.now() < S.boostUntil ? 2 : 1) * (1 + 0.25 * S.global[2]);
const unlocked = () => S.stalls.filter(s => s.lv > 0).length;

function earn(v, x, y) {
  S.coins += v; S.total += v; earnLog.push({ t: performance.now(), v });
  if (x != null) floaters.push({ x, y, text: '+' + fmt(v), t: 0 });
  checkRank();
}
function checkRank() {
  let r = 0; while (r + 1 < RANKS.length && S.total >= RANKS[r + 1]) r++;
  if (r > S.rank) {
    const gain = (r - S.rank) * 10; S.rank = r; S.gems += gain; save();
    sfx('level'); haptic.good();
    toast(tx(`Yeni ünvan: ${RANK_TR[r]}! +${gain} 💎`, `New title: ${RANK_EN[r]}! +${gain} 💎`), 'good');
  }
}

/* ---------------- Yerleşim ---------------- */
let L = {};
function layout() {
  DPR = Math.min(2.5, window.devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + 'px'; cv.style.height = H + 'px';
  const cs = getComputedStyle(document.getElementById('probe'));
  ST = parseFloat(cs.paddingTop) || 0; SB = parseFloat(cs.paddingBottom) || 0;
  const SW = Math.min(W * 0.38, 190);
  const SH = SW * 0.86;
  const RH = SH + 96;
  L = { SW, SH, RH, top: ST + 128, colX: [W * 0.23, W * 0.77], walk: W / 2 };
  updMaxScroll();
}
function updMaxScroll() {
  const shown = Math.min(STALLS.length, unlocked() + 1);
  const rows = Math.ceil(shown / 2);
  maxScroll = Math.max(0, L.top + rows * L.RH + 120 - (H - SB - 86));
  scrollY = Math.min(scrollY, maxScroll);
}
function stallPos(i) { const row = (i / 2) | 0, col = i % 2; return { x: L.colX[col], y: L.top + row * L.RH, col }; }
function queueSpot(i, k) { const p = stallPos(i); return { x: L.walk + (p.col ? 26 : -26), y: p.y + L.SH * 0.72 + k * 15 }; }

/* ---------------- Simülasyon ---------------- */
function spawnCustomer() {
  const opts = [];
  S.stalls.forEach((s, i) => { if (s.lv > 0 && RT[i].queue.length < 4) opts.push({ i, w: 1 + (s.stock > 0 ? 2 : 0) }); });
  if (!opts.length) return;
  let t = Math.random() * opts.reduce((a, o) => a + o.w, 0), pick = opts[0].i;
  for (const o of opts) { t -= o.w; if (t <= 0) { pick = o.i; break; } }
  const p = stallPos(pick);
  const c = { spr: (Math.random() * 8) | 0, x: L.walk + (Math.random() - 0.5) * 20, y: p.y + L.RH + 40, i: pick, state: 'walk', a: 0, bob: Math.random() * 6 };
  RT[pick].queue.push(c);
  customers.push(c);
}
function stepSim(dt) {
  const n = unlocked();
  const interval = Math.max(0.45, 1.8 / (1 + 0.3 * (n - 1) + 0.35 * S.global[0]));
  spawnT -= dt;
  if (spawnT <= 0) { spawnT = interval * (0.7 + Math.random() * 0.6); spawnCustomer(); }
  S.stalls.forEach((s, i) => {
    if (s.lv <= 0) return;
    const rt = RT[i];
    rt.pulse = Math.max(0, rt.pulse - dt * 3);
    // dolum
    if (rt.restockT >= 0) {
      rt.restockT += dt;
      if (rt.restockT >= restockOf(i, s.lv, S.global[1])) { rt.restockT = -1; s.stock = capOf(i, s.lv); sfx('plant'); }
    } else if (s.stock <= 0 && s.app) rt.restockT = 0;
    // satış
    const front = rt.queue[0];
    if (front && front.state === 'queue' && s.stock > 0) {
      rt.serveT += dt;
      if (rt.serveT >= serveOf(i, s.lv)) {
        rt.serveT = 0; s.stock--;
        const v = priceOf(i, s.lv) * mult();
        const p = stallPos(i);
        earn(v, p.x, p.y + 10 - scrollY * 0);
        sfx('coin'); haptic.tap();
        rt.queue.shift(); front.state = 'leave'; front.happy = 1;
      }
    } else rt.serveT = Math.max(0, rt.serveT - dt);
  });
  // müşteriler
  for (const c of customers) {
    if (c.state === 'walk' || c.state === 'queue') {
      const k = RT[c.i].queue.indexOf(c);
      const t = queueSpot(c.i, k);
      const dx = t.x - c.x, dy = t.y - c.y, d = Math.hypot(dx, dy);
      if (d > 2) { const sp = Math.min(d, 110 * dt); c.x += dx / d * sp; c.y += dy / d * sp; c.moving = true; }
      else { c.moving = false; c.state = 'queue'; c.wait = (c.wait || 0) + dt; }
      // çok bekleyen müşteri gider
      if (c.state === 'queue' && c.wait > 25 && S.stalls[c.i].stock <= 0 && RT[c.i].restockT < 0) { RT[c.i].queue.splice(k, 1); c.state = 'leave'; c.sad = 1; }
    } else if (c.state === 'leave') {
      c.y += 90 * dt; c.a += dt * 1.2; c.moving = true;
    }
  }
  for (let k = customers.length - 1; k >= 0; k--) if (customers[k].a >= 1) customers.splice(k, 1);
  // gelir hızı
  const now = performance.now();
  while (earnLog.length && now - earnLog[0].t > 15000) earnLog.shift();
  const span = Math.min(15, (now - (bootT || now)) / 1000) || 1;
  incomeRate = earnLog.reduce((a, e) => a + e.v, 0) / Math.max(5, span);
}
let bootT = 0;

/* ---------------- Etkileşim ---------------- */
let hits = []; // ekran koordinatlarında: {x,y,w,h,fn}
function tapStall(i) {
  const s = S.stalls[i], rt = RT[i];
  if (s.lv <= 0) return;
  rt.pulse = 1;
  if (s.stock <= 0 && rt.restockT < 0) { rt.restockT = 0; sfx('tap'); haptic.tap(); if (S.tut === 1) { S.tut = 2; } return; }
  if (rt.restockT >= 0) { rt.restockT += restockOf(i, s.lv, S.global[1]) * 0.12; sfx('tap'); return; }
  if (rt.queue[0] && rt.queue[0].state === 'queue') { rt.serveT += serveOf(i, s.lv) * 0.3; sfx('tap'); }
}
function upgrade(i) {
  const s = S.stalls[i];
  let n = S.buyMode === 'max' ? maxAffordable(i, s.lv, S.coins).n : S.buyMode;
  if (n <= 0) n = 1;
  const cost = bulkCost(i, s.lv, n);
  if (S.coins < cost) { sfx('bad'); toast(tx('Yeterli para yok', 'Not enough money'), 'bad'); return; }
  const before = milestone(s.lv);
  S.coins -= cost; s.lv += n; sfx('build'); haptic.good();
  if (milestone(s.lv) > before) { toast(tx(`${STALLS[i].tr}: fiyatlar 2 katına çıktı!`, `${STALLS[i].en}: prices doubled!`), 'good'); sfx('level'); }
  if (S.tut === 2 && i === 0) S.tut = 3;
  save();
}
function unlock(i) {
  const c = STALLS[i].unlock;
  if (S.coins < c) { sfx('bad'); toast(tx('Yeterli para yok', 'Not enough money'), 'bad'); return; }
  S.coins -= c; S.stalls[i].lv = 1; S.stalls[i].stock = capOf(i, 1);
  sfx('level'); haptic.good(); updMaxScroll(); save();
  toast(tx(`${STALLS[i].tr} tezgâhı açıldı!`, `${STALLS[i].en} stall opened!`), 'good');
}
function hire(i) {
  const c = apprenticeCost(i);
  if (S.coins < c) { sfx('bad'); toast(tx('Yeterli para yok', 'Not enough money'), 'bad'); return false; }
  S.coins -= c; S.stalls[i].app = true; sfx('level'); haptic.good(); save();
  toast(tx(`${STALLS[i].tr} tezgâhına çırak geldi, artık kendi kendine dolacak!`, `An apprentice joined ${STALLS[i].en}. It restocks by itself now!`), 'good');
  return true;
}

let ptr = null;
cv.addEventListener('pointerdown', e => { unlockAudio(); if (document.getElementById('panel')) return; ptr = { x: e.clientX, y: e.clientY, sy: scrollY, moved: false, t: performance.now() }; scrollV = 0; });
addEventListener('pointermove', e => {
  if (!ptr) return;
  const dy = e.clientY - ptr.y;
  if (Math.abs(dy) > 8) ptr.moved = true;
  if (ptr.moved) { const ny = Math.max(-40, Math.min(maxScroll + 40, ptr.sy - dy)); scrollV = (ny - scrollY) / 0.016; scrollY = ny; }
});
addEventListener('pointerup', e => {
  if (!ptr) return;
  const p = ptr; ptr = null;
  if (p.moved) return;
  for (let k = hits.length - 1; k >= 0; k--) { const h = hits[k]; if (e.clientX >= h.x && e.clientX <= h.x + h.w && e.clientY >= h.y && e.clientY <= h.y + h.h) { h.fn(); return; } }
});

/* ---------------- Çizim ---------------- */
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function drawBg() {
  const bg = IMG.bg;
  if (!bg) { ctx.fillStyle = '#e8d8b8'; ctx.fillRect(0, 0, W, H); return; }
  const s = W / bg.width, h = bg.height * s;
  let y0 = -((scrollY * 0.9) % h); if (y0 > 0) y0 -= h;
  for (let y = y0, k = Math.floor(scrollY * 0.9 / h); y < H; y += h, k++) {
    if (k % 2) { ctx.save(); ctx.translate(0, y + h); ctx.scale(1, -1); ctx.drawImage(bg, 0, 0, W, h); ctx.restore(); }
    else ctx.drawImage(bg, 0, y, W, h);
  }
}
function btn(x, y, w, h, label, color, fn, enabled = true, sub) {
  const sy = y - scrollY;
  ctx.fillStyle = enabled ? color[1] : '#9e9e9e'; rr(x, sy + 3, w, h, 10); ctx.fill();
  ctx.fillStyle = enabled ? color[0] : '#bdbdbd'; rr(x, sy, w, h, 10); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (sub) {
    ctx.font = '900 11px Nunito, sans-serif'; ctx.fillText(label, x + w / 2, sy + h * 0.32);
    ctx.font = '900 13px Nunito, sans-serif'; ctx.fillText(sub, x + w / 2, sy + h * 0.7);
  } else { ctx.font = '900 13px Nunito, sans-serif'; ctx.fillText(label, x + w / 2, sy + h / 2 + 1); }
  hits.push({ x, y: sy, w, h, fn: () => { unlockAudio(); fn(); } });
}
function drawStall(i, t) {
  const s = S.stalls[i], rt = RT[i], p = stallPos(i), { SW, SH } = L;
  const im = IMG['s' + i];
  const sy = p.y - scrollY;
  if (sy > H + 50 || sy + L.RH < -50) return;
  const locked = s.lv <= 0;
  const sc = 1 + rt.pulse * 0.04;
  if (im) {
    const h = SH, w = h * im.width / im.height;
    ctx.save();
    if (locked) { ctx.globalAlpha = 0.45; ctx.filter && (ctx.filter = 'grayscale(1)'); }
    ctx.translate(p.x, sy + h); ctx.scale(sc, sc);
    ctx.drawImage(im, -w / 2, -h, w, h);
    ctx.restore(); ctx.filter && (ctx.filter = 'none');
  }
  hits.push({ x: p.x - SW / 2, y: sy, w: SW, h: SH, fn: () => tapStall(i) });
  const px = p.x - SW / 2 - 6, pw = SW + 12, py = p.y + SH + 2;
  if (locked) {
    const c = STALLS[i].unlock, can = S.coins >= c;
    ctx.fillStyle = 'rgba(60,40,20,.75)'; rr(px, py - scrollY, pw, 30, 10); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 13px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🔒 ' + nm(STALLS[i]), p.x, py - scrollY + 15);
    btn(px, py + 36, pw, 40, tx('Tezgâh aç', 'Open stall'), ['#43a047', '#2e7d32'], () => unlock(i), can, '💰 ' + fmt(c));
    return;
  }
  // stok rozetleri
  const cap = capOf(i, s.lv);
  ctx.fillStyle = 'rgba(255,250,235,.95)'; rr(px, py - scrollY, pw, 88, 12); ctx.fill();
  ctx.strokeStyle = '#c9a46a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#4a2c12'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = '900 13px Nunito, sans-serif';
  ctx.fillText(nm(STALLS[i]), px + 8, py - scrollY + 13);
  ctx.textAlign = 'right'; ctx.fillStyle = '#7b1fa2'; ctx.fillText(tx('Sv ', 'Lv ') + s.lv, px + pw - 8, py - scrollY + 13);
  // fiyat ve çırak
  ctx.textAlign = 'left'; ctx.fillStyle = '#2e7d32'; ctx.font = '800 12px Nunito, sans-serif';
  ctx.fillText('💰 ' + fmt(priceOf(i, s.lv) * mult()), px + 8, py - scrollY + 30);
  ctx.textAlign = 'right'; ctx.fillStyle = s.app ? '#1565c0' : '#9e9e9e';
  ctx.fillText(s.app ? tx('Çırak ✓', 'Helper ✓') : tx('Çırak yok', 'No helper'), px + pw - 8, py - scrollY + 30);
  // ilerleme çubuğu: dolum ya da stok
  const by = py - scrollY + 40, bw = pw - 16;
  ctx.fillStyle = '#e0d2b4'; rr(px + 8, by, bw, 10, 5); ctx.fill();
  if (rt.restockT >= 0) {
    const f = Math.min(1, rt.restockT / restockOf(i, s.lv, S.global[1]));
    ctx.fillStyle = '#ffb300'; rr(px + 8, by, bw * f, 10, 5); ctx.fill();
  } else {
    ctx.fillStyle = s.stock > 0 ? '#66bb6a' : '#e53935'; rr(px + 8, by, bw * (s.stock / cap), 10, 5); ctx.fill();
  }
  // yükselt düğmesi
  let n = S.buyMode === 'max' ? Math.max(1, maxAffordable(i, s.lv, S.coins).n) : S.buyMode;
  const cost = bulkCost(i, s.lv, n);
  btn(px + 6, py + 54, pw - 12, 30, '', ['#fb8c00', '#c66a00'], () => upgrade(i), S.coins >= cost);
  ctx.fillStyle = '#fff'; ctx.font = '900 12px Nunito, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`${tx('Yükselt', 'Upgrade')} x${n}  💰${fmt(cost)}`, p.x, py + 54 - scrollY + 16);
  // dokun ipucu
  if (s.stock <= 0 && rt.restockT < 0 && !s.app) {
    const bob = Math.sin(t * 6) * 5;
    ctx.fillStyle = 'rgba(229,57,53,.92)'; rr(p.x - 52, sy + SH * 0.35 + bob, 104, 26, 13); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 12px Nunito, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(tx('👆 Doldur', '👆 Restock'), p.x, sy + SH * 0.35 + 13 + bob);
  }
  // satış ilerlemesi
  if (rt.serveT > 0 && s.stock > 0) {
    const f = Math.min(1, rt.serveT / serveOf(i, s.lv));
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(p.x, sy + 18, 12, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#43a047'; ctx.lineWidth = 3; ctx.stroke();
  }
  ctx.fillStyle = '#4a2c12'; ctx.font = '900 11px Nunito, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,.9)'; rr(p.x + SW / 2 - 34, sy + 4, 32, 18, 9); ctx.fill();
  ctx.fillStyle = '#4a2c12'; ctx.fillText(`${s.stock}/${cap}`, p.x + SW / 2 - 18, sy + 13);
}
function drawCustomers(t) {
  const sorted = customers.slice().sort((a, b) => a.y - b.y);
  for (const c of sorted) {
    const im = IMG['c' + c.spr]; if (!im) continue;
    const h = 62, w = h * im.width / im.height;
    const sy = c.y - scrollY;
    if (sy < -80 || sy > H + 80) continue;
    const bob = c.moving ? Math.abs(Math.sin(t * 10 + c.bob)) * -4 : 0;
    ctx.globalAlpha = 1 - Math.min(1, c.a);
    ctx.drawImage(im, c.x - w / 2, sy - h + bob, w, h);
    if (c.state === 'queue' && RT[c.i].queue[0] === c) {
      const ic = IMG['p' + c.i];
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(c.x, sy - h - 14, 14, 0, 7); ctx.fill();
      if (ic) ctx.drawImage(ic, c.x - 11, sy - h - 25, 22, 22);
    }
    if (c.happy) { ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('😊', c.x, sy - h - 10); }
    if (c.sad) { ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('😞', c.x, sy - h - 10); }
    ctx.globalAlpha = 1;
  }
}
function drawFloaters(dt) {
  for (const f of floaters) {
    f.t += dt * 0.8;
    const y = f.y - scrollY - f.t * 50;
    ctx.globalAlpha = Math.max(0, 1 - f.t);
    ctx.font = '900 18px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    ctx.lineWidth = 5; ctx.strokeStyle = '#5a3200'; ctx.strokeText(f.text, f.x, y);
    ctx.fillStyle = '#ffd54f'; ctx.fillText(f.text, f.x, y);
    ctx.globalAlpha = 1;
  }
  for (let k = floaters.length - 1; k >= 0; k--) if (floaters[k].t >= 1) floaters.splice(k, 1);
}

let last = performance.now(), saveT = 0, hudT = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  if (!ptr && Math.abs(scrollV) > 5) { scrollY += scrollV * dt; scrollV *= Math.pow(0.04, dt); }
  if (!ptr) { if (scrollY < 0) scrollY += (0 - scrollY) * Math.min(1, dt * 10); if (scrollY > maxScroll) scrollY += (maxScroll - scrollY) * Math.min(1, dt * 10); }
  stepSim(dt);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawBg();
  hits = [];
  const shown = Math.min(STALLS.length, unlocked() + 1);
  for (let i = 0; i < shown; i++) drawStall(i, t);
  drawCustomers(t);
  drawFloaters(dt);
  tutorial(t);
  hudT -= dt; if (hudT <= 0) { hudT = 0.2; updHud(); }
  saveT -= dt; if (saveT <= 0) { saveT = 5; save(); }
  requestAnimationFrame(frame);
}
function tutorial(t) {
  if (S.tut >= 3) { $('#tip').classList.remove('show'); return; }
  const p = stallPos(0);
  let msg = '';
  if (S.tut === 0) { msg = tx('Müşteriler geliyor! Domatesleri satıyorsun.', 'Customers are coming! You sell tomatoes.'); if (S.total >= 5) S.tut = 1; }
  else if (S.tut === 1) msg = tx('Tezgâh boşalınca üstüne dokunup doldur.', 'Tap the stall to restock when it is empty.');
  else if (S.tut === 2) msg = tx('Parayla tezgâhı yükselt, fiyatlar artsın!', 'Upgrade the stall to raise its prices!');
  if (msg) { const e = $('#tip'); if (e.textContent !== msg) { e.textContent = msg; } e.classList.add('show'); }
}

/* ---------------- Arayüz ---------------- */
const $ = s => document.querySelector(s);
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function updHud() {
  $('#hCoins').textContent = fmt(S.coins);
  $('#hRate').textContent = fmt(incomeRate) + tx('/sn', '/s');
  $('#hGems').textContent = S.gems;
  $('#hRank').textContent = getLang() === 'tr' ? RANK_TR[S.rank] : RANK_EN[S.rank];
  const b = Date.now() < S.boostUntil;
  $('#hBoost').classList.toggle('on', b);
  $('#hBoost').textContent = b ? `x2 ${Math.ceil((S.boostUntil - Date.now()) / 60000)}${tx('dk', 'm')}` : 'x2';
  $('#bMode').textContent = S.buyMode === 'max' ? 'MAX' : 'x' + S.buyMode;
  $('#bGift').classList.toggle('ready', giftReady());
  const can = S.stalls.some((s, i) => s.lv > 0 && !s.app && S.coins >= apprenticeCost(i));
  $('#bApp').classList.toggle('ready', can);
}
let toastT = 0;
function toast(msg, kind) { const e = $('#toast'); e.textContent = msg; e.className = 'toast show ' + (kind || ''); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), 2200); }
function panel(title, body, opts = {}) {
  closePanel();
  const p = el('div', 'panel'); p.id = 'panel';
  const b = el('div', 'pbox');
  const h = el('div', 'phead', `<h2>${title}</h2>`);
  if (!opts.noClose) { const x = el('button', 'x', '✕'); x.onclick = () => { sfx('tap'); closePanel(); }; h.appendChild(x); }
  const bd = el('div', 'pbody'); if (typeof body === 'string') bd.innerHTML = body; else bd.appendChild(body);
  b.append(h, bd); p.appendChild(b); document.body.appendChild(p);
  return bd;
}
function closePanel() { const p = $('#panel'); if (p) p.remove(); }

function openApprentices() {
  const wrap = el('div', 'list');
  wrap.appendChild(el('p', 'muted small', tx('Çırak tutulan tezgâh boşalınca kendi kendine dolar; sen oyunda yokken de satış sürer.', 'A stall with a helper restocks by itself and keeps selling while you are away.')));
  S.stalls.forEach((s, i) => {
    if (s.lv <= 0) return;
    const row = el('div', 'lrow');
    const c = apprenticeCost(i);
    row.innerHTML = `<img src="/spr/p_${STALLS[i].k}.webp"><div><b>${nm(STALLS[i])}</b><small>${s.app ? tx('Çırak çalışıyor', 'Helper working') : tx('Otomatik dolum', 'Auto restock')}</small></div>`;
    const b = el('button', 'btn small ' + (s.app ? 'gray' : 'blue'), s.app ? '✓' : '💰 ' + fmt(c));
    if (!s.app) b.onclick = () => { if (hire(i)) openApprentices(); };
    row.appendChild(b); wrap.appendChild(row);
  });
  panel(tx('Çıraklar', 'Helpers'), wrap);
}
function openUpgrades() {
  const wrap = el('div', 'list');
  GLOBAL.forEach((g, k) => {
    const lv = S.global[k], c = globalCost(k, lv);
    const row = el('div', 'lrow');
    row.innerHTML = `<span class="gi gi${k}"></span><div><b>${nm(g)} · ${tx('Sv', 'Lv')} ${lv}</b><small>${getLang() === 'tr' ? g.dtr : g.den}</small></div>`;
    const b = el('button', 'btn small orange', '💰 ' + fmt(c));
    b.onclick = () => {
      if (S.coins < c) { sfx('bad'); toast(tx('Yeterli para yok', 'Not enough money'), 'bad'); return; }
      S.coins -= c; S.global[k]++; sfx('build'); haptic.good(); save(); openUpgrades();
    };
    row.appendChild(b); wrap.appendChild(row);
  });
  wrap.appendChild(el('h4', '', tx('Elmasla hızlandır', 'Boost with gems')));
  const boost = el('div', 'lrow');
  boost.innerHTML = `<span class="gi gi3"></span><div><b>${tx('2 kat gelir · 4 saat', '2x income · 4 hours')}</b><small>${tx('Süre üst üste eklenir', 'Time stacks')}</small></div>`;
  const bb = el('button', 'btn small blue', '💎 30');
  bb.onclick = () => { if (!spendGems(30)) return; S.boostUntil = Math.max(Date.now(), S.boostUntil) + 4 * 3600 * 1000; sfx('level'); save(); openUpgrades(); };
  boost.appendChild(bb); wrap.appendChild(boost);
  const cash = el('div', 'lrow');
  const amount = Math.max(500, offlineRate() * 7200, incomeRate * 7200);
  cash.innerHTML = `<span class="gi gi4"></span><div><b>${tx('Kasa dolusu para', 'Bag of cash')}</b><small>💰 ${fmt(amount)} (${tx('2 saatlik kazanç', '2 hours of income')})</small></div>`;
  const cb = el('button', 'btn small blue', '💎 20');
  cb.onclick = () => { if (!spendGems(20)) return; earn(amount); sfx('coin'); save(); openUpgrades(); };
  cash.appendChild(cb); wrap.appendChild(cash);
  panel(tx('Geliştirmeler', 'Upgrades'), wrap);
}
function spendGems(n) { if (S.gems < n) { toast(tx('Yeterli elmas yok', 'Not enough gems'), 'bad'); openShop(); return false; } S.gems -= n; return true; }
function openShop() {
  const wrap = el('div', 'shop');
  const dbl = el('div', 'pack best');
  dbl.innerHTML = `<i>${tx('Kalıcı', 'Forever')}</i><span class="big2">x2</span><div class="pd"><b>${tx('Kalıcı 2 kat gelir', 'Permanent 2x income')}</b><small>${tx('Tüm satışlar sonsuza kadar 2 kat', 'All sales doubled forever')}</small></div>`;
  const db = el('button', 'btn ' + (S.double ? 'gray' : 'blue'), S.double ? '✓' : (iap.prices[CONFIG.IAP.double] || CONFIG.IAP.doubleFallback));
  if (!S.double) db.onclick = () => buy(CONFIG.IAP.double);
  dbl.appendChild(db); wrap.appendChild(dbl);
  CONFIG.IAP.packs.forEach(pk => {
    const row = el('div', 'pack' + (pk.tag ? ' ' + pk.tag : ''));
    row.innerHTML = `${pk.tag ? `<i>${pk.tag === 'popular' ? tx('Popüler', 'Popular') : tx('En avantajlı', 'Best value')}</i>` : ''}<span class="big2">💎</span><b>${pk.gems}</b>`;
    const b = el('button', 'btn blue', iap.prices[pk.id] || pk.fallback);
    b.onclick = () => buy(pk.id);
    row.appendChild(b); wrap.appendChild(row);
  });
  const rs = el('button', 'btn gray wide', tx('Satın alımları geri yükle', 'Restore purchases'));
  rs.onclick = async () => { const ok = await iap.restore(false); toast(ok ? tx('Geri yüklendi', 'Restored') : tx('Geri yüklenecek satın alım yok', 'Nothing to restore')); };
  wrap.appendChild(rs);
  panel(tx('Dükkân', 'Shop'), wrap);
}
async function buy(id) {
  sfx('tap');
  const r = await iap.buy(id);
  if (r === 'ok') toast(tx('Satın alındı!', 'Purchased!'), 'good');
  else if (r === 'unavailable') toast(tx('Mağazaya şu an ulaşılamıyor', 'Store unavailable right now'), 'bad');
  else if (r === 'failed') toast(tx('Satın alma tamamlanamadı', 'Purchase failed'), 'bad');
  if ($('#panel')) openShop();
}
iap.onGrant = (id, silent) => {
  if (id === CONFIG.IAP.double) { if (!S.double) { S.double = true; save(); if (!silent) sfx('level'); } return; }
  const pk = CONFIG.IAP.packs.find(p => p.id === id); if (!pk) return;
  S.gems += pk.gems; save(); sfx('coin');
};
function giftReady() { return Date.now() - (S.lastGift || 0) > 20 * 3600 * 1000; }
function openGift() {
  if (!giftReady()) { const h = Math.ceil((20 * 3600 * 1000 - (Date.now() - S.lastGift)) / 3600000); toast(tx(`Sonraki hediye ${h} saat sonra`, `Next gift in ${h}h`)); return; }
  S.lastGift = Date.now(); S.gems += 5; const cash = Math.max(100, incomeRate * 600); earn(cash); save(); sfx('coin');
  panel(tx('Günlük hediye', 'Daily gift'), `<div class="win"><div class="reward">💎 <b>+5</b></div><div class="reward">💰 <b>+${fmt(cash)}</b></div><p>${tx('Yarın yine gel!', 'Come back tomorrow!')}</p></div>`);
}
function openSettings() {
  const bd = panel(tx('Ayarlar', 'Settings'), `
    <label class="row"><span>${tx('Ses efektleri', 'Sound effects')}</span><input type="checkbox" id="sSound" ${S.sound ? 'checked' : ''}></label>
    <label class="row"><span>${tx('Müzik', 'Music')}</span><input type="checkbox" id="sMusic" ${S.music ? 'checked' : ''}></label>
    <label class="row"><span>${tx('Titreşim', 'Vibration')}</span><input type="checkbox" id="sHap" ${S.haptic ? 'checked' : ''}></label>
    <div class="row"><span>${tx('Dil', 'Language')}</span><span><button class="btn small ${getLang() === 'tr' ? '' : 'gray'}" id="lTr">Türkçe</button> <button class="btn small ${getLang() === 'en' ? '' : 'gray'}" id="lEn">English</button></span></div>
    <button class="btn gray wide" id="sPriv">${tx('Gizlilik politikası', 'Privacy policy')}</button>
    <p class="muted small">${tx('Destek', 'Support')}: ${CONFIG.SUPPORT_EMAIL}</p>`);
  bd.querySelector('#sSound').onchange = e => { S.sound = audio.sound = e.target.checked; save(); };
  bd.querySelector('#sMusic').onchange = e => { S.music = e.target.checked; setMusic(S.music); save(); };
  bd.querySelector('#sHap').onchange = e => { S.haptic = haptic.on = e.target.checked; save(); };
  bd.querySelector('#lTr').onclick = () => { S.lang = 'tr'; setLang('tr'); save(); applyLang(); openSettings(); };
  bd.querySelector('#lEn').onclick = () => { S.lang = 'en'; setLang('en'); save(); applyLang(); openSettings(); };
  bd.querySelector('#sPriv').onclick = () => window.open(CONFIG.PRIVACY_URL, '_blank');
}

// çevrimdışı kazanç: çıraklı tezgâhlar
function offlineRate() {
  let r = 0;
  S.stalls.forEach((s, i) => {
    if (s.lv <= 0 || !s.app) return;
    const cap = capOf(i, s.lv);
    const cycle = cap * serveOf(i, s.lv) + restockOf(i, s.lv, S.global[1]);
    r += cap * priceOf(i, s.lv) / cycle;
  });
  return r * (S.double ? 2 : 1) * (1 + 0.25 * S.global[2]) * 0.2;
}
function offlinePopup() {
  const el2 = (Date.now() - (S.lastSeen || Date.now())) / 1000;
  if (el2 < 120) return;
  const secs = Math.min(OFFLINE_MAX, el2);
  const v = offlineRate() * secs;
  if (v < 1) return;
  const hrs = Math.floor(secs / 3600), mins = Math.floor((secs % 3600) / 60);
  const bd = panel(tx('Hoş geldin!', 'Welcome back!'), `<div class="win"><p>${tx(`Sen yokken çıraklar ${hrs ? hrs + ' sa ' : ''}${mins} dk satış yaptı.`, `Your helpers sold for ${hrs ? hrs + 'h ' : ''}${mins}m while you were away.`)}</p>
    <div class="reward">💰 <b>${fmt(v)}</b></div></div>
    <button class="btn wide" id="oTake">${tx('Topla', 'Collect')}</button>
    <button class="btn blue wide" id="oDbl">${tx('2 katını topla', 'Collect 2x')} · 💎 10</button>`, { noClose: true });
  bd.querySelector('#oTake').onclick = () => { earn(v); closePanel(); sfx('coin'); save(); };
  bd.querySelector('#oDbl').onclick = () => { if (S.gems < 10) { toast(tx('Yeterli elmas yok', 'Not enough gems'), 'bad'); return; } S.gems -= 10; earn(v * 2); closePanel(); sfx('level'); save(); };
}

function applyLang() {
  document.documentElement.lang = getLang();
  $('#bApp small').textContent = tx('Çıraklar', 'Helpers');
  $('#bUp small').textContent = tx('Geliştir', 'Upgrades');
  $('#bShop small').textContent = tx('Dükkân', 'Shop');
  $('#bGift small').textContent = tx('Hediye', 'Gift');
  updHud();
}
function buildUi() {
  document.body.insertAdjacentHTML('beforeend', `
  <div id="probe"></div>
  <div id="hud">
    <div class="money"><div class="mrow"><span class="coin big"></span><b id="hCoins">0</b></div><small id="hRate"></small><em id="hRank"></em></div>
    <div class="hright">
      <div class="gems" id="hGemBtn">💎 <b id="hGems">0</b><i>+</i></div>
      <div class="hbtns"><button id="hBoost" class="boost">x2</button><button id="hSet" class="hbtn2">⚙</button></div>
    </div>
  </div>
  <button id="bMode" class="mode">x1</button>
  <div id="bar">
    <button id="bApp"><span class="bi app"></span><small></small></button>
    <button id="bUp"><span class="bi up"></span><small></small></button>
    <button id="bShop"><span class="bi shop"></span><small></small></button>
    <button id="bGift"><span class="bi gift"></span><small></small></button>
  </div>
  <div id="tip" class="tip"></div><div id="toast" class="toast"></div>`);
  const press = (id, fn) => $(id).addEventListener('click', () => { unlockAudio(); sfx('tap'); fn(); });
  press('#bApp', openApprentices); press('#bUp', openUpgrades); press('#bShop', openShop); press('#bGift', openGift);
  press('#hSet', openSettings); press('#hGemBtn', openShop); press('#hBoost', openUpgrades);
  press('#bMode', () => { const m = [1, 10, 'max']; S.buyMode = m[(m.indexOf(S.buyMode) + 1) % 3]; updHud(); });
}

async function boot() {
  const s = await loadSave();
  if (s) { S = { ...fresh(), ...s }; S.stalls = STALLS.map((x, i) => ({ ...fresh().stalls[i], ...(s.stalls && s.stalls[i]) })); }
  setLang(S.lang || detectLang());
  audio.sound = S.sound; haptic.on = S.haptic;
  buildUi(); applyLang(); layout();
  await Promise.all([
    loadImg('bg', '/spr/bg.jpg'),
    ...STALLS.map((st, i) => loadImg('s' + i, `/spr/s_${st.k}.webp`)),
    ...STALLS.map((st, i) => loadImg('p' + i, `/spr/p_${st.k}.webp`)),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => loadImg('c' + i, `/spr/c${i}.webp`))
  ]);
  await nativeSetup(); iap.init();
  document.getElementById('splash').remove();
  setMusic(S.music);
  addEventListener('resize', layout);
  onBack(() => { if ($('#panel')) closePanel(); });
  onPause(() => save());
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else offlinePopup(); });
  bootT = performance.now();
  offlinePopup();
  S.lastSeen = Date.now();
  requestAnimationFrame(frame);
  window.__pz = { get S() { return S; }, set S(v) { S = v; }, RT, earn, upgrade, unlock, hire, layout, updMaxScroll, scroll: v => { scrollY = v; }, offlinePopup, openShop, openUpgrades, openApprentices };
}
boot();
