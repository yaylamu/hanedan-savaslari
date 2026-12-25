// Renk Sırala — arayüz
import './style.css';
import './renk.css';
import { CONFIG } from './config.js';
import { tx, setLang, detectLang, getLang } from './i18n.js';
import { loadSave, writeSave, haptic, nativeSetup, onBack, onPause, iap } from './platform.js';
import { sfx, setMusic, unlockAudio, audio } from './audio.js';
import { CAP, COLORS, canPour, pour, isWon, solvedTube, top, solve } from './logic.js';

const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const COST = { undo: 15, tube: 60, hint: 30 };
const fresh = () => ({ coins: 50, level: 1, lastGift: 0, sound: true, music: true, haptic: true, lang: null, tut: 0, best: {} });
let S = fresh(), LEVELS = [];
const save = () => writeSave(S);

let toastT = 0;
function toast(msg, kind) { const e = $('#toast'); e.textContent = msg; e.className = 'toast show ' + (kind || ''); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), 1800); }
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
const coinsHtml = n => `<span class="coin"></span>${Math.floor(n)}`;
function updWallet() { document.querySelectorAll('.wallet b').forEach(e => { e.textContent = Math.floor(S.coins); }); }

/* ---------------- Ana ekran ---------------- */
function showHome() {
  G = null;
  const app = $('#app'); app.innerHTML = '';
  const h = el('div', 'home');
  h.innerHTML = `
    <div class="topbar"><div class="wallet" id="hWallet"><span class="coin"></span><b>0</b><i>+</i></div><button class="hbtn" id="hSet">⚙</button></div>
    <img class="hero" src="/spr/hero.webp" alt="">
    <div class="title">${tx('RENK<br><span>SIRALA</span>', 'COLOR<br><span>SORT</span>')}</div>
    <button class="btn big play" id="hPlay">${tx('Oyna', 'Play')} · ${tx('Bölüm', 'Level')} ${S.level}</button>
    <div class="row3">
      <button class="sq" id="hShop"><span class="sqi shop"></span>${tx('Dükkân', 'Shop')}</button>
      <button class="sq ${giftReady() ? 'ready' : ''}" id="hGift"><span class="sqi gift"></span>${tx('Hediye', 'Gift')}</button>
    </div>`;
  app.appendChild(h);
  const press = (id, fn) => $(id).addEventListener('click', () => { unlockAudio(); sfx('tap'); fn(); });
  press('#hPlay', () => startLevel(S.level)); press('#hShop', openShop); press('#hGift', openGift);
  press('#hSet', openSettings); press('#hWallet', openShop);
  updWallet();
}

/* ---------------- Bölüm ---------------- */
let G = null;
function startLevel(n) {
  closePanel();
  const L = LEVELS[(n - 1) % LEVELS.length];
  const T = L.t.map(t => t.slice());
  G = { n, T, hist: [], sel: -1, busy: false, extra: false, hidden: T.map(t => L.h ? Math.max(0, t.length - 1) : 0), moves: 0 };
  const app = $('#app'); app.innerHTML = '';
  const g = el('div', 'game');
  g.innerHTML = `
    <div class="ghud">
      <button class="hbtn" id="gHome">⌂</button>
      <div class="glv">${tx('Bölüm', 'Level')} ${n}${L.h ? ' · <span class="mys">?</span>' : ''}</div>
      <div class="wallet sm"><span class="coin"></span><b>0</b></div>
      <button class="hbtn" id="gRe">↻</button>
    </div>
    <div class="board" id="board"></div>
    <div class="boosts">
      <button id="bUndo"><span>↶</span><small>${tx('Geri al', 'Undo')}</small><em>${COST.undo}</em></button>
      <button id="bHint"><span>💡</span><small>${tx('İpucu', 'Hint')}</small><em>${COST.hint}</em></button>
      <button id="bTube"><span>🧪</span><small>${tx('+Tüp', '+Tube')}</small><em>${COST.tube}</em></button>
    </div>`;
  app.appendChild(g);
  $('#gHome').onclick = () => { sfx('tap'); showHome(); };
  $('#gRe').onclick = () => { sfx('tap'); startLevel(n); };
  $('#bUndo').onclick = undo; $('#bTube').onclick = addTube; $('#bHint').onclick = hint;
  updWallet(); render(true);
  if (S.tut < 2 && n === 1) setTimeout(() => tip(tx('Bir tüpe dokun, sonra rengi dökmek istediğin tüpe dokun.', 'Tap a tube, then tap the tube you want to pour into.')), 400);
}
function layoutCols(n) { return n <= 5 ? n : n <= 10 ? Math.ceil(n / 2) : Math.ceil(n / 3); }
function render(rebuild) {
  const b = $('#board'); if (!b) return;
  const n = G.T.length, cols = layoutCols(n), rows = Math.ceil(n / cols);
  if (rebuild || b.children.length !== n) {
    b.innerHTML = ''; b.style.setProperty('--cols', cols); b.style.setProperty('--rows', rows);
    const bw = b.clientWidth || innerWidth, bh = b.clientHeight || innerHeight * 0.7;
    const tw = Math.min(56, (bw - 24) / cols - 8), th = Math.min(tw * 4.1, bh / rows - 34);
    b.style.setProperty('--tw', tw + 'px'); b.style.setProperty('--th', th + 'px');
    for (let i = 0; i < n; i++) {
      const t = el('div', 'tube'); t.dataset.i = i;
      t.innerHTML = `<div class="glass">${Array.from({ length: CAP }, (_, k) => `<div class="seg" style="--k:${k}"></div>`).join('')}</div>`;
      t.addEventListener('pointerdown', () => onTube(i));
      b.appendChild(t);
    }
  }
  [...b.children].forEach((t, i) => {
    const segs = t.querySelectorAll('.seg');
    segs.forEach((s, k) => {
      const c = G.T[i][k];
      const hid = k < G.hidden[i];
      s.classList.toggle('on', c != null); s.classList.toggle('hid', c != null && hid);
      s.style.background = c != null ? (hid ? '#5a5470' : COLORS[c]) : 'transparent';
    });
    t.classList.toggle('sel', G.sel === i);
    t.classList.toggle('done', G.T[i].length === CAP && solvedTube(G.T[i]));
  });
}
function onTube(i) {
  if (!G || G.busy) return;
  unlockAudio();
  if (G.sel < 0) {
    if (!G.T[i].length) return;
    G.sel = i; sfx('tap'); haptic.tap(); render();
    if (S.tut === 0) { S.tut = 1; tip(tx('Şimdi rengi dökeceğin tüpe dokun. Üstteki renk aynı ya da tüp boş olmalı.', 'Now tap a tube to pour into. The top color must match or the tube must be empty.')); }
    return;
  }
  const a = G.sel; G.sel = -1;
  if (a === i) { render(); return; }
  if (!canPour(G.T, a, i)) { sfx('bad'); bump(i); if (G.T[i].length) { G.sel = i; } render(); return; }
  doPour(a, i);
}
function bump(i) { const t = $('#board').children[i]; t.classList.remove('bump'); void t.offsetWidth; t.classList.add('bump'); }
function doPour(a, b) {
  G.busy = true;
  const board = $('#board'), ta = board.children[a], tb = board.children[b];
  const ra = ta.getBoundingClientRect(), rb = tb.getBoundingClientRect();
  const dir = rb.left >= ra.left ? 1 : -1;
  const dx = rb.left - ra.left - dir * ra.width * 0.55, dy = rb.top - ra.top - ra.height * 0.42;
  const col = COLORS[top(G.T[a])];
  ta.style.transition = 'transform .22s ease-out'; ta.style.zIndex = 5;
  ta.style.transform = `translate(${dx}px, ${dy}px) rotate(${dir * 62}deg)`;
  setTimeout(() => {
    const stream = el('div', 'stream'); stream.style.background = col;
    const tipX = dir > 0 ? ra.right + dx + 2 : ra.left + dx - 2;
    stream.style.left = (rb.left + rb.width / 2 - 3) + 'px'; stream.style.top = (rb.top - 6) + 'px'; stream.style.height = (rb.height * 0.85) + 'px';
    document.body.appendChild(stream);
    G.hist.push({ T: G.T.map(t => t.slice()), hidden: G.hidden.slice() });
    pour(G.T, a, b); G.moves++;
    // gizli katmanları aç
    if (G.hidden[a] >= G.T[a].length) G.hidden[a] = Math.max(0, G.T[a].length - 1);
    sfx('plant'); haptic.tap(); render();
    setTimeout(() => {
      stream.remove();
      ta.style.transform = ''; setTimeout(() => { ta.style.zIndex = ''; ta.style.transition = ''; G && (G.busy = false); after(b); }, 220);
    }, 320);
  }, 230);
}
function after(b) {
  if (!G) return;
  if (G.T[b].length === CAP && solvedTube(G.T[b])) { sfx('harvest'); const t = $('#board').children[b]; t.classList.add('pop'); setTimeout(() => t.classList.remove('pop'), 500); }
  if (S.tut === 1) { S.tut = 2; hideTip(); save(); }
  if (isWon(G.T)) setTimeout(win, 350);
}
function spend(c) { if (S.coins < c) { sfx('bad'); toast(tx('Yeterli altın yok', 'Not enough coins'), 'bad'); openShop(); return false; } S.coins -= c; save(); updWallet(); return true; }
function undo() {
  if (!G || G.busy || !G.hist.length) { sfx('bad'); return; }
  if (!spend(COST.undo)) return;
  const h = G.hist.pop(); G.T = h.T; G.hidden = h.hidden; G.sel = -1; sfx('tap'); render(true);
}
function addTube() {
  if (!G || G.busy) return;
  if (G.extra) { toast(tx('Bu bölümde zaten bir tüp eklendi', 'A tube was already added this level')); return; }
  if (!spend(COST.tube)) return;
  G.extra = true; G.T.push([]); G.hidden.push(0); sfx('level'); render(true);
}
function hint() {
  if (!G || G.busy) return;
  const sol = solve(G.T, 80000);
  if (!sol || !sol.length) { toast(tx('Buradan çözüm bulunamadı. Geri al ya da tüp ekle.', 'No solution from here. Try undo or add a tube.'), 'bad'); return; }
  if (!spend(COST.hint)) return;
  const [a, b] = sol[0]; G.sel = -1; render();
  const B = $('#board').children; B[a].classList.add('hint'); B[b].classList.add('hint2');
  setTimeout(() => { B[a] && B[a].classList.remove('hint'); B[b] && B[b].classList.remove('hint2'); }, 1800);
}
function win() {
  if (!G) return;
  const n = G.n, first = n === S.level, reward = first ? 15 : 5;
  S.coins += reward; if (first) S.level++;
  save(); sfx('level'); haptic.good();
  const bd = panel(tx('Harika!', 'Great!'), `<div class="win"><div class="stars"><span class="on">★</span><span class="on">★</span><span class="on">★</span></div>
    <p>${tx(`${G.moves} hamlede çözdün.`, `Solved in ${G.moves} moves.`)}</p><div class="reward">${coinsHtml(reward)}</div></div>
    <button class="btn wide" id="wNext">${tx('Sonraki bölüm', 'Next level')}</button>
    <button class="btn gray wide" id="wHome">${tx('Ana menü', 'Main menu')}</button>`, { noClose: true });
  bd.querySelector('#wNext').onclick = () => { sfx('tap'); startLevel(n + 1); };
  bd.querySelector('#wHome').onclick = () => { sfx('tap'); closePanel(); showHome(); };
}

/* ---------------- Paneller ---------------- */
function tip(m) { const e = $('#tip'); e.textContent = m; e.classList.add('show'); }
function hideTip() { $('#tip').classList.remove('show'); }
function openShop() {
  const wrap = el('div', 'shop');
  CONFIG.IAP.packs.forEach(pk => {
    const row = el('div', 'pack' + (pk.tag ? ' ' + pk.tag : ''));
    row.innerHTML = `${pk.tag ? `<i>${pk.tag === 'popular' ? tx('Popüler', 'Popular') : tx('En avantajlı', 'Best value')}</i>` : ''}<span class="coin big"></span><b>${pk.coins}</b>`;
    const b = el('button', 'btn blue', iap.prices[pk.id] || pk.fallback); b.onclick = () => buy(pk.id);
    row.appendChild(b); wrap.appendChild(row);
  });
  wrap.appendChild(el('p', 'muted small', tx('Altınlarla geri alma, ipucu ve ekstra tüp alabilirsin.', 'Use coins for undo, hints and extra tubes.')));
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
  showHome();
  window.__rs = { get S() { return S; }, get G() { return G; }, startLevel, showHome, onTube, LEVELS: () => LEVELS, win, solve };
}
boot();
