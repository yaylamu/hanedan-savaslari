// Kahvede Batak — masa, kartlar, ihale, koz, el akışı, menüler
import { newRound, placeBid, chooseTrump, play, legal, winnerOf, roundScore, deck, MIN_BID } from './rules.js';
import { decideBid, bestTrump, chooseCard } from './ai.js';
import { tx, setLang, detectLang } from './i18n.js';
import { haptic, nativeSetup, onBack, onPause } from './platform.js';

const $ = s => document.querySelector(s);
const board = $('#board');
const store = {
  get(k, d) { try { const v = localStorage.getItem('batak_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('batak_' + k, JSON.stringify(v)); } catch (e) { /* yok */ } }
};
const cfg = Object.assign({ sound: true, lang: detectLang(), level: 'orta', target: 51, hints: true }, store.get('cfg', {}));
setLang(cfg.lang);
const stats = Object.assign({ games: 0, wins: 0, rounds: 0, bids: 0, bidsMade: 0, best: 0 }, store.get('stats', {}));
const NAMES = () => [tx('Sen', 'You'), 'Zeynep', 'Murat', 'Ayşe'];
const SYM = { S: '♠', H: '♥', D: '♦', C: '♣' };
const SUIT_NAME = () => ({ S: tx('Maça', 'Spades'), H: tx('Kupa', 'Hearts'), D: tx('Karo', 'Diamonds'), C: tx('Sinek', 'Clubs') });

/* ---------- Ses ---------- */
let AC = null;
function ac() { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* yok */ } return AC; }
function noise(dur, freq, vol, when = 0, q = 1) { const a = ac(); if (!a || !cfg.sound) return; const n = a.createBufferSource(), len = Math.max(1, a.sampleRate * dur | 0), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2); n.buffer = buf; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; const g = a.createGain(); g.gain.value = vol; n.connect(f); f.connect(g); g.connect(a.destination); n.start(a.currentTime + when); }
const sCard = () => noise(0.07, 3200, 0.6, 0, 0.8);
const sTake = () => { for (let i = 0; i < 4; i++) noise(0.06, 2400 + i * 300, 0.3, i * 0.035, 0.7); };

/* ---------- Kart yüzleri ---------- */
const RANK = r => ({ 14: 'A', 11: 'J', 12: 'Q', 13: 'K' })[r] || String(r);
const PIPS = {
  2: [[.5, 0], [.5, 1]], 3: [[.5, 0], [.5, .5], [.5, 1]], 4: [[0, 0], [1, 0], [0, 1], [1, 1]], 5: [[0, 0], [1, 0], [.5, .5], [0, 1], [1, 1]],
  6: [[0, 0], [1, 0], [0, .5], [1, .5], [0, 1], [1, 1]], 7: [[0, 0], [1, 0], [.5, .25], [0, .5], [1, .5], [0, 1], [1, 1]],
  8: [[0, 0], [1, 0], [.5, .25], [0, .5], [1, .5], [.5, .75], [0, 1], [1, 1]],
  9: [[0, 0], [1, 0], [0, 1 / 3], [1, 1 / 3], [.5, .5], [0, 2 / 3], [1, 2 / 3], [0, 1], [1, 1]],
  10: [[0, 0], [1, 0], [.5, 1 / 6], [0, 1 / 3], [1, 1 / 3], [0, 2 / 3], [1, 2 / 3], [.5, 5 / 6], [0, 1], [1, 1]]
};
function faceHTML(c) {
  const s = SYM[c.s], rk = RANK(c.r);
  let mid;
  if (c.r === 14) mid = `<div class="mid" style="font-size:3.1em">${s}</div>`;
  else if (c.r >= 11) mid = `<div class="court"><b>${rk}</b><i>${s}</i></div>`;
  else mid = `<div class="mid" style="inset:19% 31% 19% 31%;display:block">${PIPS[c.r].map(([x, y]) => `<span style="position:absolute;left:${x * 100}%;top:${y * 100}%;transform:translate(-50%,-50%)${y > .5 ? ' rotate(180deg)' : ''};font-size:.48em;line-height:1">${s}</span>`).join('')}</div>`;
  return `<div class="f"><div class="c1"><b>${rk}</b><i>${s}</i></div>${mid}<div class="c2"><b>${rk}</b><i>${s}</i></div></div><div class="b"></div>`;
}
const els = {};
function buildCards() {
  board.innerHTML = '';
  for (const c of deck()) {
    const e = document.createElement('div'); e.className = 'card' + (c.s === 'H' || c.s === 'D' ? ' red' : ''); e.innerHTML = faceHTML(c); e.dataset.id = c.id;
    e.addEventListener('click', () => onCardTap(c.id));
    board.appendChild(e); els[c.id] = e;
  }
  for (let p = 0; p < 4; p++) { const b = document.createElement('div'); b.className = 'badge'; b.id = 'bd' + p; board.appendChild(b); }
}

/* ---------- Yerleşim ---------- */
let VW, VH, CW, CH, SAFE_B = 0, SAFE_T = 0;
function measure() {
  VW = innerWidth; VH = innerHeight;
  const pr = document.getElementById('safeProbe'); if (pr) { const cs = getComputedStyle(pr); SAFE_B = parseFloat(cs.paddingBottom) || 0; SAFE_T = parseFloat(cs.paddingTop) || 0; }
  CW = Math.min(VW / 6.2, (VH - 140) / 7.6, 96); CH = CW * 1.45;
  for (const id in els) { const e = els[id]; e.style.width = CW + 'px'; e.style.height = CH + 'px'; e.style.fontSize = (CW * 0.2) + 'px'; }
}
function place(id, x, y, rot, up, z, scale = 1, delay = 0) {
  const e = els[id]; e.style.transitionDelay = delay + 'ms'; e.style.zIndex = z;
  e.style.transform = `translate(${x - CW / 2}px, ${y - CH / 2}px) rotate(${rot}deg) scale(${scale}) rotateY(${up ? 0 : 180}deg)`;
}
// oyuncu konumları: 0 alt (sen), 1 sağ, 2 üst, 3 sol (saat yönünün tersine)
function seat(p) {
  const cy = VH * 0.45;
  return [{ x: VW / 2, y: VH - CH * 0.62 - 12 - SAFE_B }, { x: VW - CW * 0.32, y: cy }, { x: VW / 2, y: 58 + SAFE_T + CH * 0.18 }, { x: CW * 0.32, y: cy }][p];
}
function trickPos(p) { const cx = VW / 2, cy = VH * 0.45, d = CW * 0.62; return [{ x: cx, y: cy + d * 0.9, r: -3 }, { x: cx + d, y: cy, r: 84 }, { x: cx, y: cy - d * 0.9, r: 2 }, { x: cx - d, y: cy, r: -86 }][p]; }
let prevLoc = {};
function render(opts = {}) {
  if (!G || !G.st) { for (const id in els) place(id, VW / 2, VH * 0.45, 0, false, 1); return; }
  const st = G.st, loc = {}, me = st.hands[0];
  const canSet = new Set(st.phase === 'play' && st.turn === 0 && !G.busy ? legal(st, 0).map(c => c.id) : []);
  const n = me.length, step = n > 1 ? Math.min(CW * 0.7, (VW - 16 - CW) / (n - 1)) : 0, s0 = seat(0);
  me.forEach((c, i) => {
    const x = VW / 2 + (i - (n - 1) / 2) * step, lift = canSet.has(c.id) && cfg.hints ? 10 : 0;
    place(c.id, x, s0.y - lift + Math.abs(i - (n - 1) / 2) * 1.2, (i - (n - 1) / 2) * 1.6, true, 300 + i, 1, prevLoc[c.id] === 'deal' ? i * 35 : 0);
    const e = els[c.id]; e.classList.add('play'); e.classList.toggle('dim', st.phase === 'play' && st.turn === 0 && !canSet.has(c.id) && cfg.hints); loc[c.id] = 'h0';
  });
  for (const p of [1, 2, 3]) {
    const h = st.hands[p], sp = seat(p), k = h.length, vert = p !== 2, gap = vert ? Math.min(CH * 0.16, (VH * 0.42) / Math.max(1, k)) : Math.min(CW * 0.22, (VW * 0.5) / Math.max(1, k));
    h.forEach((c, i) => {
      const o = (i - (k - 1) / 2) * gap;
      place(c.id, vert ? sp.x : sp.x + o, vert ? sp.y + o : sp.y, vert ? 90 : 180, false, 200 + i, 0.62, prevLoc[c.id] === 'deal' ? i * 35 : 0); loc[c.id] = 'h' + p;
    });
  }
  st.trick.forEach((t, i) => { const tp = trickPos(t.p); place(t.c.id, tp.x, tp.y, tp.r, true, 500 + i); loc[t.c.id] = 't'; });
  if (opts.sweep) opts.sweep.cards.forEach((c, i) => { const sp = seat(opts.sweep.to); place(c.id, sp.x, sp.y, 0, false, 480 + i, 0.4); loc[c.id] = 's'; });
  for (const id in els) { if (!loc[id]) { place(id, VW / 2, VH * 0.45, 0, false, 1, 0.4); els[id].style.opacity = st.phase === 'bid' || prevLoc[id] === 'deal' ? '' : '0'; } else els[id].style.opacity = ''; if (loc[id] !== 'h0') els[id].classList.remove('play', 'dim'); }
  prevLoc = loc;
  badges();
}
function badges() {
  const st = G.st;
  for (let p = 0; p < 4; p++) {
    const b = $('#bd' + p), sp = seat(p); let x = sp.x, y = sp.y;
    if (p === 0) y = sp.y - CH * 0.78; else if (p === 2) y = sp.y + CH * 0.5; else { x = p === 1 ? VW - CW * 0.62 - 26 : CW * 0.62 + 26; y = sp.y - VH * 0.25; }
    if (p === 1) x = Math.min(x, VW - 44); if (p === 3) x = Math.max(x, 44);
    b.style.left = x + 'px'; b.style.top = y + 'px';
    const bid = st.bids[p], isBidder = st.bidder === p && st.phase !== 'bid';
    const line2 = st.phase === 'bid' ? (bid === null ? '' : bid === 0 ? tx('Pas', 'Pass') : tx(`İhale ${bid}`, `Bid ${bid}`)) : `${tx('Aldı', 'Tricks')} ${st.tricks[p]}${isBidder ? ' / ' + st.bid : ''}`;
    b.innerHTML = `${NAMES()[p]} · ${G.total[p]}${line2 ? `<small>${isBidder ? '★ ' : ''}${line2}</small>` : ''}${G.say && G.say.p === p ? `<span class="say">${G.say.t}</span>` : ''}`;
    b.classList.toggle('turn', (st.phase === 'play' && st.turn === p) || (st.phase === 'bid' && st.bidTurn === p));
  }
  const sc = $('#sc');
  if (st.trump) sc.innerHTML = `<span class="k ${st.trump === 'H' || st.trump === 'D' ? 'red' : ''}">${tx('Koz', 'Trump')} <b>${SYM[st.trump]}</b></span><span class="k">${tx('İhale', 'Bid')} ${NAMES()[st.bidder]} ${st.bid}</span>`;
  else sc.innerHTML = `<span class="k">${tx(`${G.round}. el · ihale`, `Round ${G.round} · bidding`)}</span>`;
  $('#lvl').textContent = `${G.target}`;
}

/* ---------- Oyun akışı ---------- */
let G = null;
function newGame() {
  G = { total: [0, 0, 0, 0], target: cfg.target, level: cfg.level, round: 0, dealer: 3, busy: false };
  hideOv(); startRound();
}
function startRound() {
  G.round++; G.dealer = (G.dealer + 1) % 4; G.st = newRound(G.dealer); G.busy = true; G.say = null; G.over = false;
  prevLoc = {}; for (const id in els) prevLoc[id] = 'deal';
  render(); sCard(); save();
  setTimeout(() => { G.busy = false; bidStep(); }, 700);
}
function say(p, t, ms = 1300) { G.say = { p, t }; badges(); clearTimeout(G.sayT); G.sayT = setTimeout(() => { if (G) { G.say = null; badges(); } }, ms); }
function bidStep() {
  const st = G.st;
  if (st.phase !== 'bid') return afterBid();
  const p = st.bidTurn;
  if (p === 0) return showBidBar();
  G.busy = true; badges();
  setTimeout(() => { if (!G || G.st !== st) return; const b = decideBid(st, p, G.level); const r = placeBid(st, p, b); say(p, b ? String(b) : tx('Pas', 'Pass')); G.busy = false; save(); setTimeout(bidStep, r === 'next' ? 450 : 650); }, 650);
}
function showBidBar() {
  const st = G.st, bar = $('#bidbar'), next = Math.max(MIN_BID, st.bid + 1);
  const opts = []; for (let v = next; v <= 13; v++) opts.push(v);
  bar.innerHTML = `<div class="t">${st.bid ? tx(`En yüksek ihale: ${NAMES()[st.bidder]} ${st.bid}. Kaç alırsın?`, `Highest bid: ${NAMES()[st.bidder]} ${st.bid}. How many will you take?`) : tx('İhale sende: kaç el alırsın?', 'Your bid: how many tricks will you take?')}</div>
    <div class="g">${opts.slice(0, 9).map(v => `<button class="btn ${v === next ? 'gold' : ''}" data-b="${v}">${v}</button>`).join('')}<button class="btn" data-b="0">${tx('Pas', 'Pass')}</button></div>`;
  bar.style.bottom = (CH * 1.28 + 14 + SAFE_B) + 'px';
  bar.classList.add('on');
  bar.querySelectorAll('button').forEach(b => b.onclick = () => { ac(); haptic.tap(); bar.classList.remove('on'); const v = +b.dataset.b; const r = placeBid(st, 0, v); say(0, v ? String(v) : tx('Pas', 'Pass')); save(); setTimeout(bidStep, r === 'next' ? 300 : 500); });
}
function afterBid() {
  const st = G.st;
  if (st.bidder === 0) {
    const sug = bestTrump(st.hands[0]).s;
    showOv(`<div class="panel"><h2>${st.bid === 4 && st.bids.every(b => b === 0) ? tx('Herkes pas dedi, ihale dağıtan olarak sana 4\'ten kaldı', 'Everyone passed; as dealer you take it at 4') : tx(`İhale sende: ${st.bid}`, `You won the bid: ${st.bid}`)}</h2><p class="sub">${tx('Kozu seç:', 'Choose trump:')}</p>
      <div class="row">${['S', 'H', 'D', 'C'].map(s => `<button class="btn ${s === sug ? 'sel' : ''}" id="tr_${s}" style="font-size:22px;${s === 'H' || s === 'D' ? 'color:#ff8b8b' : ''}">${SYM[s]}<br><small style="font-size:12px">${SUIT_NAME()[s]} (${st.hands[0].filter(c => c.s === s).length})</small></button>`).join('')}</div></div>`,
    Object.fromEntries(['S', 'H', 'D', 'C'].map(s => [`tr_${s}`, () => { hideOv(); chooseTrump(st, s); flash(tx(`Koz ${SYM[s]}`, `Trump ${SYM[s]}`)); save(); render(); setTimeout(nextTurn, 600); }])));
  } else {
    const s = bestTrump(st.hands[st.bidder]).s; chooseTrump(st, s);
    flash(`${NAMES()[st.bidder]}: ${st.bid}`, tx(`Koz ${SYM[s]} ${SUIT_NAME()[s]}`, `Trump ${SYM[s]} ${SUIT_NAME()[s]}`));
    save(); render(); setTimeout(nextTurn, 1300);
  }
}
function nextTurn() {
  if (!G || G.over) return;
  const st = G.st; if (st.phase !== 'play') return;
  render();
  if (st.turn === 0) { G.busy = false; render(); return; }
  if (G.aiPending) return;
  G.busy = true; G.aiPending = true; const s0 = st;
  setTimeout(() => { G.aiPending = false; if (!G || G.st !== s0 || s0.turn === 0 || s0.phase !== 'play') return; if ($('#ov').classList.contains('on')) { G.busy = false; return; } doPlay(s0.turn, chooseCard(s0, s0.turn, G.level)); }, 380 + Math.random() * 200);
}
function onCardTap(id) {
  ac();
  if (!G || G.busy || !G.st || G.st.phase !== 'play' || G.st.turn !== 0 || $('#ov').classList.contains('on')) return;
  if (!G.st.hands[0].some(c => c.id === id)) return;
  const L = legal(G.st, 0);
  if (!L.some(c => c.id === id)) { haptic.tap(); toast(whyIllegal(id)); return; }
  G.busy = true; haptic.tap(); doPlay(0, id);
}
function whyIllegal(id) {
  const st = G.st, c = st.hands[0].find(x => x.id === id);
  if (!st.trick.length) return tx('Koz henüz açılmadı; önce başka renkten oynamalısın', 'Trump is not broken yet; lead another suit');
  const led = st.trick[0].c.s;
  if (st.hands[0].some(x => x.s === led)) return c.s === led ? tx('Masadakinden büyük kart atmak zorundasın', 'You must play a higher card if you can') : tx(`Yerdeki renge (${SYM[led]}) uymak zorundasın`, `You must follow suit (${SYM[led]})`);
  return tx('Elinde o renk yok: koz atmak zorundasın (mümkünse daha büyük koz)', 'You are void: you must trump (higher if possible)');
}
function doPlay(p, id) {
  const st = G.st, res = play(st, p, id); sCard(); render(); save();
  if (!res.trickDone) { G.busy = p !== 0 ? false : true; setTimeout(nextTurn, 140); return; }
  // levha bitti: masada göster, sonra kazanana süpür
  const cards = st.lastTrick.map(t => t.c);
  const shown = { ...st, trick: st.lastTrick };
  G.busy = true; const real = G.st; G.st = shown; render(); G.st = real;
  setTimeout(() => {
    sTake(); if (res.winner === 0) haptic.good();
    render({ sweep: { to: res.winner, cards } });
    setTimeout(() => { if (res.roundOver) return roundOver(); nextTurn(); }, 380);
  }, 720);
}
function flash(t, sub = '') { const m = $('#msg'); m.innerHTML = t + (sub ? `<small>${sub}</small>` : ''); m.classList.add('on'); clearTimeout(flash.t); flash.t = setTimeout(() => m.classList.remove('on'), 1400); }
function toast(t) { flash('', t); }
function roundOver() {
  const st = G.st, sc = roundScore(st);
  sc.forEach((v, p) => G.total[p] += v);
  stats.rounds++; if (st.bidder === 0) { stats.bids++; if (st.tricks[0] >= st.bid) stats.bidsMade++; } stats.best = Math.max(stats.best, sc[0]);
  const max = Math.max(...G.total), leaders = G.total.filter(v => v === max).length;
  const over = max >= G.target && leaders === 1;
  if (over) { G.over = true; stats.games++; if (G.total[0] === max) { stats.wins++; haptic.good(); } }
  store.set('stats', stats); store.set('game', over ? null : G);
  const made = st.tricks[st.bidder] >= st.bid;
  const rows = [0, 1, 2, 3].map(p => `<tr><td>${p === st.bidder ? '★ ' : ''}${NAMES()[p]}</td><td>${p === st.bidder ? st.bid : '–'}</td><td>${st.tricks[p]}</td><td>${sc[p] > 0 ? '+' : ''}${sc[p]}</td><td><b>${G.total[p]}</b></td></tr>`).join('');
  const winnerName = NAMES()[G.total.indexOf(max)];
  showOv(`<div class="panel"><h2>${over ? (G.total[0] === max ? tx('Oyunu kazandın! 🏆', 'You won the game! 🏆') : tx(`Oyunu ${winnerName} kazandı`, `${winnerName} won the game`)) : tx(`${G.round}. el bitti`, `Round ${G.round} over`)}</h2>
    <p class="sub">${made ? tx(`${NAMES()[st.bidder]} ihaleyi tuttu (${st.tricks[st.bidder]}/${st.bid}).`, `${NAMES()[st.bidder]} made the bid (${st.tricks[st.bidder]}/${st.bid}).`) : tx(`${NAMES()[st.bidder]} battı: ${st.bid} istedi, ${st.tricks[st.bidder]} aldı (−${st.bid}).`, `${NAMES()[st.bidder]} went down: bid ${st.bid}, took ${st.tricks[st.bidder]} (−${st.bid}).`)}</p>
    <table class="sc"><tr><th></th><th>${tx('İhale', 'Bid')}</th><th>${tx('Aldı', 'Took')}</th><th>${tx('El', 'Round')}</th><th>${tx('Toplam', 'Total')}</th></tr>${rows}</table>
    <p class="sub">${tx(`Hedef: ${G.target} puan`, `Target: ${G.target} points`)}</p>
    ${over ? `<button class="btn gold" id="oNew">${tx('Yeni oyun', 'New game')}</button>` : `<button class="btn gold" id="oNext">${tx('Sonraki el', 'Next round')}</button>`}
    <button class="btn" id="oMenu">${tx('Ana menü', 'Main menu')}</button></div>`,
  { oNext: () => { hideOv(); startRound(); }, oNew: newGame, oMenu: mainMenu });
}

/* ---------- Kayıt ---------- */
function save() { if (G && !G.over) store.set('game', { total: G.total, target: G.target, level: G.level, round: G.round, dealer: G.dealer, st: G.st }); }
function resume(g) {
  G = { ...g, busy: false, aiPending: false, over: false }; hideOv(); prevLoc = {};
  if (!G.st || G.st.phase === 'done') { startRound(); return; }
  render();
  if (G.st.phase === 'bid') bidStep(); else if (G.st.phase === 'trump') afterBid(); else setTimeout(nextTurn, 300);
}

/* ---------- Menüler ---------- */
function showOv(html, h = {}) { const o = $('#ov'); o.innerHTML = html; o.classList.add('on'); for (const [id, fn] of Object.entries(h)) { const e = o.querySelector('#' + id); if (e) e.onclick = () => { ac(); fn(); }; } }
function hideOv() { $('#ov').classList.remove('on'); }
function resumeFlow() { hideOv(); if (!G || !G.st || G.over) return; G.busy = false; render(); if (G.st.phase === 'bid') { if (G.st.bidTurn === 0) showBidBar(); else bidStep(); } else if (G.st.phase === 'play') nextTurn(); }
const LV = () => ({ kolay: tx('Kolay', 'Easy'), orta: tx('Orta', 'Medium'), zor: tx('Zor', 'Hard') });
function mainMenu() {
  $('#bidbar').classList.remove('on');
  const saved = store.get('game', null);
  showOv(`<div class="menu-bg"></div><div class="panel"><h1>Kahvede Batak</h1><div class="sub">${tx('İhaleli, kozlu klasik batak · 3 bilgisayar oyuncusuna karşı', 'Classic bidding batak · against 3 computer players')}</div>
    ${saved && saved.st ? `<button class="btn gold" id="mCont">${tx(`Devam et (${saved.round}. el)`, `Continue (round ${saved.round})`)}</button>` : ''}
    <div class="cap">${tx('Rakipler', 'Opponents')}</div><div class="row">${['kolay', 'orta', 'zor'].map(k => `<button class="btn ${cfg.level === k ? 'sel' : ''}" id="lv_${k}">${LV()[k]}</button>`).join('')}</div>
    <div class="cap">${tx('Oyun kaç puana', 'Play to')}</div><div class="row">${[31, 51, 71].map(n => `<button class="btn ${cfg.target === n ? 'sel' : ''}" id="tg_${n}">${n}</button>`).join('')}</div>
    <button class="btn ${saved && saved.st ? '' : 'gold'}" id="mNew" style="margin-top:12px">${tx('Yeni oyun', 'New game')}</button>
    <div class="row"><button class="btn" id="mStats">${tx('İstatistik', 'Statistics')}</button><button class="btn" id="mSet">${tx('Ayarlar ve kurallar', 'Settings & rules')}</button></div></div>`, {
    mCont: () => resume(saved), mNew: newGame, mStats: statsMenu, mSet: () => settingsMenu(false),
    ...Object.fromEntries(['kolay', 'orta', 'zor'].map(k => [`lv_${k}`, () => { cfg.level = k; store.set('cfg', cfg); mainMenu(); }])),
    ...Object.fromEntries([31, 51, 71].map(n => [`tg_${n}`, () => { cfg.target = n; store.set('cfg', cfg); mainMenu(); }]))
  });
}
function pauseMenu() {
  if (!G || G.over) return mainMenu();
  $('#bidbar').classList.remove('on');
  showOv(`<div class="panel"><h2>${tx('Oyun durdu', 'Paused')}</h2><p class="sub">${NAMES().map((n, p) => `${n}: ${G.total[p]}`).join(' · ')}</p>
    <button class="btn gold" id="pRes">${tx('Devam et', 'Resume')}</button><button class="btn" id="pSet">${tx('Ayarlar ve kurallar', 'Settings & rules')}</button><button class="btn" id="pQuit">${tx('Ana menü (oyun kaydedilir)', 'Main menu (game is saved)')}</button></div>`,
  { pRes: resumeFlow, pSet: () => settingsMenu(true), pQuit: () => { save(); mainMenu(); } });
}
function statsMenu() {
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
  showOv(`<div class="panel"><h2>${tx('İstatistik', 'Statistics')}</h2>
    <div class="stat"><span>${tx('Biten oyun', 'Games finished')}</span><b>${stats.games}</b></div>
    <div class="stat"><span>${tx('Kazanılan', 'Won')}</span><b>${stats.wins} (${pct(stats.wins, stats.games)})</b></div>
    <div class="stat"><span>${tx('Oynanan el', 'Rounds played')}</span><b>${stats.rounds}</b></div>
    <div class="stat"><span>${tx('Aldığın ihale', 'Bids won')}</span><b>${stats.bids}</b></div>
    <div class="stat"><span>${tx('Tuttuğun ihale', 'Bids made')}</span><b>${stats.bidsMade} (${pct(stats.bidsMade, stats.bids)})</b></div>
    <div class="stat"><span>${tx('Bir elde en yüksek', 'Best round')}</span><b>${stats.best}</b></div>
    <button class="btn" id="sBack">${tx('Geri', 'Back')}</button></div>`, { sBack: mainMenu });
}
function settingsMenu(fromPause) {
  const tg = k => `<button class="btn ${cfg[k] ? 'sel' : ''}" id="t_${k}">${cfg[k] ? tx('Açık', 'On') : tx('Kapalı', 'Off')}</button>`;
  showOv(`<div class="panel"><h2>${tx('Ayarlar', 'Settings')}</h2>
    <div class="cap">${tx('Ses', 'Sound')}</div><div class="row">${tg('sound')}</div>
    <div class="cap">${tx('Oynanabilir kartları öne çıkar', 'Highlight playable cards')}</div><div class="row">${tg('hints')}</div>
    <div class="cap">${tx('Dil', 'Language')}</div><div class="row"><button class="btn ${cfg.lang === 'tr' ? 'sel' : ''}" id="lgTr">Türkçe</button><button class="btn ${cfg.lang === 'en' ? 'sel' : ''}" id="lgEn">English</button></div>
    <h2 style="margin-top:14px">${tx('Kurallar', 'Rules')}</h2>
    <p>${tx('Dört kişiyle oynanır, herkese 13 kart dağıtılır. İhalede her oyuncu en az 5 olmak üzere kaç el alacağını söyler ya da pas der. En yüksek ihaleyi veren kozu seçer ve ilk kartı atar. Herkes pas derse ihale dağıtana 4\'ten kalır.', 'Four players, 13 cards each. In the auction each player bids how many tricks they will take (minimum 5) or passes. The highest bidder chooses trump and leads. If everyone passes, the dealer takes it at 4.')}</p>
    <p>${tx('Yerdeki renge uymak zorunludur ve elinde varsa masadakinden büyük kart atmalısın. O renk yoksa koz atmak zorundasın; masada koz varsa mümkünse daha büyüğünü atarsın. Koz yoksa istediğin kartı atarsın.', 'You must follow suit and play higher if you can. If void, you must trump, overtrumping if possible. With no trump, discard anything.')}</p>
    <p>${tx('Koz, biri koz atana kadar ilk kart olarak oynanamaz (elinde yalnız koz kalmadıysa).', 'Trump cannot be led until it has been played (unless you hold only trumps).')}</p>
    <p>${tx('Her alınan el 1 puandır. İhaleyi alan, söylediği kadar alamazsa ihale kadar puan kaybeder. Hedef puana ilk ulaşan kazanır.', 'Each trick is worth 1 point. A bidder who fails loses the bid amount. First to reach the target wins.')}</p>
    <button class="btn gold" id="sOk">${tx('Tamam', 'OK')}</button></div>`, {
    t_sound: () => { cfg.sound = !cfg.sound; store.set('cfg', cfg); settingsMenu(fromPause); },
    t_hints: () => { cfg.hints = !cfg.hints; store.set('cfg', cfg); settingsMenu(fromPause); },
    lgTr: () => { cfg.lang = 'tr'; setLang('tr'); store.set('cfg', cfg); settingsMenu(fromPause); },
    lgEn: () => { cfg.lang = 'en'; setLang('en'); store.set('cfg', cfg); settingsMenu(fromPause); },
    sOk: () => { if (fromPause) resumeFlow(); else mainMenu(); }
  });
}
$('#bMenu').onclick = () => { ac(); pauseMenu(); };

/* ---------- Başlat ---------- */
{ const d = document.createElement('div'); d.id = 'safeProbe'; d.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)'; document.body.appendChild(d); }
buildCards(); measure(); render();
window.addEventListener('resize', () => { measure(); render(); });
onBack(() => { if ($('#ov').classList.contains('on')) { if (G && G.st && !G.over && G.st.phase !== 'done') resumeFlow(); } else pauseMenu(); });
onPause(() => save());
nativeSetup(true);
mainMenu();
window.__bt = { get G() { return G; }, legal, onCardTap };
