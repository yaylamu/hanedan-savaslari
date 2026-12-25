// Sur Muhafızları — arayüz ve çizim
import './style.css';
import './sur.css';
import { CONFIG } from './config.js';
import { tx, setLang, detectLang, getLang, nm } from './i18n.js';
import { loadSave, writeSave, haptic, nativeSetup, onBack, onPause, iap } from './platform.js';
import { sfx, setMusic, unlockAudio, audio } from './audio.js';
import { COLS, ROWS, MAPS, TOWERS, TKEYS, ENEMIES, LEVELS, levelDef, newGame, step, build, upgrade, sell, canBuild, callWave, arrowRain, starsFor, towerValue, rng } from './logic.js';

const cv = document.getElementById('game'), ctx = cv.getContext('2d');
const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const TSPR = { archer: ['t_wood', 't_stone', 't_royal'], cannon: ['t_bronze', 't_iron', 't_catapult'], mage: ['t_arcane', 't_ice', 't_ice'] };
const PERMA = [
  { k: 'p_archer', tr: 'Keskin oklar', en: 'Sharp arrows', dtr: 'Okçu hasarı +%10', den: 'Archer damage +10%', cost: [20, 30, 45, 65, 90] },
  { k: 'p_cannon', tr: 'Ağır gülleler', en: 'Heavy shells', dtr: 'Top hasarı +%10', den: 'Cannon damage +10%', cost: [20, 30, 45, 65, 90] },
  { k: 'p_mage', tr: 'Güçlü büyüler', en: 'Strong spells', dtr: 'Büyücü hasarı +%10', den: 'Mage damage +10%', cost: [20, 30, 45, 65, 90] },
  { k: 'walls', tr: 'Sağlam surlar', en: 'Strong walls', dtr: 'Bölüm başına +5 can', den: '+5 lives per level', cost: [40, 80] },
  { k: 'purse', tr: 'Hazine', en: 'Treasury', dtr: 'Başlangıçta +50 altın', den: '+50 starting gold', cost: [30, 60, 90] }
];

const fresh = () => ({ gems: 0, level: 1, stars: {}, up: {}, lastGift: 0, sound: true, music: true, haptic: true, lang: null, tut: 0, speed: 1 });
let S = fresh();
const save = () => writeSave(S);

/* ---------------- Görseller ---------------- */
const IMG = {};
const loadImg = (k, src) => new Promise(r => { const i = new Image(); i.onload = () => { IMG[k] = i; r(); }; i.onerror = r; i.src = src; });

/* ---------------- Yerleşim ---------------- */
let W = 0, H = 0, DPR = 1, CELL = 40, OX = 0, OY = 0, ST = 0, SB = 0;
function layout() {
  DPR = Math.min(2.5, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
  cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + 'px'; cv.style.height = H + 'px';
  const cs = getComputedStyle($('#probe')); ST = parseFloat(cs.paddingTop) || 0; SB = parseFloat(cs.paddingBottom) || 0;
  const top = ST + 58, bottom = SB + 74;
  CELL = Math.floor(Math.min(W / COLS, (H - top - bottom) / ROWS));
  OX = Math.floor((W - CELL * COLS) / 2); OY = Math.floor(top + (H - top - bottom - CELL * ROWS) / 2);
  bgCache = null;
}
const gx = x => OX + x * CELL, gy = y => OY + y * CELL;

/* ---------------- Oyun durumu ---------------- */
let G = null, sel = null, paused = false, raf = 0, last = 0, floaters = [], rainMode = false, bgCache = null, decor = [];
function startLevel(n) {
  closePanel();
  G = newGame(n, S.up); sel = null; paused = false; floaters = []; rainMode = false;
  // süs: yol dışı rastgele hücreler, inşa edilemez
  const r = rng(n * 31 + 7); decor = []; G.blocked = new Set();
  const free = []; for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) if (!G.path.cells.has(x + ',' + y)) free.push([x, y]);
  for (let i = 0; i < 7; i++) { const k = Math.floor(r() * free.length); const [x, y] = free.splice(k, 1)[0]; const near = [...G.path.cells].some(c => { const [a, b] = c.split(',').map(Number); return Math.abs(a - x) + Math.abs(b - y) <= 1; }); if (near && i > 2) continue; decor.push({ x, y, k: ['d_tree', 'd_pine', 'd_rock', 'd_bush', 'd_flowers', 'd_stump'][Math.floor(r() * 6)] }); G.blocked.add(x + ',' + y); }
  bgCache = null;
  showHud();
  cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
  if (S.tut < 2 && n === 1) setTimeout(() => tip(tx('Yolun yanındaki boş çimene dokun ve bir kule kur.', 'Tap an empty grass tile next to the road to build a tower.')), 400);
}
function stopLevel() { cancelAnimationFrame(raf); raf = 0; G = null; $('#ui').innerHTML = ''; hideTip(); }

/* ---------------- Çizim ---------------- */
function drawBg() {
  if (!bgCache) {
    bgCache = document.createElement('canvas'); bgCache.width = W * DPR; bgCache.height = H * DPR;
    const c = bgCache.getContext('2d'); c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.fillStyle = '#2f5d34'; c.fillRect(0, 0, W, H);
    if (IMG.grass) { const ts = CELL * 4; let j = 0; for (let y = OY - ts; y < H; y += ts, j++) { let i = 0; for (let x = OX - ts * 2; x < W + ts; x += ts, i++) { c.save(); c.translate(x + (i % 2 ? ts : 0), y + (j % 2 ? ts : 0)); c.scale(i % 2 ? -1 : 1, j % 2 ? -1 : 1); c.drawImage(IMG.grass, 0, 0, ts, ts); c.restore(); } } }
    else { c.fillStyle = '#5da84a'; c.fillRect(OX, OY, CELL * COLS, CELL * ROWS); }
    // yol
    const m = MAPS[G.def.map];
    c.lineCap = 'round'; c.lineJoin = 'round';
    const line = (w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); m.forEach(([x, y], i) => { const X = gx(x + 0.5), Y = gy(Math.min(ROWS + 0.5, y + 0.5)); i ? c.lineTo(X, Y) : c.moveTo(X, Y); }); c.stroke(); };
    line(CELL * 0.98, '#8a6a3c'); line(CELL * 0.82, '#d9b77a'); line(CELL * 0.5, 'rgba(255,240,200,.25)');
    // ızgara noktaları (inşa yerleri)
    c.fillStyle = 'rgba(255,255,255,.08)';
    for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) if (canBuild(G, x, y)) { c.beginPath(); c.roundRect ? c.roundRect(gx(x) + 3, gy(y) + 3, CELL - 6, CELL - 6, 6) : c.rect(gx(x) + 3, gy(y) + 3, CELL - 6, CELL - 6); c.fill(); }
    for (const d of decor) { const im = IMG[d.k]; if (im) { const s = CELL * 1.05, h = s * im.height / im.width; c.drawImage(im, gx(d.x + 0.5) - s / 2, gy(d.y + 1) - h - 2, s, h); } }
    // kale kapısı
    const end = m[m.length - 1]; const gate = IMG.d_gate;
    if (gate) { const s = CELL * 1.9, h = s * gate.height / gate.width; c.drawImage(gate, gx(end[0] + 0.5) - s / 2, gy(ROWS) - h * 0.75, s, h); }
  }
  ctx.drawImage(bgCache, 0, 0, W, H);
}
function draw(t) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawBg();
  // seçili hücre / menzil
  if (sel) {
    const r = sel.tower ? TOWERS[sel.tower.k].range[sel.tower.lv] : 0;
    if (r) { ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(gx(sel.x + 0.5), gy(sel.y + 0.5), r * CELL, 0, 7); ctx.fill(); ctx.stroke(); }
    ctx.strokeStyle = '#ffe082'; ctx.lineWidth = 3; ctx.strokeRect(gx(sel.x) + 2, gy(sel.y) + 2, CELL - 4, CELL - 4);
  }
  // nesneleri y'ye göre sırala
  const items = [];
  for (const tw of G.towers) items.push({ y: tw.y + 0.9, f: () => drawTower(tw) });
  for (const e of G.enemies) items.push({ y: e.y + (e.fly ? 0.6 : 0.3), f: () => drawEnemy(e, t) });
  items.sort((a, b) => a.y - b.y).forEach(i => i.f());
  // mermiler
  for (const s of G.shots) {
    const X = gx(s.x), Y = gy(s.y);
    if (s.k === 'archer') { const a = Math.atan2(s.tg.y - s.y, s.tg.x - s.x); ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(X - Math.cos(a) * CELL * 0.25, Y - Math.sin(a) * CELL * 0.25); ctx.lineTo(X, Y); ctx.stroke(); }
    else if (s.k === 'cannon') { ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.arc(X, Y, CELL * 0.12, 0, 7); ctx.fill(); }
    else { ctx.fillStyle = s.lv ? '#81d4fa' : '#ce93d8'; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(X, Y, CELL * 0.11, 0, 7); ctx.fill(); ctx.shadowBlur = 0; }
  }
  // efektler
  for (const f of G.fx) {
    const X = gx(f.x), Y = gy(f.y), p = f.t / 0.6;
    if (f.k === 'boom') { ctx.fillStyle = `rgba(255,${160 - p * 100 | 0},40,${0.7 * (1 - p)})`; ctx.beginPath(); ctx.arc(X, Y, f.r * CELL * (0.4 + p * 0.6), 0, 7); ctx.fill(); }
    else if (f.k === 'ice') { ctx.strokeStyle = `rgba(129,212,250,${1 - p})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X, Y, CELL * (0.2 + p * 0.3), 0, 7); ctx.stroke(); }
    else if (f.k === 'rain') { ctx.fillStyle = `rgba(255,213,79,${0.45 * (1 - p)})`; ctx.beginPath(); ctx.arc(X, Y, 1.6 * CELL, 0, 7); ctx.fill(); ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 2; for (let i = 0; i < 16; i++) { const a = i * 2.4, rr = (i % 5) / 5 * 1.4 * CELL; const x = X + Math.cos(a) * rr, y = Y + Math.sin(a) * rr - (1 - p) * 40; ctx.beginPath(); ctx.moveTo(x, y - 10); ctx.lineTo(x, y); ctx.stroke(); } }
  }
  // uçan yazılar
  for (const f of floaters) { f.t += 0.016; ctx.globalAlpha = Math.max(0, 1 - f.t); ctx.font = '900 14px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#4a2c00'; ctx.strokeText(f.s, f.x, f.y - f.t * 30); ctx.fillStyle = '#ffd54f'; ctx.fillText(f.s, f.x, f.y - f.t * 30); ctx.globalAlpha = 1; }
  floaters = floaters.filter(f => f.t < 1);
  if (rainMode) { ctx.fillStyle = 'rgba(255,213,79,.15)'; ctx.fillRect(OX, OY, CELL * COLS, CELL * ROWS); }
}
function drawTower(tw) {
  const im = IMG[TSPR[tw.k][tw.lv]]; if (!im) return;
  const s = CELL * (1.05 + tw.lv * 0.08), h = s * im.height / im.width;
  ctx.drawImage(im, gx(tw.x + 0.5) - s / 2, gy(tw.y + 1) - h + CELL * 0.05, s, h);
  if (tw.lv) { ctx.fillStyle = '#ffd54f'; ctx.font = `900 ${Math.round(CELL * 0.26)}px Nunito, sans-serif`; ctx.textAlign = 'center'; ctx.fillText('★'.repeat(tw.lv), gx(tw.x + 0.5), gy(tw.y + 1) - 1); }
}
function drawEnemy(e, t) {
  const im = IMG['e_' + e.k]; if (!im) return;
  const base = e.boss ? 1.5 : e.k === 'troll' ? 1.05 : 0.78;
  const s = CELL * base, h = s * im.height / im.width;
  const bob = e.fly ? Math.sin(t * 8 + e.wob) * 4 - CELL * 0.35 : Math.abs(Math.sin(t * 10 + e.wob)) * -2;
  const X = gx(e.x), Y = gy(e.y) + CELL * 0.3 + bob;
  if (e.fly) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(X, gy(e.y) + CELL * 0.3, s * 0.3, s * 0.1, 0, 0, 7); ctx.fill(); }
  ctx.save(); ctx.translate(X, Y); if (e.dir < 0) ctx.scale(-1, 1);
  if (e.hit > 0) ctx.filter = 'brightness(1.8)'; else if (e.slow) ctx.filter = 'hue-rotate(160deg) saturate(1.4)';
  ctx.drawImage(im, -s / 2, -h, s, h); ctx.restore(); ctx.filter = 'none';
  // can çubuğu
  if (e.hp < e.hpMax) { const bw = s * 0.7; ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(X - bw / 2, Y - h - 6, bw, 5); ctx.fillStyle = e.hp / e.hpMax > 0.4 ? '#66bb6a' : '#ef5350'; ctx.fillRect(X - bw / 2, Y - h - 6, bw * e.hp / e.hpMax, 5); }
}

/* ---------------- Döngü ---------------- */
function loop(now) {
  if (!G) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!paused) { const n = S.speed; for (let i = 0; i < n; i++) step(G, dt); handleEvents(); }
  draw(now / 1000); updHud();
  if (G && G.over && !G.endShown) { G.endShown = true; setTimeout(endLevel, 600); }
  if (G) raf = requestAnimationFrame(loop);
}
let shotSfxT = 0;
function handleEvents() {
  for (const ev of G.events) {
    if (ev.e === 'kill') { floaters.push({ x: gx(ev.x), y: gy(ev.y), s: '+' + ev.gold, t: 0 }); if (ev.boss) { sfx('level'); haptic.good(); } }
    else if (ev.e === 'leak') { sfx('bad'); haptic.tap(); }
    else if (ev.e === 'wave') { sfx('open'); toast(tx(`Dalga ${ev.n}/${G.def.waves.length}`, `Wave ${ev.n}/${G.def.waves.length}`)); }
    else if (ev.e === 'shot' && performance.now() > shotSfxT) { sfx(ev.k === 'cannon' ? 'chop' : 'tap'); shotSfxT = performance.now() + 120; }
  }
  G.events.length = 0;
}

/* ---------------- Dokunma ---------------- */
cv.addEventListener('pointerdown', e => {
  if (!G || paused || G.over) return;
  unlockAudio();
  const x = Math.floor((e.clientX - OX) / CELL), y = Math.floor((e.clientY - OY) / CELL);
  if (rainMode) { if (x >= 0 && x < COLS && y >= 0 && y < ROWS) { if (arrowRain(G, (e.clientX - OX) / CELL, (e.clientY - OY) / CELL)) { sfx('harvest'); haptic.good(); } rainMode = false; closeSheet(); } return; }
  if (x < 0 || x >= COLS || y < 0 || y >= ROWS) { sel = null; closeSheet(); return; }
  const tw = G.towers.find(t => t.x === x && t.y === y);
  if (tw) { sel = { x, y, tower: tw }; sfx('tap'); towerSheet(tw); return; }
  if (canBuild(G, x, y)) { sel = { x, y }; sfx('tap'); buildSheet(x, y); if (S.tut === 0) { S.tut = 1; tip(tx('Bir kule seç. Okçular uçan düşmanları da vurur.', 'Pick a tower. Archers can also hit flying enemies.')); } return; }
  sel = null; closeSheet();
});

/* ---------------- Arayüz ---------------- */
function showHud() {
  $('#ui').innerHTML = `
  <div class="hud">
    <button class="hbtn" id="hPause">❚❚</button>
    <div class="pill"><span>❤️</span><b id="hLives">20</b></div>
    <div class="pill"><span class="coin"></span><b id="hGold">0</b></div>
    <div class="pill wave"><b id="hWave">0/0</b></div>
    <button class="hbtn" id="hSpeed">1x</button>
  </div>
  <div class="bbar">
    <button class="act" id="bWave"><span>⚔️</span><small id="bWaveT"></small></button>
    <button class="act" id="bRain"><span>🏹</span><small id="bRainT"></small></button>
    <div class="bsheet" id="bsheet"></div>
  </div>`;
  $('#hPause').onclick = () => { sfx('tap'); pauseMenu(); };
  $('#hSpeed').onclick = () => { S.speed = S.speed === 1 ? 2 : 1; sfx('tap'); save(); };
  $('#bWave').onclick = () => { const b = callWave(G); if (b) { sfx('coin'); toast(tx(`Erken çağırdın: +${b} altın`, `Called early: +${b} gold`), 'good'); if (S.tut === 2) { S.tut = 3; hideTip(); save(); } } };
  $('#bRain').onclick = () => { if (!G || G.rainCd > 0) { sfx('bad'); return; } rainMode = !rainMode; sel = null; sfx('tap'); if (rainMode) sheet(`<div class="shint">${tx('Ok yağmuru için haritada bir yere dokun', 'Tap the map to drop the arrow rain')}</div>`); else closeSheet(); };
}
function updHud() {
  if (!G || !$('#hLives')) return;
  $('#hLives').textContent = G.lives; $('#hGold').textContent = G.gold;
  $('#hWave').textContent = `${tx('Dalga', 'Wave')} ${G.wave}/${G.def.waves.length}`;
  $('#hSpeed').textContent = S.speed + 'x';
  const canCall = G.wave < G.def.waves.length && G.waveT > 0;
  $('#bWave').classList.toggle('off', !canCall);
  $('#bWaveT').textContent = canCall ? (G.wave === 0 ? tx('Başlat', 'Start') : Math.ceil(G.waveT) + tx('sn', 's')) : '—';
  $('#bRain').classList.toggle('off', G.rainCd > 0);
  $('#bRain').classList.toggle('on', rainMode);
  $('#bRainT').textContent = G.rainCd > 0 ? Math.ceil(G.rainCd) + tx('sn', 's') : tx('Hazır', 'Ready');
  const sh = $('#bsheet');
  if (sh && sh.dataset.kind === 'build') sh.querySelectorAll('[data-k]').forEach(b => b.classList.toggle('poor', G.gold < TOWERS[b.dataset.k].cost[0]));
  if (sh && sh.dataset.kind === 'tower') { const u = sh.querySelector('#tUp'); if (u && sel && sel.tower) u.classList.toggle('poor', sel.tower.lv < 2 && G.gold < TOWERS[sel.tower.k].cost[sel.tower.lv + 1]); }
}
function sheet(html, kind) { const s = $('#bsheet'); s.innerHTML = html; s.dataset.kind = kind || ''; s.classList.add('show'); return s; }
function closeSheet() { const s = $('#bsheet'); if (s) { s.classList.remove('show'); s.dataset.kind = ''; } }
function buildSheet(x, y) {
  const s = sheet(TKEYS.map(k => `<button class="tbtn" data-k="${k}"><img src="/spr/${TSPR[k][0]}.webp"><b>${nm(TOWERS[k])}</b><em><span class="coin"></span>${TOWERS[k].cost[0]}</em></button>`).join(''), 'build');
  s.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
    const k = b.dataset.k;
    if (build(G, k, x, y)) { sfx('build'); haptic.good(); sel = null; closeSheet(); bgCache = null; if (S.tut === 1) { S.tut = 2; tip(tx('Hazır olunca ⚔️ ile dalgayı başlat. Erken çağırırsan bonus altın kazanırsın.', 'When ready, start the wave with ⚔️. Calling early gives bonus gold.')); save(); } }
    else { sfx('bad'); toast(tx('Yeterli altın yok', 'Not enough gold'), 'bad'); }
  });
  updHud();
}
function towerSheet(tw) {
  const T = TOWERS[tw.k], next = tw.lv < 2 ? T.cost[tw.lv + 1] : 0;
  const info = `${tx('Hasar', 'Damage')} ${Math.round(T.dmg[tw.lv] * (1 + 0.1 * (S.up['p_' + tw.k] || 0)))} · ${tx('Menzil', 'Range')} ${T.range[tw.lv]}`;
  const s = sheet(`<div class="tinfo"><img src="/spr/${TSPR[tw.k][tw.lv]}.webp"><div><b>${nm(T)} ${'★'.repeat(tw.lv)}</b><small>${info}${tw.k === 'mage' ? ' · ' + tx('Yavaşlatır', 'Slows') : tw.k === 'cannon' ? ' · ' + tx('Alan hasarı, uçanları vuramaz', 'Splash, cannot hit flyers') : ''}</small></div></div>
    ${next ? `<button class="tbtn up" id="tUp"><b>${tx('Yükselt', 'Upgrade')}</b><em><span class="coin"></span>${next}</em></button>` : `<div class="tbtn maxed"><b>MAX</b></div>`}
    <button class="tbtn sell" id="tSell"><b>${tx('Sat', 'Sell')}</b><em>+${Math.floor(towerValue(tw) * 0.6)}</em></button>`, 'tower');
  const up = s.querySelector('#tUp');
  if (up) up.onclick = () => { if (upgrade(G, tw)) { sfx('level'); haptic.good(); towerSheet(tw); } else { sfx('bad'); toast(tx('Yeterli altın yok', 'Not enough gold'), 'bad'); } };
  s.querySelector('#tSell').onclick = () => { sell(G, tw); sfx('coin'); sel = null; closeSheet(); bgCache = null; };
  updHud();
}

let toastT = 0;
function toast(msg, kind) { const e = $('#toast'); e.textContent = msg; e.className = 'toast show ' + (kind || ''); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), 1800); }
function tip(m) { const e = $('#tip'); e.textContent = m; e.classList.add('show'); }
function hideTip() { $('#tip').classList.remove('show'); }
function panel(title, body, opts = {}) {
  closePanel();
  const p = el('div', 'panel'); p.id = 'panel';
  const b = el('div', 'pbox');
  const h = el('div', 'phead', `<h2>${title}</h2>`);
  if (!opts.noClose) { const x = el('button', 'x', '✕'); x.onclick = () => { sfx('tap'); closePanel(); opts.onClose && opts.onClose(); }; h.appendChild(x); }
  const bd = el('div', 'pbody'); if (typeof body === 'string') bd.innerHTML = body; else bd.appendChild(body);
  b.append(h, bd); p.appendChild(b); document.body.appendChild(p); return bd;
}
function closePanel() { const p = $('#panel'); if (p) p.remove(); }

function pauseMenu() {
  if (!G) return; paused = true;
  const resume = () => { closePanel(); paused = false; last = performance.now(); };
  const bd = panel(tx('Duraklatıldı', 'Paused'), `<button class="btn wide" id="pRes">${tx('Devam et', 'Resume')}</button><button class="btn blue wide" id="pRe">${tx('Yeniden başla', 'Restart')}</button><button class="btn gray wide" id="pHome">${tx('Ana menü', 'Main menu')}</button>`, { onClose: () => { paused = false; last = performance.now(); } });
  bd.querySelector('#pRes').onclick = () => { sfx('tap'); resume(); };
  bd.querySelector('#pRe').onclick = () => { sfx('tap'); startLevel(G.def.n); };
  bd.querySelector('#pHome').onclick = () => { sfx('tap'); closePanel(); showHome(); };
}
function endLevel() {
  if (!G) return;
  const n = G.def.n, st = G.won ? starsFor(G.lives, G.livesMax) : 0;
  const prev = S.stars[n] || 0, gain = Math.max(0, st - prev) * 8 + (st ? 2 : 0);
  if (st) { S.stars[n] = Math.max(prev, st); if (n === S.level && S.level < LEVELS) S.level++; }
  S.gems += gain; save();
  if (st) { sfx('level'); haptic.good(); } else sfx('bad');
  const kills = G.kills;
  cancelAnimationFrame(raf); raf = 0;
  const bd = panel(st ? tx('Zafer!', 'Victory!') : tx('Surlar düştü', 'The walls fell'), `
    <div class="win"><div class="stars">${[1, 2, 3].map(k => `<span class="${k <= st ? 'on' : ''}">★</span>`).join('')}</div>
    <p>${tx(`${kills} düşman yenildi.`, `${kills} enemies defeated.`)}</p>
    ${gain ? `<div class="reward">💎 ${gain}</div>` : ''}
    ${st ? '' : `<p class="muted small">${tx('Kalıcı geliştirmeler ve ok yağmuru zor bölümleri kolaylaştırır.', 'Permanent upgrades and arrow rain make hard levels easier.')}</p>`}</div>
    ${st && n < LEVELS ? `<button class="btn wide" id="eNext">${tx('Sonraki bölüm', 'Next level')}</button>` : ''}
    <button class="btn ${st ? 'blue' : ''} wide" id="eRe">${tx('Tekrar oyna', 'Play again')}</button>
    <button class="btn orange wide" id="eUp">${tx('Geliştirmeler', 'Upgrades')}</button>
    <button class="btn gray wide" id="eHome">${tx('Ana menü', 'Main menu')}</button>`, { noClose: true });
  const nx = bd.querySelector('#eNext'); if (nx) nx.onclick = () => { sfx('tap'); startLevel(n + 1); };
  bd.querySelector('#eRe').onclick = () => { sfx('tap'); startLevel(n); };
  bd.querySelector('#eUp').onclick = () => { sfx('tap'); stopLevel(); showHome(); openUpgrades(); };
  bd.querySelector('#eHome').onclick = () => { sfx('tap'); closePanel(); showHome(); };
}

/* ---------------- Ana ekran ---------------- */
function showHome() {
  stopLevel();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H);
  const totalStars = Object.values(S.stars).reduce((a, b) => a + b, 0);
  $('#ui').innerHTML = `
  <div class="home">
    <div class="topbar"><div class="wallet" id="hGems">💎 <b>${S.gems}</b><i>+</i></div><div class="wallet">★ <b>${totalStars}</b></div><button class="hbtn" id="hSet">⚙</button></div>
    <img class="hero" src="/spr/hero.webp" alt="">
    <div class="title">${tx('SUR<br><span>MUHAFIZLARI</span>', 'CASTLE<br><span>GUARDIANS</span>')}</div>
    <button class="btn big play" id="hPlay">${tx('Oyna', 'Play')} · ${tx('Bölüm', 'Level')} ${S.level}</button>
    <div class="row3">
      <button class="sq" id="hMap"><span class="sqi">🗺️</span>${tx('Bölümler', 'Levels')}</button>
      <button class="sq" id="hUp"><span class="sqi">⬆️</span>${tx('Geliştir', 'Upgrades')}</button>
      <button class="sq" id="hShop"><span class="sqi">🛍️</span>${tx('Dükkân', 'Shop')}</button>
      <button class="sq ${giftReady() ? 'ready' : ''}" id="hGift"><span class="sqi">🎁</span>${tx('Hediye', 'Gift')}</button>
    </div>
  </div>`;
  const press = (id, fn) => $(id).addEventListener('click', () => { unlockAudio(); sfx('tap'); fn(); });
  press('#hPlay', () => startLevel(S.level)); press('#hMap', showMap); press('#hUp', openUpgrades); press('#hShop', openShop);
  press('#hGift', openGift); press('#hSet', openSettings); press('#hGems', openShop);
}
function showMap() {
  const wrap = el('div', 'map');
  for (let n = 1; n <= LEVELS; n++) {
    const open = n <= S.level, st = S.stars[n] || 0;
    const b = el('button', 'lv' + (open ? '' : ' locked') + (n % 5 === 0 ? ' boss' : '') + (n === S.level ? ' cur' : ''), `<b>${n}</b><span>${open ? '★'.repeat(st) + '☆'.repeat(3 - st) : '🔒'}</span>`);
    if (open) b.onclick = () => { sfx('tap'); closePanel(); startLevel(n); };
    wrap.appendChild(b);
  }
  panel(tx('Bölümler', 'Levels'), wrap);
}
function openUpgrades() {
  const wrap = el('div', 'list');
  wrap.appendChild(el('div', 'wallet inpanel', `💎 <b>${S.gems}</b>`));
  PERMA.forEach(u => {
    const lv = S.up[u.k] || 0, maxed = lv >= u.cost.length, c = u.cost[lv];
    const row = el('div', 'lrow');
    row.innerHTML = `<div><b>${nm(u)} · ${lv}/${u.cost.length}</b><small>${getLang() === 'tr' ? u.dtr : u.den}</small></div>`;
    const b = el('button', 'btn small ' + (maxed ? 'gray' : 'blue'), maxed ? '✓' : '💎 ' + c);
    if (!maxed) b.onclick = () => { if (S.gems < c) { sfx('bad'); toast(tx('Yeterli elmas yok', 'Not enough gems'), 'bad'); return; } S.gems -= c; S.up[u.k] = lv + 1; sfx('build'); haptic.good(); save(); openUpgrades(); };
    row.appendChild(b); wrap.appendChild(row);
  });
  wrap.appendChild(el('p', 'muted small', tx('Elmas, kazandığın her yeni yıldızla gelir.', 'You earn gems with every new star.')));
  panel(tx('Kalıcı geliştirmeler', 'Permanent upgrades'), wrap, { onClose: () => { if (!G) showHome(); } });
}
function openShop() {
  const wrap = el('div', 'shop');
  CONFIG.IAP.packs.forEach(pk => {
    const row = el('div', 'pack' + (pk.tag ? ' ' + pk.tag : ''));
    row.innerHTML = `${pk.tag ? `<i>${pk.tag === 'popular' ? tx('Popüler', 'Popular') : tx('En avantajlı', 'Best value')}</i>` : ''}<span class="big2">💎</span><b>${pk.gems}</b>`;
    const b = el('button', 'btn blue', iap.prices[pk.id] || pk.fallback); b.onclick = () => buy(pk.id);
    row.appendChild(b); wrap.appendChild(row);
  });
  wrap.appendChild(el('p', 'muted small', tx('Elmaslarla kalıcı geliştirmeler alabilirsin.', 'Use gems for permanent upgrades.')));
  panel(tx('Dükkân', 'Shop'), wrap, { onClose: () => { if (!G) showHome(); } });
}
async function buy(id) {
  sfx('tap'); const r = await iap.buy(id);
  if (r === 'ok') toast(tx('Satın alındı!', 'Purchased!'), 'good');
  else if (r === 'unavailable') toast(tx('Mağazaya şu an ulaşılamıyor', 'Store unavailable right now'), 'bad');
  else if (r === 'failed') toast(tx('Satın alma tamamlanamadı', 'Purchase failed'), 'bad');
}
iap.onGrant = id => { const pk = CONFIG.IAP.packs.find(p => p.id === id); if (!pk) return; S.gems += pk.gems; save(); sfx('coin'); if (!G && $('.home')) { const w = $('#hGems b'); if (w) w.textContent = S.gems; } };
function giftReady() { return Date.now() - (S.lastGift || 0) > 20 * 3600 * 1000; }
function openGift() {
  if (!giftReady()) { const h = Math.ceil((20 * 3600 * 1000 - (Date.now() - S.lastGift)) / 3600000); toast(tx(`Sonraki hediye ${h} saat sonra`, `Next gift in ${h}h`)); return; }
  S.lastGift = Date.now(); S.gems += 5; save(); sfx('coin');
  panel(tx('Günlük hediye', 'Daily gift'), `<div class="win"><div class="reward">💎 5</div><p>${tx('Yarın yine gel!', 'Come back tomorrow!')}</p></div>`, { onClose: showHome });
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
  const lang = l => { S.lang = l; setLang(l); save(); showHome(); openSettings(); };
  bd.querySelector('#lTr').onclick = () => lang('tr'); bd.querySelector('#lEn').onclick = () => lang('en');
  bd.querySelector('#sPriv').onclick = () => window.open(CONFIG.PRIVACY_URL, '_blank');
}

async function boot() {
  const s = await loadSave();
  if (s) S = { ...fresh(), ...s, up: { ...(s.up || {}) } };
  setLang(S.lang || detectLang()); document.documentElement.lang = getLang();
  audio.sound = S.sound; haptic.on = S.haptic;
  layout(); addEventListener('resize', () => { layout(); });
  const names = ['grass', 'hero', 't_wood', 't_stone', 't_royal', 't_bronze', 't_iron', 't_catapult', 't_arcane', 't_ice', 'd_tree', 'd_pine', 'd_rock', 'd_bush', 'd_flowers', 'd_stump', 'd_gate', ...Object.keys(ENEMIES).map(k => 'e_' + k)];
  await Promise.all(names.map(n => loadImg(n, `/spr/${n}.${n === 'grass' ? 'jpg' : 'webp'}`)));
  await nativeSetup(); iap.init();
  $('#splash').remove(); setMusic(S.music);
  onBack(() => { if ($('#panel')) { const x = $('#panel .x'); if (x) x.click(); } else if (G) pauseMenu(); });
  onPause(() => { save(); if (G && !paused && !G.over) pauseMenu(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); if (G && !paused && !G.over) pauseMenu(); } });
  showHome();
  window.__sm = { get S() { return S; }, get G() { return G; }, startLevel, showHome, showMap, openUpgrades, openShop, build: (k, x, y) => { const r = build(G, k, x, y); bgCache = null; return r; }, upgrade: t => upgrade(G, t), callWave: () => callWave(G), rain: (x, y) => arrowRain(G, x, y), select: (x, y) => { const tw = G.towers.find(t => t.x === x && t.y === y); sel = { x, y, tower: tw }; tw ? towerSheet(tw) : buildSheet(x, y); }, canBuild: (x, y) => canBuild(G, x, y), endLevel };
}
boot();
