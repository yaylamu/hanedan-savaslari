// Kilim Bağla — aynı renkleri iplikle birleştir, bütün kareleri doldur
import './style.css';
import './kilim.css';
import { CONFIG } from './config.js';
import { tx, setLang, detectLang, getLang } from './i18n.js';
import { loadSave, writeSave, haptic, nativeSetup, onBack, onPause, iap } from './platform.js';
import { sfx, setMusic, unlockAudio, audio } from './audio.js';

const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const COLORS = ['#e5383b', '#1d7fd1', '#f6c90e', '#2ea44f', '#f3862b', '#8e44ad', '#1fbfcf', '#ec5f9d', '#a0662f', '#a3d033', '#3949ab', '#f4e9cf'];
const COST = { hint: 30 };
const fresh = () => ({ coins: 50, level: 1, stars: {}, lastGift: 0, sound: true, music: true, haptic: true, lang: null, tut: 0 });
let S = fresh(), LEVELS = [];
const save = () => writeSave(S);

let toastT = 0;
function toast(msg, kind) { const e = $('#toast'); e.textContent = msg; e.className = 'toast show ' + (kind || ''); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), 1800); }
function panel(title, body, opts = {}) {
  closePanel();
  const p = el('div', 'panel'); p.id = 'panel';
  const b = el('div', 'pbox' + (opts.wide ? ' wide' : ''));
  const h = el('div', 'phead', `<h2>${title}</h2>`);
  if (!opts.noClose) { const x = el('button', 'x', '✕'); x.onclick = () => { sfx('tap'); closePanel(); opts.onClose && opts.onClose(); }; h.appendChild(x); }
  const bd = el('div', 'pbody'); if (typeof body === 'string') bd.innerHTML = body; else bd.appendChild(body);
  b.append(h, bd); p.appendChild(b); document.body.appendChild(p); return bd;
}
function closePanel() { const p = $('#panel'); if (p) p.remove(); }
const coinsHtml = n => `<span class="coin"></span>${Math.floor(n)}`;
function updWallet() { document.querySelectorAll('.wallet b').forEach(e => { e.textContent = Math.floor(S.coins); }); }
const starStr = n => [1, 2, 3].map(i => `<span class="${i <= n ? 'on' : ''}">★</span>`).join('');

/* ---------------- Ana ekran ---------------- */
function showHome() {
  G = null; hideTip();
  const app = $('#app'); app.innerHTML = '';
  const total = Object.values(S.stars).reduce((a, b) => a + b, 0);
  const h = el('div', 'home');
  h.innerHTML = `
    <div class="topbar"><div class="wallet" id="hWallet"><span class="coin"></span><b>0</b><i>+</i></div><button class="hbtn" id="hSet">⚙</button></div>
    <img class="hero" src="/spr/hero.webp" alt="">
    <div class="title">${tx('KİLİM<br><span>BAĞLA</span>', 'THREAD<br><span>CONNECT</span>')}</div>
    <div class="bestline">★ ${total} / ${LEVELS.length * 3}</div>
    <button class="btn big play" id="hPlay">${tx('Oyna', 'Play')} · ${tx('Bölüm', 'Level')} ${Math.min(S.level, LEVELS.length)}</button>
    <div class="row3">
      <button class="sq" id="hLv"><span class="sqi lv">▦</span>${tx('Bölümler', 'Levels')}</button>
      <button class="sq" id="hShop"><span class="sqi shop"></span>${tx('Dükkân', 'Shop')}</button>
      <button class="sq ${giftReady() ? 'ready' : ''}" id="hGift"><span class="sqi gift"></span>${tx('Hediye', 'Gift')}</button>
    </div>`;
  app.appendChild(h);
  const press = (id, fn) => $(id).addEventListener('click', () => { unlockAudio(); sfx('tap'); fn(); });
  press('#hPlay', () => startLevel(Math.min(S.level, LEVELS.length))); press('#hShop', openShop); press('#hGift', openGift);
  press('#hSet', openSettings); press('#hWallet', openShop); press('#hLv', openLevels);
  updWallet();
}
function openLevels() {
  const w = el('div', 'lvgrid');
  const sizes = [[1, 20, '5×5'], [21, 55, '6×6'], [56, 100, '7×7'], [101, 160, '8×8'], [161, 230, '9×9'], [231, 300, '10×10']];
  for (const [a, b, name] of sizes) {
    w.appendChild(el('div', 'lvhead', name));
    const g = el('div', 'lvrow');
    for (let n = a; n <= b; n++) {
      const open = n <= S.level, st = S.stars[n] || 0;
      const bt = el('button', 'lvb' + (open ? '' : ' locked') + (n === S.level ? ' cur' : ''), `${n}<small>${open && st ? '★'.repeat(st) : ''}</small>`);
      if (open) bt.onclick = () => { sfx('tap'); startLevel(n); };
      g.appendChild(bt);
    }
    w.appendChild(g);
  }
  panel(tx('Bölümler', 'Levels'), w, { wide: true });
  setTimeout(() => { const c = document.querySelector('.lvb.cur'); c && c.scrollIntoView({ block: 'center' }); }, 50);
}

/* ---------------- Bölüm ---------------- */
let G = null;
function startLevel(n) {
  closePanel(); hideTip();
  const L = LEVELS[n - 1], N = L.n, K = L.p.length;
  const ends = L.p.map(p => [p[0], p[p.length - 1]]);
  const endOf = new Int8Array(N * N).fill(-1); ends.forEach(([a, b], k) => { endOf[a] = k; endOf[b] = k; });
  G = { n, N, K, sol: L.p, ends, endOf, paths: Array.from({ length: K }, () => []), cur: -1, moves: 0, lastColor: -1, done: false, hintUsed: 0 };
  const app = $('#app'); app.innerHTML = '';
  const g = el('div', 'game');
  g.innerHTML = `
    <div class="ghud">
      <button class="hbtn" id="gHome">⌂</button>
      <div class="glv">${tx('Bölüm', 'Level')} ${n}<small>${N}×${N}</small></div>
      <div class="wallet sm"><span class="coin"></span><b>0</b></div>
    </div>
    <div class="stats"><span>${tx('Bağlanan', 'Linked')}: <b id="sLink">0/${K}</b></span><span>${tx('Hamle', 'Moves')}: <b id="sMov">0</b></span><span>${tx('Dolu', 'Filled')}: <b id="sFill">0%</b></span></div>
    <div class="board" id="board"><canvas id="cv"></canvas></div>
    <div class="boosts">
      <button id="bPrev" ${n <= 1 ? 'disabled' : ''}><span>◀</span><small>${tx('Önceki', 'Prev')}</small></button>
      <button id="bRe"><span>↻</span><small>${tx('Baştan', 'Restart')}</small></button>
      <button id="bHint"><span>💡</span><small>${tx('İpucu', 'Hint')}</small><em>${COST.hint}</em></button>
      <button id="bNext" ${n >= S.level || n >= LEVELS.length ? 'disabled' : ''}><span>▶</span><small>${tx('Sonraki', 'Next')}</small></button>
    </div>`;
  app.appendChild(g);
  $('#gHome').onclick = () => { sfx('tap'); showHome(); };
  $('#bRe').onclick = () => { sfx('tap'); startLevel(n); };
  $('#bHint').onclick = hint;
  $('#bPrev').onclick = () => { if (n > 1) { sfx('tap'); startLevel(n - 1); } };
  $('#bNext').onclick = () => { if (n < S.level && n < LEVELS.length) { sfx('tap'); startLevel(n + 1); } };
  updWallet(); layout();
  const cv = $('#cv');
  cv.addEventListener('pointerdown', e => { e.preventDefault(); unlockAudio(); cv.setPointerCapture(e.pointerId); down(cellAt(e)); });
  cv.addEventListener('pointermove', e => { if (G && G.cur >= 0) move(cellAt(e)); });
  const up = () => { if (!G || G.cur < 0) return; G.cur = -1; G.lastCell = -1; check(); draw(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  draw(); updStats();
  if (n === 1 && S.tut < 1) setTimeout(() => tip(tx('Aynı renkteki iki ilmeği parmağınla birleştir. Bütün kareleri doldur!', 'Connect the two knots of the same color. Fill every square!')), 400);
}
function layout() {
  const b = $('#board'), cv = $('#cv');
  const sz = Math.floor(Math.min(b.clientWidth - 16, b.clientHeight - 16));
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  cv.width = sz * dpr; cv.height = sz * dpr; cv.style.width = sz + 'px'; cv.style.height = sz + 'px';
  G.sz = sz; G.dpr = dpr; G.cs = sz / G.N; G.ctx = cv.getContext('2d');
}
function cellAt(e) {
  const r = $('#cv').getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left) / G.cs), y = Math.floor((e.clientY - r.top) / G.cs);
  if (x < 0 || y < 0 || x >= G.N || y >= G.N) return -1;
  return y * G.N + x;
}
const adj = (a, b) => { const N = G.N; return Math.abs(a % N - b % N) + Math.abs(((a / N) | 0) - ((b / N) | 0)) === 1; };
function ownerOf(c) { for (let k = 0; k < G.K; k++) if (G.paths[k].includes(c)) return k; return -1; }
const complete = k => { const p = G.paths[k], [a, b] = G.ends[k]; return p.length >= 2 && ((p[0] === a && p[p.length - 1] === b) || (p[0] === b && p[p.length - 1] === a)); };
function down(c) {
  if (c < 0 || G.done) return;
  const ek = G.endOf[c];
  if (ek >= 0) { start(ek); G.paths[ek] = [c]; }
  else {
    const k = ownerOf(c); if (k < 0) return;
    start(k); const p = G.paths[k]; p.length = p.indexOf(c) + 1;
  }
  G.lastCell = c; hideTip(); sfx('tap'); draw(); updStats();
}
function start(k) {
  G.cur = k;
  if (G.lastColor !== k) { G.moves++; G.lastColor = k; }
}
function move(c) {
  if (c < 0 || c === G.lastCell) return;
  const p = G.paths[G.cur];
  const last = p[p.length - 1];
  if (!adj(last, c)) {
    // hızlı sürüklemede ara hücrelerden geç
    const N = G.N, lx = last % N, ly = (last / N) | 0, cx = c % N, cy = (c / N) | 0;
    if (Math.abs(lx - cx) + Math.abs(ly - cy) > 4) return;
    const stepX = Math.sign(cx - lx), stepY = Math.sign(cy - ly);
    let x = lx, y = ly; const route = [];
    while (x !== cx) { x += stepX; route.push(y * N + x); }
    while (y !== cy) { y += stepY; route.push(y * N + x); }
    for (const r of route) { if (!step(r)) break; }
  } else step(c);
  G.lastCell = c; draw(); updStats();
}
function step(c) {
  const k = G.cur, p = G.paths[k];
  const i = p.indexOf(c);
  if (i >= 0) { p.length = i + 1; return true; } // geri dön
  if (complete(k)) return false;
  const ek = G.endOf[c];
  if (ek >= 0 && ek !== k) return false; // başka rengin ilmeği
  if (ek === k && c === p[0]) return false;
  const o = ownerOf(c);
  if (o >= 0 && o !== k) { const q = G.paths[o]; q.length = q.indexOf(c); if (q.length < 1) q.length = 0; }
  p.push(c);
  if (ek === k) { sfx('plant'); haptic.tap(); }
  return true;
}
function check() {
  const linked = G.paths.filter((_, k) => complete(k)).length;
  const filled = new Set(G.paths.flat()).size;
  if (linked === G.K && filled === G.N * G.N) win();
  else if (linked === G.K) { toast(tx('Bütün bağlı! Şimdi boş kareleri de doldur.', 'All linked! Now fill the empty squares too.')); sfx('bad'); }
}
function updStats() {
  if (!G) return;
  const linked = G.paths.filter((_, k) => complete(k)).length;
  const filled = new Set(G.paths.flat()).size;
  $('#sLink').textContent = `${linked}/${G.K}`; $('#sMov').textContent = G.moves; $('#sFill').textContent = Math.round(100 * filled / (G.N * G.N)) + '%';
}
function draw() {
  const { ctx, sz, dpr, N, cs } = G;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, sz, sz);
  // hücreler
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    ctx.fillStyle = (x + y) % 2 ? 'rgba(40,10,18,.72)' : 'rgba(55,16,26,.72)';
    ctx.fillRect(x * cs, y * cs, cs, cs);
  }
  // dolu hücre zemini
  G.paths.forEach((p, k) => { ctx.fillStyle = COLORS[k] + '33'; for (const c of p) ctx.fillRect((c % N) * cs, ((c / N) | 0) * cs, cs, cs); });
  // ızgara
  ctx.strokeStyle = 'rgba(255,220,180,.16)'; ctx.lineWidth = 1;
  for (let i = 1; i < N; i++) { ctx.beginPath(); ctx.moveTo(i * cs, 0); ctx.lineTo(i * cs, sz); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i * cs); ctx.lineTo(sz, i * cs); ctx.stroke(); }
  const cxy = c => [((c % N) + 0.5) * cs, (((c / N) | 0) + 0.5) * cs];
  // iplikler
  G.paths.forEach((p, k) => {
    if (p.length < 2) return;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [w, col] of [[cs * 0.42, 'rgba(0,0,0,.35)'], [cs * 0.36, COLORS[k]]]) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
      p.forEach((c, i) => { const [x, y] = cxy(c); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
    }
    // iplik dokusu
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = cs * 0.06; ctx.setLineDash([cs * 0.12, cs * 0.1]); ctx.beginPath();
    p.forEach((c, i) => { const [x, y] = cxy(c); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.setLineDash([]);
  });
  // ilmekler (kilim motifi)
  G.ends.forEach(([a, b], k) => {
    for (const c of [a, b]) {
      const [x, y] = cxy(c), r = cs * 0.34;
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(x, y + 2, r, 0, 7); ctx.fill();
      ctx.fillStyle = COLORS[k]; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = Math.max(1.5, cs * 0.05);
      const d = r * 0.55; ctx.beginPath(); ctx.moveTo(x, y - d); ctx.lineTo(x + d, y); ctx.lineTo(x, y + d); ctx.lineTo(x - d, y); ctx.closePath(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(x, y, r * 0.14, 0, 7); ctx.fill();
      if (complete(k)) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, r + 3, 0, 7); ctx.stroke(); }
    }
  });
}
function spend(c) { if (S.coins < c) { sfx('bad'); toast(tx('Yeterli altın yok', 'Not enough coins'), 'bad'); openShop(); return false; } S.coins -= c; save(); updWallet(); return true; }
function hint() {
  if (!G || G.done) return;
  const k = G.sol.findIndex((s, i) => !(complete(i) && G.paths[i].length === s.length && G.paths[i].every(c => s.includes(c))));
  if (k < 0) return;
  if (!spend(COST.hint)) return;
  const s = G.sol[k];
  for (let o = 0; o < G.K; o++) if (o !== k) { const q = G.paths[o]; const cut = q.findIndex(c => s.includes(c)); if (cut >= 0) q.length = cut; }
  G.paths[k] = s.slice(); G.hintUsed++; sfx('level'); draw(); updStats(); check();
}
function win() {
  if (G.done) return; G.done = true;
  const n = G.n, first = n === S.level;
  const st = G.hintUsed ? 1 : G.moves <= G.K ? 3 : G.moves <= G.K + 3 ? 2 : 1;
  const prev = S.stars[n] || 0; if (st > prev) S.stars[n] = st;
  const reward = (first ? 10 : 2) + (st > prev ? (st - prev) * 5 : 0);
  S.coins += reward; if (first && S.level < LEVELS.length + 1) S.level++;
  save(); sfx('level'); haptic.good();
  setTimeout(() => {
    const bd = panel(tx('Harika!', 'Great!'), `<div class="win"><div class="stars">${starStr(st)}</div>
      <p>${tx('Kilim tamam!', 'Rug complete!')} · ${tx('Hamle', 'Moves')}: ${G.moves}</p><div class="reward">${coinsHtml(reward)}</div>
      ${st < 3 && !G.hintUsed ? `<p class="muted small">${tx('3 yıldız için her rengi tek seferde çiz.', 'Draw each color in one go for 3 stars.')}</p>` : ''}</div>
      ${n < LEVELS.length ? `<button class="btn wide" id="wNext">${tx('Sonraki bölüm', 'Next level')}</button>` : `<p>${tx('Bütün bölümleri bitirdin!', 'You finished every level!')}</p>`}
      <button class="btn gray wide" id="wHome">${tx('Ana menü', 'Main menu')}</button>`, { noClose: true });
    const nx = bd.querySelector('#wNext'); if (nx) nx.onclick = () => { sfx('tap'); startLevel(n + 1); };
    bd.querySelector('#wHome').onclick = () => { sfx('tap'); closePanel(); showHome(); };
  }, 450);
}

/* ---------------- Paneller ---------------- */
function tip(m) { const e = $('#tip'); e.textContent = m; e.classList.add('show'); }
function hideTip() { const e = $('#tip'); e && e.classList.remove('show'); if (S.tut < 1 && G) { S.tut = 1; save(); } }
function openShop() {
  const wrap = el('div', 'shop');
  CONFIG.IAP.packs.forEach(pk => {
    const row = el('div', 'pack' + (pk.tag ? ' ' + pk.tag : ''));
    row.innerHTML = `${pk.tag ? `<i>${pk.tag === 'popular' ? tx('Popüler', 'Popular') : tx('En avantajlı', 'Best value')}</i>` : ''}<span class="coin big"></span><b>${pk.coins}</b>`;
    const b = el('button', 'btn blue', iap.prices[pk.id] || pk.fallback); b.onclick = () => buy(pk.id);
    row.appendChild(b); wrap.appendChild(row);
  });
  wrap.appendChild(el('p', 'muted small', tx('Altınlarla zor bölümlerde ipucu alabilirsin.', 'Use coins to get hints on tough levels.')));
  panel(tx('Dükkân', 'Shop'), wrap);
}
async function buy(id) {
  sfx('tap'); const r = await iap.buy(id);
  if (r === 'ok') toast(tx('Satın alındı!', 'Purchased!'), 'good');
  else if (r === 'unavailable') toast(tx('Mağazaya şu an ulaşılamıyor', 'Store unavailable right now'), 'bad');
  else if (r === 'failed') toast(tx('Satın alma tamamlanamadı', 'Purchase failed'), 'bad');
}
iap.onGrant = id => { const pk = CONFIG.IAP.packs.find(p => p.id === id); if (!pk) return; S.coins += pk.coins; save(); updWallet(); sfx('coin'); };
function giftReady() { return Date.now() - (S.lastGift || 0) > 20 * 3600 * 1000; }
function openGift() {
  if (!giftReady()) { const h = Math.ceil((20 * 3600 * 1000 - (Date.now() - S.lastGift)) / 3600000); toast(tx(`Sonraki hediye ${h} saat sonra`, `Next gift in ${h}h`)); return; }
  S.lastGift = Date.now(); S.coins += 60; save(); updWallet(); sfx('coin');
  panel(tx('Günlük hediye', 'Daily gift'), `<div class="win"><div class="reward">${coinsHtml(60)}</div><p>${tx('Yarın yine gel!', 'Come back tomorrow!')}</p></div>`, { onClose: showHome });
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
  const s = await loadSave(); if (s) S = { ...fresh(), ...s };
  setLang(S.lang || detectLang()); document.documentElement.lang = getLang();
  audio.sound = S.sound; haptic.on = S.haptic;
  LEVELS = await (await fetch('/levels.json')).json();
  await Promise.all(['/spr/bg.jpg', '/spr/hero.webp'].map(src => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = src; })));
  await nativeSetup(); iap.init();
  $('#splash').remove(); setMusic(S.music);
  onBack(() => { if ($('#panel')) { const x = $('#panel .x'); if (x) x.click(); } else if (G) showHome(); });
  onPause(() => save());
  addEventListener('resize', () => { if (G) { layout(); draw(); } });
  showHome();
  window.__kb = { get S() { return S; }, get G() { return G; }, startLevel, showHome, solve: () => { G.paths = G.sol.map(s => s.slice()); draw(); check(); } };
}
boot();
