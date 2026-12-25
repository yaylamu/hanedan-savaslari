// Üçlü Çarşı — arayüz
import './style.css';
import './ucarsi.css';
import { CONFIG } from './config.js';
import { tx, setLang, detectLang, getLang } from './i18n.js';
import { loadSave, writeSave, haptic, nativeSetup, onBack, onPause, iap } from './platform.js';
import { sfx, setMusic, unlockAudio, audio } from './audio.js';
import { TRAY, isFree, addToTray } from './logic.js';

const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const SPR = [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14]; // tür → görsel
const img = t => `/spr/i${SPR[t]}.webp`;
const COST = { undo: 20, out: 40, mix: 30, cont: 60 };
const fresh = () => ({ coins: 50, level: 1, lastGift: 0, sound: true, music: true, haptic: true, lang: null, tut: 0 });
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
const isHard = n => n > 10 && n % 10 === 0;

/* ---------------- Ana ekran ---------------- */
function showHome() {
  G = null; hideTip();
  const app = $('#app'); app.innerHTML = '';
  const h = el('div', 'home');
  h.innerHTML = `
    <div class="topbar"><div class="wallet" id="hWallet"><span class="coin"></span><b>0</b><i>+</i></div><button class="hbtn" id="hSet">⚙</button></div>
    <img class="hero" src="/spr/hero.webp" alt="">
    <div class="title">${tx('ÜÇLÜ<br><span>ÇARŞI</span>', 'BAZAAR<br><span>TRIPLE</span>')}</div>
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
  closePanel(); hideTip();
  const L = LEVELS[(n - 1) % LEVELS.length];
  const tiles = L.t.map(([x, y, z, t], id) => ({ id, x, y, z, t, gone: false }));
  G = { n, tiles, tray: [], shelf: [], hist: [], busy: false, out: false, over: false, total: tiles.length };
  const app = $('#app'); app.innerHTML = '';
  const g = el('div', 'game');
  g.innerHTML = `
    <div class="ghud">
      <button class="hbtn" id="gHome">⌂</button>
      <div class="glv">${tx('Bölüm', 'Level')} ${n}${isHard(n) ? ` <span class="hard">${tx('Zor', 'Hard')}</span>` : ''}<div class="prog"><i id="gProg"></i></div></div>
      <div class="wallet sm"><span class="coin"></span><b>0</b></div>
      <button class="hbtn" id="gRe">↻</button>
    </div>
    <div class="board" id="board"><div class="bin" id="bin"></div></div>
    <div class="shelf" id="shelf"></div>
    <div class="tray" id="tray">${Array.from({ length: TRAY }, () => '<div class="slot"></div>').join('')}</div>
    <div class="boosts">
      <button id="bUndo"><span>↶</span><small>${tx('Geri al', 'Undo')}</small><em>${COST.undo}</em></button>
      <button id="bOut"><span>⤴</span><small>${tx('Çıkar', 'Pop out')}</small><em>${COST.out}</em></button>
      <button id="bMix"><span>🔀</span><small>${tx('Karıştır', 'Shuffle')}</small><em>${COST.mix}</em></button>
    </div>`;
  app.appendChild(g);
  $('#gHome').onclick = () => { sfx('tap'); showHome(); };
  $('#gRe').onclick = () => { sfx('tap'); startLevel(n); };
  $('#bUndo').onclick = undo; $('#bOut').onclick = popOut; $('#bMix').onclick = shuffle;
  updWallet(); buildBoard(); renderTray();
  if (n === 1 && S.tut < 1) setTimeout(() => tip(tx('Üstte duran bir eşyaya dokun. Aynı eşyadan 3 tane tezgâhta buluşunca kaybolur.', 'Tap an item on top. Three of the same on the counter disappear.')), 400);
}
function buildBoard() {
  const board = $('#board'), bin = $('#bin');
  const live = G.tiles;
  const minX = Math.min(...live.map(t => t.x)), maxX = Math.max(...live.map(t => t.x)) + 2;
  const minY = Math.min(...live.map(t => t.y)), maxY = Math.max(...live.map(t => t.y)) + 2;
  const maxZ = Math.max(...live.map(t => t.z));
  const bw = board.clientWidth - 16, bh = board.clientHeight - 16;
  const dz = 4;
  const u = Math.min((bw - maxZ * dz) / (maxX - minX), (bh - maxZ * dz) / (maxY - minY), 34);
  G.u = u; G.dz = dz;
  bin.style.width = ((maxX - minX) * u + maxZ * dz) + 'px'; bin.style.height = ((maxY - minY) * u + maxZ * dz) + 'px';
  bin.style.setProperty('--ts', (2 * u - 2) + 'px');
  bin.innerHTML = '';
  for (const t of live.filter(t => !t.gone).sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x)) {
    const e = el('div', 'tile', `<img src="${img(t.t)}" alt="">`);
    e.style.left = ((t.x - minX) * u + (maxZ - t.z) * dz) + 'px';
    e.style.top = ((t.y - minY) * u + (maxZ - t.z) * dz) + 'px';
    e.style.zIndex = t.z * 100 + t.y;
    e.addEventListener('pointerdown', ev => { ev.preventDefault(); pick(t); });
    t.e = e; bin.appendChild(e);
  }
  refreshFree();
}
function refreshFree() {
  for (const t of G.tiles) if (!t.gone) t.e.classList.toggle('lock', !isFree(G.tiles, t));
  const left = G.tiles.filter(t => !t.gone).length;
  const p = $('#gProg'); if (p) p.style.width = (100 * (1 - left / G.total)) + '%';
}
function renderTray(popId) {
  const slots = $('#tray').children;
  for (let i = 0; i < TRAY; i++) {
    const s = slots[i], t = G.tray[i];
    s.innerHTML = t ? `<img src="${img(t.t)}" alt="">` : '';
    s.classList.toggle('pop', !!t && t.id === popId);
  }
  $('#tray').classList.toggle('warn', G.tray.length >= TRAY - 2);
  const sh = $('#shelf'); sh.innerHTML = '';
  G.shelf.forEach(t => {
    const e = el('div', 'tile sh', `<img src="${img(t.t)}" alt="">`);
    e.addEventListener('pointerdown', ev => { ev.preventDefault(); pickShelf(t); });
    sh.appendChild(e);
  });
}
function insertIndex(t) {
  let idx = G.tray.length;
  for (let i = G.tray.length - 1; i >= 0; i--) if (G.tray[i].t === t.t) { idx = i + 1; break; }
  return idx;
}
function fly(fromEl, t, done) {
  const r = fromEl.getBoundingClientRect();
  const idx = insertIndex(t), slot = $('#tray').children[Math.min(idx, TRAY - 1)].getBoundingClientRect();
  const gh = el('div', 'tile ghost', `<img src="${img(t.t)}" alt="">`);
  gh.style.left = r.left + 'px'; gh.style.top = r.top + 'px'; gh.style.width = r.width + 'px'; gh.style.height = r.height + 'px';
  document.body.appendChild(gh);
  requestAnimationFrame(() => {
    gh.style.transform = `translate(${slot.left - r.left + (slot.width - r.width) / 2}px, ${slot.top - r.top + (slot.height - r.height) / 2}px) scale(${slot.width / r.width})`;
  });
  setTimeout(() => { gh.remove(); done(); }, 230);
}
function pick(t) {
  if (!G || G.busy || G.over || t.gone || !isFree(G.tiles, t)) { if (G && !t.gone && !G.busy && !isFree(G.tiles, t)) { sfx('bad'); t.e.classList.remove('nope'); void t.e.offsetWidth; t.e.classList.add('nope'); } return; }
  unlockAudio(); G.busy = true; sfx('tap'); haptic.tap();
  if (S.tut < 1) { S.tut = 1; hideTip(); save(); }
  t.gone = true; t.e.style.visibility = 'hidden';
  refreshFree();
  fly(t.e, t, () => { t.e.remove(); place(t, 'board'); });
}
function pickShelf(t) {
  if (!G || G.busy || G.over) return;
  G.busy = true; sfx('tap'); haptic.tap();
  const idx = G.shelf.indexOf(t); const e = $('#shelf').children[idx];
  G.shelf.splice(idx, 1);
  fly(e, t, () => place(t, 'shelf'));
  e.style.visibility = 'hidden';
}
function place(t, from) {
  G.hist.push({ t, from });
  const r = addToTray(G.tray, t);
  if (r.cleared != null) { G.hist = G.hist.filter(h => G.tray.includes(h.t)); sfx('harvest'); haptic.good(); burst(); }
  renderTray(t.id);
  G.busy = false;
  const left = G.tiles.filter(x => !x.gone).length;
  if (!left && !G.tray.length && !G.shelf.length) { G.over = true; setTimeout(win, 380); return; }
  if (r.full) { G.over = true; sfx('bad'); setTimeout(lose, 450); }
}
function burst() {
  const tr = $('#tray'); tr.classList.remove('flash'); void tr.offsetWidth; tr.classList.add('flash');
}
function spend(c) { if (S.coins < c) { sfx('bad'); toast(tx('Yeterli altın yok', 'Not enough coins'), 'bad'); openShop(); return false; } S.coins -= c; save(); updWallet(); return true; }
function undo() {
  if (!G || G.busy || G.over) return;
  const h = G.hist[G.hist.length - 1];
  if (!h || !G.tray.includes(h.t)) { sfx('bad'); toast(tx('Geri alınacak hamle yok', 'Nothing to undo')); return; }
  if (!spend(COST.undo)) return;
  G.hist.pop(); G.tray.splice(G.tray.indexOf(h.t), 1);
  if (h.from === 'shelf') G.shelf.push(h.t);
  else { h.t.gone = false; buildBoard(); }
  sfx('tap'); renderTray(); refreshFree();
}
function popOut(free) {
  if (!G || G.busy) return false;
  if (G.out) { toast(tx('Bu bölümde zaten kullanıldı', 'Already used this level')); return false; }
  if (!G.tray.length) { toast(tx('Tezgâh boş', 'The counter is empty')); return false; }
  if (free !== true && !spend(COST.out)) return false;
  G.out = true;
  const take = G.tray.splice(0, Math.min(3, G.tray.length));
  G.shelf.push(...take); G.hist = [];
  sfx('level'); renderTray(); return true;
}
function shuffle() {
  if (!G || G.busy || G.over) return;
  const live = G.tiles.filter(t => !t.gone);
  if (live.length < 3) return;
  if (!spend(COST.mix)) return;
  const types = live.map(t => t.t);
  for (let i = types.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [types[i], types[j]] = [types[j], types[i]]; }
  live.forEach((t, i) => { t.t = types[i]; });
  sfx('build'); G.hist = G.hist.filter(h => h.from === 'shelf');
  buildBoard();
}
function win() {
  if (!G) return;
  const n = G.n, first = n === S.level, reward = first ? (isHard(n) ? 30 : 15) : 5;
  S.coins += reward; if (first) S.level++;
  save(); sfx('level'); haptic.good();
  const bd = panel(tx('Harika!', 'Great!'), `<div class="win"><div class="stars"><span class="on">★</span><span class="on">★</span><span class="on">★</span></div>
    <p>${tx('Çarşıyı temizledin!', 'You cleared the bazaar!')}</p><div class="reward">${coinsHtml(reward)}</div></div>
    <button class="btn wide" id="wNext">${tx('Sonraki bölüm', 'Next level')}</button>
    <button class="btn gray wide" id="wHome">${tx('Ana menü', 'Main menu')}</button>`, { noClose: true });
  bd.querySelector('#wNext').onclick = () => { sfx('tap'); startLevel(n + 1); };
  bd.querySelector('#wHome').onclick = () => { sfx('tap'); closePanel(); showHome(); };
}
function lose() {
  if (!G) return;
  const n = G.n, canOut = !G.out;
  const bd = panel(tx('Tezgâh doldu!', 'Counter full!'), `<div class="win"><p>${canOut ? tx('3 eşyayı rafa çıkarıp devam edebilirsin.', 'Move 3 items to the shelf and keep going.') : tx('Bu sefer olmadı. Bir daha dene!', 'Not this time. Try again!')}</p></div>
    ${canOut ? `<button class="btn wide" id="lCont">${tx('Devam et', 'Continue')} · ${coinsHtml(COST.cont)}</button>` : ''}
    <button class="btn ${canOut ? 'gray' : ''} wide" id="lRe">${tx('Tekrar dene', 'Try again')}</button>`, { noClose: true });
  if (canOut) bd.querySelector('#lCont').onclick = () => { if (!spend(COST.cont)) return; closePanel(); G.over = false; popOut(true); };
  bd.querySelector('#lRe').onclick = () => { sfx('tap'); startLevel(n); };
}

/* ---------------- Paneller ---------------- */
function tip(m) { const e = $('#tip'); e.textContent = m; e.classList.add('show'); }
function hideTip() { const e = $('#tip'); e && e.classList.remove('show'); }
function openShop() {
  const wrap = el('div', 'shop');
  CONFIG.IAP.packs.forEach(pk => {
    const row = el('div', 'pack' + (pk.tag ? ' ' + pk.tag : ''));
    row.innerHTML = `${pk.tag ? `<i>${pk.tag === 'popular' ? tx('Popüler', 'Popular') : tx('En avantajlı', 'Best value')}</i>` : ''}<span class="coin big"></span><b>${pk.coins}</b>`;
    const b = el('button', 'btn blue', iap.prices[pk.id] || pk.fallback); b.onclick = () => buy(pk.id);
    row.appendChild(b); wrap.appendChild(row);
  });
  wrap.appendChild(el('p', 'muted small', tx('Altınlarla geri alma, çıkarma ve karıştırma yardımlarını kullanabilirsin.', 'Use coins for undo, pop out and shuffle.')));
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
  const pre = ['/spr/bg.jpg', '/spr/hero.webp', ...SPR.map((_, t) => img(t))];
  await Promise.all(pre.map(src => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = src; })));
  await nativeSetup(); iap.init();
  $('#splash').remove(); setMusic(S.music);
  onBack(() => { if ($('#panel')) { const x = $('#panel .x'); if (x) x.click(); } else if (G) showHome(); });
  onPause(() => save());
  addEventListener('resize', () => { if (G && !G.busy) buildBoard(); });
  showHome();
  window.__uc = { get S() { return S; }, get G() { return G; }, startLevel, showHome, pick, win, lose };
}
boot();
