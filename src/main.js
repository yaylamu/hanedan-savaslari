// Sudoku Bahçesi — sudoku çöz, bahçende çiçek yetiştir
import './style.css';
import './sudoku.css';
import { CONFIG } from './config.js';
import { tx, setLang, detectLang, getLang } from './i18n.js';
import { loadSave, writeSave, haptic, nativeSetup, onBack, onPause, iap } from './platform.js';
import { sfx, setMusic, unlockAudio, audio } from './audio.js';

const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const DIFFS = ['easy', 'medium', 'hard', 'expert'];
const DNAME = { easy: ['Kolay', 'Easy'], medium: ['Orta', 'Medium'], hard: ['Zor', 'Hard'], expert: ['Uzman', 'Expert'] };
const dname = d => tx(...DNAME[d]);
const REWARD = { easy: 10, medium: 20, hard: 30, expert: 50 };
const FLOWERS_TR = ['Lale', 'Gül', 'Ayçiçeği', 'Lavanta', 'Papatya', 'Kadife', 'Sümbül', 'Şakayık', 'Nergis', 'Gelincik', 'Menekşe', 'Zambak'];
const FLOWERS_EN = ['Tulip', 'Rose', 'Sunflower', 'Lavender', 'Daisy', 'Marigold', 'Hyacinth', 'Peony', 'Daffodil', 'Poppy', 'Violet', 'Lily'];
const fname = k => (getLang() === 'tr' ? FLOWERS_TR : FLOWERS_EN)[k];
const COST = { hint: 25, cont: 40 };
const fresh = () => ({ coins: 50, next: { easy: 0, medium: 0, hard: 0, expert: 0 }, solved: { easy: 0, medium: 0, hard: 0, expert: 0 }, best: {}, garden: [], daily: { last: '', streak: 0 }, freeHints: 3, hintDay: '', cur: null, lastGift: 0, sound: true, music: true, haptic: true, lang: null, tut: 0 });
let S = fresh(), PZ = null;
const save = () => writeSave(S);
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const dayNum = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
const fmt = t => { t = Math.floor(t); const m = Math.floor(t / 60), s = t % 60; return (m >= 60 ? Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };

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
function refreshHints() { if (S.hintDay !== today()) { S.hintDay = today(); S.freeHints = 3; save(); } }

/* ---------------- Ana ekran ---------------- */
function dailyInfo() {
  const d = DIFFS[[0, 0, 1, 1, 2, 2, 3][new Date().getDay()]];
  return { diff: d, idx: dayNum() % PZ[d].length, done: S.daily.last === today() };
}
function showHome() {
  stopTimer(); G = null; hideTip();
  const app = $('#app'); app.innerHTML = '';
  const di = dailyInfo();
  const h = el('div', 'home sdk');
  h.innerHTML = `
    <div class="topbar"><div class="wallet" id="hWallet"><span class="coin"></span><b>0</b><i>+</i></div><button class="hbtn" id="hSet">⚙</button></div>
    <div class="htitle"><img src="/spr/hero.webp" alt=""><div class="title">${tx('SUDOKU<br><span>BAHÇESİ</span>', 'SUDOKU<br><span>GARDEN</span>')}</div></div>
    <button class="daily ${di.done ? 'done' : ''}" id="hDaily"><div><b>${tx('Günün bulmacası', 'Daily puzzle')}</b><small>${dname(di.diff)} · 🔥 ${S.daily.streak} ${tx('gün', 'days')}</small></div><span>${di.done ? '✓' : '▶'}</span></button>
    ${S.cur ? `<button class="btn big play" id="hCont">${tx('Devam et', 'Continue')} · ${S.cur.daily ? tx('Günlük', 'Daily') : dname(S.cur.diff)} · ${fmt(S.cur.time)}</button>` : ''}
    <div class="diffs">${DIFFS.map(d => `<button class="dbtn d-${d}" data-d="${d}"><b>${dname(d)}</b><small>✓ ${S.solved[d]}${S.best[d] ? ' · ⏱ ' + fmt(S.best[d]) : ''}</small></button>`).join('')}</div>
    <div class="row3">
      <button class="sq" id="hGarden"><span class="sqi gd"><img src="/spr/f2.webp" alt=""></span>${tx('Bahçem', 'Garden')}</button>
      <button class="sq" id="hShop"><span class="sqi shop"></span>${tx('Dükkân', 'Shop')}</button>
      <button class="sq ${giftReady() ? 'ready' : ''}" id="hGift"><span class="sqi gift"></span>${tx('Hediye', 'Gift')}</button>
    </div>`;
  app.appendChild(h);
  const press = (id, fn) => { const e = $(id); e && e.addEventListener('click', () => { unlockAudio(); sfx('tap'); fn(); }); };
  press('#hDaily', () => { if (di.done) { toast(tx('Bugünün bulmacasını çözdün. Yarın yenisi gelecek!', 'You solved today\'s puzzle. Come back tomorrow!')); return; } newGame(di.diff, di.idx, true); });
  press('#hCont', () => resume(S.cur));
  document.querySelectorAll('.dbtn').forEach(b => b.addEventListener('click', () => { unlockAudio(); sfx('tap'); const d = b.dataset.d; newGame(d, S.next[d] % PZ[d].length, false); }));
  press('#hGarden', openGarden); press('#hShop', openShop); press('#hGift', openGift); press('#hSet', openSettings); press('#hWallet', openShop);
  updWallet();
}
function openGarden() {
  const w = el('div', 'garden');
  if (!S.garden.length) w.appendChild(el('p', 'muted', tx('Her çözdüğün bulmaca bahçene bir çiçek ekler. Hadi ilk çiçeğini yetiştir!', 'Every puzzle you solve adds a flower to your garden. Grow your first one!')));
  const cnt = {}; S.garden.forEach(k => cnt[k] = (cnt[k] || 0) + 1);
  const grid = el('div', 'ggrid');
  for (let k = 0; k < 12; k++) grid.appendChild(el('div', 'gitem' + (cnt[k] ? '' : ' none'), `<img src="/spr/f${k}.webp" alt=""><small>${cnt[k] ? fname(k) : '?'}</small>${cnt[k] ? `<em>×${cnt[k]}</em>` : ''}`));
  w.appendChild(grid);
  w.appendChild(el('p', 'muted small', tx(`Toplam ${S.garden.length} çiçek · ${Object.keys(cnt).length}/12 tür`, `${S.garden.length} flowers · ${Object.keys(cnt).length}/12 kinds`)));
  panel(tx('Bahçem', 'My garden'), w);
}

/* ---------------- Oyun ---------------- */
let G = null, timerI = 0;
function newGame(diff, idx, daily) {
  const raw = PZ[diff][idx];
  const st = { diff, idx, daily, grid: raw.slice(0, 81).split('').map(Number), notes: Array(81).fill(0), mistakes: 0, time: 0, hints: 0, hist: [], contUsed: false, date: daily ? today() : '' };
  resume(st);
}
function resume(st) {
  closePanel(); hideTip(); refreshHints();
  const raw = PZ[st.diff][st.idx];
  G = { ...st, given: raw.slice(0, 81).split('').map(Number), sol: raw.slice(81).split('').map(Number), sel: -1, noteMode: false, done: false, hist: st.hist || [] };
  S.cur = snapshot(); save();
  const app = $('#app'); app.innerHTML = '';
  const g = el('div', 'game sdk');
  g.innerHTML = `
    <div class="ghud">
      <button class="hbtn" id="gHome">⌂</button>
      <div class="ginfo"><b>${G.daily ? tx('Günün bulmacası', 'Daily puzzle') : dname(G.diff)}</b><small><span id="gMis"></span> · <span id="gTime">0:00</span></small></div>
      <div class="wallet sm"><span class="coin"></span><b>0</b></div>
    </div>
    <div class="bwrap"><div class="board" id="board"></div></div>
    <div class="tools">
      <button id="tUndo"><span>↶</span><small>${tx('Geri al', 'Undo')}</small></button>
      <button id="tErase"><span>⌫</span><small>${tx('Sil', 'Erase')}</small></button>
      <button id="tNote"><span>✎</span><small>${tx('Not', 'Notes')}</small><i id="noteFlag">${tx('KAPALI', 'OFF')}</i></button>
      <button id="tHint"><span>💡</span><small>${tx('İpucu', 'Hint')}</small><em id="hintBadge"></em></button>
    </div>
    <div class="pad" id="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}"><b>${n}</b><small></small></button>`).join('')}</div>`;
  app.appendChild(g);
  const board = $('#board');
  for (let i = 0; i < 81; i++) {
    const c = el('div', 'cell');
    const r = (i / 9) | 0, col = i % 9;
    if (col % 3 === 2 && col < 8) c.classList.add('br'); if (r % 3 === 2 && r < 8) c.classList.add('bb');
    c.addEventListener('pointerdown', e => { e.preventDefault(); unlockAudio(); select(i); });
    board.appendChild(c);
  }
  $('#gHome').onclick = () => { sfx('tap'); persist(); showHome(); };
  $('#tUndo').onclick = undo; $('#tErase').onclick = erase; $('#tHint').onclick = hint;
  $('#tNote').onclick = () => { G.noteMode = !G.noteMode; sfx('tap'); renderTools(); };
  document.querySelectorAll('#pad button').forEach(b => b.addEventListener('click', () => input(+b.dataset.n)));
  updWallet(); render(); renderTools(); startTimer();
  if (S.tut < 1) setTimeout(() => tip(tx('Bir kareye dokun, sonra alttan rakam seç. Her satır, sütun ve 3×3 kutuda 1-9 bir kez olmalı.', 'Tap a square, then pick a number. Each row, column and 3×3 box needs 1-9 once.')), 400);
}
const snapshot = () => ({ diff: G.diff, idx: G.idx, daily: G.daily, grid: G.grid.slice(), notes: G.notes.slice(), mistakes: G.mistakes, time: G.time, hints: G.hints, hist: G.hist.slice(-60), contUsed: G.contUsed, date: G.date });
function persist() { if (G && !G.done) { S.cur = snapshot(); save(); } }
function startTimer() { stopTimer(); let last = Date.now(); timerI = setInterval(() => { if (!G || G.done || document.hidden || $('#panel')) { last = Date.now(); return; } const n = Date.now(); G.time += (n - last) / 1000; last = n; const t = $('#gTime'); if (t) t.textContent = fmt(G.time); if (Math.floor(G.time) % 10 === 0) persist(); }, 500); }
function stopTimer() { clearInterval(timerI); }
function select(i) { G.sel = i; hideTip(); render(); }
function peers(i) { const r = (i / 9) | 0, c = i % 9, br = r - r % 3, bc = c - c % 3; return j => { const r2 = (j / 9) | 0, c2 = j % 9; return r2 === r || c2 === c || (r2 - r2 % 3 === br && c2 - c2 % 3 === bc); }; }
function render() {
  const cells = $('#board').children, sel = G.sel, selV = sel >= 0 ? G.grid[sel] : 0, isPeer = sel >= 0 ? peers(sel) : () => false;
  for (let i = 0; i < 81; i++) {
    const c = cells[i], v = G.grid[i];
    c.className = 'cell' + (c.classList.contains('br') ? ' br' : '') + (c.classList.contains('bb') ? ' bb' : '');
    if ((i % 9) % 3 === 2 && i % 9 < 8) c.classList.add('br'); if ((((i / 9) | 0) % 3 === 2) && i < 72) c.classList.add('bb');
    if (G.given[i]) c.classList.add('given');
    if (sel >= 0 && isPeer(i)) c.classList.add('peer');
    if (selV && v === selV) c.classList.add('same');
    if (i === sel) c.classList.add('sel');
    if (v && !G.given[i] && v !== G.sol[i]) c.classList.add('wrong');
    if (v) c.innerHTML = `<b>${v}</b>`;
    else if (G.notes[i]) { let h = '<div class="notes">'; for (let n = 1; n <= 9; n++) h += `<i class="${selV === n ? 'hl' : ''}">${G.notes[i] >> n & 1 ? n : ''}</i>`; c.innerHTML = h + '</div>'; }
    else c.innerHTML = '';
  }
  // rakam sayacı
  const cnt = Array(10).fill(0); G.grid.forEach((v, i) => { if (v && v === G.sol[i]) cnt[v]++; });
  document.querySelectorAll('#pad button').forEach(b => { const n = +b.dataset.n, left = 9 - cnt[n]; b.querySelector('small').textContent = left || ''; b.classList.toggle('full', left <= 0); });
  $('#gMis').textContent = tx('Hata', 'Mistakes') + ' ' + G.mistakes + '/3';
}
function renderTools() {
  $('#tNote').classList.toggle('on', G.noteMode); $('#noteFlag').textContent = G.noteMode ? tx('AÇIK', 'ON') : tx('KAPALI', 'OFF');
  refreshHints(); $('#hintBadge').innerHTML = S.freeHints > 0 ? S.freeHints : COST.hint;
  $('#hintBadge').classList.toggle('free', S.freeHints > 0);
}
function push() { G.hist.push({ g: G.grid.slice(), n: G.notes.slice() }); if (G.hist.length > 100) G.hist.shift(); }
function input(n) {
  if (!G || G.done) return;
  const i = G.sel;
  if (i < 0) { toast(tx('Önce bir kare seç', 'Select a square first')); return; }
  if (G.given[i]) { sfx('bad'); return; }
  if (G.grid[i] && G.grid[i] === G.sol[i]) { sfx('bad'); return; }
  if (G.noteMode) {
    push(); G.notes[i] ^= 1 << n; G.grid[i] = 0; sfx('tap'); render(); persist(); return;
  }
  push(); G.grid[i] = n; G.notes[i] = 0;
  if (n !== G.sol[i]) {
    G.mistakes++; sfx('bad'); haptic.bad ? haptic.bad() : haptic.tap();
    const c = $('#board').children[i]; c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
    render(); persist();
    if (G.mistakes >= 3) setTimeout(lose, 400);
    return;
  }
  // doğru: akranların notlarından sil
  const isP = peers(i); for (let j = 0; j < 81; j++) if (isP(j)) G.notes[j] &= ~(1 << n);
  sfx('plant'); haptic.tap();
  render(); checkUnits(i); persist();
  if (G.grid.every((v, k) => v === G.sol[k])) win();
}
function checkUnits(i) {
  const r = (i / 9) | 0, c = i % 9, br = r - r % 3, bc = c - c % 3;
  const units = [[...Array(9)].map((_, k) => r * 9 + k), [...Array(9)].map((_, k) => k * 9 + c), [...Array(9)].map((_, k) => (br + ((k / 3) | 0)) * 9 + bc + k % 3)];
  const cells = $('#board').children;
  for (const u of units) if (u.every(j => G.grid[j] === G.sol[j])) { u.forEach((j, k) => setTimeout(() => { cells[j].classList.add('glow'); setTimeout(() => cells[j].classList.remove('glow'), 500); }, k * 30)); sfx('coin'); }
}
function erase() { if (!G || G.done) return; const i = G.sel; if (i < 0 || G.given[i]) return; if (G.grid[i] === G.sol[i] && G.grid[i]) return; push(); G.grid[i] = 0; G.notes[i] = 0; sfx('tap'); render(); persist(); }
function undo() { if (!G || G.done) return; const h = G.hist.pop(); if (!h) { toast(tx('Geri alınacak hamle yok', 'Nothing to undo')); return; } G.grid = h.g; G.notes = h.n; sfx('tap'); render(); persist(); }
function spend(c) { if (S.coins < c) { sfx('bad'); toast(tx('Yeterli altın yok', 'Not enough coins'), 'bad'); openShop(); return false; } S.coins -= c; save(); updWallet(); return true; }
function hint() {
  if (!G || G.done) return;
  let i = G.sel;
  if (i < 0 || G.grid[i] === G.sol[i]) { const empty = []; for (let k = 0; k < 81; k++) if (G.grid[k] !== G.sol[k]) empty.push(k); if (!empty.length) return; i = empty[Math.floor(Math.random() * empty.length)]; }
  refreshHints();
  if (S.freeHints > 0) { S.freeHints--; save(); } else if (!spend(COST.hint)) return;
  push(); G.grid[i] = G.sol[i]; G.notes[i] = 0; G.hints++; G.sel = i;
  const isP = peers(i); for (let j = 0; j < 81; j++) if (isP(j)) G.notes[j] &= ~(1 << G.sol[i]);
  sfx('level'); render(); renderTools(); checkUnits(i); persist();
  if (G.grid.every((v, k) => v === G.sol[k])) win();
}
function lose() {
  const bd = panel(tx('3 hata yaptın', '3 mistakes'), `<div class="win"><p>${tx('Bulmaca bitmedi. Devam etmek ister misin?', 'The puzzle isn\'t over. Want to keep going?')}</p></div>
    ${!G.contUsed ? `<button class="btn wide" id="lCont">${tx('Devam et (1 hata hakkı)', 'Continue (1 more chance)')} · ${coinsHtml(COST.cont)}</button>` : ''}
    <button class="btn ${G.contUsed ? '' : 'gray'} wide" id="lRe">${tx('Baştan başla', 'Restart')}</button>
    <button class="btn gray wide" id="lHome">${tx('Ana menü', 'Main menu')}</button>`, { noClose: true });
  const c = bd.querySelector('#lCont'); if (c) c.onclick = () => { if (!spend(COST.cont)) return; G.contUsed = true; G.mistakes = 2; closePanel(); render(); persist(); };
  bd.querySelector('#lRe').onclick = () => { sfx('tap'); newGame(G.diff, G.idx, G.daily); };
  bd.querySelector('#lHome').onclick = () => { sfx('tap'); S.cur = null; save(); showHome(); };
}
function win() {
  G.done = true; stopTimer();
  const d = G.diff, reward = REWARD[d] + (G.daily ? 30 : 0) + (G.mistakes === 0 && !G.hints ? 10 : 0);
  S.coins += reward; S.solved[d]++; if (!G.daily && G.idx === S.next[d] % PZ[d].length) S.next[d]++;
  const newBest = !G.hints && (!S.best[d] || G.time < S.best[d]); if (newBest) S.best[d] = Math.floor(G.time);
  if (G.daily) { const y = new Date(Date.now() - 86400000); const ys = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0'); S.daily.streak = S.daily.last === ys ? S.daily.streak + 1 : 1; S.daily.last = today(); }
  const flower = Math.floor(Math.random() * 12); S.garden.push(flower); S.cur = null; save();
  sfx('level'); haptic.good();
  const cells = $('#board').children; for (let k = 0; k < 81; k++) setTimeout(() => cells[k].classList.add('glow'), (k % 9 + ((k / 9) | 0)) * 25);
  setTimeout(() => {
    const bd = panel(tx('Tebrikler!', 'Well done!'), `<div class="win"><img class="wflower" src="/spr/f${flower}.webp" alt="">
      <p>${tx('Bahçende bir', 'A new')} <b>${fname(flower)}</b> ${tx('açtı!', 'bloomed in your garden!')}</p>
      <p>⏱ ${fmt(G.time)}${newBest ? ' · ' + tx('Yeni rekor!', 'New record!') : ''} · ${tx('Hata', 'Mistakes')} ${G.mistakes}</p>
      <div class="reward">${coinsHtml(reward)}</div></div>
      ${G.daily ? '' : `<button class="btn wide" id="wNext">${tx('Yeni bulmaca', 'New puzzle')} · ${dname(d)}</button>`}
      <button class="btn gray wide" id="wHome">${tx('Ana menü', 'Main menu')}</button>`, { noClose: true });
    const nx = bd.querySelector('#wNext'); if (nx) nx.onclick = () => { sfx('tap'); newGame(d, S.next[d] % PZ[d].length, false); };
    bd.querySelector('#wHome').onclick = () => { sfx('tap'); closePanel(); showHome(); };
  }, 900);
}

/* ---------------- Paneller ---------------- */
function tip(m) { const e = $('#tip'); e.textContent = m; e.classList.add('show'); }
function hideTip() { const e = $('#tip'); if (e && e.classList.contains('show')) { e.classList.remove('show'); if (S.tut < 1 && G) { S.tut = 1; save(); } } }
function openShop() {
  const wrap = el('div', 'shop');
  CONFIG.IAP.packs.forEach(pk => {
    const row = el('div', 'pack' + (pk.tag ? ' ' + pk.tag : ''));
    row.innerHTML = `${pk.tag ? `<i>${pk.tag === 'popular' ? tx('Popüler', 'Popular') : tx('En avantajlı', 'Best value')}</i>` : ''}<span class="coin big"></span><b>${pk.coins}</b>`;
    const b = el('button', 'btn blue', iap.prices[pk.id] || pk.fallback); b.onclick = () => buy(pk.id);
    row.appendChild(b); wrap.appendChild(row);
  });
  wrap.appendChild(el('p', 'muted small', tx('Her gün 3 ücretsiz ipucu var. Fazlası için altın kullanabilirsin.', 'You get 3 free hints every day. Use coins for more.')));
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
  PZ = await (await fetch('/puzzles.json')).json();
  await Promise.all(['/spr/bg.jpg', '/spr/hero.webp', ...[...Array(12)].map((_, k) => `/spr/f${k}.webp`)].map(src => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = src; })));
  await nativeSetup(); iap.init();
  $('#splash').remove(); setMusic(S.music);
  onBack(() => { if ($('#panel')) { const x = $('#panel .x'); if (x) x.click(); } else if (G) { persist(); showHome(); } });
  onPause(() => { persist(); save(); });
  addEventListener('keydown', e => { if (G && !$('#panel')) { if (e.key >= '1' && e.key <= '9') input(+e.key); else if (e.key === 'Backspace') erase(); } });
  showHome();
  window.__sd = { get S() { return S; }, get G() { return G; }, newGame, showHome, input, select, win, solveAll: () => { G.sol.forEach((v, i) => { if (G.grid[i] !== v) { G.sel = i; input(v); } }); } };
}
boot();
