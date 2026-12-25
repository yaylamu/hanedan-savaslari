// Kahvehane Ustası — arayüz
import './style.css';
import './kahve.css';
import { CONFIG } from './config.js';
import { tx, setLang, detectLang, getLang, nm } from './i18n.js';
import { loadSave, writeSave, haptic, nativeSetup, onBack, onPause, iap } from './platform.js';
import { sfx, setMusic, unlockAudio, audio } from './audio.js';
import { ITEMS, LEVELS, TABLES, UPGRADES, upCost, levelDef, stars, newLevel, step, tapStation, serve, discard, prepTime, stationSlots } from './logic.js';

const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const BOOST = { fast: 80, calm: 70, time: 100 };

const fresh = () => ({ coins: 0, level: 1, stars: {}, up: { speed: 0, tray: 0, patience: 0, tips: 0, double: 0 }, lastGift: 0, sound: true, music: true, haptic: true, lang: null, tut: 0 });
let S = fresh();
const save = () => writeSave(S);

/* ---------------- Genel arayüz ---------------- */
let toastT = 0;
function toast(msg, kind) { const e = $('#toast'); e.textContent = msg; e.className = 'toast show ' + (kind || ''); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), 2000); }
function panel(title, body, opts = {}) {
  closePanel();
  const p = el('div', 'panel'); p.id = 'panel';
  const b = el('div', 'pbox');
  const h = el('div', 'phead', `<h2>${title}</h2>`);
  if (!opts.noClose) { const x = el('button', 'x', '✕'); x.onclick = () => { sfx('tap'); closePanel(); opts.onClose && opts.onClose(); }; h.appendChild(x); }
  const bd = el('div', 'pbody'); if (typeof body === 'string') bd.innerHTML = body; else bd.appendChild(body);
  b.append(h, bd); p.appendChild(b); document.body.appendChild(p);
  return bd;
}
function closePanel() { const p = $('#panel'); if (p) p.remove(); }
const icon = i => `<img class="ic" src="/spr/i_${ITEMS[i].k}.webp" alt="">`;
const coinsHtml = n => `<span class="coin"></span>${Math.floor(n)}`;
function updWallet() { document.querySelectorAll('.wallet b').forEach(e => { e.textContent = Math.floor(S.coins); }); }

/* ---------------- Ana ekran ---------------- */
function showHome() {
  stopLevel();
  const app = $('#app'); app.innerHTML = '';
  const h = el('div', 'home');
  h.innerHTML = `
    <div class="topbar"><div class="wallet" id="hWallet"><span class="coin"></span><b>0</b><i>+</i></div><button class="hbtn" id="hSet">⚙</button></div>
    <img class="hero" src="/spr/hero.webp" alt="">
    <div class="title">${tx('KAHVEHANE<br><span>USTASI</span>', 'COFFEE HOUSE<br><span>MASTER</span>')}</div>
    <button class="btn big play" id="hPlay">${tx('Oyna', 'Play')} · ${tx('Bölüm', 'Level')} ${Math.min(S.level, LEVELS)}</button>
    <div class="row3">
      <button class="sq" id="hMap"><span class="sqi map"></span>${tx('Bölümler', 'Levels')}</button>
      <button class="sq" id="hUp"><span class="sqi up"></span>${tx('Geliştir', 'Upgrades')}</button>
      <button class="sq" id="hShop"><span class="sqi shop"></span>${tx('Dükkân', 'Shop')}</button>
      <button class="sq ${giftReady() ? 'ready' : ''}" id="hGift"><span class="sqi gift"></span>${tx('Hediye', 'Gift')}</button>
    </div>`;
  app.appendChild(h);
  const press = (id, fn) => $(id).addEventListener('click', () => { unlockAudio(); sfx('tap'); fn(); });
  press('#hPlay', () => startLevel(Math.min(S.level, LEVELS)));
  press('#hMap', showMap); press('#hUp', () => openUpgrades()); press('#hShop', openShop); press('#hGift', openGift);
  press('#hSet', openSettings); press('#hWallet', openShop);
  updWallet();
}
function showMap() {
  const wrap = el('div', 'map');
  for (let n = 1; n <= LEVELS; n++) {
    const open = n <= S.level, st = S.stars[n] || 0, d = levelDef(n);
    const b = el('button', 'lv' + (open ? '' : ' locked') + (d.hard ? ' hard' : '') + (n === S.level ? ' cur' : ''),
      `<b>${n}</b><span>${open ? '★'.repeat(st) + '☆'.repeat(3 - st) : '🔒'}</span>`);
    if (open) b.onclick = () => { sfx('tap'); closePanel(); startLevel(n); };
    wrap.appendChild(b);
  }
  panel(tx('Bölümler', 'Levels'), wrap);
  const cur = wrap.querySelector('.cur'); cur && cur.scrollIntoView({ block: 'center' });
}

/* ---------------- Bölüm ---------------- */
let L = null, raf = 0, last = 0, paused = false;
const V = { seats: [], stations: [], tray: null };

function startLevel(n) {
  closePanel(); stopLevel();
  const d = levelDef(n);
  if (d.newItem >= 0 && n > 1) {
    const it = ITEMS[d.newItem];
    const bd = panel(tx('Yeni ürün!', 'New item!'), `<div class="win"><img class="newit" src="/spr/i_${it.k}.webp"><h3>${nm(it)}</h3><p>${tx('Müşteriler artık bunu da isteyecek. Tezgâhtaki yeni istasyondan hazırla.', 'Customers will ask for this now. Prepare it at the new station on the counter.')}</p></div><button class="btn wide" id="nGo">${tx('Başla', 'Start')}</button>`, { noClose: true });
    bd.querySelector('#nGo').onclick = () => { sfx('tap'); closePanel(); buildLevel(n); };
    return;
  }
  buildLevel(n);
}
function buildLevel(n) {
  L = newLevel(n, S.up, (Date.now() & 0xffff) + n);
  const app = $('#app'); app.innerHTML = '';
  const g = el('div', 'game');
  g.innerHTML = `
    <div class="ghud">
      <button class="hbtn" id="gPause">❚❚</button>
      <div class="gmid">
        <div class="glv">${tx('Bölüm', 'Level')} ${n}${L.def.hard ? ' · ' + tx('Zor', 'Hard') : ''}</div>
        <div class="gbar"><i id="gFill"></i><em style="left:${100 / 1.6}%"></em><em style="left:${130 / 1.6}%"></em><span id="gCoins"></span></div>
      </div>
      <div class="gtime"><span>⏱</span><b id="gTime">90</b></div>
    </div>
    <div class="hall" id="hall"></div>
    <div class="trayrow"><div class="trayl">${tx('Tepsi', 'Tray')}</div><div class="tray" id="tray"></div></div>
    <div class="counter" id="counter"></div>
    <div class="boosts">
      <button id="bFast"><span>⚡</span><small>${tx('Hızlı', 'Rush')}</small><em>${BOOST.fast}</em></button>
      <button id="bCalm"><span>🫖</span><small>${tx('Sabır', 'Calm')}</small><em>${BOOST.calm}</em></button>
      <button id="bTime"><span>⏳</span><small>+15 ${tx('sn', 's')}</small><em>${BOOST.time}</em></button>
      <div class="wallet sm"><span class="coin"></span><b>0</b></div>
    </div>`;
  app.appendChild(g);
  // masalar
  const hall = $('#hall'); V.seats = [];
  for (let s = 0; s < TABLES; s++) {
    const d = el('div', 'seat');
    d.innerHTML = `<div class="table"></div><img class="cust" alt=""><div class="bubble"></div><div class="pat"><i></i></div><div class="pay"></div>`;
    d.addEventListener('pointerdown', () => onSeat(s));
    hall.appendChild(d); V.seats.push({ d, id: 0 });
  }
  // istasyonlar
  const ct = $('#counter'); V.stations = [];
  ITEMS.forEach((it, i) => {
    const open = L.def.menu.includes(i);
    const d = el('div', 'st' + (open ? '' : ' locked'));
    d.innerHTML = `<img src="/spr/s_${it.k}.webp" alt=""><div class="ring"><i></i></div><small>${open ? nm(it) : tx('Bölüm', 'Lv') + ' ' + it.unlock}</small><b class="q"></b>`;
    if (open) d.addEventListener('pointerdown', () => onStation(i));
    ct.appendChild(d); V.stations.push(d);
  });
  V.tray = $('#tray');
  $('#gPause').onclick = () => { sfx('tap'); pauseMenu(); };
  $('#bFast').onclick = () => useBoost('fast');
  $('#bCalm').onclick = () => useBoost('calm');
  $('#bTime').onclick = () => useBoost('time');
  updWallet(); renderTray(); paused = false;
  last = performance.now(); raf = requestAnimationFrame(loop);
  if (S.tut < 3 && n === 1) setTimeout(() => tutStep(), 300);
}
function stopLevel() { cancelAnimationFrame(raf); raf = 0; L = null; }

function onSeat(s) {
  if (!L || paused) return;
  unlockAudio();
  const n = serve(L, s);
  if (n) { sfx('coin'); haptic.tap(); if (S.tut === 2) { S.tut = 3; hideTip(); save(); } }
  else if (L.seats[s] && L.seats[s].state === 'wait') { sfx('bad'); bump(V.seats[s].d); }
  renderTray();
}
function onStation(i) {
  if (!L || paused) return;
  unlockAudio();
  const r = tapStation(L, i);
  if (r === true) { sfx('tap'); haptic.tap(); if (S.tut === 1) { S.tut = 2; tutStep(); } }
  else { sfx('bad'); bump(V.stations[i]); toast(r === 'full' ? tx('Tepsi dolu! Fazlalığı atmak için tepsideki ürüne dokun.', 'Tray is full! Tap a tray item to throw it away.') : tx('Bu istasyon meşgul', 'This station is busy'), 'bad'); }
}
function bump(e) { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
function renderTray() {
  if (!L) return;
  const t = V.tray; t.innerHTML = '';
  for (let k = 0; k < L.trayMax; k++) {
    const d = el('div', 'slot');
    if (k < L.tray.length) {
      d.innerHTML = icon(L.tray[k]); d.classList.add('full');
      d.addEventListener('pointerdown', () => { if (discard(L, k)) { sfx('chop'); renderTray(); } });
    }
    t.appendChild(d);
  }
}
function useBoost(k) {
  if (!L || L.over) return;
  const c = BOOST[k];
  if (S.coins < c) { sfx('bad'); toast(tx('Yeterli para yok', 'Not enough coins'), 'bad'); return; }
  S.coins -= c; save(); updWallet(); sfx('level'); haptic.good();
  if (k === 'fast') { L.boostFast = 15; toast(tx('15 saniye boyunca 2 kat hızlı!', '2x speed for 15 seconds!'), 'good'); }
  if (k === 'calm') { L.seats.forEach(c => { if (c && c.state === 'wait') c.pat = c.patMax; }); toast(tx('Herkese ikram çayı! Sabırlar doldu.', 'Free tea for all! Patience refilled.'), 'good'); }
  if (k === 'time') { L.def = { ...L.def, duration: L.def.duration + 15 }; toast(tx('+15 saniye', '+15 seconds'), 'good'); }
}

function loop(now) {
  if (!L) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!paused) {
    step(L, dt);
    for (const ev of L.events) handleEvent(ev);
    L.events.length = 0;
    render();
  }
  if (L && !L.over) raf = requestAnimationFrame(loop);
}
function handleEvent(ev) {
  if (ev.e === 'ready') { sfx('plant'); renderTray(); }
  else if (ev.e === 'arrive') sfx('open');
  else if (ev.e === 'paid') { const v = V.seats[ev.seat]; const p = v.d.querySelector('.pay'); p.innerHTML = '+' + ev.pay + (ev.tip ? ` <small>(${tx('bahşiş', 'tip')} ${ev.tip})</small>` : ''); bump(p); sfx('coin'); }
  else if (ev.e === 'angry') sfx('bad');
  else if (ev.e === 'end') setTimeout(endLevel, 400);
}
function render() {
  const d = L.def;
  $('#gTime').textContent = Math.max(0, Math.ceil(d.duration - L.t));
  $('#gTime').parentElement.classList.toggle('low', d.duration - L.t < 10);
  $('#gFill').style.width = Math.min(100, L.coins / (d.target * 1.6) * 100) + '%';
  $('#gCoins').innerHTML = `${L.coins} / ${d.target}`;
  L.seats.forEach((c, s) => {
    const v = V.seats[s];
    if (!c) { if (v.id) { v.d.className = 'seat'; v.id = 0; } return; }
    if (v.id !== c.id) {
      v.id = c.id; v.d.className = 'seat on';
      v.d.querySelector('.cust').src = `/spr/c${c.spr}.webp`;
      v.d.querySelector('.pay').innerHTML = '';
    }
    const b = v.d.querySelector('.bubble');
    const need = c.order.slice(); const got = c.got.slice();
    const key = c.order.join() + '|' + got.join() + '|' + c.state;
    if (b.dataset.k !== key) {
      b.dataset.k = key;
      b.innerHTML = c.order.map(i => { const k = got.indexOf(i); if (k >= 0) { got.splice(k, 1); return `<span class="ok">${icon(i)}</span>`; } return `<span>${icon(i)}</span>`; }).join('');
      v.d.classList.toggle('paid', c.state === 'paid'); v.d.classList.toggle('angry', c.state === 'angry');
    }
    const f = Math.max(0, c.pat / c.patMax);
    const bar = v.d.querySelector('.pat i'); bar.style.width = f * 100 + '%'; bar.style.background = f > 0.5 ? '#43a047' : f > 0.25 ? '#ffa000' : '#e53935';
  });
  L.stations.forEach((st, i) => {
    if (!L.def.menu.includes(i)) return;
    const v = V.stations[i];
    const j = st.jobs[0];
    v.querySelector('.ring i').style.width = j ? Math.min(100, j.t / j.need * 100) + '%' : '0%';
    v.classList.toggle('work', !!j);
    v.querySelector('.q').textContent = st.jobs.length > 1 ? st.jobs.length : '';
  });
  $('.game').classList.toggle('rush', L.boostFast > 0);
}

function pauseMenu() {
  if (!L) return;
  paused = true;
  const bd = panel(tx('Duraklatıldı', 'Paused'), `<button class="btn wide" id="pRes">${tx('Devam et', 'Resume')}</button><button class="btn blue wide" id="pRe">${tx('Yeniden başla', 'Restart')}</button><button class="btn gray wide" id="pHome">${tx('Ana menü', 'Main menu')}</button>`, { onClose: () => { paused = false; last = performance.now(); } });
  bd.querySelector('#pRes').onclick = () => { sfx('tap'); closePanel(); paused = false; last = performance.now(); };
  bd.querySelector('#pRe').onclick = () => { sfx('tap'); const n = L.def.n; startLevel(n); };
  bd.querySelector('#pHome').onclick = () => { sfx('tap'); closePanel(); showHome(); };
}
function endLevel() {
  if (!L) return;
  const n = L.def.n, st = stars(L.def, L.coins), earned = st ? L.coins : Math.round(L.coins * 0.5);
  S.coins += earned;
  if (st) { S.stars[n] = Math.max(S.stars[n] || 0, st); if (n === S.level && S.level < LEVELS) S.level++; else if (n === LEVELS && S.level === LEVELS) S.level = LEVELS; }
  save(); updWallet();
  const served = L.served, lost = L.lost;
  stopLevel();
  if (st) { sfx('level'); haptic.good(); } else sfx('bad');
  const bd = panel(st ? tx('Harika iş!', 'Great job!') : tx('Hedefe ulaşılamadı', 'Target missed'), `
    <div class="win"><div class="stars">${[1, 2, 3].map(k => `<span class="${k <= st ? 'on' : ''}">★</span>`).join('')}</div>
    <p>${tx(`${served} müşteri memnun ayrıldı, ${lost} müşteri beklemekten sıkıldı.`, `${served} customers left happy, ${lost} got tired of waiting.`)}</p>
    <div class="reward">${coinsHtml(earned)}</div>
    ${st ? '' : `<p class="muted small">${tx('Kazancının yarısı kasaya eklendi. Geliştirmeler işini kolaylaştırır.', 'Half of your earnings were added. Upgrades make it easier.')}</p>`}</div>
    ${st && n < LEVELS ? `<button class="btn wide" id="eNext">${tx('Sonraki bölüm', 'Next level')}</button>` : ''}
    <button class="btn ${st ? 'blue' : ''} wide" id="eRe">${tx('Tekrar oyna', 'Play again')}</button>
    <button class="btn orange wide" id="eUp">${tx('Geliştirmeler', 'Upgrades')}</button>
    <button class="btn gray wide" id="eHome">${tx('Ana menü', 'Main menu')}</button>`, { noClose: true });
  const nx = bd.querySelector('#eNext'); if (nx) nx.onclick = () => { sfx('tap'); startLevel(n + 1); };
  bd.querySelector('#eRe').onclick = () => { sfx('tap'); startLevel(n); };
  bd.querySelector('#eUp').onclick = () => { sfx('tap'); openUpgrades(() => showHome()); };
  bd.querySelector('#eHome').onclick = () => { sfx('tap'); closePanel(); showHome(); };
}

/* ---------------- Eğitim ---------------- */
function tip(msg) { const e = $('#tip'); e.textContent = msg; e.classList.add('show'); }
function hideTip() { $('#tip').classList.remove('show'); }
function tutStep() {
  if (!L) return;
  if (S.tut === 0) { tip(tx('Müşteri gelince balonunda ne istediğini görürsün.', 'When a customer sits, the bubble shows the order.')); S.tut = 1; setTimeout(() => { if (S.tut === 1) tip(tx('Alttaki istasyona dokunarak ürünü hazırla.', 'Tap a station below to prepare the item.')); }, 3500); }
  else if (S.tut === 2) tip(tx('Ürün tepsiye gelince müşteriye dokunup servis et.', 'When it reaches the tray, tap the customer to serve.'));
}

/* ---------------- Paneller ---------------- */
function openUpgrades(after) {
  const wrap = el('div', 'list');
  wrap.appendChild(el('div', 'wallet inpanel', `<span class="coin"></span><b>${Math.floor(S.coins)}</b>`));
  UPGRADES.forEach(u => {
    const lv = S.up[u.k] || 0, maxed = lv >= u.max, c = upCost(u.k, lv);
    const row = el('div', 'lrow');
    row.innerHTML = `<span class="gi gi-${u.k}"></span><div><b>${nm(u)} ${u.max > 1 ? `· ${lv}/${u.max}` : ''}</b><small>${getLang() === 'tr' ? u.dtr : u.den}</small></div>`;
    const b = el('button', 'btn small ' + (maxed ? 'gray' : 'orange'), maxed ? '✓' : coinsHtml(c));
    if (!maxed) b.onclick = () => {
      if (S.coins < c) { sfx('bad'); toast(tx('Yeterli para yok', 'Not enough coins'), 'bad'); return; }
      S.coins -= c; S.up[u.k] = lv + 1; sfx('build'); haptic.good(); save(); updWallet(); openUpgrades(after);
    };
    row.appendChild(b); wrap.appendChild(row);
  });
  panel(tx('Geliştirmeler', 'Upgrades'), wrap, { onClose: after });
}
function openShop() {
  const wrap = el('div', 'shop');
  CONFIG.IAP.packs.forEach(pk => {
    const row = el('div', 'pack' + (pk.tag ? ' ' + pk.tag : ''));
    row.innerHTML = `${pk.tag ? `<i>${pk.tag === 'popular' ? tx('Popüler', 'Popular') : tx('En avantajlı', 'Best value')}</i>` : ''}<span class="coin big"></span><b>${pk.coins}</b>`;
    const b = el('button', 'btn blue', iap.prices[pk.id] || pk.fallback);
    b.onclick = () => buy(pk.id);
    row.appendChild(b); wrap.appendChild(row);
  });
  wrap.appendChild(el('p', 'muted small', tx('Altınlarla geliştirme ve güçlendirici alabilirsin.', 'Use coins for upgrades and boosters.')));
  panel(tx('Dükkân', 'Shop'), wrap);
}
async function buy(id) {
  sfx('tap');
  const r = await iap.buy(id);
  if (r === 'ok') toast(tx('Satın alındı!', 'Purchased!'), 'good');
  else if (r === 'unavailable') toast(tx('Mağazaya şu an ulaşılamıyor', 'Store unavailable right now'), 'bad');
  else if (r === 'failed') toast(tx('Satın alma tamamlanamadı', 'Purchase failed'), 'bad');
}
iap.onGrant = id => { const pk = CONFIG.IAP.packs.find(p => p.id === id); if (!pk) return; S.coins += pk.coins; save(); updWallet(); sfx('coin'); };
function giftReady() { return Date.now() - (S.lastGift || 0) > 20 * 3600 * 1000; }
function openGift() {
  if (!giftReady()) { const h = Math.ceil((20 * 3600 * 1000 - (Date.now() - S.lastGift)) / 3600000); toast(tx(`Sonraki hediye ${h} saat sonra`, `Next gift in ${h}h`)); return; }
  S.lastGift = Date.now(); S.coins += 100; save(); updWallet(); sfx('coin');
  panel(tx('Günlük hediye', 'Daily gift'), `<div class="win"><div class="reward">${coinsHtml(100)}</div><p>${tx('Yarın yine gel!', 'Come back tomorrow!')}</p></div>`, { onClose: showHome });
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
  bd.querySelector('#lTr').onclick = () => lang('tr');
  bd.querySelector('#lEn').onclick = () => lang('en');
  bd.querySelector('#sPriv').onclick = () => window.open(CONFIG.PRIVACY_URL, '_blank');
}

async function boot() {
  const s = await loadSave();
  if (s) S = { ...fresh(), ...s, up: { ...fresh().up, ...(s.up || {}) } };
  setLang(S.lang || detectLang());
  audio.sound = S.sound; haptic.on = S.haptic;
  document.documentElement.lang = getLang();
  await nativeSetup(); iap.init();
  // görselleri önden yükle
  const srcs = ['/spr/bg.jpg', '/spr/hero.webp', ...ITEMS.flatMap(it => [`/spr/i_${it.k}.webp`, `/spr/s_${it.k}.webp`]), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => `/spr/c${i}.webp`)];
  await Promise.all(srcs.map(src => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = src; })));
  document.getElementById('splash').remove();
  setMusic(S.music);
  onBack(() => { if ($('#panel')) { if (!$('#panel .x')) return; $('#panel .x').click(); } else if (L) pauseMenu(); });
  onPause(() => { save(); if (L && !paused) pauseMenu(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); if (L && !paused) pauseMenu(); } });
  showHome();
  window.__kh = { get S() { return S; }, set S(v) { S = v; }, get L() { return L; }, startLevel, showHome, showMap, openUpgrades, openShop, onSeat, onStation, endLevel, renderTray };
}
boot();
