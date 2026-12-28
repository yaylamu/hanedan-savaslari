// Ahşap Mangala — tahta çizimi, taş dağıtma animasyonu, yapay zekâ, menüler
import { initial, clone, legal, move, result, pitsOf, STORE, owner } from './rules.js';
import { chooseMove } from './ai.js';
import { tx, setLang, detectLang } from './i18n.js';
import { haptic, nativeSetup, onBack, onPause } from './platform.js';

const $ = s => document.querySelector(s);
const cv = $('#cv'), ctx = cv.getContext('2d');
const store = {
  get(k, d) { try { const v = localStorage.getItem('mangala_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('mangala_' + k, JSON.stringify(v)); } catch (e) { /* yok */ } }
};
const cfg = Object.assign({ sound: true, lang: detectLang(), level: 'orta', hints: true, speed: 1 }, store.get('cfg', {}));
setLang(cfg.lang);
const stats = Object.assign({ played: 0, won: 0, draw: 0, best: 0, byLevel: { kolay: [0, 0], orta: [0, 0], zor: [0, 0] } }, store.get('stats', {}));

/* ---------- Doku ve ses ---------- */
const tex = {};
const loadTex = n => new Promise(r => { const i = new Image(); i.onload = () => { tex[n] = i; r(); }; i.onerror = r; i.src = `/tex/${n}.jpg`; });
let AC = null;
function ac() { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* yok */ } return AC; }
function clack(vol = 0.5, f = 2600) { const a = ac(); if (!a || !cfg.sound) return; const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f * (0.9 + Math.random() * 0.25); g.gain.setValueAtTime(vol * 0.25, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.09); o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + 0.1); const o2 = a.createOscillator(), g2 = a.createGain(); o2.type = 'triangle'; o2.frequency.value = f * 1.9; g2.gain.setValueAtTime(vol * 0.08, a.currentTime); g2.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.05); o2.connect(g2); g2.connect(a.destination); o2.start(); o2.stop(a.currentTime + 0.06); }
const sTake = () => { for (let i = 0; i < 5; i++) setTimeout(() => clack(0.5, 2000 + i * 150), i * 45); };

/* ---------- Yerleşim ---------- */
let VW, VH, L = null;
function layout() {
  const DPR = Math.min(devicePixelRatio || 1, 2.5); VW = innerWidth; VH = innerHeight;
  cv.width = VW * DPR; cv.height = VH * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const top = 50, pad = 14;
  let bw = VW - pad * 2, bh = bw / 2.55; const maxH = VH - top - 54; if (bh > maxH) { bh = maxH; bw = bh * 2.55; }
  const x0 = (VW - bw) / 2, y0 = top + (VH - top - 54 - bh) / 2 + 4;
  const sw = bw * 0.115, inner = bw - sw * 2 - bw * 0.06, pw = inner / 6;
  const pr = Math.min(pw * 0.43, bh * 0.2);
  const pos = [];
  const rowY = [y0 + bh * 0.73, y0 + bh * 0.27];
  const ix0 = x0 + bw * 0.03 + sw;
  for (let i = 0; i < 6; i++) pos[i] = { x: ix0 + (i + 0.5) * pw, y: rowY[0], r: pr };
  for (let i = 7; i <= 12; i++) pos[i] = { x: ix0 + (12 - i + 0.5) * pw, y: rowY[1], r: pr };
  pos[6] = { x: x0 + bw - bw * 0.015 - sw / 2, y: y0 + bh / 2, r: sw * 0.42, h: bh * 0.4, store: true };
  pos[13] = { x: x0 + bw * 0.015 + sw / 2, y: y0 + bh / 2, r: sw * 0.42, h: bh * 0.4, store: true };
  L = { x0, y0, bw, bh, pos, sr: Math.max(4, pr * 0.2) };
}

/* ---------- Çizim ---------- */
const COLORS = [['#e85d4a', '#7a1a10'], ['#4aa8e8', '#0f3f7a'], ['#58c46b', '#145a22'], ['#f2c94c', '#8a6510'], ['#b07be0', '#4b1f7a'], ['#f08bb0', '#8a1f4a'], ['#e9e4d8', '#7d766a']];
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function pitPath(p) { if (p.store) rr(p.x - p.r, p.y - p.h, p.r * 2, p.h * 2, p.r); else { ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.92, 0, 0, Math.PI * 2); } }
function drawStone(x, y, r, ci) {
  const [c1, c2] = COLORS[ci % COLORS.length];
  ctx.beginPath(); ctx.arc(x + r * 0.12, y + r * 0.22, r, 0, Math.PI * 2); ctx.fillStyle = '#0005'; ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.05); g.addColorStop(0, '#ffffffcc'); g.addColorStop(0.18, c1); g.addColorStop(1, c2);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
  ctx.beginPath(); ctx.arc(x + r * 0.25, y + r * 0.3, r * 0.45, 0, Math.PI * 2); ctx.fillStyle = '#ffffff22'; ctx.fill();
}
const rnd = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
function stoneSpots(p, n, idx) {
  const out = [], R = rnd(idx * 977 + 13), r = L.sr;
  for (let k = 0; k < n; k++) {
    if (p.store) { const cols = Math.max(2, Math.floor((p.r * 2 - r) / (r * 1.6))); const row = Math.floor(k / cols), col = k % cols; const yy = p.y + p.h - r * 1.6 - row * r * 1.45; const xx = p.x - p.r + r * 1.2 + col * r * 1.6 + (row % 2) * r * 0.5 + (R() - 0.5) * r * 0.4; out.push([Math.min(xx, p.x + p.r - r), Math.max(yy, p.y - p.h + r)]); }
    else { const a = k * 2.399 + R() * 0.4, d = Math.min(p.r - r * 1.2, r * 1.05 * Math.sqrt(k) + (k ? r * 0.2 : 0)); out.push([p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.92]); }
  }
  return out;
}
let G = null, view = null, fly = null, hl = null, preview = null;
function draw() {
  if (!L) return;
  ctx.fillStyle = '#1b130d'; ctx.fillRect(0, 0, VW, VH);
  if (tex.walnut) { ctx.globalAlpha = 0.3; const sz = Math.max(VW, VH); ctx.drawImage(tex.walnut, (VW - sz) / 2, (VH - sz) / 2, sz, sz); ctx.globalAlpha = 1; }
  const vg = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.2, VW / 2, VH / 2, VW * 0.7); vg.addColorStop(0, '#0000'); vg.addColorStop(1, '#000c'); ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
  // tahta
  ctx.save(); ctx.shadowColor = '#000d'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 12; rr(L.x0, L.y0, L.bw, L.bh, L.bh * 0.12); ctx.fillStyle = '#6b4325'; ctx.fill(); ctx.restore();
  ctx.save(); rr(L.x0, L.y0, L.bw, L.bh, L.bh * 0.12); ctx.clip();
  if (tex.olive) { ctx.drawImage(tex.olive, L.x0, L.y0, L.bw, L.bh); ctx.fillStyle = '#7a4a2255'; ctx.fillRect(L.x0, L.y0, L.bw, L.bh); }
  const lg = ctx.createLinearGradient(0, L.y0, 0, L.y0 + L.bh); lg.addColorStop(0, '#ffffff26'); lg.addColorStop(0.5, '#0000'); lg.addColorStop(1, '#0006'); ctx.fillStyle = lg; ctx.fillRect(L.x0, L.y0, L.bw, L.bh);
  ctx.restore();
  rr(L.x0 + 1, L.y0 + 1, L.bw - 2, L.bh - 2, L.bh * 0.12); ctx.strokeStyle = '#2a170b'; ctx.lineWidth = 2; ctx.stroke();
  // kuyular
  const b = view.b, mv = G && !G.busy && isHuman(G.s.turn) && cfg.hints ? new Set(legal(G.s)) : new Set();
  for (let i = 0; i < 14; i++) {
    const p = L.pos[i];
    ctx.save(); pitPath(p); ctx.fillStyle = '#2b180c'; ctx.fill(); ctx.clip();
    const ig = ctx.createRadialGradient(p.x, p.y - p.r * 0.5, p.r * 0.2, p.x, p.y, (p.h || p.r) * 1.25); ig.addColorStop(0, '#5a3820'); ig.addColorStop(1, '#1a0d05'); ctx.fillStyle = ig; ctx.fillRect(p.x - p.r * 2, p.y - (p.h || p.r) * 2, p.r * 4, (p.h || p.r) * 4);
    ctx.lineWidth = p.r * 0.35; ctx.strokeStyle = '#0008'; pitPath({ ...p, y: p.y - p.r * 0.12 }); ctx.stroke();
    ctx.restore();
    pitPath(p); ctx.strokeStyle = '#d8b48a55'; ctx.lineWidth = 1.5; ctx.stroke();
    if (mv.has(i)) { pitPath(p); ctx.strokeStyle = preview && preview.pit === i ? '#7ee087' : '#ffd47999'; ctx.lineWidth = 3; ctx.stroke(); }
    if (hl && hl.has(i)) { pitPath(p); ctx.fillStyle = '#ffd47933'; ctx.fill(); ctx.strokeStyle = '#ffd479'; ctx.lineWidth = 3; ctx.stroke(); }
    const spots = stoneSpots(p, b[i], i);
    spots.forEach(([x, y], k) => drawStone(x, y, L.sr, i * 3 + k * 5));
    // sayı
    const lx = p.store ? p.x : p.x, ly = p.store ? p.y - p.h - 14 : (owner(i) === 0 ? p.y + p.r + 13 : p.y - p.r - 11);
    ctx.font = `800 ${p.store ? 18 : 14}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0009'; ctx.fillText(b[i], lx + 1, ly + 1); ctx.fillStyle = p.store ? '#ffe08a' : '#f3e6cc'; ctx.fillText(b[i], lx, ly);
  }
  if (preview) { const p = L.pos[preview.last]; ctx.beginPath(); ctx.arc(p.x, p.store ? p.y : p.y, (p.store ? p.r : p.r) + 6, 0, Math.PI * 2); ctx.setLineDash([5, 5]); ctx.strokeStyle = '#7ee087'; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]); }
  if (fly) drawStone(fly.x, fly.y, L.sr * 1.15, fly.c);
}

/* ---------- Oyun akışı ---------- */
const isHuman = side => G.mode === 'pvp' || side === 0;
function newGame(mode, level) {
  const first = G && G.mode === mode ? 1 - (G.first || 0) : 0;
  G = { mode, level, s: initial(), busy: false, first };
  G.s.turn = first;
  view = clone(G.s); hideOv(); updHud(); draw(); save();
  setTimeout(nextTurn, 500);
}
function updHud() {
  if (!G) return;
  const lvl = { kolay: tx('Kolay', 'Easy'), orta: tx('Orta', 'Medium'), zor: tx('Zor', 'Hard') }[G.level];
  const top = G.mode === 'ai' ? tx(`Bilgisayar · ${lvl}`, `Computer · ${lvl}`) : tx('2. Oyuncu', 'Player 2');
  const bot = G.mode === 'ai' ? tx('Sen', 'You') : tx('1. Oyuncu', 'Player 1');
  $('#pTop').innerHTML = `<span class="dot b"></span><b>${top}</b>`;
  $('#pBot').innerHTML = `<b>${bot}</b><span class="dot w"></span>`;
  $('#pTop').classList.toggle('on', G.s.turn === 1 && !G.s.over); $('#pBot').classList.toggle('on', G.s.turn === 0 && !G.s.over);
  $("#score").textContent = `${G.s.b[13]} – ${G.s.b[6]}`;
  $('#bUndo').disabled = !(G.undo && !G.busy && isHuman(G.s.turn));
}
function nextTurn() {
  if (!G || G.s.over) return;
  updHud(); draw();
  if (!isHuman(G.s.turn)) { G.busy = true; updHud(); draw(); setTimeout(() => { if (!G || G.s.over || isHuman(G.s.turn) || $('#ov').classList.contains('on')) { if (G) G.busy = false; return; } doMove(chooseMove(G.s, G.level)); }, 550); }
}
let toastT;
function toast(t, ms = 1500) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); }
function doMove(pit) {
  const who = G.s.turn, prev = clone(G.s);
  const { s, ev } = move(G.s, pit);
  if (isHuman(who) && G.mode === 'ai') G.undo = prev; else if (G.mode === 'pvp') G.undo = prev; else G.undo = null;
  G.busy = true; G.anim = true; preview = null; updHud();
  view = clone(prev); view.b[pit] = 0;
  const per = Math.max(70, 150 - ev.steps.length * 4) / cfg.speed;
  let k = 0, from = L.pos[pit];
  const step = () => {
    if (k >= ev.steps.length) return finish();
    const to = ev.steps[k], tp = L.pos[to], t0 = performance.now(), c = (pit * 3 + k * 5);
    const fx = from.x, fy = from.y, tx2 = tp.x, ty2 = tp.store ? tp.y + tp.h * 0.4 : tp.y;
    const anim = now => {
      const q = Math.min(1, (now - t0) / per), e = q * (2 - q);
      fly = { x: fx + (tx2 - fx) * e, y: fy + (ty2 - fy) * e - Math.sin(Math.PI * q) * L.sr * 3, c };
      draw();
      if (q < 1) requestAnimationFrame(anim); else { fly = null; view.b[to]++; clack(0.55); k++; from = tp; draw(); step(); }
    };
    requestAnimationFrame(anim);
  };
  const finish = () => {
    const done = () => { G.anim = false; G.s = s; view = clone(s); hl = null; G.busy = false; save(); updHud(); draw(); if (s.over) return setTimeout(gameOver, 700); if (ev.extra) { toast(G.mode === 'ai' ? (who === 0 ? tx('Son taş hazinede: bir daha oyna!', 'Last stone in your store: play again!') : tx('Bilgisayar bir daha oynuyor', 'Computer plays again')) : tx('Son taş hazinede: tekrar sıra sende', 'Last stone in store: play again')); haptic.tap(); } setTimeout(nextTurn, ev.extra ? 450 : 250); };
    if (ev.capture) {
      hl = new Set(ev.capture.pits); draw();
      toast(ev.capture.kind === 'cift' ? tx(`Çift yaptı: ${ev.capture.n} taş hazineye`, `Made it even: ${ev.capture.n} stones captured`) : tx(`Boş kuyu: ${ev.capture.n} taş hazineye`, `Empty pit: ${ev.capture.n} stones captured`), 1600);
      setTimeout(() => { sTake(); if (isHuman(who)) haptic.good(); view = clone(s); if (ev.sweep) { view.b = prev.b.slice(); } view = clone(s); draw(); setTimeout(sweepThen, 350); }, 650);
    } else sweepThen();
    function sweepThen() {
      if (ev.sweep && ev.sweep.n) { toast(tx(`Bir taraf boşaldı: kalan ${ev.sweep.n} taş ${ev.sweep.to === 0 ? (G.mode === 'ai' ? 'sana' : '1. oyuncuya') : (G.mode === 'ai' ? 'bilgisayara' : '2. oyuncuya')} geçti`, `A side is empty: the remaining ${ev.sweep.n} stones go to ${ev.sweep.to === 0 ? 'player 1' : 'player 2'}`), 2200); sTake(); }
      done();
    }
  };
  step();
}
function resumeFlow() { hideOv(); if (!G || G.anim) return; G.busy = false; draw(); nextTurn(); }
function undo() {
  if (!G || !G.undo || G.busy) return;
  G.s = G.undo; G.undo = null; view = clone(G.s); preview = null; updHud(); draw(); save();
  if (!isHuman(G.s.turn)) nextTurn();
}
function gameOver() {
  const r = result(G.s);
  if (G.mode === 'ai') { stats.played++; stats.byLevel[G.level][0]++; if (r.winner === 0) { stats.won++; stats.byLevel[G.level][1]++; haptic.good(); } if (r.winner === -1) stats.draw++; stats.best = Math.max(stats.best, r.a); store.set('stats', stats); }
  store.set('game', null);
  const title = r.winner === -1 ? tx('Berabere!', 'Draw!') : G.mode === 'ai' ? (r.winner === 0 ? tx('Kazandın! 🏆', 'You won! 🏆') : tx('Bilgisayar kazandı', 'The computer won')) : (r.winner === 0 ? tx('1. oyuncu kazandı!', 'Player 1 wins!') : tx('2. oyuncu kazandı!', 'Player 2 wins!'));
  showOv(`<div class="panel"><h2>${title}</h2><p class="sub">${tx('Hazineler', 'Stores')}: <b>${r.a}</b> – <b>${r.b}</b> (${tx('toplam 48 taş', '48 stones in total')})</p>
    <button class="btn gold" id="oAgain">${tx('Tekrar oyna', 'Play again')}</button><button class="btn" id="oMenu">${tx('Ana menü', 'Main menu')}</button></div>`,
  { oAgain: () => newGame(G.mode, G.level), oMenu: mainMenu });
}

/* ---------- Dokunma ---------- */
function hitPit(x, y) { for (let i = 0; i < 14; i++) { const p = L.pos[i]; if (p.store) continue; if (Math.hypot(x - p.x, (y - p.y) * 0.95) <= p.r * 1.15) return i; } return -1; }
cv.addEventListener('pointerdown', e => {
  ac();
  if (!G || G.busy || G.s.over || !isHuman(G.s.turn) || $('#ov').classList.contains('on')) return;
  const i = hitPit(e.clientX, e.clientY);
  if (i < 0) { preview = null; draw(); return; }
  if (!legal(G.s).includes(i)) { if (owner(i) !== G.s.turn) toast(G.mode === 'pvp' ? tx('Sıra diğer oyuncuda', 'It is the other player\'s turn') : tx('Kendi sıranızdaki (alttaki) kuyulardan oyna', 'Play from your own (bottom) row')); else toast(tx('Bu kuyu boş', 'This pit is empty')); return; }
  if (cfg.preview && (!preview || preview.pit !== i)) { const { ev } = move(G.s, i); preview = { pit: i, last: ev.last }; haptic.tap(); draw(); return; }
  haptic.tap(); doMove(i);
});

/* ---------- Kayıt ---------- */
function save() { if (G && !G.s.over) store.set('game', { mode: G.mode, level: G.level, s: G.s, first: G.first }); }

/* ---------- Menüler ---------- */
function showOv(html, h = {}) { const o = $('#ov'); o.innerHTML = html; o.classList.add('on'); for (const [id, fn] of Object.entries(h)) { const e = o.querySelector('#' + id); if (e) e.onclick = () => { ac(); fn(); }; } }
function hideOv() { $('#ov').classList.remove('on'); }
const LV = () => ({ kolay: tx('Kolay', 'Easy'), orta: tx('Orta', 'Medium'), zor: tx('Zor', 'Hard') });
function mainMenu() {
  const saved = store.get('game', null);
  showOv(`<div class="menu-bg"></div><div class="panel"><h1>Ahşap Mangala</h1><div class="sub">${tx('Geleneksel Türk zekâ oyunu', 'The traditional Turkish strategy game')}</div>
    ${saved ? `<button class="btn gold" id="mCont">${tx(`Devam et (${saved.s.b[6]} – ${saved.s.b[13]})`, `Continue (${saved.s.b[6]} – ${saved.s.b[13]})`)}</button>` : ''}
    <div class="lbl">${tx('Bilgisayarın seviyesi', 'Computer level')}</div><div class="row">${['kolay', 'orta', 'zor'].map(k => `<button class="btn ${cfg.level === k ? 'sel' : ''}" id="lv_${k}">${LV()[k]}</button>`).join('')}</div>
    <div class="grid2" style="margin-top:8px"><button class="btn ${saved ? '' : 'gold'}" id="mAi">${tx('Bilgisayara karşı', 'Vs computer')}</button><button class="btn" id="mPvp">${tx('İki kişilik', 'Two players')}</button></div>
    <div class="grid2"><button class="btn" id="mStats">${tx('İstatistikler', 'Statistics')}</button><button class="btn" id="mSet">${tx('Ayarlar ve kurallar', 'Settings & rules')}</button></div></div>`, {
    mCont: () => { G = { ...saved, busy: false }; view = clone(G.s); hideOv(); updHud(); draw(); setTimeout(nextTurn, 300); },
    mAi: () => newGame('ai', cfg.level), mPvp: () => newGame('pvp', 'orta'), mStats: statsMenu, mSet: () => settingsMenu(false),
    ...Object.fromEntries(['kolay', 'orta', 'zor'].map(k => [`lv_${k}`, () => { cfg.level = k; store.set('cfg', cfg); mainMenu(); }]))
  });
}
function pauseMenu() {
  if (!G || G.s.over) return mainMenu();
  showOv(`<div class="panel"><h2>${tx('Oyun durdu', 'Paused')}</h2><p class="sub">${tx('Hazineler', 'Stores')}: ${G.s.b[6]} – ${G.s.b[13]}</p>
    <button class="btn gold" id="pRes">${tx('Devam et', 'Resume')}</button><button class="btn" id="pNew">${tx('Yeniden başla', 'Restart')}</button><button class="btn" id="pSet">${tx('Ayarlar ve kurallar', 'Settings & rules')}</button><button class="btn" id="pQuit">${tx('Ana menü (oyun kaydedilir)', 'Main menu (game is saved)')}</button></div>`,
  { pRes: resumeFlow, pNew: () => newGame(G.mode, G.level), pSet: () => settingsMenu(true), pQuit: () => { save(); mainMenu(); } });
}
function statsMenu() {
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
  showOv(`<div class="panel"><h2>${tx('İstatistikler', 'Statistics')}</h2>
    <div class="stat"><span>${tx('Oynanan oyun', 'Games played')}</span><b>${stats.played}</b></div>
    <div class="stat"><span>${tx('Kazanılan', 'Won')}</span><b>${stats.won} (${pct(stats.won, stats.played)})</b></div>
    <div class="stat"><span>${tx('Berabere', 'Draws')}</span><b>${stats.draw}</b></div>
    <div class="stat"><span>${tx('En dolu hazinen', 'Best store')}</span><b>${stats.best}</b></div>
    ${['kolay', 'orta', 'zor'].map(k => `<div class="stat"><span>${LV()[k]}</span><b>${stats.byLevel[k][1]} / ${stats.byLevel[k][0]}</b></div>`).join('')}
    <button class="btn" id="sBack">${tx('Geri', 'Back')}</button></div>`, { sBack: mainMenu });
}
function settingsMenu(fromPause) {
  const tg = k => `<button class="btn ${cfg[k] ? 'sel' : ''}" id="t_${k}">${cfg[k] ? tx('Açık', 'On') : tx('Kapalı', 'Off')}</button>`;
  showOv(`<div class="panel"><h2>${tx('Ayarlar', 'Settings')}</h2>
    <div class="lbl">${tx('Ses', 'Sound')}</div><div class="row">${tg('sound')}</div>
    <div class="lbl">${tx('Oynanabilir kuyuları göster', 'Highlight playable pits')}</div><div class="row">${tg('hints')}</div>
    <div class="lbl">${tx('Önizleme: ilk dokunuşta son taşın düşeceği yeri göster', 'Preview: show where the last stone lands on first tap')}</div><div class="row">${tg('preview')}</div>
    <div class="lbl">${tx('Animasyon hızı', 'Animation speed')}</div><div class="row">${[[0.7, tx('Yavaş', 'Slow')], [1, tx('Normal', 'Normal')], [1.8, tx('Hızlı', 'Fast')]].map(([v, n]) => `<button class="btn ${cfg.speed === v ? 'sel' : ''}" id="sp_${String(v).replace('.', '_')}">${n}</button>`).join('')}</div>
    <div class="lbl">${tx('Dil', 'Language')}</div><div class="row"><button class="btn ${cfg.lang === 'tr' ? 'sel' : ''}" id="lgTr">Türkçe</button><button class="btn ${cfg.lang === 'en' ? 'sel' : ''}" id="lgEn">English</button></div>
    <h2 style="margin-top:14px">${tx('Kurallar', 'Rules')}</h2>
    <p>${tx('Her kuyuda 4 taşla başlanır. Sıra sendeyken kendi tarafındaki (alttaki) bir kuyunun bütün taşlarını alırsın; ilk taşı aynı kuyuya bırakıp kalanları saat yönünün tersine birer birer dağıtırsın. Kuyuda tek taş varsa yandaki kuyuya geçer. Rakibin hazinesine taş konmaz.', 'Each pit starts with 4 stones. On your turn, pick up all stones from one of your (bottom) pits, drop the first back in the same pit and sow the rest one by one counter-clockwise. A single stone moves to the next pit. Never sow into the opponent\'s store.')}</p>
    <p>${tx('Son taş kendi hazinene düşerse bir daha oynarsın.', 'If the last stone lands in your store, you play again.')}</p>
    <p>${tx('Son taş rakibin kuyusundaki taş sayısını <b>çift</b> yaparsa o kuyudaki bütün taşları alırsın.', 'If the last stone makes an opponent pit <b>even</b>, you capture all of its stones.')}</p>
    <p>${tx('Son taş kendi tarafındaki <b>boş</b> bir kuyuya düşerse, o taşla birlikte karşısındaki rakip kuyunun taşlarını alırsın.', 'If the last stone lands in an <b>empty</b> pit on your side, you capture it together with the stones in the opposite pit.')}</p>
    <p>${tx('Bir oyuncunun tarafındaki kuyular boşalınca oyun biter; tarafını ilk boşaltan, rakibin tarafında kalan taşları da alır. Hazinesinde en çok taş olan kazanır.', 'The game ends when one side is empty; the player who empties their side first also takes the stones left on the other side. Most stones in the store wins.')}</p>
    <button class="btn gold" id="sOk">${tx('Tamam', 'OK')}</button></div>`, {
    t_sound: () => { cfg.sound = !cfg.sound; store.set('cfg', cfg); settingsMenu(fromPause); },
    t_hints: () => { cfg.hints = !cfg.hints; store.set('cfg', cfg); settingsMenu(fromPause); },
    t_preview: () => { cfg.preview = !cfg.preview; store.set('cfg', cfg); settingsMenu(fromPause); },
    sp_0_7: () => { cfg.speed = 0.7; store.set('cfg', cfg); settingsMenu(fromPause); }, sp_1: () => { cfg.speed = 1; store.set('cfg', cfg); settingsMenu(fromPause); }, sp_1_8: () => { cfg.speed = 1.8; store.set('cfg', cfg); settingsMenu(fromPause); },
    lgTr: () => { cfg.lang = 'tr'; setLang('tr'); store.set('cfg', cfg); updHud(); settingsMenu(fromPause); },
    lgEn: () => { cfg.lang = 'en'; setLang('en'); store.set('cfg', cfg); updHud(); settingsMenu(fromPause); },
    sOk: () => { if (fromPause) { hideOv(); if (G) resumeFlow(); } else mainMenu(); }
  });
}
$('#bMenu').onclick = () => { ac(); pauseMenu(); };
$('#bUndo').onclick = () => undo();

/* ---------- Başlat ---------- */
window.addEventListener('resize', () => { layout(); draw(); });
onBack(() => { if ($('#ov').classList.contains('on')) { if (G && !G.s.over) { resumeFlow(); } } else pauseMenu(); });
onPause(() => save());
(async () => {
  await Promise.all(['walnut', 'olive'].map(loadTex));
  view = initial(); layout(); draw(); nativeSetup(true); mainMenu();
  window.__mg = { get G() { return G; }, legal, draw, pos: i => L.pos[i] };
})();
