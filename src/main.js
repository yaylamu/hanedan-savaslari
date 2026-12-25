// Kargo Yerleştir — ana oyun
import './style.css';
import './kargo.css';
import { CONFIG } from './config.js';
import { tx, setLang, detectLang, getLang } from './i18n.js';
import { loadSave, writeSave, haptic, nativeSetup, onBack, onPause, iap } from './platform.js';
import { sfx, setMusic, unlockAudio, audio } from './audio.js';
import { N, fits, anyFit, place, clearLines, fullLines, deal, score as scoreOf, rng, rotate, adventure } from './logic.js';

const TN = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];
const TC = ['#e53935', '#fb8c00', '#fdd835', '#7cb342', '#1e88e5', '#8e24aa'];
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, ST = 0, SB = 0;

let S = { coins: 200, best: 0, adv: 1, sound: true, music: true, haptic: true, lang: null, lastGift: 0, games: 0, classic: null };
async function save() { await writeSave(S); }

const IMG = {};
function loadImg(k, src) { return new Promise(r => { const i = new Image(); i.onload = () => { IMG[k] = i; r(); }; i.onerror = () => r(); i.src = src; }); }

/* ---------------- Oyun ---------------- */
let G = null; // { mode, g, tray, score, streak, target, n, over, won }
let scene = 'home';
let R = rng(Date.now() & 0xffffffff);

function newGame(mode, n) {
  const base = mode === 'adv' ? adventure(n) : null;
  G = { mode, n: n || 0, g: base ? base.g.slice() : new Array(N * N).fill(0), tray: [], score: 0, streak: 0, target: base ? base.target : 0,
    hard: base ? base.hard : false, over: false, won: false, moves: 0, cont: 0 };
  G.tray = deal(G.g, R);
  scene = 'play'; layout(); showHud(); sfx('open');
  if (mode === 'classic' && S.games === 0) tip(tx('Kolileri tahtaya sürükle. Dolu satır ya da sütun kamyonla gider!', 'Drag the boxes onto the board. Full rows or columns ship out!'), 4500);
  if (mode === 'adv') tip(tx(`Hedef: ${G.target} puan`, `Goal: ${G.target} points`), 2200);
}
function resumeClassic() {
  const c = S.classic; if (!c) return newGame('classic');
  G = { mode: 'classic', n: 0, g: c.g.slice(), tray: c.tray.map(p => ({ shape: shapeById(p.id), color: p.color, used: p.used })), score: c.score, streak: c.streak, target: 0, over: false, won: false, moves: c.moves || 0, cont: c.cont || 0 };
  scene = 'play'; layout(); showHud();
}
import { SHAPES } from './logic.js';
const shapeById = id => SHAPES.find(s => s.id === id);
function persist() {
  if (!G || G.mode !== 'classic') return;
  S.classic = G.over ? null : { g: G.g, tray: G.tray.map(p => ({ id: p.shape.id, color: p.color, used: p.used })), score: G.score, streak: G.streak, moves: G.moves, cont: G.cont };
  save();
}

function trayLeft() { return G.tray.filter(p => !p.used); }
function checkOver() {
  if (G.mode === 'adv' && G.score >= G.target && !G.won) { G.won = true; setTimeout(winPanel, 700); return; }
  const left = trayLeft();
  if (!left.length) { G.tray = deal(G.g, R); return checkOver(); }
  if (!left.some(p => anyFit(G.g, p.shape))) { G.over = true; setTimeout(overPanel, 650); }
}

function doPlace(pi, x, y) {
  const p = G.tray[pi];
  const lines = place(G.g, p.shape, x, y, p.color);
  p.used = true; G.moves++;
  const n = lines.rows.length + lines.cols.length;
  const placedCells = p.shape.cells.map(([cx, cy]) => (y + cy) * N + x + cx);
  placedCells.forEach(i => bumps.push({ i, t: 0 }));
  if (n) {
    G.streak++;
    const cleared = clearLines(G.g, lines);
    cleared.forEach(i => { const col = (G.g[i] || p.color); bursts.push({ i, t: 0, c: colorAt(i, lines, p.color) }); });
    flashLines.push({ rows: lines.rows, cols: lines.cols, t: 0 });
    const gain = scoreOf(p.shape.cells.length, n, G.streak - 1);
    G.score += gain;
    floaters.push({ x: x + p.shape.bw / 2, y: y + p.shape.bh / 2, text: '+' + gain, t: 0 });
    if (n >= 2) floaters.push({ x: N / 2, y: N / 2 - 1, text: tx(`Kombo x${n}!`, `Combo x${n}!`), t: 0, big: true });
    else if (G.streak >= 3) floaters.push({ x: N / 2, y: N / 2 - 1, text: tx(`Seri ${G.streak}!`, `Streak ${G.streak}!`), t: 0, big: true });
    if (G.g.every(v => !v)) { G.score += 300; floaters.push({ x: N / 2, y: N / 2 + 0.6, text: tx('Kamyon boşaldı! +300', 'All clear! +300'), t: 0, big: true }); }
    sfx(n >= 2 ? 'level' : 'coin'); haptic.good(); shakeT = 0.18 + n * 0.05;
  } else {
    G.streak = 0;
    G.score += p.shape.cells.length;
    sfx('plant'); haptic.tap();
  }
  if (G.mode === 'classic' && G.score > S.best) { S.best = G.score; newBest = true; }
  checkOver();
  persist(); updHud();
}
function colorAt(i, lines, fallback) { return snapshot[i] || fallback; }
let snapshot = [];

/* ---------------- Yerleşim ---------------- */
let L = {};
function layout() {
  DPR = Math.min(2.5, window.devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + 'px'; cv.style.height = H + 'px';
  const cs = getComputedStyle(document.getElementById('probe'));
  ST = parseFloat(cs.paddingTop) || 0; SB = parseFloat(cs.paddingBottom) || 0;
  const top = ST + 118, trayH = Math.min(150, H * 0.18), bottom = H - SB - 92 - trayH;
  const cell = Math.floor(Math.min((W - 28) / N, (bottom - top) / N, 62));
  const bw = cell * N;
  L = { cell, bx: Math.round((W - bw) / 2), by: Math.round(top + Math.max(0, (bottom - top - bw) / 2) * 0.5), bw };
  L.trayY = L.by + bw + 18; L.trayH = trayH;
  L.tcell = Math.min(cell * 0.56, 30);
}
function trayRect(k) { const w = W / 3; return { x: k * w, y: L.trayY, w, h: L.trayH, cx: k * w + w / 2, cy: L.trayY + L.trayH / 2 }; }

/* ---------------- Sürükleme ---------------- */
let drag = null; // { pi, px, py, gx, gy, ok }
function pointerDown(e) {
  unlockAudio();
  if (scene !== 'play' || document.getElementById('panel') || !G || G.over || G.won) return;
  if (bombMode) { useBomb(e.clientX, e.clientY); return; }
  for (let k = 0; k < 3; k++) {
    const r = trayRect(k), p = G.tray[k];
    if (!p || p.used) continue;
    if (e.clientX >= r.x && e.clientX < r.x + r.w && e.clientY >= r.y - 10 && e.clientY < r.y + r.h + 20) {
      if (rotMode) { G.tray[k] = { ...p, shape: rotate(p.shape) }; rotMode = false; document.body.classList.remove('rot'); sfx('build'); persist(); return; }
      drag = { pi: k, px: e.clientX, py: e.clientY, gx: -1, gy: -1, ok: false };
      sfx('tap'); haptic.tap(); updateDrag(e.clientX, e.clientY);
      return;
    }
  }
}
function updateDrag(x, y) {
  if (!drag) return;
  drag.px = x; drag.py = y;
  const p = G.tray[drag.pi], c = L.cell;
  const lift = Math.max(70, c * 1.7);
  const ox = x - p.shape.bw * c / 2, oy = y - lift - p.shape.bh * c / 2;
  const gx = Math.round((ox - L.bx) / c), gy = Math.round((oy - L.by) / c);
  drag.ox = ox; drag.oy = oy;
  drag.gx = gx; drag.gy = gy; drag.ok = fits(G.g, p.shape, gx, gy);
}
function pointerUp() {
  if (!drag) return;
  const d = drag; drag = null;
  if (d.ok) { snapshot = G.g.slice(); const p = G.tray[d.pi]; p.shape.cells.forEach(([cx, cy]) => { snapshot[(d.gy + cy) * N + d.gx + cx] = p.color; }); doPlace(d.pi, d.gx, d.gy); }
  else sfx('bad');
}
cv.addEventListener('pointerdown', pointerDown);
addEventListener('pointermove', e => { if (drag) updateDrag(e.clientX, e.clientY); });
addEventListener('pointerup', pointerUp);
addEventListener('pointercancel', () => { drag = null; });

/* ---------------- Güçlendiriciler ---------------- */
let rotMode = false, bombMode = false;
function spend(n) { if (S.coins < n) { toast(tx('Yeterli altın yok', 'Not enough coins'), 'bad'); openShop(); return false; } S.coins -= n; save(); updHud(); return true; }
function useRotate() {
  if (!G || G.over) return;
  if (rotMode) { rotMode = false; document.body.classList.remove('rot'); return; }
  if (!spend(CONFIG.COST.rotate)) return;
  rotMode = true; bombMode = false; document.body.classList.add('rot'); document.body.classList.remove('bomb');
  tip(tx('Döndürmek istediğin parçaya dokun', 'Tap a piece to rotate it'), 2200);
}
function useRefresh() {
  if (!G || G.over) return;
  if (!spend(CONFIG.COST.refresh)) return;
  G.tray = deal(G.g, R); sfx('build'); haptic.good(); persist();
}
function armBomb(free) {
  if (!G) return;
  if (bombMode) { bombMode = false; document.body.classList.remove('bomb'); return; }
  if (!free && !spend(CONFIG.COST.bomb)) return;
  bombMode = true; rotMode = false; document.body.classList.add('bomb'); document.body.classList.remove('rot');
  tip(tx('Patlatmak istediğin yere dokun (3x3)', 'Tap where to blast (3x3)'), 2200);
}
function useBomb(px, py) {
  const cx = Math.floor((px - L.bx) / L.cell), cy = Math.floor((py - L.by) / L.cell);
  if (cx < 0 || cy < 0 || cx >= N || cy >= N) return;
  bombMode = false; document.body.classList.remove('bomb');
  snapshot = G.g.slice();
  for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
    if (x < 0 || y < 0 || x >= N || y >= N) continue;
    const i = y * N + x; if (G.g[i]) { bursts.push({ i, t: 0, c: G.g[i] }); G.g[i] = 0; }
  }
  sfx('chop'); haptic.good(); shakeT = 0.3;
  if (G.over) { G.over = false; closePanel(); }
  checkOver(); persist();
}

/* ---------------- Çizim ---------------- */
const bursts = [], bumps = [], floaters = [], flashLines = []; let shakeT = 0, newBest = false;
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function tile(col, x, y, s, a = 1) {
  const im = IMG['t' + (col - 1)];
  ctx.globalAlpha = a;
  if (im) ctx.drawImage(im, x, y, s, s); else { ctx.fillStyle = TC[col - 1]; rr(x + 1, y + 1, s - 2, s - 2, 6); ctx.fill(); }
  ctx.globalAlpha = 1;
}
function drawBg() {
  const bg = IMG.bg;
  if (bg) { const s = Math.max(W / bg.width, H / bg.height); ctx.drawImage(bg, (W - bg.width * s) / 2, (H - bg.height * s) / 2, bg.width * s, bg.height * s); }
  else { ctx.fillStyle = '#8fd0f0'; ctx.fillRect(0, 0, W, H); }
}
function drawBoard(dt) {
  const { bx, by, cell: c, bw } = L;
  let sx = 0, sy = 0; if (shakeT > 0) { shakeT -= dt; sx = (Math.random() - 0.5) * 6; sy = (Math.random() - 0.5) * 6; }
  ctx.save(); ctx.translate(sx, sy);
  // konteyner çerçevesi
  ctx.fillStyle = '#5d4037'; rr(bx - 10, by - 10, bw + 20, bw + 20, 16); ctx.fill();
  ctx.fillStyle = '#3e2723'; rr(bx - 4, by - 4, bw + 8, bw + 8, 10); ctx.fill();
  for (let i = 0; i < N * N; i++) {
    const x = bx + (i % N) * c, y = by + ((i / N) | 0) * c;
    ctx.fillStyle = ((i % N) + ((i / N) | 0)) % 2 ? '#efe0c3' : '#e6d3b0';
    ctx.fillRect(x, y, c, c);
  }
  // önizleme
  let preview = null;
  if (drag && drag.ok) {
    const p = G.tray[drag.pi];
    const g2 = G.g.slice(); p.shape.cells.forEach(([cx, cy]) => { g2[(drag.gy + cy) * N + drag.gx + cx] = p.color; });
    preview = { cells: p.shape.cells.map(([cx, cy]) => (drag.gy + cy) * N + drag.gx + cx), lines: fullLines(g2), color: p.color };
  }
  const hl = new Set();
  if (preview) { preview.lines.rows.forEach(y => { for (let x = 0; x < N; x++) hl.add(y * N + x); }); preview.lines.cols.forEach(x => { for (let y = 0; y < N; y++) hl.add(y * N + x); }); }
  for (let i = 0; i < N * N; i++) {
    const v = G.g[i]; const x = bx + (i % N) * c, y = by + ((i / N) | 0) * c;
    if (v) {
      const b = bumps.find(q => q.i === i);
      const s = b ? 1 + Math.sin(Math.min(1, b.t) * Math.PI) * 0.12 : 1;
      const col = hl.has(i) ? preview.color : v;
      tile(col, x + c * (1 - s) / 2, y + c * (1 - s) / 2, c * s);
      if (hl.has(i)) { ctx.fillStyle = 'rgba(255,255,255,' + (0.25 + 0.15 * Math.sin(performance.now() / 90)) + ')'; ctx.fillRect(x, y, c, c); }
    }
  }
  if (preview) {
    preview.cells.forEach(i => { tile(preview.color, bx + (i % N) * c, by + ((i / N) | 0) * c, c, 0.5); if (hl.has(i)) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(bx + (i % N) * c, by + ((i / N) | 0) * c, c, c); } });
  }
  // patlayan kasalar
  for (const b of bursts) {
    const x = bx + (b.i % N) * c, y = by + ((b.i / N) | 0) * c, k = b.t;
    const s = 1 - k; if (s <= 0) continue;
    tile(b.c, x + c * (1 - s) / 2, y + c * (1 - s) / 2 - k * 20, c * s, s);
  }
  for (const f of flashLines) {
    ctx.fillStyle = `rgba(255,255,200,${0.6 * (1 - f.t)})`;
    f.rows.forEach(y => ctx.fillRect(bx, by + y * c, bw, c));
    f.cols.forEach(x => ctx.fillRect(bx + x * c, by, c, bw));
  }
  ctx.restore();
}
function drawTray() {
  for (let k = 0; k < 3; k++) {
    const r = trayRect(k), p = G.tray[k];
    ctx.fillStyle = 'rgba(255,250,240,.55)'; rr(r.x + 8, r.y, r.w - 16, r.h, 18); ctx.fill();
    if (!p || p.used || (drag && drag.pi === k)) continue;
    const can = anyFit(G.g, p.shape);
    const s = Math.min(L.tcell, (r.w - 30) / p.shape.bw, (r.h - 20) / p.shape.bh);
    const ox = r.cx - p.shape.bw * s / 2, oy = r.cy - p.shape.bh * s / 2;
    p.shape.cells.forEach(([cx, cy]) => tile(p.color, ox + cx * s, oy + cy * s, s, can ? 1 : 0.35));
    if (rotMode) { ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 3; rr(r.x + 10, r.y + 2, r.w - 20, r.h - 4, 16); ctx.stroke(); }
  }
  if (drag) {
    const p = G.tray[drag.pi], c = L.cell;
    p.shape.cells.forEach(([cx, cy]) => tile(p.color, drag.ox + cx * c, drag.oy + cy * c, c, 0.95));
  }
}
function drawFx(dt) {
  for (const a of [bursts, bumps, flashLines]) { a.forEach(b => { b.t += dt * (a === flashLines ? 2.5 : 3); }); for (let i = a.length - 1; i >= 0; i--) if (a[i].t >= 1) a.splice(i, 1); }
  for (const f of floaters) {
    f.t += dt * 0.9;
    const x = L.bx + f.x * L.cell, y = L.by + f.y * L.cell - f.t * 40;
    ctx.globalAlpha = Math.max(0, 1 - f.t);
    ctx.font = `900 ${f.big ? 32 : 26}px Nunito, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 7; ctx.strokeStyle = '#3e1f0a'; ctx.lineJoin = 'round'; ctx.strokeText(f.text, x, y);
    ctx.fillStyle = f.big ? '#ffeb3b' : '#fff'; ctx.fillText(f.text, x, y);
    ctx.globalAlpha = 1;
  }
  for (let i = floaters.length - 1; i >= 0; i--) if (floaters[i].t >= 1) floaters.splice(i, 1);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawBg();
  if (scene === 'play' && G) { drawBoard(dt); drawTray(); drawFx(dt); }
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
  if (G) {
    $('#hScore').textContent = G.score.toLocaleString('tr-TR');
    $('#hSub').innerHTML = G.mode === 'adv'
      ? `${tx('Seviye', 'Level')} ${G.n} · ${tx('Hedef', 'Goal')} ${G.target}`
      : `👑 ${S.best.toLocaleString('tr-TR')}`;
    const pr = $('#hProg'); pr.classList.toggle('hide', G.mode !== 'adv');
    if (G.mode === 'adv') pr.firstElementChild.style.width = Math.min(100, G.score / G.target * 100) + '%';
  }
  $('#hClassic').innerHTML = `<b>${tx('KLASİK', 'CLASSIC')}</b><small>👑 ${S.best.toLocaleString('tr-TR')}</small>`;
  $('#hAdv').innerHTML = `<b>${tx('MACERA', 'ADVENTURE')}</b><small>${tx('Seviye', 'Level')} ${S.adv}</small>`;
  $('#bRot small').innerHTML = coinIc + CONFIG.COST.rotate;
  $('#bNew small').innerHTML = coinIc + CONFIG.COST.refresh;
  $('#bBomb small').innerHTML = coinIc + CONFIG.COST.bomb;
  $('#hGift').classList.toggle('ready', giftReady());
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
  if (!opts.noClose) { const x = el('button', 'x', '✕'); x.onclick = () => { sfx('tap'); closePanel(); }; h.appendChild(x); }
  const bd = el('div', 'pbody'); if (typeof body === 'string') bd.innerHTML = body; else bd.appendChild(body);
  b.append(h, bd); p.appendChild(b); document.body.appendChild(p);
  return bd;
}
function closePanel() { const p = $('#panel'); if (p) p.remove(); }

function overPanel() {
  if (!G.over) return;
  sfx('bad');
  const gained = Math.floor(G.score / 50);
  const canCont = G.cont < 2;
  const bd = panel(tx('Yer kalmadı!', 'No room left!'), `
    <div class="win"><p class="muted">${tx('Puanın', 'Your score')}</p><div class="big">${G.score.toLocaleString('tr-TR')}</div>
    ${G.mode === 'classic' && newBest ? `<div class="newbest">👑 ${tx('Yeni rekor!', 'New best!')}</div>` : ''}</div>
    ${canCont ? `<button class="btn orange wide" id="oCont">💣 ${tx('Bombayla devam', 'Continue with a bomb')} · ${coinIc}${CONFIG.COST.cont}</button>` : ''}
    <button class="btn wide" id="oEnd">${G.mode === 'adv' ? tx('Tekrar dene', 'Try again') : tx('Bitir', 'Finish')}${gained && G.mode === 'classic' ? ` · +${gained} ${coinIc}` : ''}</button>`, { noClose: true });
  if (canCont) bd.querySelector('#oCont').onclick = () => {
    if (S.coins < CONFIG.COST.cont) { toast(tx('Yeterli altın yok', 'Not enough coins'), 'bad'); openShop(); return; }
    S.coins -= CONFIG.COST.cont; G.cont++; save(); updHud(); closePanel(); G.over = false; armBomb(true);
  };
  bd.querySelector('#oEnd').onclick = () => {
    sfx('tap'); closePanel();
    if (G.mode === 'classic') { S.coins += gained; S.games++; S.classic = null; save(); newBest = false; goHome(); }
    else newGame('adv', G.n);
  };
}
function winPanel() {
  const reward = 25 + (G.hard ? 25 : 0);
  S.coins += reward; if (S.adv === G.n) S.adv = G.n + 1; save();
  sfx('level'); haptic.good();
  const bd = panel(tx('Teslimat tamam!', 'Delivered!'), `
    <div class="win"><div class="stars">★★★</div><p>${tx('Hedef puana ulaştın.', 'You reached the goal.')}</p>
    <div class="reward">${coinIc}<b>+${reward}</b></div></div>
    <button class="btn wide" id="wNext">${tx('Sonraki seviye', 'Next level')} ▶</button>
    <button class="btn gray wide" id="wHome">${tx('Ana ekran', 'Home')}</button>`, { noClose: true });
  bd.querySelector('#wNext').onclick = () => { closePanel(); newGame('adv', S.adv); };
  bd.querySelector('#wHome').onclick = () => { closePanel(); goHome(); };
  updHud();
}
function goHome() { persist(); document.getElementById('tip').classList.remove('show'); scene = 'home'; G = null; rotMode = bombMode = false; document.body.classList.remove('rot', 'bomb'); showHud(); }

function openShop() {
  const wrap = el('div', 'shop');
  wrap.appendChild(el('p', 'muted small', tx('Altınlarla döndürme, yeni parça ve bomba kullanabilirsin.', 'Use coins for rotate, new pieces and bombs.')));
  CONFIG.IAP.packs.forEach(pk => {
    const row = el('div', 'pack' + (pk.tag ? ' ' + pk.tag : ''));
    row.innerHTML = `${pk.tag ? `<i>${pk.tag === 'popular' ? tx('Popüler', 'Popular') : tx('En avantajlı', 'Best value')}</i>` : ''}
      <span class="coin big"></span><b>${pk.coins.toLocaleString('tr-TR')}</b><button class="btn blue">${iap.prices[pk.id] || pk.fallback}</button>`;
    row.querySelector('button').onclick = async () => {
      sfx('tap');
      const r = await iap.buy(pk.id);
      if (r === 'ok') toast(tx('Satın alındı!', 'Purchased!'), 'good');
      else if (r === 'unavailable') toast(tx('Mağazaya şu an ulaşılamıyor', 'Store unavailable right now'), 'bad');
      else if (r === 'failed') toast(tx('Satın alma tamamlanamadı', 'Purchase failed'), 'bad');
    };
    wrap.appendChild(row);
  });
  panel(tx('Altın Dükkânı', 'Coin Shop'), wrap);
}
iap.onGrant = id => { const pk = CONFIG.IAP.packs.find(p => p.id === id); if (!pk) return; S.coins += pk.coins; save(); updHud(); sfx('coin'); };

function giftReady() { return Date.now() - (S.lastGift || 0) > 20 * 3600 * 1000; }
function openGift() {
  if (!giftReady()) { const h = Math.ceil((20 * 3600 * 1000 - (Date.now() - S.lastGift)) / 3600000); toast(tx(`Sonraki hediye ${h} saat sonra`, `Next gift in ${h}h`)); return; }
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
  bd.querySelector('#sPriv').onclick = () => window.open(CONFIG.PRIVACY_URL, '_blank');
}
function applyLang() {
  document.documentElement.lang = getLang();
  $('#title').innerHTML = tx('KARGO<br><span>YERLEŞTİR</span>', 'CARGO<br><span>BLOCKS</span>');
  $('#bRot b').textContent = tx('Döndür', 'Rotate');
  $('#bNew b').textContent = tx('Yenile', 'New');
  $('#bBomb b').textContent = tx('Bomba', 'Bomb');
  $('#hShop small').textContent = tx('Dükkân', 'Shop');
  $('#hGift small').textContent = tx('Hediye', 'Gift');
  $('#hSet small').textContent = tx('Ayarlar', 'Settings');
  updHud();
}
function buildUi() {
  document.body.insertAdjacentHTML('beforeend', `
  <div id="probe"></div>
  <div id="home" class="hide">
    <div id="title"></div>
    <img id="hero" src="/spr/hero.webp" alt="">
    <div class="homebtns">
      <button id="hClassic" class="play"></button>
      <button id="hAdv" class="play blue"></button>
      <div class="hrow">
        <button class="round" id="hShop"><span class="coin big"></span><small></small></button>
        <button class="round" id="hGift"><span class="gift"></span><small></small></button>
        <button class="round" id="hSet"><span class="gear"></span><small></small></button>
      </div>
    </div>
    <div class="hcoins">${coinIc}<b class="coins"></b></div>
  </div>
  <div id="hud" class="hide">
    <button class="hbtn" id="hBack">⌂</button>
    <div class="hscore"><b id="hScore">0</b><small id="hSub"></small><div id="hProg" class="prog"><div></div></div></div>
    <div class="hcoins small" id="hCoinBtn">${coinIc}<b class="coins"></b><i>+</i></div>
  </div>
  <div id="boost" class="hide">
    <button id="bRot"><span class="bi rot"></span><b></b><small></small></button>
    <button id="bNew"><span class="bi new"></span><b></b><small></small></button>
    <button id="bBomb"><span class="bi bomb"></span><b></b><small></small></button>
  </div>
  <div id="tip" class="tip"></div><div id="toast" class="toast"></div>`);
  const press = (id, fn) => $(id).addEventListener('click', () => { unlockAudio(); sfx('tap'); fn(); });
  press('#hClassic', () => (S.classic ? resumeClassic() : newGame('classic')));
  press('#hAdv', () => newGame('adv', S.adv));
  press('#hShop', openShop); press('#hGift', openGift); press('#hSet', openSettings);
  press('#hBack', goHome); press('#hCoinBtn', openShop);
  press('#bRot', useRotate); press('#bNew', useRefresh); press('#bBomb', () => armBomb(false));
}

async function boot() {
  const s = await loadSave(); if (s) S = { ...S, ...s };
  setLang(S.lang || detectLang());
  audio.sound = S.sound; haptic.on = S.haptic;
  buildUi(); applyLang(); layout();
  await Promise.all([loadImg('bg', '/spr/bg.jpg'), ...TN.map((n, i) => loadImg('t' + i, `/spr/t_${n}.webp`))]);
  await nativeSetup(); iap.init();
  document.getElementById('splash').remove();
  scene = 'home'; showHud(); setMusic(S.music);
  addEventListener('resize', layout);
  onBack(() => { if ($('#panel')) closePanel(); else if (scene === 'play') goHome(); });
  onPause(() => { persist(); save(); });
  requestAnimationFrame(frame);
  window.__kg = { get G() { return G; }, get S() { return S; }, newGame, doPlace, fits, anyFit, L: () => L, overPanel, winPanel, shapes: SHAPES, upd: updHud };
}
boot();
