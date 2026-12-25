// Dolmuş Doldur — ana oyun
import './style.css';
import './dolmus.css';
import { CONFIG } from './config.js';
import { tx, setLang, detectLang, getLang } from './i18n.js';
import { NATIVE, loadSave, writeSave, haptic, nativeSetup, onBack, onPause, iap } from './platform.js';
import { sfx, setMusic, unlockAudio, audio } from './audio.js';
import { newState, initial, tap, clone, reachable, pathUp, solve, curColor, SEATS } from './logic.js';

const PCOL = ['#e53935', '#1e88e5', '#43a047', '#ffe14a', '#8e24aa', '#fb8c00'];
const PNAME = ['red', 'blue', 'green', 'yellow', 'purple', 'orange'];
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, ST = 0, SB = 0;

/* ---------------- Kayıt ---------------- */
let S = { level: 1, coins: 250, sound: true, music: true, haptic: true, lang: null, lastGift: 0, wins: 0, lostLevel: 0 };
async function save() { await writeSave(S); }

/* ---------------- Görseller ---------------- */
const IMG = {};
function loadImg(k, src) { return new Promise(r => { const i = new Image(); i.onload = () => { IMG[k] = i; r(); }; i.onerror = () => r(); i.src = src; }); }
const BUS = []; let SIL = null;
function tintBus() {
  const b = IMG.bus; if (!b) return;
  const c0 = document.createElement('canvas'); c0.width = b.width; c0.height = b.height;
  const x0 = c0.getContext('2d'); x0.drawImage(b, 0, 0);
  const base = x0.getImageData(0, 0, b.width, b.height);
  PCOL.forEach((hex, ci) => {
    const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), bl = parseInt(hex.slice(5, 7), 16);
    const d = new ImageData(new Uint8ClampedArray(base.data), b.width, b.height);
    const p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] < 10) continue;
      const R = p[i], G = p[i + 1], B = p[i + 2];
      const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
      const l = mx / 255, s = mx ? (mx - mn) / mx : 0;
      if (l > 0.55 && s < 0.1) { // gövde
        const k = Math.min(1, l * 1.08);
        p[i] = r * k; p[i + 1] = g * k; p[i + 2] = bl * k;
      }
    }
    const c = document.createElement('canvas'); c.width = b.width; c.height = b.height;
    c.getContext('2d').putImageData(d, 0, 0);
    BUS[ci] = c;
  });
  // gizli yolcu silueti
  const ps = IMG.p1; if (ps) {
    const c = document.createElement('canvas'); c.width = ps.width; c.height = ps.height;
    const x = c.getContext('2d'); x.drawImage(ps, 0, 0);
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#5d6a78'; x.fillRect(0, 0, c.width, c.height);
    SIL = c;
  }
}

/* ---------------- Yerleşim ---------------- */
let L = {};
function layout() {
  DPR = Math.min(2.5, window.devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + 'px'; cv.style.height = H + 'px';
  const probe = document.getElementById('probe');
  const cs = getComputedStyle(probe);
  ST = parseFloat(cs.paddingTop) || 0; SB = parseFloat(cs.paddingBottom) || 0;
  if (!G) return;
  const st = G.st;
  const roadY = ST + 64, roadH = Math.min(130, H * 0.15);
  const ns = st.slots.length;
  const slotS = Math.min(58, (W - 30) / ns - 6);
  const slotY = roadY + roadH + 14;
  const top = slotY + slotS + 22, bottom = H - SB - 104;
  const cell = Math.min((W - 20) / st.w, (bottom - top) / st.h, 78);
  const bw = cell * st.w, bh = cell * st.h;
  L = { roadY, roadH, slotS, slotY, cell, bx: (W - bw) / 2, by: top + Math.max(0, (bottom - top - bh) / 2) * 0.35, bw, bh,
    busW: Math.min(W * 0.4, 210), busX: W * 0.6, busY: roadY + roadH * 0.52 };
}
function cellXY(i) { const st = G.st; return { x: L.bx + (i % st.w + 0.5) * L.cell, y: L.by + (((i / st.w) | 0) + 0.5) * L.cell }; }
function slotXY(k) { const n = G.st.slots.length, gap = 6; const tw = n * L.slotS + (n - 1) * gap; return { x: (W - tw) / 2 + k * (L.slotS + gap) + L.slotS / 2, y: L.slotY + L.slotS / 2 }; }
function doorXY() { return { x: L.busX + L.busW * 0.05, y: L.busY + L.busW * 0.2 }; }

/* ---------------- Oyun durumu ---------------- */
let LEVELS = [];
let G = null; // { st (mantık), D (görüntü), q (olay kuyruğu), movers, hist, extra }
let scene = 'home';

function levelData(n) {
  if (n <= LEVELS.length) return LEVELS[n - 1];
  // 300'den sonra: eski seviyeleri karıştırarak tekrar
  const base = LEVELS[100 + ((n - 1) % 200)];
  return base;
}

function startLevel(n) {
  const lv = levelData(n);
  const st = newState(lv); initial(st);
  G = { n, lv, st, D: { g: st.g.slice(), hid: st.hid.slice(), slots: st.slots.slice(), bi: 0, seats: 0, busOff: -1, busAnim: 'in', busT: 0 },
    q: [], cur: null, movers: [], hist: [], extraUsed: 0, ended: false, t0: performance.now() };
  scene = 'play';
  layout();
  sfx('open');
  showHud();
  if (n === 1) tip(tx('Yolu açık yolcuya dokun, dolmuşuna binsin!', 'Tap a passenger with a clear path to board!'), 4000);
  else if (lv.hid && !S.seenHid) { S.seenHid = 1; save(); tip(tx('Gri yolcular, önleri açılınca görünür.', 'Grey passengers reveal when their path opens.'), 4000); }
  else if (lv.hard) tip(tx('Zor seviye!', 'Hard level!'), 2000);
}

function onTapBoard(px, py) {
  if (!G || G.ended) return;
  const st = G.st;
  const cx = Math.floor((px - L.bx) / L.cell), cy = Math.floor((py - L.by) / L.cell);
  if (cx < 0 || cy < 0 || cx >= st.w || cy >= st.h) return;
  const idx = cy * st.w + cx;
  if (st.g[idx] < 0) return;
  if (st.hid[idx]) { sfx('bad'); shake(idx); return; }
  if (!reachable(st, idx)) { sfx('bad'); haptic.tap(); shake(idx); return; }
  const before = clone(st);
  const ev = [];
  const path = pathUp(st, idx);
  if (!tap(st, idx, ev)) { sfx('bad'); return; }
  G.hist.push(before); if (G.hist.length > 30) G.hist.shift();
  haptic.tap(); sfx('tap');
  for (const e of ev) {
    if (e.t === 'cell2slot') {
      // bekleme alanına: hemen yürür
      G.D.g[e.idx] = -1;
      const p0 = path.map(cellXY); const s = slotXY(e.slot);
      const pts = [...p0, { x: p0[p0.length - 1].x, y: L.by - 6 }, s];
      addMover(e.color, pts, () => { G.D.slots[e.slot] = e.color; sfx('plant'); }, 1300);
    } else if (e.t === 'cell2bus') {
      G.D.g[e.idx] = -1;
      const p0 = path.map(cellXY);
      G.q.push({ ...e, pts: [...p0, { x: p0[p0.length - 1].x, y: L.by - 6 }] });
    } else G.q.push(e);
  }
  // gizli yolcuların açılması
  for (let i = 0; i < st.hid.length; i++) if (G.D.hid[i] && !st.hid[i]) { G.D.hid[i] = 0; pops.push({ i, t: 0 }); }
}

function addMover(color, pts, done, speed = 900) {
  G.movers.push({ color, pts, seg: 0, f: 0, done, speed });
}

function processQueue(dt) {
  if (!G) return;
  if (G.cur) {
    const c = G.cur;
    if (c.t === 'depart') {
      G.D.busT += dt / 0.42;
      if (G.D.busT >= 1) { G.D.bi++; G.D.seats = 0; G.D.busAnim = 'idle'; G.D.busT = 0; G.cur = null; }
    } else if (c.waiting) { /* yolcu yürüyor */ }
    else G.cur = null;
    return;
  }
  // otobüse giden yolcu varken sıradaki dolmuş olayı beklesin
  if (!G.q.length) return;
  const e = G.q[0];
  if ((e.t === 'depart') && G.movers.some(m => m.toBus)) return;
  G.q.shift();
  if (e.t === 'depart') { G.cur = e; G.D.busAnim = 'swap'; G.D.busT = 0; sfx('coin'); haptic.good(); }
  else if (e.t === 'arrive') { /* kalkışla birlikte gelir */ }
  else if (e.t === 'cell2bus' || e.t === 'slot2bus') {
    let pts;
    if (e.t === 'slot2bus') { G.D.slots[e.slot] = -1; pts = [slotXY(e.slot)]; } else pts = e.pts;
    const d = doorXY();
    pts = [...pts, { x: d.x, y: d.y + 30 }, d];
    const cur = { t: e.t, waiting: true };
    G.cur = cur;
    addMover(e.color, pts, () => { G.D.seats++; seatPop = 1; sfx('harvest'); }, 1500);
    G.movers[G.movers.length - 1].toBus = true;
    // bir sonraki olay için yolcunun yarı yolu yeterli
    setTimeout(() => { if (G && G.cur === cur) G.cur = null; }, 90);
  }
}

function updateMovers(dt) {
  for (const m of G.movers) {
    let dist = m.speed * dt;
    while (dist > 0 && m.seg < m.pts.length - 1) {
      const a = m.pts[m.seg], b = m.pts[m.seg + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const rem = (1 - m.f) * len;
      if (dist >= rem) { dist -= rem; m.seg++; m.f = 0; }
      else { m.f += dist / len; dist = 0; }
    }
    if (m.seg >= m.pts.length - 1 && !m.fin) { m.fin = true; m.done && m.done(); }
  }
  G.movers = G.movers.filter(m => !m.fin);
}

function checkEnd() {
  if (!G || G.ended) return;
  const busy = G.movers.length || G.q.length || G.cur;
  if (busy) return;
  if (G.st.done) { G.ended = true; setTimeout(winPanel, 350); }
  else if (G.st.lost) { G.ended = true; setTimeout(losePanel, 300); }
}

/* ---------------- Güçlendiriciler ---------------- */
function idle() { return G && !G.movers.length && !G.q.length && !G.cur && !G.ended; }
function spend(n) { if (S.coins < n) { toast(tx('Yeterli altın yok', 'Not enough coins'), 'bad'); openShop(); return false; } S.coins -= n; save(); updHud(); return true; }
function syncD() { const st = G.st; G.D = { g: st.g.slice(), hid: st.hid.slice(), slots: st.slots.slice(), bi: st.bi, seats: st.seats, busAnim: 'idle', busT: 0 }; }

function useUndo() {
  if (!idle()) return;
  if (!G.hist.length) { toast(tx('Geri alınacak hamle yok', 'Nothing to undo')); return; }
  if (!spend(CONFIG.COST.undo)) return;
  const extra = G.st.slots.length;
  G.st = G.hist.pop();
  while (G.st.slots.length < extra) G.st.slots.push(-1);
  syncD(); sfx('open');
}
function useShuffle() {
  if (!idle()) return;
  if (!spend(CONFIG.COST.shuffle)) return;
  const st = G.st;
  const idx = []; for (let i = 0; i < st.g.length; i++) if (st.g[i] >= 0) idx.push(i);
  const cols = idx.map(i => st.g[i]);
  let best = null;
  for (let t = 0; t < 25; t++) {
    const c = cols.slice();
    for (let i = c.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [c[i], c[j]] = [c[j], c[i]]; }
    const s2 = clone(st); idx.forEach((ii, k) => { s2.g[ii] = c[k]; });
    best = s2;
    if (solve(s2, 15000)) break;
  }
  G.st = best; G.hist = []; syncD(); sfx('build'); haptic.good();
}
function useSlot(free) {
  if (!idle() && !G.st.lost) return;
  if (G.extraUsed >= 2) { toast(tx('Bu seviyede en fazla 2 ek koltuk', 'Max 2 extra seats per level')); return; }
  if (!free && !spend(CONFIG.COST.slot)) return;
  G.extraUsed++;
  G.st.slots.push(-1); G.D.slots.push(-1); G.st.lost = false; G.ended = false;
  G.hist.forEach(h => h.slots.push(-1));
  layout(); sfx('level');
}

/* ---------------- Çizim ---------------- */
let seatPop = 0; const pops = []; const shakes = {};
function shake(i) { shakes[i] = 0.35; }
function drawBg() {
  const bg = IMG.bg;
  if (bg) {
    const s = Math.max(W / bg.width, H / bg.height);
    ctx.drawImage(bg, (W - bg.width * s) / 2, (H - bg.height * s) / 2, bg.width * s, bg.height * s);
  } else { ctx.fillStyle = '#e9d8b4'; ctx.fillRect(0, 0, W, H); }
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function drawPas(color, x, y, size, alpha = 1, bob = 0) {
  const im = IMG['p' + color]; if (!im) return;
  const h = size, w = h * im.width / im.height;
  ctx.globalAlpha = alpha;
  ctx.drawImage(im, x - w / 2, y - h + bob, w, h);
  ctx.globalAlpha = 1;
}
function drawRoad(t) {
  const { roadY, roadH } = L;
  ctx.fillStyle = 'rgba(60,64,72,.82)'; rr(6, roadY, W - 12, roadH, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.setLineDash([18, 14]); ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(14, roadY + roadH - 14); ctx.lineTo(W - 14, roadY + roadH - 14); ctx.stroke(); ctx.setLineDash([]);
  // durak tabelası
  ctx.fillStyle = '#ffd54f'; rr(10, roadY + 8, 64, 22, 8); ctx.fill();
  ctx.fillStyle = '#4a2c12'; ctx.font = '900 12px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(tx('DURAK', 'STOP'), 42, roadY + 19.5);
  // sıradaki dolmuşlar
  const st = G.st, D = G.D;
  const next = st.buses.slice(D.bi + 1, D.bi + 4);
  ctx.font = '800 11px Nunito, sans-serif'; ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
  ctx.fillText(tx('Sıradaki', 'Next'), 12, roadY + roadH - 30);
  next.forEach((c, k) => {
    const im = BUS[c]; if (!im) return;
    const w = 42, h = w * im.height / im.width;
    ctx.globalAlpha = 1 - k * 0.22;
    ctx.drawImage(im, 12 + k * 46, roadY + roadH - 26 - h + 4, w, h);
    ctx.globalAlpha = 1;
  });
  const left = st.buses.length - D.bi;
  ctx.textAlign = 'right'; ctx.font = '900 13px Nunito, sans-serif'; ctx.fillStyle = '#fff';
  ctx.fillText(tx(`${Math.max(0, left)} dolmuş`, `${Math.max(0, left)} buses`), W - 14, roadY + 18);
  // ana dolmuş (kalkarken sıradaki soldan gelir)
  const ease = k => 1 - Math.pow(1 - k, 3);
  if (D.busAnim === 'swap') {
    const e = ease(Math.min(1, D.busT));
    drawBus(D.bi, L.busX + e * W * 0.8, SEATS, t, true);
    if (D.bi + 1 < st.buses.length) drawBus(D.bi + 1, -L.busW + (L.busX + L.busW) * e, 0, t, true);
  } else if (D.bi < st.buses.length) drawBus(D.bi, L.busX, D.seats, t, false);
}
function drawBus(bi, x, seats, t, moving) {
  const c = G.st.buses[bi]; const im = BUS[c]; if (!im) return;
  const bw = L.busW, bh = bw * im.height / im.width;
  const by = L.busY - bh / 2 + Math.sin(t * 9) * (moving ? 1.5 : 0.6);
  ctx.drawImage(im, x - bw / 2, by, bw, bh);
  const seatX = [0.22, 0.4, 0.6];
  for (let k = 0; k < SEATS; k++) {
    const sx = x - bw / 2 + bw * seatX[k];
    const filled = k < seats;
    if (filled) {
      const p = IMG['p' + c];
      if (p) {
        const hs = bh * 0.8, ww = hs * p.width / p.height;
        ctx.save(); ctx.beginPath(); ctx.rect(sx - bw * 0.09, by + bh * 0.15, bw * 0.18, bh * 0.3); ctx.clip();
        ctx.drawImage(p, sx - ww / 2, by + bh * 0.17, ww, hs); ctx.restore();
      }
    }
    ctx.fillStyle = filled ? PCOL[c] : 'rgba(255,255,255,.8)';
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
    const r = 8 + (filled && k === seats - 1 && !moving ? seatPop * 4 : 0);
    ctx.beginPath(); ctx.arc(x - bw / 2 + bw * 0.61 + (k - 1) * bw * 0.075, by + bh * 0.065, r * 0.8, 0, 7); ctx.fill(); ctx.stroke();
  }
}
function drawSlots() {
  const D = G.D; const n = D.slots.length;
  for (let k = 0; k < n; k++) {
    const { x, y } = slotXY(k); const s = L.slotS;
    ctx.fillStyle = 'rgba(255,248,230,.92)'; rr(x - s / 2, y - s / 2, s, s, 12); ctx.fill();
    ctx.strokeStyle = k >= G.lv.slots ? '#43a047' : '#c9a46a'; ctx.lineWidth = 3; ctx.stroke();
    if (D.slots[k] >= 0) drawPas(D.slots[k], x, y + s * 0.46, s * 0.92);
  }
  const full = D.slots.filter(v => v >= 0).length;
  if (full >= n - 1 && n > 0) {
    ctx.font = '900 12px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = full === n ? '#c62828' : '#e65100';
    ctx.fillText(full === n ? tx('Bekleme alanı dolu!', 'Waiting area full!') : tx('Son koltuk!', 'Last seat!'), W / 2, L.slotY + L.slotS + 12);
  }
}
function drawBoard(t, dt) {
  const st = G.st, D = G.D, c = L.cell;
  ctx.fillStyle = 'rgba(255,250,238,.55)'; rr(L.bx - 8, L.by - 8, L.bw + 16, L.bh + 16, 16); ctx.fill();
  for (let i = 0; i < st.w * st.h; i++) {
    const x = L.bx + (i % st.w) * c, y = L.by + ((i / st.w) | 0) * c;
    ctx.fillStyle = ((i % st.w) + ((i / st.w) | 0)) % 2 ? 'rgba(232,214,180,.85)' : 'rgba(244,230,202,.85)';
    rr(x + 1.5, y + 1.5, c - 3, c - 3, 8); ctx.fill();
    if (st.g[i] === -2) { // saksı
      ctx.fillStyle = '#a1653a'; rr(x + c * 0.2, y + c * 0.5, c * 0.6, c * 0.38, 6); ctx.fill();
      ctx.fillStyle = '#4caf50'; ctx.beginPath(); ctx.arc(x + c * 0.5, y + c * 0.42, c * 0.3, 0, 7); ctx.fill();
      ctx.fillStyle = '#66bb6a'; ctx.beginPath(); ctx.arc(x + c * 0.4, y + c * 0.36, c * 0.14, 0, 7); ctx.fill();
      ctx.fillStyle = '#ec407a'; ctx.beginPath(); ctx.arc(x + c * 0.62, y + c * 0.32, c * 0.07, 0, 7); ctx.fill();
    }
  }
  // çıkış oku
  ctx.fillStyle = 'rgba(67,160,71,.85)';
  for (let x = 0; x < st.w; x++) {
    const cx = L.bx + (x + 0.5) * c; ctx.beginPath(); ctx.moveTo(cx - 6, L.by - 3); ctx.lineTo(cx + 6, L.by - 3); ctx.lineTo(cx, L.by - 11); ctx.fill();
  }
  // yolcular: alttan üste (derinlik)
  for (let row = 0; row < st.h; row++) for (let col = 0; col < st.w; col++) {
    const i = row * st.w + col; const v = D.g[i]; if (v < 0) continue;
    const { x, y } = cellXY(i);
    let dx = 0;
    if (shakes[i] > 0) { dx = Math.sin(shakes[i] * 60) * 4; shakes[i] -= dt; }
    if (D.hid[i]) {
      if (SIL) { const h = c * 0.98, w = h * SIL.width / SIL.height; ctx.globalAlpha = 0.85; ctx.drawImage(SIL, x - w / 2 + dx, y + c * 0.46 - h, w, h); ctx.globalAlpha = 1; }
      ctx.fillStyle = '#fff'; ctx.font = `900 ${c * 0.36}px Nunito, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('?', x + dx, y - c * 0.08);
      continue;
    }
    const ok = st.g[i] >= 0 && reachable(st, i);
    if (ok) { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(x, y + c * 0.36, c * 0.32, c * 0.11, 0, 0, 7); ctx.fill(); }
    const pp = pops.find(p => p.i === i);
    const sc = pp ? 1 + Math.sin(Math.min(1, pp.t) * Math.PI) * 0.25 : 1;
    drawPas(v, x + dx, y + c * 0.46, c * 0.98 * sc, ok ? 1 : 0.72, ok ? Math.sin(t * 4 + i) * 1.2 : 0);
  }
  for (const p of pops) p.t += dt * 3;
  while (pops.length && pops[0].t > 1) pops.shift();
}
function drawMovers() {
  for (const m of G.movers) {
    const a = m.pts[m.seg], b = m.pts[Math.min(m.seg + 1, m.pts.length - 1)];
    const x = a.x + (b.x - a.x) * m.f, y = a.y + (b.y - a.y) * m.f;
    const size = m.toBus ? L.cell * 0.9 : Math.min(L.cell, L.slotS) * 0.98;
    drawPas(m.color, x, y + size * 0.46, size, 1, Math.abs(Math.sin(performance.now() / 70)) * -3);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawBg();
  if (scene === 'play' && G) {
    processQueue(dt); updateMovers(dt); checkEnd();
    seatPop = Math.max(0, seatPop - dt * 4);
    drawRoad(t); drawSlots(); drawBoard(t, dt); drawMovers();
  } else {
    ctx.fillStyle = 'rgba(255,240,200,.25)'; ctx.fillRect(0, 0, W, H);
  }
  requestAnimationFrame(frame);
}

/* ---------------- Arayüz ---------------- */
const $ = s => document.querySelector(s);
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
const coinIc = '<span class="coin"></span>';

function showHud() {
  $('#home').classList.toggle('hide', scene !== 'home');
  $('#hud').classList.toggle('hide', scene !== 'play');
  $('#boost').classList.toggle('hide', scene !== 'play');
  updHud();
}
function updHud() {
  document.querySelectorAll('.coins').forEach(e => { e.textContent = S.coins.toLocaleString('tr-TR'); });
  if (G) $('#hLevel').textContent = tx('Seviye ', 'Level ') + G.n;
  $('#hPlay').innerHTML = `<b>${tx('OYNA', 'PLAY')}</b><small>${tx('Seviye', 'Level')} ${S.level}</small>`;
  $('#bUndo small').innerHTML = coinIc + CONFIG.COST.undo;
  $('#bShuffle small').innerHTML = coinIc + CONFIG.COST.shuffle;
  $('#bSlot small').innerHTML = coinIc + CONFIG.COST.slot;
  const gift = $('#hGift');
  gift.classList.toggle('ready', giftReady());
}
let tipT = 0;
function tip(msg, ms = 2500) { const e = $('#tip'); e.textContent = msg; e.classList.add('show'); clearTimeout(tipT); tipT = setTimeout(() => e.classList.remove('show'), ms); }
let toastT = 0;
function toast(msg, kind) { const e = $('#toast'); e.textContent = msg; e.className = 'toast show ' + (kind || ''); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), 1800); }

function panel(title, body, opts = {}) {
  closePanel();
  const p = el('div', 'panel'); p.id = 'panel';
  const b = el('div', 'pbox');
  const h = el('div', 'phead', `<h2>${title}</h2>`);
  if (!opts.noClose) { const x = el('button', 'x', '✕'); x.onclick = () => { sfx('tap'); closePanel(); opts.onClose && opts.onClose(); }; h.appendChild(x); }
  const bd = el('div', 'pbody'); if (typeof body === 'string') bd.innerHTML = body; else bd.appendChild(body);
  b.append(h, bd); p.appendChild(b); document.body.appendChild(p);
  return bd;
}
function closePanel() { const p = $('#panel'); if (p) p.remove(); }

function winPanel() {
  const n = G.n;
  const reward = 20 + (G.lv.hard ? 20 : 0) + Math.min(20, Math.floor(n / 10) * 2);
  S.coins += reward; S.wins++;
  if (S.level === n) S.level = n + 1;
  save(); sfx('level'); haptic.good();
  const bd = panel(tx('Tebrikler!', 'Well done!'), `
    <div class="win"><div class="stars">★★★</div>
    <p>${tx('Tüm yolcular dolmuşa bindi.', 'All passengers boarded.')}</p>
    <div class="reward">${coinIc}<b>+${reward}</b></div></div>
    <button class="btn wide" id="wNext">${tx('Sonraki seviye', 'Next level')} ▶</button>
    <button class="btn gray wide" id="wHome">${tx('Ana ekran', 'Home')}</button>`, { noClose: true });
  bd.querySelector('#wNext').onclick = () => { sfx('tap'); closePanel(); startLevel(S.level); };
  bd.querySelector('#wHome').onclick = () => { sfx('tap'); closePanel(); goHome(); };
  updHud();
}
function losePanel() {
  sfx('bad'); haptic.good();
  const canSlot = G.extraUsed < 2;
  const bd = panel(tx('Bekleme alanı doldu', 'Waiting area full'), `
    <p class="muted">${tx('Bir koltuk daha eklersen devam edebilirsin.', 'Add one more seat to keep going.')}</p>
    ${canSlot ? `<button class="btn orange wide" id="lSlot">+1 ${tx('koltukla devam', 'seat & continue')} · ${coinIc}${CONFIG.COST.slot}</button>` : ''}
    <button class="btn wide" id="lRetry">${tx('Tekrar dene', 'Try again')}</button>
    <button class="btn gray wide" id="lHome">${tx('Ana ekran', 'Home')}</button>`, { noClose: true });
  if (canSlot) bd.querySelector('#lSlot').onclick = () => { if (S.coins < CONFIG.COST.slot) { toast(tx('Yeterli altın yok', 'Not enough coins'), 'bad'); openShop(); return; } closePanel(); useSlot(false); };
  bd.querySelector('#lRetry').onclick = () => { sfx('tap'); closePanel(); startLevel(G.n); };
  bd.querySelector('#lHome').onclick = () => { sfx('tap'); closePanel(); goHome(); };
}
function goHome() { scene = 'home'; G = null; showHud(); }

function openShop() {
  const wrap = el('div', 'shop');
  wrap.appendChild(el('p', 'muted small', tx('Altınlarla geri alma, karıştırma ve ek koltuk kullanabilirsin.', 'Use coins for undo, shuffle and extra seats.')));
  CONFIG.IAP.packs.forEach(pk => {
    const row = el('div', 'pack' + (pk.tag ? ' ' + pk.tag : ''));
    const price = iap.prices[pk.id] || pk.fallback;
    row.innerHTML = `${pk.tag ? `<i>${pk.tag === 'popular' ? tx('Popüler', 'Popular') : tx('En avantajlı', 'Best value')}</i>` : ''}
      <span class="coin big"></span><b>${pk.coins.toLocaleString('tr-TR')}</b><button class="btn blue">${price}</button>`;
    row.querySelector('button').onclick = async () => {
      sfx('tap');
      const r = await iap.buy(pk.id);
      if (r === 'ok') { toast(tx('Satın alındı!', 'Purchased!'), 'good'); }
      else if (r === 'unavailable') toast(tx('Mağazaya şu an ulaşılamıyor', 'Store unavailable right now'), 'bad');
      else if (r === 'failed') toast(tx('Satın alma tamamlanamadı', 'Purchase failed'), 'bad');
    };
    wrap.appendChild(row);
  });
  panel(tx('Altın Dükkânı', 'Coin Shop'), wrap);
}
iap.onGrant = id => {
  const pk = CONFIG.IAP.packs.find(p => p.id === id); if (!pk) return;
  S.coins += pk.coins; save(); updHud(); sfx('coin');
};

function giftReady() { return Date.now() - (S.lastGift || 0) > 20 * 3600 * 1000; }
function openGift() {
  if (!giftReady()) {
    const h = Math.ceil((20 * 3600 * 1000 - (Date.now() - S.lastGift)) / 3600000);
    toast(tx(`Sonraki hediye ${h} saat sonra`, `Next gift in ${h}h`)); return;
  }
  S.lastGift = Date.now(); S.coins += 60; save(); updHud(); sfx('coin');
  panel(tx('Günlük hediye', 'Daily gift'), `<div class="win"><div class="reward">${coinIc}<b>+60</b></div><p>${tx('Yarın yine gel!', 'Come back tomorrow!')}</p></div>`);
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
  bd.querySelector('#sPriv').onclick = () => { window.open(CONFIG.PRIVACY_URL, '_blank'); };
}
function applyLang() {
  document.documentElement.lang = getLang();
  $('#title').innerHTML = tx('DOLMUŞ<br><span>DOLDUR</span>', 'MINIBUS<br><span>JAM</span>');
  $('#bUndo b').textContent = tx('Geri al', 'Undo');
  $('#bShuffle b').textContent = tx('Karıştır', 'Shuffle');
  $('#bSlot b').textContent = tx('+Koltuk', '+Seat');
  updHud();
}

function buildUi() {
  document.body.insertAdjacentHTML('beforeend', `
  <div id="probe"></div>
  <div id="home" class="hide">
    <div id="title"></div>
    <img id="hero" src="/spr/hero.webp" alt="">
    <div class="homebtns">
      <button id="hPlay" class="play"></button>
      <div class="hrow">
        <button class="round" id="hShop"><span class="coin big"></span><small>${'Dükkân'}</small></button>
        <button class="round" id="hGift"><span class="gift"></span><small></small></button>
        <button class="round" id="hSet"><span class="gear"></span><small></small></button>
      </div>
    </div>
    <div class="hcoins">${coinIc}<b class="coins"></b></div>
  </div>
  <div id="hud" class="hide">
    <button class="hbtn" id="hBack">⌂</button>
    <div class="hlevel" id="hLevel"></div>
    <div class="hcoins small" id="hCoinBtn">${coinIc}<b class="coins"></b><i>+</i></div>
  </div>
  <div id="boost" class="hide">
    <button id="bUndo"><span class="bi undo"></span><b></b><small></small></button>
    <button id="bShuffle"><span class="bi shuf"></span><b></b><small></small></button>
    <button id="bSlot"><span class="bi seat"></span><b></b><small></small></button>
  </div>
  <div id="tip" class="tip"></div><div id="toast" class="toast"></div>`);
  const press = (id, fn) => $(id).addEventListener('click', () => { unlockAudio(); sfx('tap'); fn(); });
  press('#hPlay', () => startLevel(S.level));
  press('#hShop', openShop);
  press('#hGift', openGift);
  press('#hSet', openSettings);
  press('#hBack', () => { if (G && !G.ended && G.hist.length) confirmHome(); else goHome(); });
  press('#hCoinBtn', openShop);
  press('#bUndo', useUndo);
  press('#bShuffle', useShuffle);
  press('#bSlot', () => useSlot(false));
  const upd = () => {
    $('#hShop small').textContent = tx('Dükkân', 'Shop');
    $('#hGift small').textContent = tx('Hediye', 'Gift');
    $('#hSet small').textContent = tx('Ayarlar', 'Settings');
  };
  upd(); const ol = applyLang; window.__upd = upd;
}
function confirmHome() {
  const bd = panel(tx('Seviyeden çık?', 'Leave level?'), `<p class="muted">${tx('İlerlemen kaybolacak.', 'Your progress will be lost.')}</p>
    <button class="btn orange wide" id="cY">${tx('Çık', 'Leave')}</button><button class="btn gray wide" id="cN">${tx('Devam et', 'Keep playing')}</button>`);
  bd.querySelector('#cY').onclick = () => { closePanel(); goHome(); };
  bd.querySelector('#cN').onclick = () => closePanel();
}

cv.addEventListener('pointerdown', e => {
  unlockAudio();
  if (scene !== 'play' || $('#panel')) return;
  onTapBoard(e.clientX, e.clientY);
});

/* ---------------- Başlangıç ---------------- */
async function boot() {
  const s = await loadSave(); if (s) S = { ...S, ...s };
  setLang(S.lang || detectLang());
  audio.sound = S.sound; haptic.on = S.haptic;
  buildUi(); applyLang(); window.__upd && window.__upd();
  layout();
  await Promise.all([
    loadImg('bg', '/spr/bg.jpg'), loadImg('bus', '/spr/bus.png'),
    ...PNAME.map((n, i) => loadImg('p' + i, `/spr/p_${n}.webp`)),
    fetch('/levels.json').then(r => r.json()).then(j => { LEVELS = j; })
  ]);
  tintBus();
  await nativeSetup();
  iap.init();
  document.getElementById('splash').remove();
  scene = 'home'; showHud();
  setMusic(S.music);
  addEventListener('resize', layout);
  onBack(() => { if ($('#panel')) closePanel(); else if (scene === 'play') confirmHome(); });
  onPause(() => save());
  requestAnimationFrame(frame);
  window.__dd = { get G() { return G; }, get S() { return S; }, startLevel, solve, LEVELS: () => LEVELS, reach: i => reachable(G.st, i), tapIdx: i => { const c = cellXY(i); onTapBoard(c.x, c.y); } };
}
boot();
