// Tavla Kahvesi — oyun döngüsü, çizim, dokunma, yapay zekâ turu, maç ve menüler
import { W, B, initial, clone, sequences, apply, pips, winner } from './rules.js';
import { chooseMove } from './ai.js';
import { tx, setLang, detectLang } from './i18n.js';
import { haptic } from './platform.js';

const $ = s => document.querySelector(s);
const cv = $('#cv'), ctx = cv.getContext('2d');
let DPR = 1, VW = 0, VH = 0, L = null; // L = yerleşim

/* ---------- Ayarlar ve kayıt ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem('tavla_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('tavla_' + k, JSON.stringify(v)); } catch (e) { /* yok */ } }
};
const cfg = Object.assign({ sound: true, autoRoll: false, lang: detectLang(), level: 'orta', len: 3, hints: true }, store.get('cfg', {}));
setLang(cfg.lang);
const stats = Object.assign({ played: 0, won: 0, mars: 0, matches: 0, matchWon: 0, byLevel: { kolay: [0, 0], orta: [0, 0], zor: [0, 0] } }, store.get('stats', {}));

/* ---------- Dokular ---------- */
const tex = {};
function loadTex(name) { return new Promise(r => { const i = new Image(); i.onload = () => { tex[name] = i; r(); }; i.onerror = () => r(); i.src = `/tex/${name}.jpg`; }); }
const pat = {};
function pattern(name, scale) { const k = name + scale; if (pat[k]) return pat[k]; const i = tex[name]; if (!i) return null; const p = ctx.createPattern(i, 'repeat'); if (p && p.setTransform) p.setTransform(new DOMMatrix().scale(scale, scale)); pat[k] = p; return p; }

/* ---------- Ses ---------- */
let AC = null;
function ac() { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* yok */ } return AC; }
function noise(dur, freq, vol, when = 0) { const a = ac(); if (!a || !cfg.sound) return; const n = a.createBufferSource(), len = a.sampleRate * dur, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); n.buffer = buf; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2; const g = a.createGain(); g.gain.value = vol; n.connect(f); f.connect(g); g.connect(a.destination); n.start(a.currentTime + when); }
const sClick = () => { noise(0.06, 1800, 0.9); noise(0.05, 700, 0.5, 0.01); };
const sDice = () => { for (let i = 0; i < 6; i++) noise(0.05, 2500 + Math.random() * 1500, 0.5, i * 0.06 + Math.random() * 0.03); };
const sHit = () => { noise(0.09, 900, 1.1); noise(0.07, 2200, 0.6, 0.04); };

/* ---------- Oyun durumu ---------- */
let G = null; // { s, turn, dice:[a,b], left:[...], seqs, phase, mode, level, score:{w,b}, len, history, sel, anim }
function newMatch(mode, level, len) {
  G = { mode, level, len, score: { w: 0, b: 0 }, game: 0 };
  newGame();
}
function newGame() {
  Object.assign(G, { s: initial(), turn: 0, dice: null, left: [], seqs: [], phase: 'opening', sel: null, turnStart: null, used: [], anim: null, crawford: false });
  G.game++;
  store.set('game', G);
  hideOv(); updateHud(); draw();
  setTimeout(openingRoll, 450);
}
function openingRoll() {
  let a, b; do { a = 1 + (Math.random() * 6 | 0); b = 1 + (Math.random() * 6 | 0); } while (a === b);
  G.dice = [a, b]; G.opening = true; sDice(); haptic.tap();
  rollAnim(() => {
    G.turn = a > b ? W : B;
    toast(G.turn === W ? (G.mode === 'ai' ? tx(`Sen başlıyorsun (${a} > ${b})`, `You start (${a} > ${b})`) : tx(`Beyaz başlıyor (${a} > ${b})`, `White starts (${a} > ${b})`)) : (G.mode === 'ai' ? tx(`Bilgisayar başlıyor (${b} > ${a})`, `Computer starts (${b} > ${a})`) : tx(`Siyah başlıyor (${b} > ${a})`, `Black starts (${b} > ${a})`)), 1800);
    G.opening = false;
    setTimeout(() => beginTurn([a, b]), 900);
  });
}
const isHuman = side => G.mode === 'pvp' || side === W;

function beginTurn(dice) {
  G.dice = dice; G.left = dice[0] === dice[1] ? [dice[0], dice[0], dice[0], dice[0]] : [dice[0], dice[1]];
  G.seqs = sequences(G.s, G.turn, dice); G.used = []; G.turnStart = clone(G.s); G.sel = null;
  updateHud();
  if (!G.seqs.length || !G.seqs[0].moves.length) {
    toast(tx('Oynanacak hamle yok', 'No legal moves'), 1400); G.phase = 'wait';
    draw(); setTimeout(endTurn, 1500); return;
  }
  if (isHuman(G.turn)) { G.phase = 'move'; draw(); }
  else { G.phase = 'ai'; draw(); setTimeout(aiPlay, 650); }
}
function rollFor(side) {
  const d = [1 + (Math.random() * 6 | 0), 1 + (Math.random() * 6 | 0)];
  G.dice = d; G.phase = 'rolling'; sDice(); haptic.tap(); $('#bRoll').style.display = 'none';
  rollAnim(() => beginTurn(d));
}
function endTurn() {
  const w = winner(G.s);
  if (w) return gameOver(w);
  G.turn = -G.turn; G.dice = null; G.left = []; G.seqs = []; G.sel = null; G.used = [];
  store.set('game', G);
  if (isHuman(G.turn)) {
    G.phase = 'roll'; updateHud(); draw();
    if (cfg.autoRoll) setTimeout(() => { if (G.phase === 'roll') rollFor(G.turn); }, 450);
  } else { G.phase = 'roll'; updateHud(); draw(); setTimeout(() => rollFor(G.turn), 600); }
}

/* ---------- Oyuncu hamlesi ---------- */
function stepsFrom(from) {
  const out = new Map();
  for (const q of G.seqs) { const m = q.moves[0]; if (m && m.from === from) { const k = m.to; if (!out.has(k)) out.set(k, m); } }
  return [...out.values()];
}
function movable() { const set = new Set(); for (const q of G.seqs) if (q.moves[0]) set.add(q.moves[0].from); return set; }
function doStep(m, animate = true) {
  const prev = G.s;
  const after = () => {
    G.s = apply(prev, G.turn, m); G.used.push(m);
    if (m.hit) { sHit(); haptic.good(); } else sClick();
    G.seqs = G.seqs.filter(q => q.moves[0] && q.moves[0].from === m.from && q.moves[0].to === m.to && q.moves[0].die === m.die).map(q => ({ moves: q.moves.slice(1), end: q.end }));
    const i = G.left.indexOf(m.die); if (i >= 0) G.left.splice(i, 1);
    G.sel = null; updateHud(); draw();
    if (!G.seqs.length || !G.seqs[0].moves.length) { G.phase = 'done'; setTimeout(() => { if (G.phase === 'done') endTurn(); }, cfg.autoRoll ? 350 : 550); }
  };
  if (animate) animateMove(prev, G.turn, m, after); else after();
}
function undo() {
  if (!G || G.phase !== 'move' && G.phase !== 'done' || !G.used.length || !isHuman(G.turn)) return;
  G.s = clone(G.turnStart); const d = G.dice;
  G.left = d[0] === d[1] ? [d[0], d[0], d[0], d[0]] : [d[0], d[1]];
  G.seqs = sequences(G.s, G.turn, d); G.used = []; G.sel = null; G.phase = 'move'; updateHud(); draw();
}

/* ---------- Yapay zekâ ---------- */
function aiPlay() {
  const moves = chooseMove(G.s, G.turn, G.dice, G.level);
  const next = () => {
    if (!moves.length || G.phase !== 'ai') { setTimeout(endTurn, 350); return; }
    const m = moves.shift();
    animateMove(G.s, G.turn, m, () => { G.s = apply(G.s, G.turn, m); const i = G.left.indexOf(m.die); if (i >= 0) G.left.splice(i, 1); m.hit ? (sHit(), haptic.bad?.()) : sClick(); updateHud(); draw(); setTimeout(next, 260); });
  };
  next();
}

/* ---------- Oyun sonu ---------- */
function gameOver(w) {
  G.phase = 'over';
  const pts = w.mars ? 2 : 1, k = w.side === W ? 'w' : 'b';
  G.score[k] += pts;
  if (G.mode === 'ai') { stats.played++; stats.byLevel[G.level][0]++; if (w.side === W) { stats.won++; stats.byLevel[G.level][1]++; if (w.mars) stats.mars++; } }
  const matchOver = G.score[k] >= G.len;
  if (matchOver && G.mode === 'ai') { stats.matches++; if (w.side === W) stats.matchWon++; }
  store.set('stats', stats);
  store.set('game', matchOver ? null : G);
  if (w.side === W || G.mode === 'pvp') haptic.good();
  const who = G.mode === 'ai' ? (w.side === W ? tx('Kazandın!', 'You won!') : tx('Bilgisayar kazandı', 'Computer won')) : (w.side === W ? tx('Beyaz kazandı!', 'White wins!') : tx('Siyah kazandı!', 'Black wins!'));
  const sc = `${G.score.w} – ${G.score.b}`;
  setTimeout(() => showOv(`<div class="panel"><h2>${matchOver ? (G.mode === 'ai' ? (w.side === W ? tx('Maçı kazandın! 🏆', 'You won the match! 🏆') : tx('Maçı bilgisayar aldı', 'Computer won the match')) : who) : who}</h2>
    <p>${w.mars ? tx('<b>Mars!</b> Rakip hiç pul toplayamadı, 2 sayı.', '<b>Gammon!</b> The opponent bore off nothing: 2 points.') : tx('1 sayı.', '1 point.')}</p>
    <p class="sub">${tx('Skor', 'Score')}: <b>${sc}</b> · ${tx(`${G.len} sayılık maç`, `Match to ${G.len}`)}</p>
    ${matchOver ? `<button class="btn gold" id="oNew">${tx('Yeni maç', 'New match')}</button>` : `<button class="btn gold" id="oNext">${tx('Sonraki oyun', 'Next game')}</button>`}
    <button class="btn" id="oMenu">${tx('Ana menü', 'Main menu')}</button></div>`, {
    oNext: () => newGame(), oNew: () => newMatch(G.mode, G.level, G.len), oMenu: () => mainMenu()
  }), 700);
}

/* ---------- Yerleşim ---------- */
function layout() {
  DPR = Math.min(window.devicePixelRatio || 1, 2.5); VW = innerWidth; VH = innerHeight;
  cv.width = VW * DPR; cv.height = VH * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  for (const k in pat) delete pat[k];
  const top = 46, padB = 8, sideR = Math.max(110, VW * 0.14);
  const availW = VW - sideR - 18 - Math.max(0, 0), availH = VH - top - padB;
  let bh = availH, bw = bh * 1.38; if (bw > availW) { bw = availW; bh = bw / 1.38; }
  const x0 = 12 + (availW - bw) / 2, y0 = top + (availH - bh) / 2;
  const fr = bh * 0.045, inX0 = x0 + fr, inY0 = y0 + fr, inW = bw - fr * 2, inH = bh - fr * 2;
  const barW = inW * 0.075, halfW = (inW - barW) / 2, pw = halfW / 6;
  const triH = inH * 0.42, r = Math.min(pw * 0.46, triH / 5.2);
  const tray = { x: x0 + bw + 10, y: y0, w: Math.min(sideR - 20, pw * 1.35), h: bh };
  L = { x0, y0, bw, bh, fr, inX0, inY0, inW, inH, barW, halfW, pw, triH, r, tray, lx0: inX0, rx0: inX0 + halfW + barW, barX: inX0 + halfW };
  const rb = $('#bRoll'); rb.style.left = (tray.x - 4) + 'px'; rb.style.top = (y0 + bh / 2 - 24) + 'px'; rb.style.width = (tray.w + 8) + 'px'; rb.style.padding = '12px 4px';
}
function pointX(i) {
  if (i <= 5) return L.rx0 + L.halfW - (i + 0.5) * L.pw;
  if (i <= 11) return L.lx0 + L.halfW - (i - 6 + 0.5) * L.pw;
  if (i <= 17) return L.lx0 + (i - 12 + 0.5) * L.pw;
  return L.rx0 + (i - 18 + 0.5) * L.pw;
}
const isTop = i => i >= 12;
function checkerPos(i, n, total) {
  const x = pointX(i), r = L.r, maxVis = 5;
  const step = total > maxVis ? (L.triH - 2 * r) / (total - 1) : 2 * r * 0.98;
  const y = isTop(i) ? L.inY0 + r + 2 + n * step : L.inY0 + L.inH - r - 2 - n * step;
  return { x, y };
}
function barPos(side, n) { const cx = L.barX + L.barW / 2, r = L.r; const y = side === W ? L.inY0 + L.inH / 2 + r * 1.3 + n * r * 1.6 : L.inY0 + L.inH / 2 - r * 1.3 - n * r * 1.6; return { x: cx, y }; }
function offPos(side, n) { const t = L.tray, h = Math.max(5, L.r * 0.36); const y = side === W ? t.y + t.h - 14 - n * (h + 1.5) : t.y + 14 + n * (h + 1.5); return { x: t.x + t.w / 2, y, h }; }

/* ---------- Çizim ---------- */
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function drawBoard() {
  // masa
  ctx.fillStyle = '#1a110b'; ctx.fillRect(0, 0, VW, VH);
  if (tex.walnut) { ctx.globalAlpha = 0.35; const sz = Math.max(VW, VH); ctx.drawImage(tex.walnut, (VW - sz) / 2, (VH - sz) / 2, sz, sz); ctx.globalAlpha = 1; }
  const vg = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.3, VW / 2, VH / 2, VW * 0.75); vg.addColorStop(0, '#0000'); vg.addColorStop(1, '#000b'); ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
  // gölge + çerçeve
  ctx.save(); ctx.shadowColor = '#000c'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10; rrect(L.x0, L.y0, L.bw, L.bh, 10); ctx.fillStyle = '#3b2416'; ctx.fill(); ctx.restore();
  rrect(L.x0, L.y0, L.bw, L.bh, 10); ctx.fillStyle = pattern('walnut', L.bw / 1024) || '#4a2d1b'; ctx.fill();
  const fg = ctx.createLinearGradient(0, L.y0, 0, L.y0 + L.bh); fg.addColorStop(0, '#ffffff22'); fg.addColorStop(0.5, '#0000'); fg.addColorStop(1, '#0005'); ctx.fillStyle = fg; ctx.fill();
  // iç alan (iki yarı)
  for (const hx of [L.lx0, L.rx0]) {
    ctx.save(); ctx.fillStyle = '#d8c39a'; ctx.fillRect(hx, L.inY0, L.halfW, L.inH); if (tex.olive) { const sz = Math.max(L.halfW, L.inH); const sx = hx === L.lx0 ? 0 : 0.5; ctx.drawImage(tex.olive, sx * 1024 * 0.3, 0, 1024 * 0.7, 1024, hx, L.inY0 + (L.inH - sz) / 2 > L.inY0 ? L.inY0 : L.inY0, L.halfW, L.inH); }
    const ig = ctx.createLinearGradient(0, L.inY0, 0, L.inY0 + L.inH); ig.addColorStop(0, '#0004'); ig.addColorStop(0.06, '#0000'); ig.addColorStop(0.94, '#0000'); ig.addColorStop(1, '#0003'); ctx.fillStyle = ig; ctx.fillRect(hx, L.inY0, L.halfW, L.inH);
    ctx.strokeStyle = '#0007'; ctx.lineWidth = 2; ctx.strokeRect(hx + 1, L.inY0 + 1, L.halfW - 2, L.inH - 2); ctx.restore();
  }
  // bar
  ctx.fillStyle = pattern('walnut', L.bh / 1024) || '#3b2416'; ctx.fillRect(L.barX, L.inY0 - L.fr * 0.3, L.barW, L.inH + L.fr * 0.6);
  const bg = ctx.createLinearGradient(L.barX, 0, L.barX + L.barW, 0); bg.addColorStop(0, '#0007'); bg.addColorStop(0.5, '#ffffff14'); bg.addColorStop(1, '#0007'); ctx.fillStyle = bg; ctx.fillRect(L.barX, L.inY0 - L.fr * 0.3, L.barW, L.inH + L.fr * 0.6);
  // üçgenler
  for (let i = 0; i < 24; i++) {
    const x = pointX(i), top = isTop(i), y0 = top ? L.inY0 : L.inY0 + L.inH, y1 = top ? L.inY0 + L.triH : L.inY0 + L.inH - L.triH;
    ctx.beginPath(); ctx.moveTo(x - L.pw * 0.47, y0); ctx.lineTo(x + L.pw * 0.47, y0); ctx.lineTo(x, y1); ctx.closePath();
    ctx.fillStyle = (i % 2 === 0) ? (pattern('mahogany', L.inH / 1024) || '#7a1f1a') : (pattern('walnut', L.inH / 900) || '#2b1a10'); ctx.fill();
    const tg = ctx.createLinearGradient(0, y0, 0, y1); tg.addColorStop(0, '#ffffff10'); tg.addColorStop(1, '#00000040'); ctx.fillStyle = tg; ctx.fill();
    ctx.strokeStyle = '#e8d3a855'; ctx.lineWidth = 1; ctx.stroke();
  }
  // toplama kutusu
  const t = L.tray;
  rrect(t.x, t.y, t.w, t.h, 8); ctx.fillStyle = pattern('walnut', L.bh / 1024) || '#3b2416'; ctx.fill(); ctx.fillStyle = '#0006'; ctx.fill();
  rrect(t.x + 5, t.y + 5, t.w - 10, t.h / 2 - 8, 6); ctx.fillStyle = '#0006'; ctx.fill();
  rrect(t.x + 5, t.y + t.h / 2 + 3, t.w - 10, t.h / 2 - 8, 6); ctx.fill();
}
function drawChecker(x, y, side, r, alpha = 1, glow = false) {
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.shadowColor = '#000a'; ctx.shadowBlur = r * 0.35; ctx.shadowOffsetY = r * 0.18;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.05);
  if (side === W) { g.addColorStop(0, '#fffdf7'); g.addColorStop(0.6, '#efe4cc'); g.addColorStop(1, '#bfae8c'); }
  else { g.addColorStop(0, '#7a5544'); g.addColorStop(0.55, '#3a2219'); g.addColorStop(1, '#140a06'); }
  ctx.fillStyle = g; ctx.fill(); ctx.restore();
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.arc(x, y, r * 0.68, 0, Math.PI * 2); ctx.strokeStyle = side === W ? '#a8977466' : '#00000088'; ctx.lineWidth = r * 0.09; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.64, Math.PI * 1.1, Math.PI * 1.75); ctx.strokeStyle = side === W ? '#ffffffaa' : '#ffffff22'; ctx.lineWidth = r * 0.06; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r - 0.5, 0, Math.PI * 2); ctx.strokeStyle = side === W ? '#8f7d5a' : '#000'; ctx.lineWidth = 1; ctx.stroke();
  if (glow) { ctx.beginPath(); ctx.arc(x, y, r + 3, 0, Math.PI * 2); ctx.strokeStyle = '#ffd479'; ctx.lineWidth = 3; ctx.shadowColor = '#ffd479'; ctx.shadowBlur = 12; ctx.stroke(); }
  ctx.restore();
}
function drawPieces(s, hide) {
  const r = L.r, mv = G && G.phase === 'move' && cfg.hints ? movable() : new Set();
  for (let i = 0; i < 24; i++) {
    const v = s.pts[i]; if (!v) continue; const side = v > 0 ? W : B; let n = Math.abs(v);
    if (hide && hide.from === i) n--;
    for (let k = 0; k < n; k++) { const p = checkerPos(i, k, n); drawChecker(p.x, p.y, side, r, 1, G && G.sel === i && k === n - 1); }
    if (n > 5) { const p = checkerPos(i, n - 1, n); ctx.fillStyle = side === W ? '#3a2219' : '#f3e7cf'; ctx.font = `800 ${r * 0.8}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n, p.x, p.y + 1); }
    if (mv.has(i) && G.sel !== i && n > 0) { const p = checkerPos(i, n - 1, n); ctx.beginPath(); ctx.arc(p.x, p.y, r + 2, 0, Math.PI * 2); ctx.strokeStyle = '#ffd47999'; ctx.lineWidth = 2; ctx.stroke(); }
  }
  for (const side of [W, B]) {
    let n = s.bar[side === W ? 'w' : 'b']; if (hide && hide.from === 'bar' && hide.side === side) n--;
    for (let k = 0; k < n; k++) { const p = barPos(side, Math.min(k, 3)); drawChecker(p.x, p.y, side, r * 0.95, 1, G && G.sel === 'bar' && side === G.turn); }
    if (n > 1) { const p = barPos(side, Math.min(n - 1, 3)); ctx.fillStyle = side === W ? '#3a2219' : '#f3e7cf'; ctx.font = `800 ${r * 0.75}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n, p.x, p.y + 1); }
    if (mv.has('bar') && side === G.turn && n > 0 && G.sel !== 'bar') { const p = barPos(side, Math.min(n - 1, 3)); ctx.beginPath(); ctx.arc(p.x, p.y, r + 2, 0, Math.PI * 2); ctx.strokeStyle = '#ffd479aa'; ctx.lineWidth = 2; ctx.stroke(); }
    const off = s.off[side === W ? 'w' : 'b'];
    for (let k = 0; k < off; k++) { const p = offPos(side, k); rrect(p.x - L.tray.w * 0.36, p.y - p.h / 2, L.tray.w * 0.72, p.h, p.h / 2); const g = ctx.createLinearGradient(0, p.y - p.h / 2, 0, p.y + p.h / 2); if (side === W) { g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#bfae8c'); } else { g.addColorStop(0, '#6b4a3a'); g.addColorStop(1, '#140a06'); } ctx.fillStyle = g; ctx.fill(); }
    if (off) { const p = offPos(side, off - 1); ctx.fillStyle = '#f5ead8'; ctx.font = `700 12px system-ui`; ctx.textAlign = 'center'; ctx.fillText(off, p.x, side === W ? p.y - 12 : p.y + 16); }
  }
}
function drawTargets() {
  if (!G || G.sel == null || G.phase !== 'move') return;
  for (const m of stepsFrom(G.sel)) {
    if (m.to === 'off') { const t = L.tray, y = G.turn === W ? t.y + t.h * 0.75 : t.y + t.h * 0.25; rrect(t.x + 6, y - t.h * 0.22, t.w - 12, t.h * 0.44, 8); ctx.fillStyle = '#7ee08755'; ctx.fill(); ctx.strokeStyle = '#7ee087'; ctx.lineWidth = 2; ctx.stroke(); continue; }
    const v = G.s.pts[m.to], own = G.turn === W ? Math.max(0, v) : Math.max(0, -v);
    const p = checkerPos(m.to, own, own + 1);
    ctx.beginPath(); ctx.arc(p.x, p.y, L.r * 0.9, 0, Math.PI * 2); ctx.fillStyle = m.hit ? '#ff7a6a66' : '#7ee08755'; ctx.fill(); ctx.strokeStyle = m.hit ? '#ff7a6a' : '#7ee087'; ctx.lineWidth = 2; ctx.stroke();
  }
}
let rollT = 0, rollVals = null;
function drawDice() {
  if (!G || !G.dice) return;
  const s = Math.min(L.pw * 0.78, L.inH * 0.11), cy = L.inY0 + L.inH / 2;
  const right = G.opening ? null : (G.turn === W);
  const baseX = right === null ? L.barX + L.barW / 2 : right ? L.rx0 + L.halfW / 2 : L.lx0 + L.halfW / 2;
  const vals = rollT > 0 ? rollVals : G.dice;
  const usedCount = G.dice[0] === G.dice[1] ? 4 - G.left.length : null;
  [0, 1].forEach(k => {
    let used = false;
    if (G.phase !== 'rolling' && !G.opening && G.dice) { if (usedCount !== null) used = usedCount >= (k + 1) * 2; else used = !G.left.includes(G.dice[k]) || (k === 1 && G.dice[0] === G.dice[1]); }
    const off = right === null ? (k ? s * 0.9 : -s * 0.9) * 1.25 : (k ? 1 : -1) * s * 0.75;
    const jitter = rollT > 0 ? (Math.random() - 0.5) * 8 : 0;
    drawDie(baseX + off + jitter, cy + jitter, s, vals[k], used, rollT > 0 ? (Math.random() - 0.5) * 0.8 : (k ? 0.12 : -0.08), G.opening ? (k ? B : W) : null);
  });
  if (G.dice[0] === G.dice[1] && !G.opening && rollT <= 0 && G.left.length) { ctx.fillStyle = '#ffd479'; ctx.font = '800 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText(tx(`çift · ${G.left.length} hamle`, `double · ${G.left.length} left`), baseX, cy + s * 0.95); }
}
function drawDie(x, y, s, v, used, rot, owner) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = used ? 0.35 : 1;
  ctx.shadowColor = '#000b'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
  rrect(-s / 2, -s / 2, s, s, s * 0.18);
  const g = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
  if (owner === B) { g.addColorStop(0, '#5a3a2b'); g.addColorStop(1, '#1d110b'); } else { g.addColorStop(0, '#fffdf6'); g.addColorStop(1, '#d9ccb0'); }
  ctx.fillStyle = g; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#0003'; ctx.lineWidth = 1; ctx.stroke();
  const P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }[v] || [];
  for (const [a, b] of P) { ctx.beginPath(); ctx.arc(a * s * 0.26, b * s * 0.26, s * 0.085, 0, Math.PI * 2); ctx.fillStyle = owner === B ? '#f2e6cc' : (v === 1 ? '#9b1c1c' : '#1a120d'); ctx.fill(); }
  ctx.restore();
}
let animObj = null;
function draw() {
  if (!L) return;
  drawBoard();
  if (!G) return;
  drawPieces(G.s, animObj ? { from: animObj.m.from, side: animObj.side } : null);
  drawTargets(); drawDice();
  if (animObj) drawChecker(animObj.x, animObj.y, animObj.side, L.r * 1.06);
}
function animateMove(s, side, m, done) {
  const from = m.from === 'bar' ? barPos(side, Math.max(0, s.bar[side === W ? 'w' : 'b'] - 1)) : (() => { const n = Math.abs(s.pts[m.from]); return checkerPos(m.from, n - 1, n); })();
  let to;
  if (m.to === 'off') { const k = side === W ? 'w' : 'b'; to = offPos(side, s.off[k]); }
  else { const v = s.pts[m.to], own = side === W ? Math.max(0, v) : Math.max(0, -v); to = checkerPos(m.to, own, own + 1); }
  const t0 = performance.now(), dur = 230 + Math.min(220, Math.hypot(to.x - from.x, to.y - from.y) * 0.35);
  animObj = { m, side, x: from.x, y: from.y };
  const step = now => {
    const k = Math.min(1, (now - t0) / dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    animObj.x = from.x + (to.x - from.x) * e; animObj.y = from.y + (to.y - from.y) * e - Math.sin(Math.PI * e) * L.r * 1.2;
    draw();
    if (k < 1) requestAnimationFrame(step); else { animObj = null; done(); }
  };
  requestAnimationFrame(step);
}
function rollAnim(done) {
  rollT = 1; const t0 = performance.now();
  const step = now => { rollVals = [1 + (Math.random() * 6 | 0), 1 + (Math.random() * 6 | 0)]; draw(); if (now - t0 < 520) requestAnimationFrame(step); else { rollT = 0; draw(); done(); } };
  requestAnimationFrame(step);
}

/* ---------- Dokunma ---------- */
function hitTest(x, y) {
  const t = L.tray; if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) return 'off';
  if (x >= L.barX && x <= L.barX + L.barW && y >= L.inY0 && y <= L.inY0 + L.inH) return 'bar';
  for (let i = 0; i < 24; i++) { const px = pointX(i); if (Math.abs(x - px) <= L.pw / 2) { const top = y < L.inY0 + L.inH / 2; if (top === isTop(i) && y >= L.inY0 && y <= L.inY0 + L.inH) return i; } }
  return null;
}
cv.addEventListener('pointerdown', e => {
  ac();
  if (!G || animObj) return;
  if (G.phase === 'roll' && isHuman(G.turn)) { const x = e.clientX; if (x < L.tray.x) { rollFor(G.turn); return; } }
  if (G.phase !== 'move' || !isHuman(G.turn)) return;
  const h = hitTest(e.clientX, e.clientY); if (h === null) { G.sel = null; draw(); return; }
  // hedefe dokunuş
  if (G.sel !== null) {
    const st = stepsFrom(G.sel).find(m => m.to === h);
    if (st) { doStep(st); return; }
    if (h === G.sel) { const sts = stepsFrom(G.sel); if (sts.length === 1) { doStep(sts[0]); return; } G.sel = null; draw(); return; }
  }
  const mv = movable();
  if (mv.has('bar') && h !== 'bar') { toast(tx('Önce kırılan pulunu oyuna sok', 'Enter your checker from the bar first'), 1400); G.sel = 'bar'; draw(); return; }
  if (mv.has(h)) { G.sel = h; haptic.tap(); draw(); return; }
  // bir hedef noktaya doğrudan dokunulduysa ve tek bir yoldan gidilebiliyorsa
  const direct = [];
  for (const q of G.seqs) { const m = q.moves[0]; if (m && m.to === h && !direct.some(d => d.from === m.from && d.die === m.die)) direct.push(m); }
  if (direct.length === 1) { doStep(direct[0]); return; }
  G.sel = null; draw();
});

/* ---------- Arayüz ---------- */
let toastT;
function toast(t, ms = 1600) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), ms); }
function updateHud() {
  if (!G) return;
  const lvl = { kolay: tx('Kolay', 'Easy'), orta: tx('Orta', 'Medium'), zor: tx('Zor', 'Hard') }[G.level];
  const nb = G.mode === 'ai' ? tx(`Bilgisayar · ${lvl}`, `Computer · ${lvl}`) : tx('Siyah', 'Black');
  const nw = G.mode === 'ai' ? tx('Sen', 'You') : tx('Beyaz', 'White');
  $('#pTop').innerHTML = `<span class="dot b"></span><b>${nb}</b><small>${pips(G.s, B)} ${tx('adım', 'pips')}</small>`;
  $('#pBot').innerHTML = `<small>${pips(G.s, W)} ${tx('adım', 'pips')}</small><b>${nw}</b><span class="dot w"></span>`;
  $('#pTop').classList.toggle('on', G.turn === B); $('#pBot').classList.toggle('on', G.turn === W);
  $('#score').textContent = `${G.score.w} – ${G.score.b}` + (G.len > 1 ? ` / ${G.len}` : '');
  $('#bUndo').disabled = !(G.used && G.used.length && isHuman(G.turn) && (G.phase === 'move' || G.phase === 'done'));
  const rb = $('#bRoll');
  const showRoll = G.phase === 'roll' && isHuman(G.turn) && !cfg.autoRoll;
  rb.style.display = showRoll ? 'block' : 'none';
  rb.textContent = G.mode === 'pvp' ? (G.turn === W ? tx('Beyaz: Zar At', 'White: Roll') : tx('Siyah: Zar At', 'Black: Roll')) : tx('Zar At', 'Roll');
}
$('#bRoll').onclick = () => { ac(); if (G && G.phase === 'roll') rollFor(G.turn); };
$('#bUndo').onclick = () => undo();
$('#bMenu').onclick = () => pauseMenu();

function showOv(html, handlers = {}) { const o = $('#ov'); o.innerHTML = html; o.classList.add('on'); for (const [id, fn] of Object.entries(handlers)) { const el = o.querySelector('#' + id); if (el) el.onclick = () => { ac(); fn(); }; } }
function hideOv() { $('#ov').classList.remove('on'); }

function mainMenu() {
  const saved = store.get('game', null);
  const lv = cfg.level, len = cfg.len;
  showOv(`<div class="menu-bg"></div><div class="panel"><h1>Tavla Kahvesi</h1><div class="sub">${tx('Klasik Türk tavlası · Bilgisayara karşı ya da arkadaşınla', 'Classic backgammon · vs computer or a friend')}</div>
    ${saved ? `<button class="btn gold" id="mCont">${tx('Kaldığın yerden devam et', 'Continue game')}</button>` : ''}
    <div class="lbl">${tx('Zorluk', 'Difficulty')}</div>
    <div class="row">${['kolay', 'orta', 'zor'].map(k => `<button class="btn ${lv === k ? 'sel' : ''}" id="lv_${k}">${{ kolay: tx('Kolay', 'Easy'), orta: tx('Orta', 'Medium'), zor: tx('Zor', 'Hard') }[k]}</button>`).join('')}</div>
    <div class="lbl">${tx('Maç uzunluğu', 'Match length')}</div>
    <div class="row">${[1, 3, 5, 7].map(n => `<button class="btn ${len === n ? 'sel' : ''}" id="ln_${n}">${n}</button>`).join('')}</div>
    <div class="grid2" style="margin-top:8px"><button class="btn ${saved ? '' : 'gold'}" id="mAi">${tx('Bilgisayara karşı', 'Vs computer')}</button><button class="btn" id="mPvp">${tx('İki kişilik', 'Two players')}</button></div>
    <div class="grid2"><button class="btn" id="mStats">${tx('İstatistikler', 'Statistics')}</button><button class="btn" id="mSet">${tx('Ayarlar ve kurallar', 'Settings & rules')}</button></div></div>`, {
    mCont: () => { Object.assign(G = {}, saved); hideOv(); resumeGame(); },
    mAi: () => newMatch('ai', cfg.level, cfg.len), mPvp: () => newMatch('pvp', 'orta', cfg.len),
    mStats: statsMenu, mSet: settingsMenu,
    ...Object.fromEntries(['kolay', 'orta', 'zor'].map(k => [`lv_${k}`, () => { cfg.level = k; store.set('cfg', cfg); mainMenu(); }])),
    ...Object.fromEntries([1, 3, 5, 7].map(n => [`ln_${n}`, () => { cfg.len = n; store.set('cfg', cfg); mainMenu(); }]))
  });
}
function resumeGame() {
  G.anim = null; G.sel = null;
  updateHud(); draw();
  if (['move', 'done', 'ai', 'rolling', 'wait'].includes(G.phase) && G.dice) {
    if (G.phase === 'done') return endTurn();
    G.s = clone(G.turnStart || G.s); beginTurn(G.dice);
  } else if (G.phase === 'opening') openingRoll();
  else { G.phase = 'roll'; updateHud(); if (!isHuman(G.turn)) setTimeout(() => rollFor(G.turn), 500); else if (cfg.autoRoll) setTimeout(() => rollFor(G.turn), 400); }
}
function pauseMenu() {
  if (!G) return mainMenu();
  showOv(`<div class="panel"><h2>${tx('Oyun durdu', 'Paused')}</h2><p class="sub">${tx('Skor', 'Score')}: ${G.score.w} – ${G.score.b}</p>
    <button class="btn gold" id="pRes">${tx('Devam et', 'Resume')}</button><button class="btn" id="pSet">${tx('Ayarlar ve kurallar', 'Settings & rules')}</button><button class="btn" id="pQuit">${tx('Ana menü (oyun kaydedilir)', 'Main menu (game is saved)')}</button></div>`,
    { pRes: hideOv, pSet: () => settingsMenu(true), pQuit: () => { store.set('game', G.phase === 'over' ? null : G); mainMenu(); } });
}
function statsMenu() {
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
  const L2 = stats.byLevel;
  showOv(`<div class="panel"><h2>${tx('İstatistikler', 'Statistics')}</h2>
    <div class="stat"><span>${tx('Oynanan oyun', 'Games played')}</span><b>${stats.played}</b></div>
    <div class="stat"><span>${tx('Kazanılan', 'Won')}</span><b>${stats.won} (${pct(stats.won, stats.played)})</b></div>
    <div class="stat"><span>${tx('Mars yaptığın', 'Gammons won')}</span><b>${stats.mars}</b></div>
    <div class="stat"><span>${tx('Kazanılan maç', 'Matches won')}</span><b>${stats.matchWon} / ${stats.matches}</b></div>
    ${['kolay', 'orta', 'zor'].map(k => `<div class="stat"><span>${{ kolay: tx('Kolay', 'Easy'), orta: tx('Orta', 'Medium'), zor: tx('Zor', 'Hard') }[k]}</span><b>${L2[k][1]} / ${L2[k][0]} (${pct(L2[k][1], L2[k][0])})</b></div>`).join('')}
    <button class="btn" id="sBack">${tx('Geri', 'Back')}</button></div>`, { sBack: mainMenu });
}
function settingsMenu(fromPause) {
  const tg = (k, on) => `<button class="btn ${on ? 'sel' : ''}" id="t_${k}">${on ? tx('Açık', 'On') : tx('Kapalı', 'Off')}</button>`;
  showOv(`<div class="panel"><h2>${tx('Ayarlar', 'Settings')}</h2>
    <div class="lbl">${tx('Ses', 'Sound')}</div><div class="row">${tg('sound', cfg.sound)}</div>
    <div class="lbl">${tx('Zarı otomatik at', 'Auto-roll dice')}</div><div class="row">${tg('autoRoll', cfg.autoRoll)}</div>
    <div class="lbl">${tx('Oynanabilir pulları göster', 'Highlight movable checkers')}</div><div class="row">${tg('hints', cfg.hints)}</div>
    <div class="lbl">${tx('Dil', 'Language')}</div><div class="row"><button class="btn ${cfg.lang === 'tr' ? 'sel' : ''}" id="lgTr">Türkçe</button><button class="btn ${cfg.lang === 'en' ? 'sel' : ''}" id="lgEn">English</button></div>
    <h2 style="margin-top:14px">${tx('Kısa kurallar', 'Quick rules')}</h2>
    <p>${tx('Her oyuncunun 15 pulu var. Zarları atıp pullarını kendi evine (sen: sağ alt) taşırsın. Tüm pullar evdeyken toplamaya başlarsın; önce 15 pulunu toplayan kazanır.', 'Each player has 15 checkers. Roll and move them home (you: bottom right). Once all are home, bear them off; first to bear off all 15 wins.')}</p>
    <p>${tx('Tek duran pul (açık pul) vurulursa bara gider ve önce o oyuna sokulmalıdır. İki ve daha fazla pul olan kapıya girilemez.', 'A single checker can be hit and sent to the bar; it must re-enter first. You cannot land on a point holding two or more opposing checkers.')}</p>
    <p>${tx('Çift zar atarsan dört hamle yaparsın. Zarlardan biri oynanabiliyorsa oynamak zorundasın; yalnız biri oynanabiliyorsa büyük olan oynanır.', 'Doubles give four moves. You must use both dice if possible; if only one can be used, the larger must be played.')}</p>
    <p>${tx('Rakip hiç pul toplayamadan oyunu bitirirsen <b>mars</b> olur ve 2 sayı alırsın.', 'Win before the opponent bears off any checker for a <b>gammon</b>: 2 points.')}</p>
    <button class="btn gold" id="sOk">${tx('Tamam', 'OK')}</button></div>`, {
    t_sound: () => { cfg.sound = !cfg.sound; store.set('cfg', cfg); settingsMenu(fromPause); },
    t_autoRoll: () => { cfg.autoRoll = !cfg.autoRoll; store.set('cfg', cfg); settingsMenu(fromPause); },
    t_hints: () => { cfg.hints = !cfg.hints; store.set('cfg', cfg); settingsMenu(fromPause); },
    lgTr: () => { cfg.lang = 'tr'; setLang('tr'); store.set('cfg', cfg); updateHud(); settingsMenu(fromPause); },
    lgEn: () => { cfg.lang = 'en'; setLang('en'); store.set('cfg', cfg); updateHud(); settingsMenu(fromPause); },
    sOk: () => { if (fromPause) { hideOv(); updateHud(); draw(); } else mainMenu(); }
  });
}

/* ---------- Başlat ---------- */
window.addEventListener('resize', () => { layout(); draw(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G && G.phase !== 'over') store.set('game', G); });
(async () => {
  await Promise.all(['walnut', 'olive', 'mahogany'].map(loadTex));
  layout(); draw(); mainMenu();
  window.__tv = { get G() { return G; }, newMatch, rollFor, doStep, stepsFrom, movable, sequences, layout, draw };
})();
