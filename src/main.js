// Meyve Birleştir — fizikli düşür-birleştir bulmaca
import './style.css';
import './meyve.css';
import Matter from 'matter-js';
import { CONFIG } from './config.js';
import { tx, setLang, detectLang, getLang } from './i18n.js';
import { loadSave, writeSave, haptic, nativeSetup, onBack, onPause, iap } from './platform.js';
import { sfx, setMusic, unlockAudio, audio } from './audio.js';

const { Engine, Bodies, Body, Composite, Events } = Matter;
const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

// Meyve basamakları (yarıçap kutu genişliğine oranla)
export const RAD = [0.05, 0.064, 0.08, 0.095, 0.112, 0.132, 0.152, 0.175, 0.2, 0.228, 0.26];
export const PTS = [1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 66];
const NAMES_TR = ['Dut', 'Çilek', 'Kiraz', 'Erik', 'Kayısı', 'İncir', 'Elma', 'Nar', 'Ayva', 'Kavun', 'Karpuz'];
const NAMES_EN = ['Mulberry', 'Strawberry', 'Cherry', 'Plum', 'Apricot', 'Fig', 'Apple', 'Pomegranate', 'Quince', 'Melon', 'Watermelon'];
const COST = { pop: 40, shake: 20, swap: 15, cont: 60 };
const fresh = () => ({ coins: 50, best: 0, lastGift: 0, sound: true, music: true, haptic: true, lang: null, tut: 0, games: 0, run: null, maxK: 0 });
let S = fresh();
const save = () => writeSave(S);
const IMG = [];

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
const fname = k => (getLang() === 'tr' ? NAMES_TR : NAMES_EN)[k];

/* ---------------- Ana ekran ---------------- */
function showHome() {
  stopGame(true); hideTip();
  const app = $('#app'); app.innerHTML = '';
  const h = el('div', 'home');
  h.innerHTML = `
    <div class="topbar"><div class="wallet" id="hWallet"><span class="coin"></span><b>0</b><i>+</i></div><button class="hbtn" id="hSet">⚙</button></div>
    <img class="hero" src="/spr/hero.webp" alt="">
    <div class="title">${tx('MEYVE<br><span>BİRLEŞTİR</span>', 'FRUIT<br><span>MERGE</span>')}</div>
    <div class="bestline">${tx('En iyi skor', 'Best score')}: <b>${S.best}</b></div>
    ${S.run ? `<button class="btn big play" id="hCont">${tx('Devam et', 'Continue')}</button>` : ''}
    <button class="btn big ${S.run ? 'gray' : 'play'}" id="hPlay">${S.run ? tx('Yeni oyun', 'New game') : tx('Oyna', 'Play')}</button>
    <div class="row3">
      <button class="sq" id="hShop"><span class="sqi shop"></span>${tx('Dükkân', 'Shop')}</button>
      <button class="sq ${giftReady() ? 'ready' : ''}" id="hGift"><span class="sqi gift"></span>${tx('Hediye', 'Gift')}</button>
      <button class="sq" id="hBook"><span class="sqi book"><img src="/spr/f10.webp" alt=""></span>${tx('Meyveler', 'Fruits')}</button>
    </div>`;
  app.appendChild(h);
  const press = (id, fn) => { const e = $(id); e && e.addEventListener('click', () => { unlockAudio(); sfx('tap'); fn(); }); };
  press('#hCont', () => startGame(S.run)); press('#hPlay', () => { S.run = null; save(); startGame(null); });
  press('#hShop', openShop); press('#hGift', openGift); press('#hSet', openSettings); press('#hWallet', openShop); press('#hBook', openBook);
  updWallet();
}
function openBook() {
  const w = el('div', 'book');
  RAD.forEach((_, k) => {
    const seen = k <= S.maxK;
    w.appendChild(el('div', 'bitem' + (seen ? '' : ' unseen'), `<img src="/spr/f${k}.webp" alt=""><small>${seen ? fname(k) : '?'}</small>`));
  });
  w.appendChild(el('p', 'muted small', tx('İki aynı meyve birleşince bir sonrakine dönüşür. İki karpuzu birleştirirsen büyük ödül!', 'Two of the same fruit merge into the next one. Merge two watermelons for a big bonus!')));
  panel(tx('Meyve sırası', 'Fruit ladder'), w);
}

/* ---------------- Oyun ---------------- */
let G = null;
function rndK() { const r = Math.random(); return r < 0.3 ? 0 : r < 0.56 ? 1 : r < 0.78 ? 2 : r < 0.93 ? 3 : 4; }
function startGame(run) {
  closePanel(); hideTip(); stopGame(false);
  const app = $('#app'); app.innerHTML = '';
  const g = el('div', 'game');
  g.innerHTML = `
    <div class="ghud">
      <button class="hbtn" id="gHome">⌂</button>
      <div class="score"><small>${tx('Skor', 'Score')}</small><b id="gScore">0</b></div>
      <div class="nextbox"><small>${tx('Sıradaki', 'Next')}</small><img id="gNext" alt=""></div>
      <div class="wallet sm"><span class="coin"></span><b>0</b></div>
    </div>
    <div class="stage" id="stage"><canvas id="cv"></canvas></div>
    <div class="ladder" id="ladder">${RAD.map((_, k) => `<img src="/spr/f${k}.webp" alt="">`).join('')}</div>
    <div class="boosts">
      <button id="bPop"><span>💥</span><small>${tx('Patlat', 'Pop')}</small><em>${COST.pop}</em></button>
      <button id="bShake"><span>〰</span><small>${tx('Salla', 'Shake')}</small><em>${COST.shake}</em></button>
      <button id="bSwap"><span>🔄</span><small>${tx('Değiştir', 'Swap')}</small><em>${COST.swap}</em></button>
    </div>`;
  app.appendChild(g);
  $('#gHome').onclick = () => { sfx('tap'); showHome(); };
  $('#bPop').onclick = armPop; $('#bShake').onclick = shake; $('#bSwap').onclick = swapNext;
  updWallet();

  const stage = $('#stage'), cv = $('#cv');
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const sw = stage.clientWidth, sh = stage.clientHeight;
  const W = Math.min(sw - 16, sh * 0.72), H = Math.min(sh - 8, W * 1.38);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
  const engine = Engine.create({ positionIterations: 10, velocityIterations: 8 });
  engine.gravity.y = 1.15;
  const wall = 60, opt = { isStatic: true, friction: 0.4, restitution: 0.05 };
  const top = H * 0.17; // tehlike çizgisi
  Composite.add(engine.world, [
    Bodies.rectangle(W / 2, H + wall / 2 - 4, W + wall * 2, wall, opt),
    Bodies.rectangle(-wall / 2 + 3, H / 2 - H, wall, H * 3, opt),
    Bodies.rectangle(W + wall / 2 - 3, H / 2 - H, wall, H * 3, opt),
  ]);
  G = { engine, W, H, top, dpr, ctx: cv.getContext('2d'), cv, score: 0, cur: rndK(), next: rndK(), aimX: W / 2, canDrop: true, over: false, popArm: false, fx: [], danger: 0, last: performance.now(), acc: 0, merged: 0, lastDrop: 0 };
  if (run) {
    G.score = run.score || 0; G.cur = run.cur ?? G.cur; G.next = run.next ?? G.next;
    (run.f || []).forEach(([k, x, y]) => addFruit(k, x * W, y * H, true));
  }
  Events.on(engine, 'collisionStart', onCollide);
  Events.on(engine, 'collisionActive', onCollide);
  const pos = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left), y: (e.clientY - r.top) }; };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); unlockAudio(); const p = pos(e); if (G.popArm) { doPop(p); return; } G.aiming = true; G.aimX = clampX(p.x); });
  cv.addEventListener('pointermove', e => { if (G && G.aiming) G.aimX = clampX(pos(e).x); });
  const up = e => { if (!G || !G.aiming) return; G.aiming = false; G.aimX = clampX(pos(e).x); drop(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { if (G) G.aiming = false; });
  updHud();
  if (S.tut < 1) setTimeout(() => tip(tx('Parmağınla nişan al, bırakınca meyve düşer. Aynı iki meyve birleşip büyür!', 'Aim with your finger and release to drop. Two of the same fruit merge!')), 500);
  G.raf = requestAnimationFrame(loop);
}
function clampX(x) { const r = RAD[G.cur] * G.W; return Math.max(r + 4, Math.min(G.W - r - 4, x)); }
function addFruit(k, x, y, quiet) {
  const r = RAD[k] * G.W;
  const b = Bodies.circle(x, y, r, { restitution: 0.12, friction: 0.25, frictionAir: 0.004, density: 0.0012 + k * 0.0001, label: 'f' });
  b.k = k; b.born = performance.now(); b.pop = quiet ? 1 : 0;
  Composite.add(G.engine.world, b);
  if (k > S.maxK) { S.maxK = k; save(); if (!quiet && k >= 5) toast(tx('Yeni meyve: ', 'New fruit: ') + fname(k), 'good'); }
  return b;
}
function drop() {
  if (!G || G.over || !G.canDrop) return;
  if (S.tut < 1) { S.tut = 1; save(); hideTip(); }
  const k = G.cur, r = RAD[k] * G.W;
  const b = addFruit(k, clampX(G.aimX), r + 6);
  b.dropped = true; G.lastDrop = performance.now();
  sfx('tap'); haptic.tap();
  G.canDrop = false; G.cur = G.next; G.next = rndK();
  setTimeout(() => { if (G) { G.canDrop = true; } }, 480);
  updHud(); persist();
}
function onCollide(ev) {
  if (!G) return;
  for (const p of ev.pairs) {
    const a = p.bodyA, b = p.bodyB;
    if (a.label !== 'f' || b.label !== 'f' || a.k !== b.k || a.dead || b.dead) continue;
    a.dead = b.dead = true;
    const k = a.k, x = (a.position.x + b.position.x) / 2, y = (a.position.y + b.position.y) / 2;
    Composite.remove(G.engine.world, a); Composite.remove(G.engine.world, b);
    G.score += PTS[k] * 2;
    if (k < RAD.length - 1) {
      const n = addFruit(k + 1, x, y);
      Body.setVelocity(n, { x: (a.velocity.x + b.velocity.x) / 2, y: Math.min(0, (a.velocity.y + b.velocity.y) / 2) });
      sfx(k >= 6 ? 'level' : 'harvest'); haptic.good();
    } else {
      G.score += 500; S.coins += 50; save(); updWallet(); sfx('level');
      toast(tx('İki karpuz! +500 skor, +50 altın', 'Two watermelons! +500 score, +50 coins'), 'good');
    }
    G.fx.push({ x, y, r: RAD[Math.min(k + 1, RAD.length - 1)] * G.W, t: 0 });
    updHud();
  }
}
function fruits() { return Composite.allBodies(G.engine.world).filter(b => b.label === 'f' && !b.dead); }
function loop(now) {
  if (!G) return;
  const dt = Math.min(50, now - G.last); G.last = now; G.acc += dt;
  while (G.acc >= 1000 / 60) { if (!G.over) Engine.update(G.engine, 1000 / 60); G.acc -= 1000 / 60; }
  // tehlike kontrolü
  if (!G.over) {
    let danger = false;
    for (const b of fruits()) {
      if (now - b.born < 1400) continue;
      if (b.position.y - b.circleRadius < G.top && Math.abs(b.velocity.y) < 1.2) { danger = true; break; }
    }
    G.danger = danger ? G.danger + dt : Math.max(0, G.danger - dt * 2);
    if (G.danger > 2600) gameOver();
  }
  try { draw(now); } catch (e) { console.warn(e); }
  G.raf = requestAnimationFrame(loop);
}
function draw(now) {
  const { ctx, W, H, dpr } = G;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  // tehlike çizgisi
  const blink = G.danger > 0 ? 0.4 + 0.6 * Math.abs(Math.sin(now / 120)) : 0.35;
  ctx.strokeStyle = G.danger > 0 ? `rgba(255,60,60,${blink})` : 'rgba(255,255,255,.45)';
  ctx.setLineDash([10, 8]); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, G.top); ctx.lineTo(W, G.top); ctx.stroke(); ctx.setLineDash([]);
  // nişan
  if (!G.over && G.canDrop) {
    const r = RAD[G.cur] * W, x = clampX(G.aimX);
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, r * 2 + 8); ctx.lineTo(x, H); ctx.stroke();
    const im = IMG[G.cur]; ctx.globalAlpha = 0.95; ctx.drawImage(im, x - r, 6, r * 2, r * 2); ctx.globalAlpha = 1;
  }
  for (const b of fruits()) {
    const r = b.circleRadius; b.pop = Math.min(1, (b.pop || 0) + 0.12);
    const s = 0.6 + 0.4 * easeOut(b.pop);
    ctx.save(); ctx.translate(b.position.x, b.position.y); ctx.rotate(b.angle); ctx.scale(s, s);
    ctx.drawImage(IMG[b.k], -r * 1.04, -r * 1.04, r * 2.08, r * 2.08); ctx.restore();
  }
  for (const f of G.fx) f.t += 0.06;
  G.fx = G.fx.filter(f => f.t < 1);
  for (const f of G.fx) { ctx.strokeStyle = `rgba(255,240,150,${1 - f.t})`; ctx.lineWidth = 5 * (1 - f.t);
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1 + f.t * 0.7), 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const d = f.r * (1 + f.t * 1.2); ctx.fillStyle = `rgba(255,255,255,${1 - f.t})`; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, 4 * (1 - f.t), 0, 7); ctx.fill(); }
  }
}
const easeOut = t => 1 - Math.pow(1 - t, 3);
function updHud() {
  if (!G) return;
  $('#gScore').textContent = G.score; $('#gNext').src = `/spr/f${G.next}.webp`;
  document.querySelectorAll('#ladder img').forEach((im, k) => im.classList.toggle('seen', k <= S.maxK));
}
function persist() {
  if (!G || G.over) return;
  S.run = { score: G.score, cur: G.cur, next: G.next, f: fruits().map(b => [b.k, +(b.position.x / G.W).toFixed(4), +(b.position.y / G.H).toFixed(4)]) };
  save();
}
function stopGame(keep) {
  if (!G) return;
  if (keep && !G.over) persist();
  cancelAnimationFrame(G.raf); Engine.clear(G.engine); G = null;
}
function spend(c) { if (S.coins < c) { sfx('bad'); toast(tx('Yeterli altın yok', 'Not enough coins'), 'bad'); openShop(); return false; } S.coins -= c; save(); updWallet(); return true; }
function armPop() {
  if (!G || G.over) return;
  if (G.popArm) { G.popArm = false; $('#bPop').classList.remove('on'); hideTip(); return; }
  if (!fruits().length) { toast(tx('Patlatılacak meyve yok', 'No fruit to pop')); return; }
  if (S.coins < COST.pop) { spend(COST.pop); return; }
  G.popArm = true; $('#bPop').classList.add('on'); tip(tx('Patlatmak istediğin meyveye dokun', 'Tap the fruit you want to pop'));
}
function doPop(p) {
  const b = fruits().find(b => Math.hypot(b.position.x - p.x, b.position.y - p.y) < b.circleRadius + 6);
  if (!b) return;
  if (!spend(COST.pop)) return;
  b.dead = true; Composite.remove(G.engine.world, b);
  G.fx.push({ x: b.position.x, y: b.position.y, r: b.circleRadius, t: 0 });
  G.popArm = false; $('#bPop').classList.remove('on'); hideTip(); sfx('chop'); haptic.good(); persist();
}
function shake() {
  if (!G || G.over || !fruits().length) return;
  if (!spend(COST.shake)) return;
  for (const b of fruits()) Body.setVelocity(b, { x: (Math.random() - 0.5) * 8, y: -4 - Math.random() * 6 });
  sfx('build'); haptic.good();
  const s = $('#stage'); s.classList.remove('shk'); void s.offsetWidth; s.classList.add('shk');
}
function swapNext() {
  if (!G || G.over) return;
  if (!spend(COST.swap)) return;
  G.cur = 0; G.next = rndK(); sfx('coin'); updHud(); toast(tx('Sıradaki meyve en küçüğe döndü', 'Your fruit is now the smallest'));
}
function gameOver() {
  G.over = true; sfx('bad'); haptic.bad && haptic.bad();
  const canCont = !G.contUsed;
  const bd = panel(tx('Sepet doldu!', 'Basket full!'), `<div class="win"><p>${tx('Skor', 'Score')}: <b>${G.score}</b></p>
    ${canCont ? `<p class="muted small">${tx('Üstteki meyveleri temizleyip devam edebilirsin.', 'Clear the fruits at the top and keep going.')}</p>` : ''}</div>
    ${canCont ? `<button class="btn wide" id="oCont">${tx('Devam et', 'Continue')} · ${coinsHtml(COST.cont)}</button>` : ''}
    <button class="btn ${canCont ? 'gray' : ''} wide" id="oEnd">${tx('Oyunu bitir', 'End game')}</button>`, { noClose: true });
  if (canCont) bd.querySelector('#oCont').onclick = () => {
    if (!spend(COST.cont)) return;
    closePanel(); G.contUsed = true; G.over = false; G.danger = 0;
    const list = fruits().sort((a, b) => (a.position.y - a.circleRadius) - (b.position.y - b.circleRadius));
    list.filter(b => b.position.y - b.circleRadius < G.top + G.H * 0.18).forEach(b => { b.dead = true; Composite.remove(G.engine.world, b); G.fx.push({ x: b.position.x, y: b.position.y, r: b.circleRadius, t: 0 }); });
    sfx('level'); persist();
  };
  bd.querySelector('#oEnd').onclick = () => { sfx('tap'); finish(); };
}
function finish() {
  const sc = G.score, reward = Math.min(200, Math.floor(sc / 40));
  const isBest = sc > S.best; if (isBest) S.best = sc;
  S.coins += reward; S.games++; S.run = null; save();
  const bd = panel(isBest ? tx('Yeni rekor!', 'New record!') : tx('Oyun bitti', 'Game over'), `<div class="win">
    ${isBest ? '<div class="stars"><span class="on">★</span><span class="on">★</span><span class="on">★</span></div>' : ''}
    <p>${tx('Skor', 'Score')}: <b>${sc}</b> · ${tx('En iyi', 'Best')}: <b>${S.best}</b></p>
    <div class="reward">${coinsHtml(reward)}</div></div>
    <button class="btn wide" id="fAgain">${tx('Tekrar oyna', 'Play again')}</button>
    <button class="btn gray wide" id="fHome">${tx('Ana menü', 'Main menu')}</button>`, { noClose: true });
  G.over = true;
  bd.querySelector('#fAgain').onclick = () => { sfx('tap'); startGame(null); };
  bd.querySelector('#fHome').onclick = () => { sfx('tap'); closePanel(); G && (G.over = true); stopGame(false); showHome(); };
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
  wrap.appendChild(el('p', 'muted small', tx('Altınlarla patlatma, sallama ve meyve değiştirme yardımlarını kullanabilirsin.', 'Use coins for pop, shake and swap.')));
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
  await Promise.all(RAD.map((_, k) => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = `/spr/f${k}.webp`; IMG[k] = i; })));
  await Promise.all(['/spr/bg.jpg', '/spr/hero.webp'].map(src => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = src; })));
  await nativeSetup(); iap.init();
  $('#splash').remove(); setMusic(S.music);
  onBack(() => { if ($('#panel')) { const x = $('#panel .x'); if (x) x.click(); } else if (G) showHome(); });
  onPause(() => { persist(); save(); });
  showHome();
  window.__mb = { get S() { return S; }, get G() { return G; }, startGame, showHome, drop, fruits: () => G ? fruits() : [], gameOver, finish, addFruit };
}
boot();
