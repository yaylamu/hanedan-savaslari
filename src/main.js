// Türk Daması — tahta, taşlar, dokunma, animasyon, yapay zekâ, menüler
import { initial, clone, legalMoves, apply, status, counts, sideOf, W, B } from './rules.js';
import { chooseMove } from './ai.js';
import { tx, setLang, detectLang } from './i18n.js';
import { haptic, nativeSetup, onBack, onPause } from './platform.js';

const $ = s => document.querySelector(s);
const cv = $('#cv'), ctx = cv.getContext('2d');
const store = {
  get(k, d) { try { const v = localStorage.getItem('dama_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('dama_' + k, JSON.stringify(v)); } catch (e) { /* yok */ } }
};
const cfg = Object.assign({ sound: true, lang: detectLang(), level: 'orta', hints: true }, store.get('cfg', {}));
setLang(cfg.lang);
const stats = Object.assign({ played: 0, won: 0, draw: 0, kings: 0, byLevel: { kolay: [0, 0], orta: [0, 0], zor: [0, 0] } }, store.get('stats', {}));

/* ---------- Doku ve ses ---------- */
const tex = {};
const loadTex = n => new Promise(r => { const i = new Image(); i.onload = () => { tex[n] = i; r(); }; i.onerror = r; i.src = `/tex/${n}.jpg`; });
let AC = null;
function ac() { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* yok */ } return AC; }
function knock(vol = 0.6, f = 520) { const a = ac(); if (!a || !cfg.sound) return; const len = a.sampleRate * 0.08 | 0, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4); const n = a.createBufferSource(); n.buffer = buf; const fl = a.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = 2.5; const g = a.createGain(); g.gain.value = vol; n.connect(fl); fl.connect(g); g.connect(a.destination); n.start(); }
const sMove = () => knock(0.9, 480 + Math.random() * 80);
const sTake = () => { knock(1, 900); setTimeout(() => knock(0.6, 1300), 60); };
function sKing() { const a = ac(); if (!a || !cfg.sound) return; [523, 659, 784].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; o.frequency.value = f; const t = a.currentTime + i * 0.08; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.15, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 0.32); }); }

/* ---------- Yerleşim ---------- */
let VW, VH, L = null;
function layout() {
  const DPR = Math.min(devicePixelRatio || 1, 2.5); VW = innerWidth; VH = innerHeight;
  cv.width = VW * DPR; cv.height = VH * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const top = 56, bottom = 70;
  const size = Math.min(VW - 16, VH - top - bottom);
  const fr = size * 0.045, x0 = (VW - size) / 2, y0 = top + (VH - top - bottom - size) / 2 + 8;
  L = { x0, y0, size, fr, ix: x0 + fr, iy: y0 + fr, sq: (size - fr * 2) / 8 };
}
const cx = i => L.ix + ((i & 7) + 0.5) * L.sq, cy = i => L.iy + ((i >> 3) + 0.5) * L.sq;

/* ---------- Çizim ---------- */
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function disc(x, y, r, side, lift = 0) {
  const light = side === W, img = light ? tex.olive : tex.walnut;
  ctx.save();
  ctx.beginPath(); ctx.ellipse(x + r * 0.06, y + r * 0.22 + lift, r * 1.02, r * 0.98, 0, 0, Math.PI * 2); ctx.fillStyle = '#0007'; ctx.fill();
  // kenar (yükseklik)
  const h = r * 0.22;
  ctx.beginPath(); ctx.arc(x, y + h - lift, r, 0, Math.PI * 2); ctx.fillStyle = light ? '#b58f5f' : '#24130a'; ctx.fill();
  // üst yüz, doku
  ctx.beginPath(); ctx.arc(x, y - lift, r, 0, Math.PI * 2); ctx.clip();
  if (img) { const sz = r * 5; ctx.drawImage(img, ((x * 7) % 400), ((y * 3) % 400), 300, 300, x - sz / 2, y - lift - sz / 2, sz, sz); }
  ctx.fillStyle = light ? '#e8cf9e55' : '#3a1f1066'; ctx.fillRect(x - r, y - r - lift, r * 2, r * 2);
  const g = ctx.createRadialGradient(x - r * 0.35, y - lift - r * 0.4, r * 0.1, x, y - lift, r * 1.1); g.addColorStop(0, light ? '#ffffff55' : '#ffffff22'); g.addColorStop(0.6, '#0000'); g.addColorStop(1, '#0006'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r - lift, r * 2, r * 2);
  ctx.restore();
  // halka oyması
  ctx.beginPath(); ctx.arc(x, y - lift, r * 0.62, 0, Math.PI * 2); ctx.strokeStyle = light ? '#8a6a3f66' : '#00000088'; ctx.lineWidth = Math.max(1, r * 0.06); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y - lift, r * 0.3, 0, Math.PI * 2); ctx.strokeStyle = light ? '#8a6a3f44' : '#00000066'; ctx.lineWidth = Math.max(1, r * 0.05); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y - lift, r - 0.5, 0, Math.PI * 2); ctx.strokeStyle = light ? '#7a5a32' : '#0b0503'; ctx.lineWidth = 1; ctx.stroke();
}
function piece(x, y, v, alpha = 1, lift = 0) {
  ctx.save(); ctx.globalAlpha = alpha;
  const r = L.sq * 0.4, side = v > 0 ? W : B;
  if (Math.abs(v) === 2) { disc(x, y + r * 0.12, r, side, lift); disc(x, y - r * 0.2, r, side, lift); }
  else disc(x, y, r, side, lift);
  ctx.restore();
}
let G = null, view = null, sel = -1, anim = null, lastMove = null;
function draw() {
  if (!L) return;
  ctx.fillStyle = '#1a110b'; ctx.fillRect(0, 0, VW, VH);
  if (tex.walnut) { ctx.globalAlpha = 0.3; const sz = Math.max(VW, VH); ctx.drawImage(tex.walnut, (VW - sz) / 2, (VH - sz) / 2, sz, sz); ctx.globalAlpha = 1; }
  const vg = ctx.createRadialGradient(VW / 2, VH / 2, VW * 0.2, VW / 2, VH / 2, VH * 0.7); vg.addColorStop(0, '#0000'); vg.addColorStop(1, '#000c'); ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
  // çerçeve
  ctx.save(); ctx.shadowColor = '#000d'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10; rr(L.x0, L.y0, L.size, L.size, 8); ctx.fillStyle = '#3b2416'; ctx.fill(); ctx.restore();
  ctx.save(); rr(L.x0, L.y0, L.size, L.size, 8); ctx.clip(); if (tex.mahogany) ctx.drawImage(tex.mahogany, L.x0, L.y0, L.size, L.size); ctx.fillStyle = '#2a140a55'; ctx.fillRect(L.x0, L.y0, L.size, L.size); ctx.restore();
  // kareler
  for (let i = 0; i < 64; i++) {
    const r = i >> 3, c = i & 7, x = L.ix + c * L.sq, y = L.iy + r * L.sq, light = (r + c) % 2 === 0;
    const img = light ? tex.olive : tex.walnut;
    if (img) { const sx = (c * 97 + r * 31) % 700, sy = (r * 89 + c * 13) % 700; ctx.drawImage(img, sx, sy, 300, 300, x, y, L.sq + 0.5, L.sq + 0.5); }
    else { ctx.fillStyle = light ? '#d9bf8f' : '#5a3720'; ctx.fillRect(x, y, L.sq, L.sq); }
    if (!light) { ctx.fillStyle = '#0000001a'; ctx.fillRect(x, y, L.sq + 0.5, L.sq + 0.5); }
  }
  ctx.strokeStyle = '#0008'; ctx.lineWidth = 2; ctx.strokeRect(L.ix, L.iy, L.sq * 8, L.sq * 8);
  const ig = ctx.createLinearGradient(0, L.iy, 0, L.iy + L.sq * 8); ig.addColorStop(0, '#ffffff12'); ig.addColorStop(1, '#00000026'); ctx.fillStyle = ig; ctx.fillRect(L.ix, L.iy, L.sq * 8, L.sq * 8);
  // son hamle izi
  if (lastMove) for (const i of [lastMove.from, lastMove.to]) { ctx.fillStyle = '#ffd47926'; ctx.fillRect(L.ix + (i & 7) * L.sq, L.iy + (i >> 3) * L.sq, L.sq, L.sq); }
  // seçilebilir / hedefler
  const human = G && !G.busy && !G.over && isHuman(G.s.turn);
  const moves = human ? G.moves : [];
  if (human && cfg.hints) { const froms = new Set(moves.map(m => m.from)); for (const f of froms) if (f !== sel) { ctx.beginPath(); ctx.arc(cx(f), cy(f), L.sq * 0.46, 0, Math.PI * 2); ctx.strokeStyle = '#ffd47988'; ctx.lineWidth = 2; ctx.stroke(); } }
  if (sel >= 0) {
    ctx.fillStyle = '#ffd47944'; ctx.fillRect(L.ix + (sel & 7) * L.sq, L.iy + (sel >> 3) * L.sq, L.sq, L.sq);
    for (const m of moves.filter(m => m.from === sel)) {
      let px = cx(m.from), py = cy(m.from);
      if (m.caps.length) { ctx.beginPath(); ctx.moveTo(px, py); for (const p of m.path) ctx.lineTo(cx(p), cy(p)); ctx.strokeStyle = '#ff7a6aaa'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]); }
      ctx.beginPath(); ctx.arc(cx(m.to), cy(m.to), L.sq * 0.17, 0, Math.PI * 2); ctx.fillStyle = m.caps.length ? '#ff7a6acc' : '#7ee087cc'; ctx.fill();
    }
  }
  // taşlar
  const b = view.b;
  for (let i = 0; i < 64; i++) { if (!b[i] || (anim && anim.from === i)) continue; const gone = anim && anim.removed.has(i); piece(cx(i), cy(i), b[i], gone ? 0 : 1, sel === i ? L.sq * 0.06 : 0); }
  if (anim && anim.fading) for (const [i, a] of anim.fading) piece(cx(i), cy(i), anim.fadeV.get(i), a);
  if (anim) piece(anim.x, anim.y, anim.v, 1, L.sq * 0.12);
}

/* ---------- Oyun akışı ---------- */
const isHuman = side => G.mode === 'pvp' || side === W;
function newGame(mode, level) {
  anim = null;
  G = { mode, level, s: initial(), busy: false, over: false, hist: [] };
  G.moves = legalMoves(G.s); sel = -1; lastMove = null; view = clone(G.s);
  hideOv(); updHud(); draw(); save(); setTimeout(nextTurn, 300);
}
function updHud() {
  if (!G) return;
  const k = counts(G.s), lvl = { kolay: tx('Kolay', 'Easy'), orta: tx('Orta', 'Medium'), zor: tx('Zor', 'Hard') }[G.level];
  const top = G.mode === 'ai' ? tx(`Bilgisayar · ${lvl}`, `Computer · ${lvl}`) : tx('Siyah', 'Black');
  const bot = G.mode === 'ai' ? tx('Sen', 'You') : tx('Beyaz', 'White');
  $('#pTop').innerHTML = `<span class="dot b"></span><b>${top}</b><small>${k.b}</small>`;
  $('#pBot').innerHTML = `<small>${k.w}</small><b>${bot}</b><span class="dot w"></span>`;
  $('#pTop').classList.toggle('on', G.s.turn === B && !G.over); $('#pBot').classList.toggle('on', G.s.turn === W && !G.over);
  $('#score').textContent = `${16 - k.w} – ${16 - k.b}`;
  $('#score').title = tx('Alınan taşlar', 'Captured pieces');
  $('#bUndo').disabled = !(G.hist.length && !G.busy && !G.over && isHuman(G.s.turn));
}
let toastT;
function toast(t, ms = 1600) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); }
function nextTurn() {
  if (!G || G.over) return;
  G.moves = legalMoves(G.s);
  const st = status(G.s, G.moves);
  if (st) return gameOver(st);
  if (isHuman(G.s.turn)) G.busy = false;
  updHud(); draw();
  if (isHuman(G.s.turn)) { if (G.moves[0].caps.length) toast(G.moves[0].caps.length > 1 ? tx(`Almak zorunlu: en çok taş alan hamle (${G.moves[0].caps.length} taş)`, `Capture is compulsory: take the most pieces (${G.moves[0].caps.length})`) : tx('Almak zorunlu', 'Capture is compulsory'), 1800); return; }
  if (G.aiPending || anim) return;
  G.busy = true; G.aiPending = true; updHud();
  const s0 = G.s, g0 = G;
  setTimeout(() => { g0.aiPending = false; if (G !== g0 || G.s !== s0 || G.over || anim) return; if ($('#ov').classList.contains('on')) { G.busy = false; G.paused = true; return; } play(chooseMove(G.s, G.level)); }, 450);
}
function play(m) {
  if (anim) return;
  const who = G.s.turn;
  if (isHuman(who)) { G.hist.push(clone(G.s)); if (G.hist.length > 60) G.hist.shift(); }
  G.busy = true; sel = -1; updHud();
  const before = clone(G.s), res = apply(G.s, m);
  view = before; const v = before.b[m.from];
  anim = { from: m.from, v, x: cx(m.from), y: cy(m.from), removed: new Set(), fading: new Map(), fadeV: new Map() };
  const pts = [m.from, ...m.path]; let k = 0;
  const seg = () => {
    if (k >= pts.length - 1) return done();
    const a = pts[k], bq = pts[k + 1], t0 = performance.now(), dist = Math.hypot(cx(bq) - cx(a), cy(bq) - cy(a)), dur = 160 + Math.min(260, dist * 0.6);
    // bu adımda alınan taş: a ile bq arasındaki karede
    const cap = m.caps.find(ci => { const r1 = a >> 3, c1 = a & 7, r2 = bq >> 3, c2 = bq & 7, r = ci >> 3, c = ci & 7; return (r1 === r2 && r === r1 && c > Math.min(c1, c2) && c < Math.max(c1, c2)) || (c1 === c2 && c === c1 && r > Math.min(r1, r2) && r < Math.max(r1, r2)); });
    const step = now => {
      const q = Math.min(1, (now - t0) / dur), e = q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2;
      if (!anim) return;
      anim.x = cx(a) + (cx(bq) - cx(a)) * e; anim.y = cy(a) + (cy(bq) - cy(a)) * e - Math.sin(Math.PI * q) * (cap !== undefined ? L.sq * 0.35 : L.sq * 0.12);
      if (cap !== undefined && q > 0.5 && !anim.removed.has(cap)) { anim.removed.add(cap); anim.fadeV.set(cap, view.b[cap]); anim.fading.set(cap, 1); sTake(); if (isHuman(who)) haptic.tap(); }
      for (const [i, al] of anim.fading) anim.fading.set(i, Math.max(0, al - 0.08));
      draw();
      if (q < 1) requestAnimationFrame(step); else { k++; sMove(); seg(); }
    };
    requestAnimationFrame(step);
  };
  const g0 = G;
  const done = () => {
    anim = null; if (G !== g0) return; G.s = res.s; view = clone(G.s); lastMove = { from: m.from, to: m.to }; G.moves = legalMoves(G.s); updHud();
    if (res.promo) { sKing(); toast(tx('Dama oldu!', 'Crowned!'), 1400); if (isHuman(who) && G.mode === 'ai') { stats.kings++; store.set('stats', stats); haptic.good(); } }
    save(); setTimeout(nextTurn, res.promo ? 350 : 120);
  };
  seg();
}
function undo() {
  if (!G || G.busy || G.over || !G.hist.length || !isHuman(G.s.turn)) return;
  G.s = G.hist.pop(); view = clone(G.s); sel = -1; lastMove = null; G.moves = legalMoves(G.s); updHud(); draw(); save();
}
function gameOver(st) {
  G.over = true; updHud(); draw(); store.set('game', null);
  if (G.mode === 'ai') { stats.played++; stats.byLevel[G.level][0]++; if (st.draw) stats.draw++; else if (st.winner === W) { stats.won++; stats.byLevel[G.level][1]++; haptic.good(); } store.set('stats', stats); }
  const title = st.draw ? tx('Berabere', 'Draw') : G.mode === 'ai' ? (st.winner === W ? tx('Kazandın! 🏆', 'You won! 🏆') : tx('Bilgisayar kazandı', 'The computer won')) : (st.winner === W ? tx('Beyaz kazandı!', 'White wins!') : tx('Siyah kazandı!', 'Black wins!'));
  const why = st.draw ? (st.why === 'kings' ? tx('Tahtada birer dama kaldı.', 'One king each is left.') : tx('50 hamle boyunca taş alınmadı ve taş ilerlemedi.', 'No capture or man move for 50 moves.')) : tx('Rakibin taşı ya da oynayacak hamlesi kalmadı.', 'The opponent has no pieces or moves left.');
  setTimeout(() => showOv(`<div class="panel"><h2>${title}</h2><p class="sub">${why}</p>
    <button class="btn gold" id="oAgain">${tx('Tekrar oyna', 'Play again')}</button><button class="btn" id="oMenu">${tx('Ana menü', 'Main menu')}</button></div>`,
  { oAgain: () => newGame(G.mode, G.level), oMenu: mainMenu }), 600);
}

/* ---------- Dokunma ---------- */
function hitSq(x, y) { const c = Math.floor((x - L.ix) / L.sq), r = Math.floor((y - L.iy) / L.sq); return r >= 0 && r < 8 && c >= 0 && c < 8 ? r * 8 + c : -1; }
cv.addEventListener('pointerdown', e => {
  ac();
  if (!G || G.busy || G.over || !isHuman(G.s.turn) || $('#ov').classList.contains('on')) return;
  const i = hitSq(e.clientX, e.clientY); if (i < 0) { sel = -1; draw(); return; }
  if (sel >= 0) {
    const ms = G.moves.filter(m => m.from === sel && m.to === i);
    if (ms.length) { haptic.tap(); play(ms[0]); return; }
  }
  if (G.moves.some(m => m.from === i)) { sel = i; haptic.tap(); draw(); return; }
  // doğrudan hedefe dokunulduysa ve tek taş oraya gidebiliyorsa
  const direct = G.moves.filter(m => m.to === i);
  if (direct.length && direct.every(m => m.from === direct[0].from)) { haptic.tap(); play(direct[0]); return; }
  if (sideOf(G.s.b[i]) === G.s.turn) toast(G.moves[0].caps.length ? tx('Almak zorunlu: alma yapabilen taşı oynamalısın', 'You must capture with a piece that can take') : tx('Bu taş hareket edemiyor', 'This piece cannot move'));
  sel = -1; draw();
});

/* ---------- Kayıt ---------- */
function save() { if (G && !G.over) store.set('game', { mode: G.mode, level: G.level, s: G.s, hist: G.hist.slice(-10) }); }

/* ---------- Menüler ---------- */
function showOv(html, h = {}) { const o = $('#ov'); o.innerHTML = html; o.classList.add('on'); for (const [id, fn] of Object.entries(h)) { const e = o.querySelector('#' + id); if (e) e.onclick = () => { ac(); fn(); }; } }
function hideOv() { $('#ov').classList.remove('on'); }
function resumeFlow() { hideOv(); if (!G || G.over) return; if (anim) return; G.busy = false; G.paused = false; draw(); nextTurn(); }
const LV = () => ({ kolay: tx('Kolay', 'Easy'), orta: tx('Orta', 'Medium'), zor: tx('Zor', 'Hard') });
function mainMenu() {
  const saved = store.get('game', null);
  showOv(`<div class="menu-bg"></div><div class="panel"><h1>Türk Daması</h1><div class="sub">${tx('Kahvehanelerin klasik daması, Türk kurallarıyla', 'Classic Turkish draughts')}</div>
    ${saved ? `<button class="btn gold" id="mCont">${tx('Kaldığın yerden devam et', 'Continue game')}</button>` : ''}
    <div class="lbl">${tx('Bilgisayarın seviyesi', 'Computer level')}</div><div class="row">${['kolay', 'orta', 'zor'].map(k => `<button class="btn ${cfg.level === k ? 'sel' : ''}" id="lv_${k}">${LV()[k]}</button>`).join('')}</div>
    <div class="grid2" style="margin-top:8px"><button class="btn ${saved ? '' : 'gold'}" id="mAi">${tx('Bilgisayara karşı', 'Vs computer')}</button><button class="btn" id="mPvp">${tx('İki kişilik', 'Two players')}</button></div>
    <div class="grid2"><button class="btn" id="mStats">${tx('İstatistikler', 'Statistics')}</button><button class="btn" id="mSet">${tx('Ayarlar ve kurallar', 'Settings & rules')}</button></div></div>`, {
    mCont: () => { G = { ...saved, busy: false, over: false, hist: saved.hist || [] }; G.moves = legalMoves(G.s); view = clone(G.s); sel = -1; lastMove = null; hideOv(); updHud(); draw(); setTimeout(nextTurn, 300); },
    mAi: () => newGame('ai', cfg.level), mPvp: () => newGame('pvp', 'orta'), mStats: statsMenu, mSet: () => settingsMenu(false),
    ...Object.fromEntries(['kolay', 'orta', 'zor'].map(k => [`lv_${k}`, () => { cfg.level = k; store.set('cfg', cfg); mainMenu(); }]))
  });
}
function pauseMenu() {
  if (!G || G.over) return mainMenu();
  showOv(`<div class="panel"><h2>${tx('Oyun durdu', 'Paused')}</h2>
    <button class="btn gold" id="pRes">${tx('Devam et', 'Resume')}</button><button class="btn" id="pNew">${tx('Yeniden başla', 'Restart')}</button><button class="btn" id="pSet">${tx('Ayarlar ve kurallar', 'Settings & rules')}</button><button class="btn" id="pQuit">${tx('Ana menü (oyun kaydedilir)', 'Main menu (game is saved)')}</button></div>`,
  { pRes: resumeFlow, pNew: () => newGame(G.mode, G.level), pSet: () => settingsMenu(true), pQuit: () => { save(); mainMenu(); } });
}
function statsMenu() {
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
  showOv(`<div class="panel"><h2>${tx('İstatistikler', 'Statistics')}</h2>
    <div class="stat"><span>${tx('Oynanan oyun', 'Games played')}</span><b>${stats.played}</b></div>
    <div class="stat"><span>${tx('Kazanılan', 'Won')}</span><b>${stats.won} (${pct(stats.won, stats.played)})</b></div>
    <div class="stat"><span>${tx('Berabere', 'Draws')}</span><b>${stats.draw}</b></div>
    <div class="stat"><span>${tx('Dama çıkardığın taş', 'Pieces crowned')}</span><b>${stats.kings}</b></div>
    ${['kolay', 'orta', 'zor'].map(k => `<div class="stat"><span>${LV()[k]}</span><b>${stats.byLevel[k][1]} / ${stats.byLevel[k][0]}</b></div>`).join('')}
    <button class="btn" id="sBack">${tx('Geri', 'Back')}</button></div>`, { sBack: mainMenu });
}
function settingsMenu(fromPause) {
  const tg = k => `<button class="btn ${cfg[k] ? 'sel' : ''}" id="t_${k}">${cfg[k] ? tx('Açık', 'On') : tx('Kapalı', 'Off')}</button>`;
  showOv(`<div class="panel"><h2>${tx('Ayarlar', 'Settings')}</h2>
    <div class="lbl">${tx('Ses', 'Sound')}</div><div class="row">${tg('sound')}</div>
    <div class="lbl">${tx('Oynanabilir taşları göster', 'Highlight movable pieces')}</div><div class="row">${tg('hints')}</div>
    <div class="lbl">${tx('Dil', 'Language')}</div><div class="row"><button class="btn ${cfg.lang === 'tr' ? 'sel' : ''}" id="lgTr">Türkçe</button><button class="btn ${cfg.lang === 'en' ? 'sel' : ''}" id="lgEn">English</button></div>
    <h2 style="margin-top:14px">${tx('Kurallar', 'Rules')}</h2>
    <p>${tx('Her oyuncunun 16 taşı vardır. Taşlar bir kare ileri ya da sağa sola gider; geri ve çapraz gidilmez.', 'Each player has 16 pieces. Men move one square forward or sideways, never backward or diagonally.')}</p>
    <p>${tx('Rakip taşın hemen arkası boşsa üstünden atlayıp onu alırsın; alma sürüyorsa aynı hamlede devam edilir. <b>Almak zorunludur</b> ve en çok taş alan hamle oynanmalıdır.', 'Jump over an adjacent enemy piece onto the empty square behind it to capture; keep jumping if you can. <b>Capturing is compulsory</b> and you must take the maximum number of pieces.')}</p>
    <p>${tx('En son sıraya ulaşan taş <b>dama</b> olur. Dama dört yöne istediği kadar gider ve uzaktaki taşı da alabilir.', 'A man reaching the last row becomes a <b>king</b>. Kings move any distance in four directions and can capture from afar.')}</p>
    <p>${tx('Rakibinin taşlarını bitiren ya da onu hamlesiz bırakan kazanır. Birer dama kalırsa ya da 50 hamle boyunca taş alınmazsa oyun berabere biter.', 'Capture all enemy pieces or leave the opponent without moves to win. One king each, or 50 moves with no capture, is a draw.')}</p>
    <button class="btn gold" id="sOk">${tx('Tamam', 'OK')}</button></div>`, {
    t_sound: () => { cfg.sound = !cfg.sound; store.set('cfg', cfg); settingsMenu(fromPause); },
    t_hints: () => { cfg.hints = !cfg.hints; store.set('cfg', cfg); settingsMenu(fromPause); },
    lgTr: () => { cfg.lang = 'tr'; setLang('tr'); store.set('cfg', cfg); updHud(); settingsMenu(fromPause); },
    lgEn: () => { cfg.lang = 'en'; setLang('en'); store.set('cfg', cfg); updHud(); settingsMenu(fromPause); },
    sOk: () => { if (fromPause) resumeFlow(); else mainMenu(); }
  });
}
$('#bMenu').onclick = () => { ac(); pauseMenu(); };
$('#bUndo').onclick = () => undo();

/* ---------- Başlat ---------- */
window.addEventListener('resize', () => { layout(); draw(); });
onBack(() => { if ($('#ov').classList.contains('on')) { if (G && !G.over) resumeFlow(); } else pauseMenu(); });
onPause(() => save());
(async () => {
  await Promise.all(['walnut', 'olive', 'mahogany'].map(loadTex));
  view = initial(); layout(); draw(); nativeSetup(true); mainMenu();
  window.__dm = { get G() { return G; }, center: i => ({ x: cx(i), y: cy(i) }) };
})();
