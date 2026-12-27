// Kahvede Pişti — masa, kartlar, animasyon, el ve maç akışı, menüler
import { newRound, play, score, top, deck, J } from './rules.js';
import { chooseCard } from './ai.js';
import { tx, setLang, detectLang } from './i18n.js';
import { haptic, nativeSetup, onBack, onPause } from './platform.js';

const $ = s => document.querySelector(s);
const board = $('#board');
const store = {
  get(k, d) { try { const v = localStorage.getItem('pisti_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('pisti_' + k, JSON.stringify(v)); } catch (e) { /* yok */ } }
};
const cfg = Object.assign({ sound: true, lang: detectLang(), level: 'orta', target: 101, hints: true }, store.get('cfg', {}));
setLang(cfg.lang);
const stats = Object.assign({ games: 0, wins: 0, rounds: 0, pisti: 0, jpisti: 0, best: 0 }, store.get('stats', {}));

/* ---------- Ses ---------- */
let AC = null;
function ac() { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* yok */ } return AC; }
function noise(dur, freq, vol, when = 0, q = 1) { const a = ac(); if (!a || !cfg.sound) return; const n = a.createBufferSource(), len = Math.max(1, a.sampleRate * dur | 0), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2); n.buffer = buf; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; const g = a.createGain(); g.gain.value = vol; n.connect(f); f.connect(g); g.connect(a.destination); n.start(a.currentTime + when); }
const sCard = () => noise(0.07, 3200, 0.6, 0, 0.8);
const sTake = () => { for (let i = 0; i < 4; i++) noise(0.06, 2400 + i * 300, 0.35, i * 0.035, 0.7); };
function sPisti() { const a = ac(); if (!a || !cfg.sound) return; [660, 880, 1320].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, a.currentTime + i * 0.09); g.gain.exponentialRampToValueAtTime(0.18, a.currentTime + i * 0.09 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + i * 0.09 + 0.35); o.connect(g); g.connect(a.destination); o.start(a.currentTime + i * 0.09); o.stop(a.currentTime + i * 0.09 + 0.4); }); }

/* ---------- Kart yüzleri ---------- */
const SYM = { S: '♠', H: '♥', D: '♦', C: '♣' };
const RANK = r => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' })[r] || String(r);
const RANK_TR = r => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' })[r] || String(r);
const PIPS = {
  2: [[.5, 0], [.5, 1]], 3: [[.5, 0], [.5, .5], [.5, 1]], 4: [[0, 0], [1, 0], [0, 1], [1, 1]], 5: [[0, 0], [1, 0], [.5, .5], [0, 1], [1, 1]],
  6: [[0, 0], [1, 0], [0, .5], [1, .5], [0, 1], [1, 1]], 7: [[0, 0], [1, 0], [.5, .25], [0, .5], [1, .5], [0, 1], [1, 1]],
  8: [[0, 0], [1, 0], [.5, .25], [0, .5], [1, .5], [.5, .75], [0, 1], [1, 1]],
  9: [[0, 0], [1, 0], [0, 1 / 3], [1, 1 / 3], [.5, .5], [0, 2 / 3], [1, 2 / 3], [0, 1], [1, 1]],
  10: [[0, 0], [1, 0], [.5, 1 / 6], [0, 1 / 3], [1, 1 / 3], [0, 2 / 3], [1, 2 / 3], [.5, 5 / 6], [0, 1], [1, 1]]
};
function faceHTML(c) {
  const s = SYM[c.s], rk = RANK_TR(c.r);
  let mid;
  if (c.r === 1) mid = `<div class="mid" style="font-size:3.1em">${s}</div>`;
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
  for (const k of ['deckL', 'tblL', 'myL', 'opL']) { const l = document.createElement('div'); l.className = 'lbl'; l.id = k; board.appendChild(l); }
}

/* ---------- Yerleşim ---------- */
let VW, VH, CW, CH, SAFE_T = 0, SAFE_B = 0;
function measure() {
  VW = innerWidth; VH = innerHeight;
  const pr = document.getElementById('safeProbe'); if (pr) { const cs = getComputedStyle(pr); SAFE_B = parseFloat(cs.paddingBottom) || 0; SAFE_T = parseFloat(cs.paddingTop) || 0; }
  CW = Math.min(VW / 4.5, (VH - 120) / 6.4, 120); CH = CW * 1.45;
  for (const id in els) { const e = els[id]; e.style.width = CW + 'px'; e.style.height = CH + 'px'; e.style.fontSize = (CW * 0.2) + 'px'; }
}
const hash = s => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 9973; return h; };
function place(id, x, y, rot, up, z, scale = 1, delay = 0) {
  const e = els[id]; e.style.transitionDelay = delay + 'ms'; e.style.zIndex = z;
  e.style.transform = `translate(${x - CW / 2}px, ${y - CH / 2}px) rotate(${rot}deg) scale(${scale}) rotateY(${up ? 0 : 180}deg)`;
}
function lbl(id, x, y, text, cls = '') { const l = $('#' + id); l.style.left = x + 'px'; l.style.top = y + 'px'; l.textContent = text; l.className = 'lbl ' + cls; l.style.display = text === '' ? 'none' : ''; }

// Görünüm: {deck, table, hidden, hands, won, revealOpp}
let prevLoc = {};
function render(v, opts = {}) {
  const cy = VH * 0.47, cx = VW / 2;
  const loc = {};
  // deste
  const dx = 14 + CW * 0.55, dy = cy;
  v.deck.forEach((c, i) => { const k = Math.min(i, 12); place(c.id, dx - k * 0.25, dy - k * 0.5, -3, false, 10 + i); loc[c.id] = 'd'; });
  lbl('deckL', dx, dy + CH * 0.62, v.deck.length ? String(v.deck.length) : '');
  // masa
  v.table.forEach((c, i) => {
    const h = hash(c.id + i), off = Math.min(i, 8);
    const up = i >= v.hidden;
    place(c.id, cx + ((h % 13) - 6) * 0.9, cy + ((h % 7) - 3) * 0.8 - off * 0.6, (h % 17) - 8, up, 100 + i, 1, loc[c.id] ? 0 : 0); loc[c.id] = 't';
  });
  lbl('tblL', cx, cy - CH * 0.72, v.table.length > 1 ? tx(`${v.table.length} kart`, `${v.table.length} cards`) : '');
  // eller
  const handY = VH - CH * 0.55 - 18 - SAFE_B, gap = Math.min(CW * 1.08, (VW - 24 - CW) / 3);
  const myHand = v.hands[0], n0 = myHand.length;
  const canSet = new Set(cfg.hints && G && G.turn === 0 && !G.busy ? myHand.filter(c => v.table.length && (c.r === v.table[v.table.length - 1].r || c.r === J)).map(c => c.id) : []);
  myHand.forEach((c, i) => {
    const x = cx + (i - (n0 - 1) / 2) * gap, d = prevLoc[c.id] === 'd' ? i * 90 : 0;
    place(c.id, x, handY - (canSet.has(c.id) ? 8 : 0), (i - (n0 - 1) / 2) * 3, true, 300 + i, 1, d); loc[c.id] = 'h0';
    els[c.id].classList.toggle('can', canSet.has(c.id)); els[c.id].classList.add('play');
  });
  const opY = 62 + SAFE_T + CH * 0.3, opHand = v.hands[1], n1 = opHand.length;
  opHand.forEach((c, i) => {
    const x = cx + (i - (n1 - 1) / 2) * CW * 0.62, d = prevLoc[c.id] === 'd' ? 45 + i * 90 : 0;
    place(c.id, x, opY, (i - (n1 - 1) / 2) * -4 + 180, !!v.revealOpp, 200 + i, 0.78, d); loc[c.id] = 'h1';
  });
  // alınan kartlar
  const px = VW - 14 - CW * 0.42;
  [0, 1].forEach(p => {
    const y = p === 0 ? cy + CH * 0.95 : cy - CH * 0.95;
    v.won[p].forEach((c, i) => { const k = Math.min(i, 10); place(c.id, px - k * 0.2, y - k * 0.45, p ? 92 : 88, false, 50 + i, 0.72); loc[c.id] = 'w' + p; });
    const pc = (G && G.st ? G.st.pisti[p].length : 0);
    lbl(p ? 'opL' : 'myL', px, y + (p ? -1 : 1) * CH * 0.5, v.won[p].length ? `${v.won[p].length}${pc ? ' · ' + tx('pişti', 'pişti') + ' ×' + pc : ''}` : '', pc ? 'p' : '');
  });
  for (const id in els) { if (!loc[id]) { place(id, dx, dy, -3, false, 1); } if (loc[id] !== 'h0') els[id].classList.remove('can', 'play'); }
  prevLoc = loc;
}
const viewOf = st => ({ deck: st.deck, table: st.table, hidden: st.hidden, hands: st.hands, won: st.won });

/* ---------- Oyun ---------- */
let G = null; // { st, total:[a,b], target, level, round, busy, turn }
function newGame() {
  G = { total: [0, 0], target: cfg.target, level: cfg.level, round: 0, dealer: 1 };
  hideOv(); startRound();
}
function startRound() {
  G.round++; G.dealer = 1 - G.dealer;
  G.st = newRound(G.dealer); G.turn = G.st.turn; G.busy = true; G.roundEnd = false; G.aiPending = false;
  // dağıtım animasyonu: önce her şey destede
  prevLoc = {};
  render({ deck: deck().map(c => G.st.deck.concat(G.st.table, ...G.st.hands).find(x => x.id === c.id)).filter(Boolean), table: [], hidden: 0, hands: [[], []], won: [[], []] });
  updHud();
  setTimeout(() => { render(viewOf(G.st)); sCard(); }, 80);
  setTimeout(() => { G.busy = false; save(); nextTurn(); }, 900);
}
function updHud() {
  if (!G) return;
  $('#scMe').textContent = G.total[0]; $('#scOp').textContent = G.total[1];
  $('#scTarget').textContent = '/ ' + G.target;
  $('#lvl').textContent = { kolay: tx('Kolay', 'Easy'), orta: tx('Orta', 'Medium'), zor: tx('Zor', 'Hard') }[G.level];
}
function nextTurn() {
  if (!G || G.over) return;
  if (G.roundEnd) return;
  G.turn = G.st.turn;
  if (G.turn === 0) G.busy = false;
  render(viewOf(G.st));
  if (G.turn === 1 && !G.aiPending) {
    G.busy = true; G.aiPending = true; const st = G.st;
    setTimeout(() => { G.aiPending = false; if (!G || G.st !== st || st.turn !== 1 || !st.hands[1].length) return; if ($('#ov').classList.contains('on')) { G.busy = false; return; } doPlay(1, chooseCard(st, 1, G.level)); }, 700 + Math.random() * 300);
  }
}
function onCardTap(id) {
  ac();
  if (!G || G.busy || G.st.turn !== 0 || $('#ov').classList.contains('on')) return;
  if (!G.st.hands[0].some(c => c.id === id)) return;
  G.busy = true; haptic.tap(); doPlay(0, id);
}
function doPlay(p, id) {
  const st = G.st, c = st.hands[p].find(x => x.id === id);
  // 1) kartı masaya koy (görsel)
  const pre = { deck: st.deck.slice(), table: [...st.table, c], hidden: st.hidden, hands: st.hands.map(h => h.filter(x => x.id !== id)), won: st.won.map(w => w.slice()) };
  render(pre); sCard();
  const res = play(st, p, id);
  const after = () => {
    render(viewOf(st)); save();
    if (res.roundOver) { setTimeout(roundOver, 900, res); return; }
    G.busy = false; setTimeout(nextTurn, res.took ? 350 : 150);
  };
  if (res.took) {
    setTimeout(() => {
      sTake();
      if (res.pisti) { sPisti(); haptic.good(); flash(res.pisti === 20 ? tx('Vale Pişti!', 'Jack Pişti!') : tx('Pişti!', 'Pişti!'), `+${res.pisti}${p === 1 ? ' ' + tx('rakibe', 'to opponent') : ''}`); if (p === 0) { stats.pisti++; if (res.pisti === 20) stats.jpisti++; } }
      after();
    }, 520);
  } else setTimeout(after, 330);
}
let flashT;
function flash(t, sub = '') { const m = $('#msg'); m.innerHTML = t + (sub ? `<small>${sub}</small>` : ''); m.classList.add('on'); clearTimeout(flashT); flashT = setTimeout(() => m.classList.remove('on'), 1300); }

function roundOver(res) {
  G.roundEnd = true;
  const s = score(G.st);
  G.total[0] += s[0].total; G.total[1] += s[1].total; updHud();
  stats.rounds++; stats.best = Math.max(stats.best, s[0].total);
  const over = (G.total[0] >= G.target || G.total[1] >= G.target) && G.total[0] !== G.total[1];
  if (over) { G.over = true; stats.games++; if (G.total[0] > G.total[1]) { stats.wins++; haptic.good(); } }
  store.set('stats', stats); store.set('game', over ? null : G);
  const row = (k, a, b) => `<tr><td>${k}</td><td>${a}</td><td>${b}</td></tr>`;
  const left = res.leftover ? `<p class="sub">${res.leftover.p === 0 ? tx(`Masada kalan ${res.leftover.cards.length} kart son alan olarak sana geçti.`, `The last ${res.leftover.cards.length} table cards went to you as the last taker.`) : tx(`Masada kalan ${res.leftover.cards.length} kart son alan olarak rakibe geçti.`, `The last ${res.leftover.cards.length} table cards went to the opponent.`)}</p>` : '';
  const win = G.total[0] > G.total[1];
  showOv(`<div class="panel"><h2>${over ? (win ? tx('Oyunu kazandın! 🏆', 'You won the game! 🏆') : tx('Oyunu bilgisayar kazandı', 'The computer won')) : tx(`${G.round}. el bitti`, `Round ${G.round} over`)}</h2>${left}
    <table class="sc"><tr><th></th><th>${tx('Sen', 'You')}</th><th>${tx('Rakip', 'Opponent')}</th></tr>
    ${row(tx('Alınan kart', 'Cards taken'), s[0].cards, s[1].cards)}
    ${row(tx('En çok kart (+3)', 'Most cards (+3)'), s[0].most, s[1].most)}
    ${row(tx('As, vale, ♣2, ♦10', 'Aces, jacks, ♣2, ♦10'), s[0].pts, s[1].pts)}
    ${row(tx('Pişti', 'Pişti'), s[0].pisti + (s[0].npisti ? ` (${s[0].npisti})` : ''), s[1].pisti + (s[1].npisti ? ` (${s[1].npisti})` : ''))}
    ${row('<b>' + tx('Bu el', 'This round') + '</b>', '<b>' + s[0].total + '</b>', '<b>' + s[1].total + '</b>')}
    <tr class="t"><td>${tx('Toplam', 'Total')}</td><td>${G.total[0]}</td><td>${G.total[1]}</td></tr></table>
    <p class="sub">${tx(`Hedef: ${G.target} sayı`, `Target: ${G.target} points`)}</p>
    ${over ? `<button class="btn gold" id="oNew">${tx('Yeni oyun', 'New game')}</button>` : `<button class="btn gold" id="oNext">${tx('Sonraki el', 'Next round')}</button>`}
    <button class="btn" id="oMenu">${tx('Ana menü', 'Main menu')}</button></div>`,
  { oNext: () => { hideOv(); startRound(); }, oNew: newGame, oMenu: mainMenu });
}

/* ---------- Kayıt ---------- */
function save() { if (G && !G.over) store.set('game', { ...G, busy: false, aiPending: false }); }
function resume(g) {
  G = g; G.busy = false; G.aiPending = false; hideOv(); updHud(); prevLoc = {};
  if (G.roundEnd) { startRound(); return; }
  // AI'nin sırası yarıda kaldıysa devam
  render(viewOf(G.st)); setTimeout(nextTurn, 400);
}

/* ---------- Menüler ---------- */
function showOv(html, h = {}) { const o = $('#ov'); o.innerHTML = html; o.classList.add('on'); for (const [id, fn] of Object.entries(h)) { const e = o.querySelector('#' + id); if (e) e.onclick = () => { ac(); fn(); }; } }
function hideOv() { $('#ov').classList.remove('on'); }
const LV = () => ({ kolay: tx('Kolay', 'Easy'), orta: tx('Orta', 'Medium'), zor: tx('Zor', 'Hard') });
function mainMenu() {
  const saved = store.get('game', null);
  showOv(`<div class="menu-bg"></div><div class="panel"><h1>Kahvede Pişti</h1><div class="sub">${tx('Bilgisayara karşı klasik pişti', 'Classic Pişti against the computer')}</div>
    ${saved && saved.st ? `<button class="btn gold" id="mCont">${tx(`Devam et (${saved.total[0]} – ${saved.total[1]})`, `Continue (${saved.total[0]} – ${saved.total[1]})`)}</button>` : ''}
    <div class="cap">${tx('Rakip', 'Opponent')}</div><div class="row">${['kolay', 'orta', 'zor'].map(k => `<button class="btn ${cfg.level === k ? 'sel' : ''}" id="lv_${k}">${LV()[k]}</button>`).join('')}</div>
    <div class="cap">${tx('Oyun kaç sayıya', 'Play to')}</div><div class="row">${[51, 101, 151].map(n => `<button class="btn ${cfg.target === n ? 'sel' : ''}" id="tg_${n}">${n}</button>`).join('')}</div>
    <button class="btn ${saved && saved.st ? '' : 'gold'}" id="mNew" style="margin-top:12px">${tx('Yeni oyun', 'New game')}</button>
    <div class="row"><button class="btn" id="mStats">${tx('İstatistik', 'Statistics')}</button><button class="btn" id="mSet">${tx('Ayarlar ve kurallar', 'Settings & rules')}</button></div></div>`, {
    mCont: () => resume(saved), mNew: newGame, mStats: statsMenu, mSet: () => settingsMenu(false),
    ...Object.fromEntries(['kolay', 'orta', 'zor'].map(k => [`lv_${k}`, () => { cfg.level = k; store.set('cfg', cfg); mainMenu(); }])),
    ...Object.fromEntries([51, 101, 151].map(n => [`tg_${n}`, () => { cfg.target = n; store.set('cfg', cfg); mainMenu(); }]))
  });
}
function pauseMenu() {
  if (!G || G.over) return mainMenu();
  showOv(`<div class="panel"><h2>${tx('Oyun durdu', 'Paused')}</h2><p class="sub">${tx('Skor', 'Score')}: ${G.total[0]} – ${G.total[1]} · ${tx(`${G.round}. el`, `Round ${G.round}`)}</p>
    <button class="btn gold" id="pRes">${tx('Devam et', 'Resume')}</button><button class="btn" id="pSet">${tx('Ayarlar ve kurallar', 'Settings & rules')}</button><button class="btn" id="pQuit">${tx('Ana menü (oyun kaydedilir)', 'Main menu (game is saved)')}</button></div>`,
  { pRes: () => { hideOv(); nextTurn(); }, pSet: () => settingsMenu(true), pQuit: () => { save(); mainMenu(); } });
}
function statsMenu() {
  const pct = stats.games ? Math.round(stats.wins / stats.games * 100) + '%' : '—';
  showOv(`<div class="panel"><h2>${tx('İstatistik', 'Statistics')}</h2>
    <div class="stat"><span>${tx('Biten oyun', 'Games finished')}</span><b>${stats.games}</b></div>
    <div class="stat"><span>${tx('Kazanılan', 'Won')}</span><b>${stats.wins} (${pct})</b></div>
    <div class="stat"><span>${tx('Oynanan el', 'Rounds played')}</span><b>${stats.rounds}</b></div>
    <div class="stat"><span>${tx('Yaptığın pişti', 'Your pişti')}</span><b>${stats.pisti}</b></div>
    <div class="stat"><span>${tx('Vale pişti', 'Jack pişti')}</span><b>${stats.jpisti}</b></div>
    <div class="stat"><span>${tx('Bir elde en yüksek', 'Best round')}</span><b>${stats.best}</b></div>
    <button class="btn" id="sBack">${tx('Geri', 'Back')}</button></div>`, { sBack: mainMenu });
}
function settingsMenu(fromPause) {
  const tg = (k) => `<button class="btn ${cfg[k] ? 'sel' : ''}" id="t_${k}">${cfg[k] ? tx('Açık', 'On') : tx('Kapalı', 'Off')}</button>`;
  showOv(`<div class="panel"><h2>${tx('Ayarlar', 'Settings')}</h2>
    <div class="cap">${tx('Ses', 'Sound')}</div><div class="row">${tg('sound')}</div>
    <div class="cap">${tx('Alabileceğin kartları göster', 'Highlight cards that can take')}</div><div class="row">${tg('hints')}</div>
    <div class="cap">${tx('Dil', 'Language')}</div><div class="row"><button class="btn ${cfg.lang === 'tr' ? 'sel' : ''}" id="lgTr">Türkçe</button><button class="btn ${cfg.lang === 'en' ? 'sel' : ''}" id="lgEn">English</button></div>
    <h2 style="margin-top:14px">${tx('Kurallar', 'Rules')}</h2>
    <p>${tx('Masaya 4 kart açılır, yalnız en üstteki görünür. Her oyuncuya 4 kart dağıtılır; kartlar bitince deste bitene kadar 4\'er kart daha dağıtılır.', 'Four cards go on the table, only the top one face up. Each player gets 4 cards; when hands run out, 4 more are dealt until the deck is empty.')}</p>
    <p>${tx('Masadaki en üst kartla aynı değerde bir kart atarsan masadaki tüm kartları alırsın. Vale (J) her zaman masayı alır.', 'Play a card of the same rank as the top table card to take the whole pile. A jack (J) always takes the pile.')}</p>
    <p>${tx('Masada tek kart varken aynı değerle alırsan <b>pişti</b> olur: 10 sayı. Vale ile valeyi alırsan 20 sayı.', 'Taking a single card with the same rank is a <b>pişti</b>: 10 points. A jack on a jack is 20.')}</p>
    <p>${tx('El sonunda: her as ve vale 1, sinek 2\'li 2, karo 10\'lu 3 sayı; en çok kartı alan 3 sayı. Masada kalan kartlar son alana gider.', 'At the end of a round: each ace and jack 1, two of clubs 2, ten of diamonds 3, most cards 3. Leftover table cards go to the last taker.')}</p>
    <button class="btn gold" id="sOk">${tx('Tamam', 'OK')}</button></div>`, {
    t_sound: () => { cfg.sound = !cfg.sound; store.set('cfg', cfg); settingsMenu(fromPause); },
    t_hints: () => { cfg.hints = !cfg.hints; store.set('cfg', cfg); settingsMenu(fromPause); },
    lgTr: () => { cfg.lang = 'tr'; setLang('tr'); store.set('cfg', cfg); updHud(); settingsMenu(fromPause); },
    lgEn: () => { cfg.lang = 'en'; setLang('en'); store.set('cfg', cfg); updHud(); settingsMenu(fromPause); },
    sOk: () => { if (fromPause) { hideOv(); if (G) nextTurn(); } else mainMenu(); }
  });
}
$('#bMenu').onclick = () => { ac(); pauseMenu(); };

/* ---------- Başlat ---------- */
{ const d = document.createElement('div'); d.id = 'safeProbe'; d.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)'; document.body.appendChild(d); }
buildCards(); measure();
render({ deck: deck(), table: [], hidden: 0, hands: [[], []], won: [[], []] });
window.addEventListener('resize', () => { measure(); if (G && G.st) render(viewOf(G.st)); });
onBack(() => { if ($('#ov').classList.contains('on')) { if (G && !G.over && G.st && !G.roundEnd) { hideOv(); nextTurn(); } } else pauseMenu(); });
onPause(() => save());
nativeSetup(true);
mainMenu();
window.__ps = { get G() { return G; }, onCardTap, render, viewOf };
