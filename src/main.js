// Mahalle Motorcusu — açık dünya mahalle motor simülatörü
import './style.css';
import * as THREE from 'three';
import { Person, preloadPeople } from './avatar.js';
import { Game, DAY_LEN, clamp } from './game.js';
import { NPCs } from './npc.js';
import { BIKES } from './models.js';
import { SHOP_TYPES, GANGS, HALF, SIZE, N, B, R, roadLine, blockCenter, SPECIAL } from './world.js';
import { CHARS, ITEMS, makeAddresses, UPGRADES, PAINTS, SMOKES, HOUSES, FURNITURE, FOOD, PIGEON_PRICE, FEED_PRICE, FUEL_PRICE, TOW_PRICE, INSTALLMENTS } from './data.js';
import { loadSave, writeSave, haptic, nativeSetup, onBack, onPause, iap, NATIVE } from './platform.js';
import { tx, setLang, detectLang, getLang, nm } from './i18n.js';
import { sfx, sfx2, engine, engineSet, unlockAudio, audio, setMusic } from './audio.js';
import { CONFIG } from './config.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const money = v => '₺' + Math.round(v).toLocaleString('tr-TR');
const pad = n => String(n).padStart(2, '0');

/* ---------------- Kayıt ---------------- */
const DEF = () => ({
  v: 1, money: 150, debtPaid: [false, false, false, false, false], penalty: 0, debtDone: false,
  bikes: [{ id: 'cg', paint: null, smoke: 0, up: { engine: 0, brake: 0, tire: 0 }, smokes: [0] }], active: 0,
  fuel: 8, bikeHp: 100, seized: false, needs: { hunger: 80, thirst: 80, energy: 90 }, hp: 100,
  house: -1, furniture: [], pigeons: 0, fedDay: 0, lastPigeonDay: 0,
  rep: { karga: 0, takla: 0 }, jobsDay: {}, stuntDay: 0, stuntLvl: 0, gangJobDay: 0, raceDay: 0, raceLvl: 0, raceBest: 0,
  time: DAY_LEN * 0.35, pos: null, bikePos: null,
  stats: { jobs: 0, earned: 0, bestWheelie: 0, bestDrift: 0, km: 0, fights: 0 },
  tut: 0, settings: { sound: true, music: false, vib: true, quality: 'auto', cam: 'tp', lang: null }
});
let S = DEF();
const save = () => {
  if (!G) return;
  S.time = G.time; S.pos = { x: G.p.x, z: G.p.z, h: G.p.h };
  S.bikePos = { ...G.bikeState }; S.fuel = G.bikeState.fuel; S.bikeHp = G.bikeState.hp; S.hp = G.p.hp;
  S.rep = { ...npc.rep };
  writeSave(S);
};

let G = null, npc = null, addresses = [];
const UI = {};
let job = null;       // aktif iş
let passenger = null; // taksi yolcusu modeli
let dialogOpen = false;

/* ---------------- Doku yükleme ---------------- */
const FACADE_FILES = ['f0.jpg', 'f1.jpg', 'f2.jpg', 'f3.jpg', 'f4.jpg', 'f5.jpg', 'f6.jpg', 'f7.jpg'];
function loadTex(url) { return new Promise(res => new THREE.TextureLoader().load(url, res, undefined, () => res(new THREE.Texture()))); }

async function boot() {
  const saved = await loadSave();
  if (saved && saved.v === 1) S = Object.assign(DEF(), saved, { settings: Object.assign(DEF().settings, saved.settings || {}) });
  setLang(S.settings.lang || detectLang());
  audio.sound = S.settings.sound; haptic.on = S.settings.vib;
  await nativeSetup();
  const q = S.settings.quality === 'auto' ? autoQuality() : S.settings.quality;
  await preloadPeople(f => { const b = document.querySelector('#splash .bar i'); if (b) b.style.width = Math.round(10 + f * 80) + '%'; });
  const [asphalt, sidewalk, sky, plaza, grass, dirt, ...facades] = await Promise.all(['tex/asphalt.jpg', 'tex/sidewalk.jpg', 'tex/sky.jpg', 'tex/plaza.jpg', 'tex/grass.jpg', 'tex/dirt.jpg', ...FACADE_FILES.map(f => `tex/${f}`)].map(loadTex));
  const canvas = el('canvas', 'gl'); document.body.prepend(canvas);
  const facadeWin = await fetch('tex/facades.json').then(r => r.json()).catch(() => null);
  G = new Game(canvas, { asphalt, sidewalk, sky, plaza, grass, dirt, facades, facadeWin }, { shadows: q !== 'low', quality: q, lang: getLang() });
  npc = new NPCs(G); npc.rep = { ...S.rep };
  addresses = makeAddresses();
  G.time = S.time;
  // oyuncu ve motor
  const tam = G.world.shops.find(s => s.type === 'tamirci');
  const start = S.pos || { x: tam.door.x + 2, z: tam.door.z + 1.5, h: Math.PI };
  Object.assign(G.p, { x: start.x, z: start.z, h: start.h, hp: S.hp });
  applyBike();
  if (S.bikePos) Object.assign(G.bikeState, S.bikePos, { fuel: S.fuel, hp: S.bikeHp, seized: S.seized });
  else Object.assign(G.bikeState, { x: tam.door.x - 1, z: tam.door.z + 2.5, h: Math.PI / 2, fuel: S.fuel, hp: S.bikeHp, seized: S.seized });
  if (S.house >= 0) for (let k = 0; k <= S.house; k++) G.world.buildHouse(k);
  G.camMode = S.settings.cam;
  wireGameEvents();
  buildUI();
  onResize(); window.addEventListener('resize', onResize);
  iap.onGrant = id => { const pk = CONFIG.IAP.packs.find(p => p.id === id); if (pk) { addMoney(pk.coins * 10, true); toast(tx('Satın alma tamamlandı!', 'Purchase complete!')); save(); } };
  iap.init();
  onBack(() => { if (closeTop()) return; openMenu(); });
  onPause(() => { save(); engine(false); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); engine(false); } });
  setInterval(save, 15000);
  $('#splash')?.remove();
  window.__mm = { G, npc, applyBike, BIKES, S: () => S, setS: o => Object.assign(S, o), press, dialog, closeTop, openMenu, startJob, taxiTalk, offerKoli, coopMenu, estateTalk, sleep, garageMenu, startRace, get job() { return job; } };
  last = performance.now(); requestAnimationFrame(loop);
  if (S.tut === 0) setTimeout(intro, 600);
}
function autoQuality() {
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
  return mem <= 3 || cores <= 4 ? 'low' : mem >= 6 && cores >= 8 ? 'high' : 'mid';
}
function onResize() { G.resize(window.innerWidth, window.innerHeight); }
function applyBike() {
  const b = S.bikes[S.active], def = BIKES.find(d => d.id === b.id);
  G.setBike(def, b.paint, b.up);
  G.smokeColor = SMOKES[b.smoke || 0].c; G.exhaustColor = b.smoke ? SMOKES[b.smoke].c : 0x777777;
}

/* ---------------- Para ---------------- */
function addMoney(v, silent) {
  S.money += v; if (v > 0) S.stats.earned += v;
  if (!silent) floatText((v >= 0 ? '+' : '') + money(v), v >= 0 ? '#7CFC8A' : '#ff6b6b');
  if (v > 0) sfx2('cash');
  updateHud(true);
}
function spend(v) {
  if (S.money < v) { toast(tx('Paran yetmiyor!', 'Not enough money!')); sfx('bad'); return false; }
  S.money -= v; floatText('-' + money(v), '#ffb3b3'); updateHud(true); return true;
}

/* ---------------- Olaylar ---------------- */
function wireGameEvents() {
  G.on('stunt', s => {
    const cash = Math.round(s.score / (s.kind === 'wheelie' ? 3 : 4));
    if (s.kind === 'wheelie') S.stats.bestWheelie = Math.max(S.stats.bestWheelie, s.t); else S.stats.bestDrift = Math.max(S.stats.bestDrift, s.t);
    popup((s.kind === 'wheelie' ? tx('TEK TEKER', 'WHEELIE') : 'DRIFT') + ` ${s.t.toFixed(1)}s`, '+' + money(cash));
    if (cash > 0) addMoney(cash, true);
    if (job && job.kind === 'stunt' && job.stunt === s.kind && s.t >= job.need) completeJob();
    if (passenger && job && job.kind === 'taxi') job.fun = (job.fun || 0) + 1;
  });
  G.on('stuntFail', () => popup(tx('DÜŞTÜN!', 'BAILED!'), '', '#ff6b6b'));
  G.on('crash', c => {
    sfx2('crash'); haptic.good(); G.shake = 0.5; engine(false);
    if (job && job.fragile) failJob(tx('Taşıdığın şey dağıldı!', 'What you carried is ruined!'));
    if (job && job.kind === 'taxi') { job.crashes = (job.crashes || 0) + 1; say('taksi', tx('Yolcu: "Abi yavaş! Daha çok gencim ben!"', 'Passenger: "Slow down! I\'m too young to die!"'), 2500); }
    if (passenger) passenger.root.visible = false;
  });
  G.on('mount', () => { engine(true); if (passenger) passenger.root.visible = true; });
  G.on('dismount', () => { engine(false); });
  G.on('bump', v => { sfx2('bump'); if (v > 5) haptic.tap(); });
  G.on('land', () => sfx2('land'));
  G.on('honk', () => sfx2('horn'));
  G.on('pigeons', () => sfx2('pigeon'));
  G.on('hurt', () => { sfx2('punch'); haptic.tap(); });
  G.on('hitNpc', () => { sfx2('punch'); haptic.tap(); S.stats.fights++; });
  G.on('whiff', () => sfx2('whiff'));
  G.on('wanted', w => { sfx2('siren'); toast(tx(`Aranıyorsun! ${'★'.repeat(w.stars)}`, `Wanted! ${'★'.repeat(w.stars)}`)); });
  G.on('lostCops', () => toast(tx('Zabıtayı atlattın.', 'You lost the officers.')));
  G.on('busted', w => {
    const fine = 250 * Math.max(1, w.stars);
    S.money = Math.max(0, S.money - fine);
    if (job && job.kind === 'koli') failJob(tx('Koliye el kondu!', 'The parcel was confiscated!'));
    dialog('zabita', tx(`Yakalandın! ${money(fine)} ceza yazdık. Bir daha görmeyelim.`, `Busted! That's a ${money(fine)} fine. Don't let us see you again.`), [{ t: tx('Tamam', 'OK') }]);
    if (G.p.mode === 'bike') G.dismount();
  });
  G.on('knockout', () => {
    const loss = Math.round(S.money * 0.15); S.money -= loss;
    const ecz = G.world.shops.find(s => s.type === 'eczane');
    Object.assign(G.p, { x: ecz.door.x, z: ecz.door.z, hp: 55, stun: 0 }); G.time += DAY_LEN / 12;
    npc.gang.forEach(m => m.state = 'return'); npc.peds.forEach(p => { if (p.state === 'fight') p.state = 'walk'; });
    if (job && (job.kind === 'koli' || job.kind === 'gang')) failJob(tx('Bayıldın, iş yattı.', 'You were knocked out, job failed.'));
    dialog('eczane', tx(`Eczanenin önünde ayıldın. Cebinden ${money(loss)} düşmüş... Biraz dinlen.`, `You woke up in front of the pharmacy. ${money(loss)} fell out of your pocket... Take it easy.`), [{ t: tx('Ah başım...', 'Ugh, my head...') }]);
  });
  G.on('gangKO', m => {
    if (job && job.kind === 'gang' && m.gang === job.target) { job.count++; toast(`${job.count}/${job.need}`); if (job.count >= job.need) completeJob(); }
    npc.rep[m.gang] = Math.max(-100, npc.rep[m.gang] - 15);
  });
  G.on('gangAggro', m => { if (!UI.aggroT || performance.now() - UI.aggroT > 15000) { UI.aggroT = performance.now(); toast(nm(GANGS.find(g => g.id === m.gang)) + tx(' seni gördü! Kavga!', ' spotted you! Fight!')); } });
  G.on('pedHit', () => { sfx2('punch'); });
}

/* ---------------- Arayüz ---------------- */
function buildUI() {
  const app = $('#app'); app.innerHTML = '';
  const hud = el('div', 'hud');
  hud.innerHTML = `
    <div class="tl">
      <div class="money" id="hMoney"></div>
      <div class="clock"><span id="hClock"></span> · <span id="hDay"></span></div>
      <div class="debt" id="hDebt"></div>
      <div class="bars">
        <div class="bar hp"><i></i><b>❤</b></div>
        <div class="bar hu"><i></i><b>🍞</b></div>
        <div class="bar th"><i></i><b>💧</b></div>
        <div class="bar en"><i></i><b>⚡</b></div>
      </div>
    </div>
    <div class="tc"><div class="obj" id="hObj"></div></div>
    <div class="tr">
      <canvas id="mini" width="200" height="200"></canvas>
      <div class="stars" id="hStars"></div>
      <button class="menuBtn" id="bMenu">☰</button>
    </div>
    <div class="speedo" id="hSpeed"><b>0</b><small>${tx('km/sa', 'km/h')}</small><div class="fuel"><i></i><span>⛽</span></div><div class="bhp"><i></i><span>🔧</span></div></div>
    <div class="wbar" id="hWheelie"><i></i><em></em></div>
    <div class="popup" id="hPopup"></div>
    <div class="ctx" id="hCtx"></div>
  `;
  app.appendChild(hud);
  // kontroller
  const ctl = el('div', 'ctl');
  ctl.innerHTML = `
    <div class="joy" id="joy"><div class="knob"></div></div>
    <div class="btns bike" id="bikeBtns">
      <button class="b gas" data-k="gas">${tx('GAZ', 'GAS')}</button>
      <button class="b brake" data-k="brake">${tx('FREN', 'BRAKE')}</button>
      <button class="b wheelie" data-k="wheelie">${tx('TEK<br>TEKER', 'WHEE<br>LIE')}</button>
      <button class="b drift" data-k="drift">DRIFT</button>
      <button class="b small horn" data-k="horn">📯</button>
      <button class="b small off" data-k="off">${tx('İN', 'OFF')}</button>
      <button class="b small cam" data-k="cam">🎥</button>
    </div>
    <div class="btns foot" id="footBtns">
      <button class="b punch" data-k="punch">👊</button>
      <button class="b kick" data-k="kick">🦶</button>
      <button class="b act" data-k="act" id="bAct">E</button>
      <button class="b small bike2" data-k="ride">🏍️</button>
    </div>`;
  app.appendChild(ctl);
  UI.hud = hud; UI.ctl = ctl;
  UI.mini = $('#mini'); UI.mctx = UI.mini.getContext('2d');
  drawMapBase();
  $('#bMenu').onclick = () => { sfx('tap'); openMenu(); };
  setupInput();
  updateHud(true);
}

/* ---------------- Girdi ---------------- */
const keys = {};
function setupInput() {
  const I = G.input;
  // joystick
  const joy = $('#joy'), knob = joy.querySelector('.knob');
  let jid = null, jx = 0, jy = 0, cx = 0, cy = 0;
  const jr = () => joy.getBoundingClientRect();
  joy.addEventListener('pointerdown', e => {
    unlockAudio(); jid = e.pointerId; joy.setPointerCapture(jid);
    const r = jr(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; move(e);
  });
  const move = e => {
    if (e.pointerId !== jid) return;
    const r = jr(), max = r.width * 0.42;
    let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy);
    if (d > max) { dx = dx / d * max; dy = dy / d * max; }
    jx = dx / max; jy = dy / max; knob.style.transform = `translate(${dx}px,${dy}px)`;
  };
  joy.addEventListener('pointermove', move);
  const up = e => { if (e.pointerId !== jid) return; jid = null; jx = jy = 0; knob.style.transform = ''; };
  joy.addEventListener('pointerup', up); joy.addEventListener('pointercancel', up);
  UI.joy = () => ({ x: jx, y: jy });
  // tuşlar
  const held = {};
  UI.ctl.querySelectorAll('.b').forEach(b => {
    const k = b.dataset.k;
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); unlockAudio(); b.setPointerCapture(e.pointerId); held[k] = true; b.classList.add('on');
      press(k);
    });
    const rel = () => { held[k] = false; b.classList.remove('on'); };
    b.addEventListener('pointerup', rel); b.addEventListener('pointercancel', rel); b.addEventListener('lostpointercapture', rel);
  });
  UI.held = held;
  window.addEventListener('keydown', e => {
    if (keys[e.code]) return; keys[e.code] = true; unlockAudio();
    const m = { KeyE: 'act', KeyF: 'punch', KeyG: 'kick', KeyQ: G.p.mode === 'bike' ? 'off' : 'ride', KeyH: 'horn', KeyC: 'cam', Escape: 'menu' }[e.code];
    if (m === 'menu') { if (!closeTop()) openMenu(); } else if (m) press(m);
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });
}
function press(k) {
  if (dialogOpen) return;
  const p = G.p;
  if (k === 'off') { G.dismount(); sfx('tap'); }
  else if (k === 'ride') { if (!G.mount()) { if (G.bikeState.seized) toast(tx('Motoruna tefeci el koydu!', 'The lender seized your bike!')); else toast(tx('Motorun yanına git.', 'Walk up to your bike.')); } else sfx('open'); }
  else if (k === 'horn') sfx2('horn');
  else if (k === 'cam') { G.camMode = G.camMode === 'tp' ? 'fp' : 'tp'; S.settings.cam = G.camMode; }
  else if (k === 'punch' || k === 'kick') { if (p.mode === 'foot' && !p.carry && !p.seated) { if (p.atkCD > performance.now()) return; p.atkCD = performance.now() + (k === 'kick' ? 600 : 380); npc.playerAttack(k); } }
  else if (k === 'act') doContext();
}
function readInput() {
  const I = G.input, j = UI.joy(), H = UI.held;
  const kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  const ky = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
  if (G.p.mode === 'bike') {
    I.sx = clamp(j.x * 1.15 + kx, -1, 1); I.sy = 0;
    I.gas = H.gas || ky < 0 ? 1 : 0; I.brake = H.brake || ky > 0 ? 1 : 0;
    I.wheelie = !!(H.wheelie || keys.Space); I.drift = !!(H.drift || keys.ShiftLeft || keys.ShiftRight);
  } else {
    I.sx = clamp(j.x + kx, -1, 1); I.sy = clamp(j.y + ky, -1, 1);
    if (keys.ShiftLeft && (kx || ky)) { const m = Math.hypot(I.sx, I.sy) || 1; I.sx /= m; I.sy /= m; } else if (kx || ky) { I.sx *= 0.6; I.sy *= 0.6; }
    I.gas = I.brake = 0; I.wheelie = I.drift = false;
  }
  if (dialogOpen) { I.sx = I.sy = 0; I.gas = 0; I.brake = 1; }
}

/* ---------------- Bağlam (etkileşim) ---------------- */
function contextAction() {
  const p = G.p, w = G.world;
  if (p.mode !== 'foot') return null;
  if (p.seated) return { label: tx('Kalk', 'Stand up'), fn: () => { p.seated = null; G.human.pose = 'idle'; } };
  const d = (o, r) => Math.hypot(o.x - p.x, o.z - p.z) < r;
  if (job && job.kind === 'koli' && job.stage === 'drop' && d(job.target, 3)) return { label: tx('Koliyi bırak', 'Drop parcel'), fn: completeJob };
  for (const s of w.shops) if (d(s.door, 3)) return { label: tx('Konuş: ', 'Talk: ') + nm(CHARS[s.type]).split(' ')[0], fn: () => shopTalk(s) };
  for (const st of w.stands) if (d(st, 3.5)) return { label: tx('Taksi durağı', 'Taxi stand'), fn: taxiTalk };
  for (const f of w.fuelPumps) if (d(f, 3)) return { label: tx('Benzin al', 'Buy fuel'), fn: fuelMenu };
  for (const f of w.fountains) if (d(f, 3)) return { label: tx('Su iç', 'Drink water'), fn: () => { S.needs.thirst = 100; G.human.play('drink', 1); sfx2('drink'); toast(tx('Oh be, buz gibi!', 'Ahh, ice cold!')); } };
  if (w.teaGarden && d(w.teaGarden, 5)) return { label: tx('Çay iç (₺10)', 'Have tea (₺10)'), fn: () => { if (spend(10)) { S.needs.energy = Math.min(100, S.needs.energy + 15); S.needs.thirst = Math.min(100, S.needs.thirst + 15); G.human.play('drink', 1); sfx2('drink'); } } };
  if (w.coop && d(w.coop, 3.5)) return { label: tx('Güvercinlik', 'Pigeon coop'), fn: coopMenu };
  for (const pl of w.plots) if (d(pl.door, 4)) return { label: S.house >= pl.id ? tx('Eve gir', 'Enter home') : tx('Satılık ev', 'House for sale'), fn: () => plotMenu(pl) };
  for (const m of npc.gang) if (m.boss && m.down <= 0 && m.state !== 'fight' && d(m, 2.6)) return { label: tx('Konuş: ', 'Talk: ') + nm(CHARS[m.gang]).split(' ')[0], fn: () => gangTalk(m) };
  for (const b of w.benches) if (d(b, 2)) return { label: G.isNight() ? tx('Bankta uyu', 'Sleep on bench') : tx('Otur', 'Sit'), fn: () => benchAct(b) };
  if (G.nearBike()) return { label: tx('Motora bin', 'Ride'), fn: () => press('ride') };
  if (G.bikeState.fuel <= 0.05 && Math.hypot(G.bikeState.x - p.x, G.bikeState.z - p.z) < 3) return { label: tx('Motoru it', 'Push bike'), fn: () => { p.pushing = !p.pushing; } };
  const pd = npc.nearestPed(2.2);
  if (pd && !p.carry) return { label: tx('Yol parası iste', 'Ask for spare change'), fn: () => askPed(pd) };
  return null;
}
function doContext() { const c = contextAction(); if (c) { sfx('tap'); c.fn(); } }

function askPed(pd) {
  const r = npc.askMoney(pd);
  if (r.kind === 'give') { addMoney(r.amt); say(null, tx(['"Al kardeşim, yolun açık olsun."', '"Bozuk param buydu, al."', '"Hayırlı işler aslanım."'][(Math.random() * 3) | 0], ['"Here you go, brother."', '"That\'s all my change."', '"Good luck, champ."'][(Math.random() * 3) | 0]), 2200); }
  else if (r.kind === 'refuse') say(null, tx(['"Yok kardeşim, kusura bakma."', '"Benim de yok ki!"', '"Çalış kazan!"'][(Math.random() * 3) | 0], ['"Sorry, nothing."', '"I\'m broke too!"', '"Get a job!"'][(Math.random() * 3) | 0]), 2200);
  else if (r.kind === 'angry') say(null, tx('"Sen kime para soruyorsun be!"', '"Who are you asking for money?!"'), 2200);
  else if (r.kind === 'police') say(null, tx('"Zabıtaaa! Dilenci var!"', '"Officer! This guy is begging!"'), 2200);
  else say(null, tx('"Az önce verdim ya!"', '"I just gave you some!"'), 2000);
}
function benchAct(b) {
  const p = G.p;
  if (G.isNight()) sleep(false, b);
  else { p.seated = b; G.human.pose = 'sit'; S.needs.energy = Math.min(100, S.needs.energy + 3); toast(tx('Biraz soluklan...', 'Take a breather...')); }
}
function sleep(home, b) {
  // sabah 07:00'a atla
  const f = G.dayFrac(), dayStart = G.time - f * DAY_LEN;
  const wake = dayStart + (f > 0.29 ? DAY_LEN : 0) + DAY_LEN * (7 / 24);
  fade(() => {
    advanceTime(wake - G.time);
    S.needs.energy = 100; G.p.hp = home ? 100 : Math.min(100, G.p.hp + 30);
    S.needs.hunger = Math.max(10, S.needs.hunger - 15); S.needs.thirst = Math.max(10, S.needs.thirst - 15);
    let msg = home ? tx('Evinde mışıl mışıl uyudun. Günaydın!', 'You slept like a baby at home. Good morning!') : tx('Bankta uyudun. Belin tutuldu ama sabah oldu.', 'You slept on a bench. Your back hurts, but it\'s morning.');
    if (!home && Math.random() < 0.3 && S.money > 50) { const l = Math.round(S.money * 0.12); S.money -= l; msg += tx(` Uyurken cüzdanından ${money(l)} yürütmüşler!`, ` Someone pinched ${money(l)} while you slept!`); }
    if (home && S.house >= 0) { const bonus = (S.furniture.length * 40 + HOUSES[S.house].comfort * 60); if (bonus) { addMoney(bonus, true); msg += tx(` (Rahat ev bonusu ${money(bonus)})`, ` (Comfy home bonus ${money(bonus)})`); } }
    toast(msg, 4500); G.p.seated = null; G.human.pose = 'idle';
  });
}
function advanceTime(dt) {
  const before = G.time; G.time += dt; checkDebt(before);
}

/* ---------------- Diyalog ---------------- */
function portrait(id) { const c = CHARS[id]; return c ? `portraits/${c.img}.jpg` : null; }
function dialog(who, text, options = [], onClose) {
  closeDialog();
  dialogOpen = true; document.body.classList.add('dlg-open');
  const d = el('div', 'dlg');
  const c = CHARS[who];
  d.innerHTML = `<div class="dbox">${c ? `<img class="pic" src="${portrait(who)}" alt="">` : ''}<div class="dtxt">${c ? `<h3>${nm(c)}</h3>` : ''}<p>${text}</p><div class="dopts"></div></div></div>`;
  const box = d.querySelector('.dopts');
  if (!options.length) options = [{ t: tx('Tamam', 'OK') }];
  options.forEach(o => {
    const b = el('button', 'opt' + (o.dis ? ' dis' : '') + (o.cls ? ' ' + o.cls : ''), o.t);
    b.onclick = () => { if (o.dis) { sfx('bad'); return; } sfx('tap'); const d0 = UI.dlg; const keep = o.fn && o.fn() === 'keep'; if (!keep && UI.dlg === d0) { closeDialog(); onClose && onClose(); } };
    box.appendChild(b);
  });
  document.body.appendChild(d); UI.dlg = d;
}
function closeDialog() { document.body.classList.remove('dlg-open'); if (UI.dlg) { UI.dlg.remove(); UI.dlg = null; } dialogOpen = false; }
function say(who, text, ms = 2600) {
  const s = el('div', 'bubble', (who && CHARS[who] ? `<b>${nm(CHARS[who])}:</b> ` : '') + text);
  document.body.appendChild(s); setTimeout(() => s.classList.add('out'), ms); setTimeout(() => s.remove(), ms + 400);
}
function toast(t, ms = 2600) {
  const s = el('div', 'toast2', t); const box = $('#toasts') || document.body.appendChild(el('div', '', '')); box.id = 'toasts';
  box.appendChild(s); setTimeout(() => s.classList.add('out'), ms); setTimeout(() => s.remove(), ms + 400);
}
function popup(a, b, color) {
  const p = $('#hPopup'); p.innerHTML = `<b style="${color ? 'color:' + color : ''}">${a}</b><span>${b || ''}</span>`;
  p.classList.remove('show'); void p.offsetWidth; p.classList.add('show');
}
function floatText(t, c) {
  const f = el('div', 'float', t); f.style.color = c; document.body.appendChild(f); setTimeout(() => f.remove(), 1400);
}
function fade(mid) {
  const f = el('div', 'fade'); document.body.appendChild(f);
  requestAnimationFrame(() => f.classList.add('in'));
  setTimeout(() => { mid(); f.classList.remove('in'); setTimeout(() => f.remove(), 500); }, 550);
}
function panel(title, bodyHtml, onBuild) {
  closePanel();
  const p = el('div', 'panel');
  p.innerHTML = `<div class="pbox"><div class="phead"><h2>${title}</h2><button class="x">✕</button></div><div class="pbody">${bodyHtml}</div></div>`;
  p.querySelector('.x').onclick = () => { sfx('tap'); closePanel(); };
  document.body.appendChild(p); UI.panel = p; G.paused = true;
  onBuild && onBuild(p.querySelector('.pbody'));
  return p;
}
function closePanel() { if (UI.panel) { UI.panel.remove(); UI.panel = null; } if (G) G.paused = false; }
function closeTop() { if (UI.panel) { closePanel(); return true; } if (UI.dlg) { closeDialog(); return true; } return false; }

/* ---------------- Tefeci / borç ---------------- */
function nextInstallment() { const i = S.debtPaid.findIndex(x => !x); return i < 0 ? null : { i, ...INSTALLMENTS[i] }; }
function checkDebt(beforeTime) {
  const ni = nextInstallment(); if (!ni || S.seized) return;
  const due = (ni.day - 1) * DAY_LEN + DAY_LEN * (20 / 24);
  if (G.time >= due && (beforeTime == null || beforeTime < due || true)) {
    S.seized = true; G.bikeState.seized = true; S.penalty += 400;
    if (G.p.mode === 'bike') G.dismount();
    dialog('tefeci', tx(`Taksidi kaçırdın aslanım! Motoruna el koydum. ${money(ni.amt + S.penalty)} getir, motorunu al.`, `You missed the payment, champ! I've taken your bike. Bring ${money(ni.amt + S.penalty)} to get it back.`), [{ t: tx('Ah be Rıza Abi...', 'Come on, Rıza...') }]);
    save();
  }
}
function tefeciTalk() {
  const ni = nextInstallment();
  if (!ni) {
    return dialog('tefeci', tx('Borcun bitti delikanlı, helal olsun! Yine sıkışırsan kapım açık... faiziyle tabii.', 'Your debt is paid off, kid. Respect! If you\'re ever short again, my door is open... with interest, of course.'), [
      { t: tx('Koli işi var mı?', 'Any parcel work?'), fn: () => offerKoli() }, { t: tx('Eyvallah', 'Thanks') }]);
  }
  const amt = ni.amt + (S.seized ? S.penalty : 0);
  const paidN = S.debtPaid.filter(Boolean).length;
  const dueTxt = tx(`${ni.day}. gün saat 20:00`, `day ${ni.day}, 20:00`);
  dialog('tefeci', S.seized
    ? tx(`Motorun bende. ${money(amt)} sayarsın, anahtarı alırsın.`, `Your bike is with me. Count out ${money(amt)} and you get the keys.`)
    : tx(`Kırmızı CG'nin borcu: ${paidN}/5 taksit ödendi. Sıradaki ${money(ni.amt)}, son gün ${dueTxt}. Gecikme olursa motora el koyarım, bilesin.`, `Your Red CG loan: ${paidN}/5 paid. Next is ${money(ni.amt)}, due ${dueTxt}. Be late and I take the bike.`),
    [
      { t: tx(`Öde (${money(amt)})`, `Pay (${money(amt)})`), dis: S.money < amt, cls: 'good', fn: () => payInstallment(ni, amt) },
      { t: tx('Koli işi var mı?', 'Any parcel work?'), fn: () => offerKoli() },
      { t: tx('Sonra gelirim', 'Later') }
    ]);
}
function payInstallment(ni, amt) {
  if (!spend(amt)) return;
  S.debtPaid[ni.i] = true; S.penalty = 0;
  if (S.seized) { S.seized = false; G.bikeState.seized = false; const t = G.world.shops.find(s => s.type === 'tefeci'); Object.assign(G.bikeState, { x: t.door.x + 2, z: t.door.z + 2 }); toast(tx('Motorun kapının önünde.', 'Your bike is outside.')); }
  if (!nextInstallment()) { S.debtDone = true; setTimeout(() => dialog('tefeci', tx('Son taksit de tamam! Motor artık tamamen senin. Al bu da benden: ₺1.000 hediye.', 'That was the last one! The bike is all yours now. Here, a ₺1,000 gift from me.'), [{ t: tx('Eyvallah Abi!', 'Thanks!') }]), 200); addMoney(1000); sfx('level'); }
  else toast(tx('Taksit ödendi.', 'Payment made.'));
  save();
}

/* ---------------- İşler ---------------- */
function jobKey(s) { return `${G.day()}_${s.id}`; }
function shopTalk(s) {
  const t = s.type;
  if (t === 'tefeci') return tefeciTalk();
  if (t === 'tamirci') return garageMenu();
  if (t === 'galeri') return dealerMenu();
  if (t === 'emlak') return estateTalk();
  const opts = [];
  const done = S.jobsDay[jobKey(s)];
  if (!job) opts.push({ t: done ? tx('Bugünlük iş yok', 'No more work today') : tx('İş var mı usta?', 'Got any work?'), dis: !!done, fn: () => offerDelivery(s) });
  else if (job.kind === 'deliver' && job.stage === 'drop' && job.target.shop === s) return;
  if (t === 'bakkal' || t === 'market' || t === 'firin') opts.push({ t: tx('Yiyecek al', 'Buy food'), fn: () => foodMenu(s) });
  if (t === 'kahve') opts.push({ t: tx('Çay iç, gazete oku (₺10)', 'Tea and a newspaper (₺10)'), fn: () => { if (spend(10)) { S.needs.energy = Math.min(100, S.needs.energy + 20); S.needs.thirst = Math.min(100, S.needs.thirst + 10); sfx2('drink'); toast(tx('Mahallenin dedikodusunu öğrendin.', 'You caught up on the neighborhood gossip.')); } } });
  if (t === 'berber') opts.push({ t: tx('Tıraş ol (₺80)', 'Get a shave (₺80)'), fn: () => { if (spend(80)) { S.needs.energy = Math.min(100, S.needs.energy + 10); toast(tx('Jilet gibi oldun!', 'Looking sharp!')); } } });
  if (t === 'eczane') opts.push({ t: tx('Ağrı kesici al (₺60)', 'Buy painkillers (₺60)'), fn: () => { if (spend(60)) { G.p.hp = Math.min(100, G.p.hp + 40); toast(tx('Daha iyisin.', 'Feeling better.')); } } });
  if (t === 'cay') opts.push({ t: tx('Çay (₺10)', 'Tea (₺10)'), fn: () => { if (spend(10)) { S.needs.energy = Math.min(100, S.needs.energy + 15); S.needs.thirst = Math.min(100, S.needs.thirst + 15); sfx2('drink'); } } });
  opts.push({ t: tx('Kolay gelsin', 'See you') });
  const greet = { bakkal: tx('Hoş geldin evladım. Ne lazım?', 'Welcome, son. What do you need?'), market: tx('Buyur kardeşim.', 'Yes, brother?'), berber: tx('Gel otur, bir tıraş yapalım.', 'Take a seat, let\'s get you a shave.'), cay: tx('Tavşan kanı çay hazır!', 'Fresh tea\'s ready!'), kahve: tx('Gel otur, bir çay söyleyelim.', 'Have a seat, let\'s order you a tea.'), firin: tx('Simitler fırından yeni çıktı!', 'Simit just out of the oven!'), eczane: tx('Geçmiş olsun, nasıl yardımcı olayım?', 'How can I help?'), kasap: tx('Etin iyisi bizde!', 'Best meat in town!') }[t];
  dialog(t, greet, opts);
}
function offerDelivery(s) {
  const list = ITEMS[s.type]; const it = list[(Math.random() * list.length) | 0];
  let tgt; do { tgt = Math.random() < 0.35 ? (() => { const o = G.world.shops[(Math.random() * G.world.shops.length) | 0]; return { x: o.door.x, z: o.door.z, name: nm(SHOP_TYPES[o.type]), shop: o }; })() : (() => { const a = addresses[(Math.random() * addresses.length) | 0]; return { x: a.x, z: a.z, name: `${a.street} No:${a.no}` }; })(); }
  while (Math.hypot(tgt.x - s.door.x, tgt.z - s.door.z) < 60);
  const dist = Math.hypot(tgt.x - s.door.x, tgt.z - s.door.z) * 1.25;
  const urgent = s.type === 'eczane';
  const time = Math.round(dist / (urgent ? 10 : 8) + 22);
  const pay = Math.round((60 + dist * 0.9) * (urgent ? 1.4 : 1) / 5) * 5;
  const fragile = !!it[2];
  const name = tx(it[0], it[1]);
  dialog(s.type, tx(`Şu ${name} ${tgt.name} adresine gidecek. ${time} saniyen var, ${money(pay)} veririm.${fragile ? ' Dikkat et, düşürürsen biter!' : ''}`, `This ${name} needs to go to ${tgt.name}. You've got ${time} seconds, I'll pay ${money(pay)}.${fragile ? ' Careful, if you crash it\'s ruined!' : ''}`),
    [{ t: tx('Kabul', 'Deal'), cls: 'good', fn: () => { S.jobsDay[jobKey(s)] = 1; startJob({ kind: 'deliver', from: s, target: tgt, time, timeLeft: time, pay, fragile, label: tx(`${name} → ${tgt.name}`, `${name} → ${tgt.name}`), stage: 'drop' }); } }, { t: tx('Sonra', 'Later') }]);
}
function startJob(j) {
  job = j; sfx('open'); toast(tx('İş başladı! Haritadaki sarı işarete git.', 'Job started! Head to the yellow marker.'));
  if (G.p.mode === 'foot' && j.kind !== 'koli' && j.kind !== 'gang' && G.nearBike() === false && !G.bikeState.seized) toast(tx('Motoruna binmeyi unutma!', 'Don\'t forget your bike!'), 3000);
}
function completeJob() {
  if (!job) return;
  let pay = job.pay, bonus = 0, msg = '';
  if (job.kind === 'deliver' && job.timeLeft > 0) bonus = Math.round(job.timeLeft * 0.8);
  if (job.kind === 'taxi') { bonus = Math.max(0, Math.round(job.timeLeft * 1.2) - (job.crashes || 0) * 40 + (job.fun || 0) * 15); msg = (job.crashes ? tx('Yolcu biraz korktu.', 'The passenger was a bit scared.') : tx('Yolcu memnun kaldı!', 'Happy passenger!')); removePassenger(); }
  if (job.kind === 'koli') { G.p.carry = null; removeCarry(); }
  if (job.kind === 'gang') { npc.rep[job.giver] = Math.min(100, npc.rep[job.giver] + 30); npc.rep[job.target] = Math.max(-100, npc.rep[job.target] - 40); }
  if (job.kind === 'stunt') { S.stuntLvl++; }
  if (job.kind === 'race') { S.raceLvl++; bonus = Math.round(Math.max(0, job.timeLeft) * 12); msg = tx('Mahallenin en hızlısı sensin!', 'Fastest rider in the hood!'); }
  S.stats.jobs++;
  addMoney(pay + bonus);
  popup(tx('İŞ TAMAM', 'JOB DONE'), money(pay) + (bonus > 0 ? ' + ' + money(bonus) + tx(' bahşiş', ' tip') : ''), '#ffd54f');
  if (msg) toast(msg); sfx('level'); haptic.good();
  job = null; save();
}
function failJob(why) {
  if (!job) return;
  if (job.kind === 'taxi') removePassenger();
  if (job.kind === 'koli') { G.p.carry = null; removeCarry(); }
  job = null; popup(tx('İŞ BAŞARISIZ', 'JOB FAILED'), why || '', '#ff6b6b'); sfx('bad');
}
function cancelJob() { failJob(tx('İptal edildi', 'Cancelled')); }
function updateJob(dt) {
  if (!job) return;
  const p = G.p;
  if (job.timeLeft != null && !G.paused && !dialogOpen) { job.timeLeft -= dt; if (job.timeLeft <= 0 && job.kind !== 'taxi' && job.kind !== 'koli') return failJob(tx('Süre doldu!', 'Time\'s up!')); }
  if (job.kind === 'race') {
    if (p.mode !== 'bike' && p.mode !== 'crash') return failJob(tx('Yarışta motordan inilmez!', 'You can\'t get off during a race!'));
    if (Math.hypot(job.target.x - p.x, job.target.z - p.z) < 7) {
      job.idx++; sfx('coin'); haptic.tap();
      if (job.idx >= job.cps.length) { const tm = job.start - job.timeLeft; if (!S.raceBest || tm < S.raceBest) S.raceBest = tm; return completeJob(); }
      job.target = { ...job.cps[job.idx], name: tx(`${job.idx + 1}. nokta`, `Checkpoint ${job.idx + 1}`) };
      job.label = tx(`Sokak yarışı ${job.idx + 1}/${job.cps.length}`, `Street race ${job.idx + 1}/${job.cps.length}`);
    }
    return;
  }
  if (job.kind === 'deliver' && Math.hypot(job.target.x - p.x, job.target.z - p.z) < 4 && Math.abs(p.v) < 6) completeJob();
  else if (job.kind === 'taxi') {
    if (job.stage === 'pick') { if (p.mode === 'bike' && Math.hypot(job.pickup.x - p.x, job.pickup.z - p.z) < 4 && Math.abs(p.v) < 3) { job.stage = 'drop'; addPassenger(); toast(tx(`Yolcu bindi: ${job.target.name}`, `Passenger on: ${job.target.name}`)); } }
    else if (Math.hypot(job.target.x - p.x, job.target.z - p.z) < 4 && Math.abs(p.v) < 4) return completeJob();
    if (job.stage === 'drop' && p.mode === 'foot' && p.mode !== 'crash' && !G.nearBike()) { failJob(tx('Yolcuyu yolda bıraktın!', 'You abandoned the passenger!')); }
  } else if (job.kind === 'koli') {
    if (p.mode === 'bike') { G.dismount(); toast(tx('Koliyle motora binemezsin, yürü!', 'You can\'t ride with the parcel, walk!')); }
    // şüphe: yakındaki yayalar
    let near = 0; for (const pd of npc.peds) if (pd.down <= 0 && Math.hypot(pd.x - p.x, pd.z - p.z) < 6) near++;
    job.sus = clamp((job.sus || 0) + (near * 2.2 + (p.v > 3 ? 4 : 0) - 3) * dt, 0, 100);
    if (job.sus >= 100 && npc.wanted < 2) { npc.addWanted(2, 'koli'); job.sus = 40; toast(tx('Biri zabıtaya haber verdi! Kaç!', 'Someone called the officers! Run!')); }
  }
}
function offerKoli() {
  if (job) return dialog('tefeci', tx('Önce elindeki işi bitir.', 'Finish your current job first.'));
  const a = addresses[(Math.random() * addresses.length) | 0];
  dialog('tefeci', tx(`Şu kapalı koliyi ${a.street} No:${a.no} adresine götür. Yürüyerek, dikkat çekmeden. İçine bakmak yok! ₺450.`, `Take this sealed parcel to ${a.street} No:${a.no}. On foot, keep a low profile. No peeking! ₺450.`),
    [{ t: tx('Tamam', 'Okay'), cls: 'good', fn: () => { G.dismount(); G.p.carry = 'koli'; addCarry(); startJob({ kind: 'koli', target: { x: a.x, z: a.z, name: `${a.street} No:${a.no}` }, pay: 450, stage: 'drop', label: tx(`Koli → ${a.street} No:${a.no}`, `Parcel → ${a.street} No:${a.no}`), sus: 0 }); } }, { t: tx('Bana uymaz', 'Not for me') }]);
}
function taxiTalk() {
  if (job) return dialog('taksi', tx('Evlat, önce elindeki işi bitir.', 'Finish your current job first, kid.'));
  if (G.bikeState.seized) return dialog('taksi', tx('Motorun yok ki yolcu taşıyasın!', 'You have no bike to carry passengers!'));
  const a = addresses[(Math.random() * addresses.length) | 0];
  const st = G.world.stands[0];
  const dist = Math.hypot(a.x - st.x, a.z - st.z) * 1.3;
  const pay = Math.round((40 + dist * 0.8) / 5) * 5;
  dialog('taksi', tx(`Motor-taksi işi mi? Durakta yolcu bekliyor, ${a.street} No:${a.no} gidecek. ${money(pay)} + bahşiş. Yavaş sür, yolcuyu korkutma!`, `Moto-taxi work? A passenger at the stand needs to go to ${a.street} No:${a.no}. ${money(pay)} + tip. Drive gently!`),
    [{ t: tx('Kabul', 'Deal'), cls: 'good', fn: () => startJob({ kind: 'taxi', stage: 'pick', pickup: { x: st.x, z: st.z }, target: { x: a.x, z: a.z, name: `${a.street} No:${a.no}` }, pay, timeLeft: Math.round(dist / 7 + 30), label: tx(`Yolcu → ${a.street} No:${a.no}`, `Passenger → ${a.street} No:${a.no}`) }) }, { t: tx('Sonra', 'Later') }]);
}
function addPassenger() {
  removePassenger();
  const h = new Person('passenger');
  h.pose = 'ride'; G.scene.add(h.root); passenger = h;
}
function removePassenger() { if (passenger) { G.scene.remove(passenger.root); passenger = null; } }
function addCarry() {
  removeCarry();
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.45), new THREE.MeshLambertMaterial({ color: 0xa47448 }));
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.47), new THREE.MeshLambertMaterial({ color: 0xd9c27a })); m.add(tape);
  m.position.set(0, 0.25, 0.42); G.human.torso.add(m); UI.carryBox = m;
}
function removeCarry() { if (UI.carryBox) { UI.carryBox.parent.remove(UI.carryBox); UI.carryBox = null; } }

function gangTalk(m) {
  const gg = GANGS.find(g => g.id === m.gang), other = GANGS.find(g => g.id !== m.gang);
  if (npc.hostile(m.gang)) { m.state = 'fight'; return say(m.gang, tx('"Bizim mahallede ne arıyorsun sen?!"', '"What are you doing on our turf?!"')); }
  const rep = npc.rep[m.gang];
  const opts = [];
  if (!job && S.gangJobDay !== G.day()) opts.push({ t: tx('İş var mı?', 'Got a job?'), fn: () => {
    dialog(m.gang, tx(`${nm(other)} son günlerde çok havalandı. Git, üç tanesini yere ser. ₺500 senin.`, `${nm(other)} have been acting tough lately. Go knock three of them down. ₺500 is yours.`),
      [{ t: tx('Hallederim', 'I\'m on it'), cls: 'good', fn: () => { S.gangJobDay = G.day(); npc.rep[other.id] = Math.min(npc.rep[other.id], -25); startJob({ kind: 'gang', giver: m.gang, target: other.id, need: 3, count: 0, pay: 500, label: tx(`${nm(other)}: 3 kişiyi dağıt`, `Beat 3 of ${nm(other)}`), targetPos: gangHome(other.id) }); } }, { t: tx('Bana bulaşmayın', 'Leave me out') }]);
    return 'keep';
  } });
  opts.push({ t: tx('Selam, ben kaçar', 'Later') });
  dialog(m.gang, rep > 30 ? tx('Gel bakalım bizim çocuk! Mahalle senin.', 'Hey, it\'s our guy! The streets are yours.') : tx(`Burası ${nm(gg)} bölgesi. Ayağını denk al.`, `This is ${nm(gg)} turf. Watch your step.`), opts);
}
function gangHome(id) { const m = npc.gang.find(g => g.gang === id && g.boss); return { x: m.home.x, z: m.home.z }; }

/* ---------------- Dükkân menüleri ---------------- */
function foodMenu(s) {
  panel(tx('Yiyecek & İçecek', 'Food & Drink'), `<div class="grid" id="fg"></div>`, body => {
    const g = body.querySelector('#fg');
    FOOD.forEach(f => {
      const c = el('button', 'card', `<b>${nm(f)}</b><small>${f.hunger ? '🍞 +' + f.hunger : ''} ${f.thirst ? '💧 +' + f.thirst : ''}</small><em>${money(f.price)}</em>`);
      c.onclick = () => { if (spend(f.price)) { if (f.hunger) S.needs.hunger = Math.min(100, S.needs.hunger + f.hunger); if (f.thirst) S.needs.thirst = Math.min(100, S.needs.thirst + f.thirst); sfx('harvest'); G.human.play('drink', 0.8); updateHud(true); } };
      g.appendChild(c);
    });
  });
}
function fuelMenu() {
  const def = BIKES.find(b => b.id === S.bikes[S.active].id), b = G.bikeState;
  const need = Math.max(0, def.tank - b.fuel), cost = Math.ceil(need * FUEL_PRICE);
  if (Math.hypot(b.x - G.p.x, b.z - G.p.z) > 8) return dialog(null, tx('Motorunu pompanın yanına getir.', 'Bring your bike next to the pump.'));
  dialog(null, tx(`Depo: ${b.fuel.toFixed(1)} / ${def.tank} L. Fulle: ${money(cost)} (₺${FUEL_PRICE}/L)`, `Tank: ${b.fuel.toFixed(1)} / ${def.tank} L. Fill up: ${money(cost)} (₺${FUEL_PRICE}/L)`),
    [{ t: tx('Fulle', 'Fill up'), cls: 'good', dis: need < 0.1, fn: () => { const c = Math.min(cost, S.money); if (c <= 0) return toast(tx('Paran yok!', 'No money!')); S.money -= c; b.fuel = Math.min(def.tank, b.fuel + c / FUEL_PRICE); G.p.pushing = false; sfx('coin'); updateHud(true); } },
     { t: tx('₺100\'lük', '₺100 worth'), dis: S.money < 100 || need < 0.1, fn: () => { if (spend(100)) { b.fuel = Math.min(def.tank, b.fuel + 100 / FUEL_PRICE); G.p.pushing = false; } } }, { t: tx('Vazgeç', 'Cancel') }]);
}
function garageMenu() {
  const bk = S.bikes[S.active], def = BIKES.find(d => d.id === bk.id), b = G.bikeState;
  const rep = Math.ceil((100 - b.hp) * 6);
  const stuntReady = S.stuntDay !== G.day();
  panel(tx('Usta Kemal — Tamirhane', 'Kemal\'s Bike Shop'), `
    <div class="row"><img class="pic sm" src="${portrait('tamirci')}"><p>${tx('Hoş geldin! Motor ne âlemde?', 'Welcome! How\'s the bike?')}</p></div>
    <div class="sect"><h4>${nm(def)} — ${tx('Hasar', 'Condition')} %${Math.round(b.hp)}</h4>
      <button class="btn" id="gRep" ${rep <= 0 ? 'disabled' : ''}>${tx('Tamir et', 'Repair')} ${money(rep)}</button>
      <button class="btn" id="gTow">${tx('Çekici çağır (motoru buraya getir)', 'Call tow truck (bring bike here)')} ${money(TOW_PRICE)}</button>
    </div>
    <div class="sect"><h4>${tx('Modifiye', 'Upgrades')}</h4><div id="gUp" class="list"></div></div>
    <div class="sect"><h4>${tx('Boya', 'Paint')} (₺400)</h4><div id="gPaint" class="swatches"></div></div>
    <div class="sect"><h4>${tx('Egzoz dumanı rengi', 'Exhaust smoke color')}</h4><div id="gSmoke" class="swatches"></div></div>
    <div class="sect"><h4>${tx('Usta\'nın meydan okuması', 'Kemal\'s challenge')}</h4><button class="btn" id="gStunt" ${!stuntReady || job ? 'disabled' : ''}>${stuntReady ? stuntDesc() : tx('Yarın yeni meydan okuma', 'New challenge tomorrow')}</button></div>
    <div class="sect"><h4>${tx('Sokak yarışı', 'Street race')}</h4><p class="small">${tx('Kontrol noktalarını sırayla geç, süre bitmeden bitişe ulaş.', 'Hit the checkpoints in order before time runs out.')}${S.raceBest ? ' ' + tx(`En iyi: ${S.raceBest.toFixed(1)} sn`, `Best: ${S.raceBest.toFixed(1)}s`) : ''}</p><button class="btn" id="gRace" ${S.raceDay === G.day() || job || b.seized ? 'disabled' : ''}>${S.raceDay === G.day() ? tx('Yarın yeni yarış', 'New race tomorrow') : raceDesc()}</button></div>
  `, body => {
    body.querySelector('#gRep').onclick = () => { if (spend(rep)) { b.hp = 100; sfx('build'); garageMenu(); } };
    body.querySelector('#gTow').onclick = () => { if (b.seized) return toast(tx('Motor tefecide!', 'The bike is at the lender!')); if (spend(TOW_PRICE)) { const t = G.world.shops.find(s => s.type === 'tamirci'); Object.assign(b, { x: t.door.x - 1, z: t.door.z + 2.5 }); G.p.pushing = false; toast(tx('Motorun kapıda.', 'Your bike is outside.')); } };
    const up = body.querySelector('#gUp');
    Object.entries(UPGRADES).forEach(([k, u]) => {
      const lv = bk.up[k], price = u.prices[lv];
      const r = el('div', 'li', `<span>${nm(u)} <i class="lv">${'●'.repeat(lv)}${'○'.repeat(3 - lv)}</i></span>`);
      const btn = el('button', 'btn sm', lv >= 3 ? tx('MAKS', 'MAX') : money(price)); btn.disabled = lv >= 3;
      btn.onclick = () => { if (spend(price)) { bk.up[k]++; applyBike(); sfx('build'); save(); garageMenu(); } };
      r.appendChild(btn); up.appendChild(r);
    });
    const pt = body.querySelector('#gPaint');
    PAINTS.forEach(c => { const s = el('button', 'sw'); s.style.background = '#' + c.toString(16).padStart(6, '0'); s.onclick = () => { if (spend(400)) { bk.paint = c; applyBike(); sfx('build'); save(); } }; pt.appendChild(s); });
    const sm = body.querySelector('#gSmoke');
    SMOKES.forEach((s, i) => {
      const owned = (bk.smokes || [0]).includes(i);
      const b2 = el('button', 'sw smoke' + (bk.smoke === i ? ' sel' : ''), owned ? '' : `<small>${money(s.price)}</small>`); b2.style.background = '#' + s.c.toString(16).padStart(6, '0'); b2.title = nm(s);
      b2.onclick = () => { if (!owned) { if (!spend(s.price)) return; bk.smokes = [...(bk.smokes || [0]), i]; } bk.smoke = i; applyBike(); sfx('coin'); save(); garageMenu(); };
      sm.appendChild(b2);
    });
    body.querySelector('#gRace').onclick = () => { closePanel(); startRace(); };
    const st = body.querySelector('#gStunt');
    st.onclick = () => { closePanel(); const lv = S.stuntLvl; const isW = lv % 2 === 0; const need = isW ? 3 + Math.floor(lv / 2) * 2 : 2 + Math.floor(lv / 2) * 1.5; S.stuntDay = G.day(); startJob({ kind: 'stunt', stunt: isW ? 'wheelie' : 'drift', need, pay: 250 + lv * 100, label: isW ? tx(`${need} saniye tek teker yap`, `Do a ${need}s wheelie`) : tx(`${need} saniye drift at`, `Drift for ${need}s`) }); };
  });
}
function stuntDesc() { const lv = S.stuntLvl, isW = lv % 2 === 0; const need = isW ? 3 + Math.floor(lv / 2) * 2 : 2 + Math.floor(lv / 2) * 1.5; return (isW ? tx(`${need} sn tek teker`, `${need}s wheelie`) : tx(`${need} sn drift`, `${need}s drift`)) + ` — ${money(250 + lv * 100)}`; }
function raceDesc() { const lv = S.raceLvl; return tx(`${5 + Math.min(lv, 5)} nokta — ${money(400 + lv * 150)}`, `${5 + Math.min(lv, 5)} checkpoints — ${money(400 + lv * 150)}`); }
function startRace() {
  const lv = S.raceLvl, n = 5 + Math.min(lv, 5);
  const pts = []; let last = { x: G.p.x, z: G.p.z };
  for (let k = 0; k < n; k++) {
    let c, tries = 0;
    do { c = { x: roadLine((Math.random() * (N + 1)) | 0), z: roadLine((Math.random() * (N + 1)) | 0) }; tries++; }
    while (tries < 40 && (Math.hypot(c.x - last.x, c.z - last.z) < 45 || Math.hypot(c.x - last.x, c.z - last.z) > 140 || pts.some(q => q.x === c.x && q.z === c.z)));
    pts.push(c); last = c;
  }
  let dist = 0; last = { x: G.p.x, z: G.p.z }; for (const c of pts) { dist += Math.abs(c.x - last.x) + Math.abs(c.z - last.z); last = c; }
  const def = BIKES.find(d => d.id === S.bikes[S.active].id), v = Math.min(def.max, 30) * 0.62;
  const time = Math.round(dist / v + 8 - Math.min(lv, 8));
  S.raceDay = G.day();
  startJob({ kind: 'race', cps: pts, idx: 0, target: { ...pts[0], name: tx('1. nokta', 'Checkpoint 1') }, timeLeft: time, start: time, pay: 400 + lv * 150, label: tx(`Sokak yarışı 1/${n}`, `Street race 1/${n}`) });
  toast(tx('Yarış başladı! Sarı noktaları sırayla geç.', 'Race on! Hit the yellow markers in order.'), 2500);
}
function dealerMenu() {
  panel(tx('Motor Galerisi', 'Bike Dealer'), `<div class="list" id="dl"></div>`, body => {
    const dl = body.querySelector('#dl');
    BIKES.forEach(def => {
      const idx = S.bikes.findIndex(b => b.id === def.id), owned = idx >= 0, active = owned && idx === S.active;
      const r = el('div', 'li bikeli', `<span><b>${nm(def)}</b><small>${tx('Hız', 'Speed')} ${Math.round(def.max * 3.6)} ${tx('km/sa', 'km/h')} · ${tx('Depo', 'Tank')} ${def.tank}L</small></span>`);
      const btn = el('button', 'btn sm' + (active ? ' on' : ''), active ? tx('Kullanılıyor', 'In use') : owned ? tx('Seç', 'Select') : money(def.price));
      btn.disabled = active;
      btn.onclick = () => {
        if (S.seized) return toast(tx('Önce tefeciyle hesaplaş!', 'Settle with the lender first!'));
        if (!owned) { if (!spend(def.price)) return; S.bikes.push({ id: def.id, paint: null, smoke: 0, smokes: [0], up: { engine: 0, brake: 0, tire: 0 } }); S.active = S.bikes.length - 1; sfx('level'); }
        else S.active = idx;
        const keep = { ...G.bikeState }; applyBike(); Object.assign(G.bikeState, keep, { fuel: def.tank, hp: 100 });
        if (G.p.mode === 'bike') G.dismount();
        save(); dealerMenu();
      };
      r.appendChild(btn); dl.appendChild(r);
    });
  });
}
function estateTalk() {
  const nextH = S.house + 1;
  if (nextH >= HOUSES.length) return dialog('emlak', tx('Mahallenin en güzel evi sende. Tebrikler!', 'You own the best house in the neighborhood. Congrats!'));
  const h = HOUSES[nextH];
  dialog('emlak', tx(`Satılık evlerimiz var. Sıradaki: ${nm(h)} — ${money(h.price)}. Arsalar Meşe Sokak'ta, haritada ev simgesi.`, `We have houses for sale. Next up: ${nm(h)} — ${money(h.price)}. The plots are marked with a house icon on the map.`),
    [{ t: tx(`Satın al (${money(h.price)})`, `Buy (${money(h.price)})`), cls: 'good', dis: S.money < h.price, fn: () => { if (spend(h.price)) { S.house = nextH; G.world.buildHouse(nextH); sfx('level'); toast(tx('Tapu senin! Artık evde güvenle uyuyabilirsin.', 'The deed is yours! You can now sleep safely at home.'), 4000); save(); } } }, { t: tx('Sonra', 'Later') }]);
}
function plotMenu(pl) {
  if (S.house < pl.id) return estateTalk();
  panel(tx('Evim', 'My Home') + ' — ' + nm(HOUSES[pl.id]), `
    <div class="sect"><button class="btn" id="hSleep">${tx('Uyu (sabaha kadar)', 'Sleep (until morning)')}</button></div>
    <div class="sect"><h4>${tx('Mobilyalar (her biri uykuda bonus verir)', 'Furniture (each gives a sleep bonus)')}</h4><div class="list" id="hF"></div></div>`, body => {
    body.querySelector('#hSleep').onclick = () => { closePanel(); sleep(true); };
    const f = body.querySelector('#hF');
    FURNITURE.forEach(it => {
      const owned = S.furniture.includes(it.id);
      const r = el('div', 'li', `<span>${nm(it)}</span>`);
      const b = el('button', 'btn sm', owned ? '✓' : money(it.price)); b.disabled = owned;
      b.onclick = () => { if (spend(it.price)) { S.furniture.push(it.id); sfx('build'); save(); plotMenu(pl); } };
      r.appendChild(b); f.appendChild(r);
    });
  });
}
function coopMenu() {
  const d = G.day();
  const fed = S.fedDay === d;
  // günlük gelir
  let incomeMsg = '';
  if (S.pigeons > 0 && S.lastPigeonDay !== d && S.fedDay >= d - 1) { const inc = S.pigeons * (35 + Math.floor(Math.random() * 30)); S.lastPigeonDay = d; addMoney(inc); incomeMsg = tx(`Yavruları sattın: ${money(inc)}! `, `You sold the chicks: ${money(inc)}! `); }
  if (S.pigeons > 0 && S.fedDay < d - 2) { S.pigeons--; S.fedDay = d - 1; incomeMsg += tx('Aç kalan bir güvercin uçup gitti... ', 'A hungry pigeon flew away... '); }
  dialog('kid', incomeMsg + tx(`Güvercinlik senin abi! Taklacı sayısı: ${S.pigeons}/10. ${fed ? 'Bugün yem verildi.' : 'Bugün yem verilmedi!'} Beslersen her gün yavru satarsın.`, `The coop is yours! Tumblers: ${S.pigeons}/10. ${fed ? 'Fed today.' : 'Not fed today!'} Feed them and you can sell chicks every day.`),
    [{ t: tx(`Güvercin al (${money(PIGEON_PRICE)})`, `Buy pigeon (${money(PIGEON_PRICE)})`), dis: S.pigeons >= 10 || S.money < PIGEON_PRICE, fn: () => { if (spend(PIGEON_PRICE)) { S.pigeons++; if (S.fedDay < d - 1) S.fedDay = d - 1; sfx2('pigeon'); save(); } } },
     { t: tx(`Yem ver (${money(FEED_PRICE)})`, `Feed (${money(FEED_PRICE)})`), dis: fed || S.pigeons === 0, fn: () => { if (spend(FEED_PRICE)) { S.fedDay = d; sfx2('pigeon'); save(); } } }, { t: tx('Kapat', 'Close') }]);
}

/* ---------------- Menü ---------------- */
function openMenu() {
  const ni = nextInstallment();
  panel(tx('Menü', 'Menu'), `
    <div class="tabs"><button data-t="book" class="on">${tx('Defter', 'Notebook')}</button><button data-t="map">${tx('Harita', 'Map')}</button><button data-t="shop">${tx('Mağaza', 'Shop')}</button><button data-t="set">${tx('Ayarlar', 'Settings')}</button></div>
    <div class="tabc" id="tabc"></div>`, body => {
    const tabs = body.querySelectorAll('.tabs button'), tc = body.querySelector('#tabc');
    const show = t => {
      tabs.forEach(b => b.classList.toggle('on', b.dataset.t === t));
      if (t === 'book') {
        tc.innerHTML = `<h4>${tx('Tefeci Rıza\'ya borç', 'Debt to Rıza')}</h4>
          <div class="debtrow">${INSTALLMENTS.map((x, i) => `<div class="inst ${S.debtPaid[i] ? 'paid' : ''}"><b>${money(x.amt)}</b><small>${tx('Gün', 'Day')} ${x.day}</small>${S.debtPaid[i] ? '✓' : ''}</div>`).join('')}</div>
          ${S.seized ? `<p class="warn">${tx('Motoruna el konuldu! Tefeciye git.', 'Your bike was seized! Visit the lender.')}</p>` : ''}
          <h4>${tx('Aktif iş', 'Current job')}</h4><p>${job ? job.label : tx('Yok. Esnafla konuş, taksi durağına uğra ya da çetelere bak.', 'None. Talk to shopkeepers, visit the taxi stand, or check the gangs.')}</p>
          ${job ? `<button class="btn sm" id="cJob">${tx('İşi bırak', 'Abandon job')}</button>` : ''}
          <h4>${tx('Çeteler', 'Gangs')}</h4><p>${GANGS.map(g => `${nm(g)}: ${npc.rep[g.id] > 20 ? tx('Dost', 'Friendly') : npc.rep[g.id] < -20 ? tx('Düşman', 'Hostile') : tx('Tarafsız', 'Neutral')}`).join(' · ')}</p>
          <h4>${tx('İstatistik', 'Stats')}</h4><p>${tx('Tamamlanan iş', 'Jobs done')}: ${S.stats.jobs} · ${tx('Toplam kazanç', 'Total earned')}: ${money(S.stats.earned)}<br>${tx('En uzun tek teker', 'Best wheelie')}: ${S.stats.bestWheelie.toFixed(1)}s · ${tx('En uzun drift', 'Best drift')}: ${S.stats.bestDrift.toFixed(1)}s</p>
          <h4>${tx('Nasıl oynanır?', 'How to play')}</h4><p class="small">${tx('Esnafa teslimat yap, taksi durağından yolcu taşı, tefecinin kolilerini yürüyerek götür. Tek teker ve drift de para kazandırır. Taksitleri zamanında öde; yoksa motoruna el konur! Aç, susuz ve uykusuz kalma: bakkaldan yemek al, çeşmeden su iç, bankta ya da evinde uyu.', 'Deliver for shopkeepers, carry passengers from the taxi stand, walk the lender\'s parcels. Wheelies and drifts earn cash too. Pay installments on time or your bike gets seized! Eat at the grocer, drink at fountains, sleep on a bench or at home.')}</p>`;
        const cj = tc.querySelector('#cJob'); if (cj) cj.onclick = () => { cancelJob(); show('book'); };
      } else if (t === 'map') {
        tc.innerHTML = `<canvas id="bigmap" width="600" height="600"></canvas><div class="legend">🟡 ${tx('İş', 'Job')} · 🔧 ${tx('Tamirci', 'Mechanic')} · 💰 ${tx('Tefeci', 'Lender')} · ⛽ ${tx('Benzin', 'Fuel')} · 🚕 ${tx('Taksi', 'Taxi')} · 🏠 ${tx('Ev', 'Home')} · 🕊️ ${tx('Güvercin', 'Pigeons')}</div>`;
        drawBigMap(tc.querySelector('#bigmap'));
      } else if (t === 'shop') {
        tc.innerHTML = `<p class="small">${tx('Mahallede işler yavaş mı? Biraz harçlık al.', 'Business slow? Grab some cash.')}</p><div class="grid" id="iapg"></div>`;
        const g = tc.querySelector('#iapg');
        CONFIG.IAP.packs.forEach(pk => {
          const c = el('button', 'card iap' + (pk.tag ? ' ' + pk.tag : ''), `${pk.tag ? `<i class="tag">${pk.tag === 'popular' ? tx('Popüler', 'Popular') : tx('En iyi', 'Best value')}</i>` : ''}<b>${money(pk.coins * 10)}</b><small>${tx('oyun parası', 'in-game cash')}</small><em>${iap.prices[pk.id] || pk.fallback}</em>`);
          c.onclick = async () => { const r = await iap.buy(pk.id); if (r === 'failed' || r === 'unavailable') toast(tx('Satın alma yapılamadı.', 'Purchase failed.')); };
          g.appendChild(c);
        });
      } else {
        tc.innerHTML = `<div class="set">
          <label><span>${tx('Ses', 'Sound')}</span><input type="checkbox" id="sSnd" ${S.settings.sound ? 'checked' : ''}></label>
          <label><span>${tx('Titreşim', 'Vibration')}</span><input type="checkbox" id="sVib" ${S.settings.vib ? 'checked' : ''}></label>
          <label><span>${tx('Kamera', 'Camera')}</span><select id="sCam"><option value="tp">${tx('Arkadan', 'Third person')}</option><option value="fp">${tx('Birinci şahıs', 'First person')}</option></select></label>
          <label><span>${tx('Grafik (yeniden başlatınca)', 'Graphics (after restart)')}</span><select id="sQ"><option value="auto">${tx('Otomatik', 'Auto')}</option><option value="low">${tx('Düşük', 'Low')}</option><option value="mid">${tx('Orta', 'Medium')}</option><option value="high">${tx('Yüksek', 'High')}</option></select></label>
          <label><span>${tx('Dil', 'Language')}</span><select id="sL"><option value="tr">Türkçe</option><option value="en">English</option></select></label>
          <a class="btn sm" href="${CONFIG.PRIVACY_URL}" target="_blank">${tx('Gizlilik politikası', 'Privacy policy')}</a>
          <button class="btn sm" id="sRestore">${tx('Satın alımları geri yükle', 'Restore purchases')}</button>
        </div>`;
        const q = id => tc.querySelector(id);
        q('#sCam').value = S.settings.cam; q('#sQ').value = S.settings.quality; q('#sL').value = getLang();
        q('#sSnd').onchange = e => { S.settings.sound = audio.sound = e.target.checked; if (!audio.sound) engine(false); save(); };
        q('#sVib').onchange = e => { S.settings.vib = haptic.on = e.target.checked; save(); };
        q('#sCam').onchange = e => { S.settings.cam = G.camMode = e.target.value; save(); };
        q('#sQ').onchange = e => { S.settings.quality = e.target.value; save(); toast(tx('Oyunu yeniden başlatınca uygulanır.', 'Applies after restarting the game.')); };
        q('#sL').onchange = e => { S.settings.lang = e.target.value; save(); location.reload(); };
        q('#sRestore').onclick = () => iap.restore(false).then(() => toast(tx('Kontrol edildi.', 'Checked.')));
      }
    };
    tabs.forEach(b => b.onclick = () => { sfx('tap'); show(b.dataset.t); });
    show('book');
  });
}

/* ---------------- Harita ---------------- */
let mapBase = null;
function drawMapBase() {
  const s = 600; mapBase = document.createElement('canvas'); mapBase.width = mapBase.height = s;
  const g = mapBase.getContext('2d'), k = s / SIZE;
  g.fillStyle = '#3d3f45'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = (blockCenter(i) - B / 2 + HALF) * k, z = (blockCenter(j) - B / 2 + HALF) * k;
    const sp = Object.entries(SPECIAL).find(([, v]) => v.bx === i && v.bz === j);
    g.fillStyle = sp ? (sp[0] === 'park' ? '#5c8f3a' : sp[0] === 'square' ? '#b9ae99' : sp[0] === 'fuel' ? '#8a8a8a' : '#9b8462') : '#c9b99b';
    g.fillRect(x, z, B * k, B * k);
    if (!sp) { g.fillStyle = '#a8957a'; g.fillRect(x + 3.2 * k, z + 3.2 * k, (B - 6.4) * k, (B - 6.4) * k); g.fillStyle = '#c9b99b'; g.fillRect(x + 14.2 * k, z + 14.2 * k, (B - 28.4) * k, (B - 28.4) * k); }
  }
  // çete bölgeleri
  GANGS.forEach(gg => { const z = gg.zone; const x0 = (blockCenter(z.x0) - B / 2 + HALF) * k, z0 = (blockCenter(z.z0) - B / 2 + HALF) * k, x1 = (blockCenter(z.x1) + B / 2 + HALF) * k, z1 = (blockCenter(z.z1) + B / 2 + HALF) * k; g.fillStyle = gg.id === 'karga' ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.18)'; g.fillRect(x0, z0, x1 - x0, z1 - z0); });
}
function mapIcons() {
  const w = G.world, list = [];
  const sh = t => w.shops.find(s => s.type === t);
  list.push({ ...sh('tamirci').door, i: '🔧' }, { ...sh('tefeci').door, i: '💰' }, { ...sh('galeri').door, i: '🏍️' }, { ...sh('emlak').door, i: '🏢' });
  list.push({ ...w.fuelPumps[1], i: '⛽' }, { ...w.stands[0], i: '🚕' }, { ...w.coop, i: '🕊️' });
  w.plots.forEach(p => list.push({ ...p.door, i: S.house >= p.id ? '🏠' : '🏚️' }));
  GANGS.forEach(g => { const h = gangHome(g.id); list.push({ ...h, i: g.id === 'karga' ? '🐦‍⬛' : '🕊' }); });
  return list;
}
function jobTarget() {
  if (!job) return null;
  if (job.kind === 'taxi') return job.stage === 'pick' ? job.pickup : job.target;
  if (job.kind === 'gang') return job.targetPos;
  return job.target || null;
}
// dünyadaki hedef işareti: sarı ışık sütunu + dönen ok
let beam = null;
function updateBeam(dt) {
  if (!beam) {
    beam = new THREE.Group();
    const col = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
    col.position.y = 20; beam.add(col);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.2, 32), new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.25; beam.add(ring);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.2, 4), new THREE.MeshBasicMaterial({ color: 0xffb300 }));
    arrow.rotation.x = Math.PI; arrow.position.y = 3.2; beam.add(arrow); beam.userData.arrow = arrow;
    G.scene.add(beam);
  }
  const t = jobTarget();
  beam.visible = !!t;
  if (t) { beam.position.set(t.x, 0, t.z); const a = beam.userData.arrow; a.rotation.y += dt * 2.5; a.position.y = 3.2 + Math.sin(performance.now() / 300) * 0.3; }
}
function drawMini() {
  const c = UI.mctx, s = 200, p = G.p, scale = 1.25; // piksel / metre
  c.save(); c.clearRect(0, 0, s, s);
  c.beginPath(); c.arc(s / 2, s / 2, s / 2 - 2, 0, Math.PI * 2); c.clip();
  c.translate(s / 2, s / 2); c.rotate(p.mode === 'bike' ? p.h + Math.PI : (G.camYaw ?? p.h) + Math.PI);
  const k = mapBase.width / SIZE;
  c.drawImage(mapBase, (-HALF - p.x) * scale, (-HALF - p.z) * scale, SIZE * scale, SIZE * scale);
  c.scale(-1, 1);
  // işaretler
  c.font = '18px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const dot = (x, z, col, r = 5) => { c.fillStyle = col; c.beginPath(); c.arc(-(x - p.x) * scale, (z - p.z) * scale, r, 0, 7); c.fill(); };
  npc.cops.forEach(o => dot(o.x, o.z, Math.floor(performance.now() / 300) % 2 ? '#e53935' : '#1e88e5', 4));
  if (!G.bikeState.seized && p.mode !== 'bike') dot(G.bikeState.x, G.bikeState.z, '#ff7043', 5);
  for (const m of mapIcons()) {
    const dx = -(m.x - p.x) * scale, dz = (m.z - p.z) * scale;
    if (Math.hypot(dx, dz) > 92) continue;
    c.save(); c.translate(dx, dz); c.rotate(-(p.mode === 'bike' ? p.h + Math.PI : (G.camYaw ?? p.h) + Math.PI)); c.scale(-1, 1); c.scale(-1, 1); c.fillText(m.i, 0, 0); c.restore();
  }
  const jt = jobTarget();
  if (jt) {
    let dx = -(jt.x - p.x) * scale, dz = (jt.z - p.z) * scale; const d = Math.hypot(dx, dz);
    if (d > 88) { dx = dx / d * 88; dz = dz / d * 88; }
    c.fillStyle = '#ffd54f'; c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.arc(dx, dz, 7, 0, 7); c.fill(); c.stroke();
  }
  c.restore();
  // oyuncu oku
  c.save(); c.translate(s / 2, s / 2); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath(); c.fill(); c.stroke(); c.restore();
  c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 3; c.beginPath(); c.arc(s / 2, s / 2, s / 2 - 2, 0, 7); c.stroke();
}
function drawBigMap(cv) {
  const g = cv.getContext('2d'), s = cv.width, k = s / SIZE;
  g.drawImage(mapBase, 0, 0, s, s);
  g.font = '20px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const m of mapIcons()) g.fillText(m.i, (m.x + HALF) * k, (m.z + HALF) * k);
  const jt = jobTarget(); if (jt) { g.fillStyle = '#ffd54f'; g.strokeStyle = '#000'; g.lineWidth = 3; g.beginPath(); g.arc((jt.x + HALF) * k, (jt.z + HALF) * k, 10, 0, 7); g.fill(); g.stroke(); }
  const p = G.p; g.save(); g.translate((p.x + HALF) * k, (p.z + HALF) * k); g.rotate(-p.h + Math.PI);
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -12); g.lineTo(8, 9); g.lineTo(0, 5); g.lineTo(-8, 9); g.closePath(); g.fill(); g.stroke(); g.restore();
}

/* ---------------- HUD ---------------- */
let hudT = 0;
function updateHud(force) {
  if (!UI.hud) return;
  const p = G.p, b = G.bikeState;
  $('#hMoney').textContent = money(S.money);
  const c = G.clock(); $('#hClock').textContent = `${pad(c.h)}:${pad(c.m)}`; $('#hDay').textContent = tx(`${G.day()}. gün`, `Day ${G.day()}`);
  const ni = nextInstallment();
  $('#hDebt').innerHTML = S.seized ? `<span class="warn">${tx('Motor tefecide!', 'Bike seized!')}</span>` : ni ? `💰 ${money(ni.amt)} · ${tx('Gün', 'Day')} ${ni.day} 20:00` : tx('Borç yok 🎉', 'Debt free 🎉');
  const setBar = (cls, v) => { const i = UI.hud.querySelector(`.bar.${cls} i`); i.style.width = clamp(v, 0, 100) + '%'; i.parentElement.classList.toggle('low', v < 25); };
  setBar('hp', p.hp); setBar('hu', S.needs.hunger); setBar('th', S.needs.thirst); setBar('en', S.needs.energy);
  const onBike = p.mode === 'bike';
  $('#bikeBtns').style.display = onBike ? '' : 'none';
  $('#footBtns').style.display = onBike ? 'none' : '';
  const sp = $('#hSpeed'); sp.style.display = onBike ? '' : 'none';
  if (onBike) {
    sp.querySelector('b').textContent = Math.round(Math.abs(p.v) * 3.6);
    const def = G.bikeDef; sp.querySelector('.fuel i').style.width = (b.fuel / def.tank * 100) + '%'; sp.querySelector('.fuel').classList.toggle('low', b.fuel / def.tank < 0.2);
    sp.querySelector('.bhp i').style.width = b.hp + '%';
  }
  const wb = $('#hWheelie');
  if (onBike && p.pitch > 0.05) { wb.style.display = ''; wb.querySelector('i').style.left = clamp(p.pitch / 1.38 * 100, 0, 100) + '%'; wb.querySelector('em').textContent = G.stunt.wheelieT > 0 ? G.stunt.wheelieT.toFixed(1) + 's' : ''; } else wb.style.display = 'none';
  $('#hStars').innerHTML = npc.wanted > 0.01 ? '★'.repeat(Math.ceil(npc.wanted)).split('').map((s, i) => `<i class="${i < Math.floor(npc.wanted) ? '' : 'dim'}">★</i>`).join('') : '';
  // görev
  const o = $('#hObj');
  if (job) {
    const t = jobTarget(); const d = t ? Math.round(Math.hypot(t.x - p.x, t.z - p.z)) : 0;
    let extra = '';
    if (job.kind === 'gang') extra = ` (${job.count}/${job.need})`;
    if (job.kind === 'taxi' && job.stage === 'pick') extra = tx(' — yolcuyu al', ' — pick up passenger');
    if (job.kind === 'koli') extra = ` · ${tx('Şüphe', 'Suspicion')} ${Math.round(job.sus || 0)}%`;
    o.innerHTML = `<b>${job.label}${extra}</b>${t && job.kind !== 'stunt' ? `<span>${d} m</span>` : ''}${job.timeLeft != null ? `<span class="${job.timeLeft < 10 ? 'warn' : ''}">⏱ ${Math.max(0, Math.ceil(job.timeLeft))}s</span>` : ''}`;
    o.style.display = '';
  } else if (S.tut < 3) {
    o.innerHTML = `<b>${[tx('Motoruna bin (🏍️ / Q)', 'Get on your bike (🏍️ / Q)'), tx('Bir esnafla konuş ve iş al', 'Talk to a shopkeeper for work'), tx('İlk taksidi biriktir: Tefeci Rıza (💰)', 'Save up for the first installment: Rıza (💰)')][S.tut]}</b>`; o.style.display = '';
  } else o.style.display = 'none';
  // bağlam düğmesi
  const ctx = contextAction(); const ce = $('#hCtx'), ba = $('#bAct');
  if (ctx && p.mode === 'foot') { ce.textContent = ctx.label; ce.style.display = ''; ba.classList.add('ready'); } else { ce.style.display = 'none'; ba.classList.remove('ready'); }
  ce.onclick = () => doContext();
}

/* ---------------- Döngü ---------------- */
let last = 0, dtS = 0, needT = 0; const perf = { n: 0, sum: 0 };
function loop(now) {
  requestAnimationFrame(loop);
  try { frame(now); } catch (e) { console.error(e); }
}
function frame(now) {
  // kare süresi dalgalanmasını yumuşat (titreme olmasın)
  const raw = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
  dtS = dtS ? dtS + (raw - dtS) * 0.25 : raw; const dt = dtS;
  readInput();
  const before = G.time;
  if (!G.paused) {
    G.update(dt);
    npc.update(G.paused ? 0 : dt);
    updateJob(dt); updateBeam(dt);
    // ihtiyaçlar
    const k = dt / DAY_LEN;
    S.needs.hunger = Math.max(0, S.needs.hunger - k * 70);
    S.needs.thirst = Math.max(0, S.needs.thirst - k * 95);
    S.needs.energy = Math.max(0, S.needs.energy - k * (G.p.mode === 'foot' && G.p.v > 3 ? 120 : 75));
    if (S.needs.hunger <= 0 || S.needs.thirst <= 0) G.p.hp = Math.max(1, G.p.hp - dt * 0.8);
    else if (G.p.hp < 100 && S.needs.hunger > 40) G.p.hp = Math.min(100, G.p.hp + dt * 0.25);
    if (S.needs.energy <= 0 && G.p.mode === 'bike' && Math.random() < dt * 0.05) toast(tx('Uykun geldi, gözlerin kapanıyor... Bir yerde uyu!', 'You\'re falling asleep... Find somewhere to sleep!'));
    checkDebt(before);
    // yolcu
    if (passenger && G.bike) {
      const b = G.bike; b.body.updateWorldMatrix(true, false);
      const wp = b.seatPos.clone().add(new THREE.Vector3(0, 0.04 - (passenger.seatDrop ?? 0.95), -0.42)).applyMatrix4(b.body.matrixWorld);
      passenger.root.position.copy(wp);
      passenger.root.quaternion.copy(b.body.getWorldQuaternion(new THREE.Quaternion())); passenger.update(dt, 0);
      passenger.root.visible = G.p.mode === 'bike';
    }
    if (G.p.mode === 'bike') { const st = G.stats(); engineSet(Math.abs(G.p.v) / st.max, G.input.gas, G.bikeDef.max > 30 ? 1.3 : 1); }
    // eğitim
    if (S.tut === 0 && G.p.mode === 'bike') S.tut = 1;
    if (S.tut === 1 && job) S.tut = 2;
    if (S.tut === 2 && S.debtPaid[0]) S.tut = 3;
    S.stats.km += Math.abs(G.p.v) * dt / 1000;
  }
  G.render();
  // performans izleme: yavaş cihazda grafiği otomatik düşür
  if (perf.n < 400 && !G.paused) { perf.n++; perf.sum += dt; if (perf.n === 400 && perf.sum / 400 > 1 / 26 && S.settings.quality === 'auto') { G.renderer.setPixelRatio(1); G.renderer.shadowMap.enabled = false; G.sun.castShadow = false; G.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); S.settings.quality = 'low'; save(); } }
  hudT -= dt; if (hudT <= 0) { hudT = 0.1; updateHud(); drawMini(); }
}

function intro() {
  dialog('tefeci', tx('Hoş geldin delikanlı! Kırmızı CG\'yi senin için aldım: ₺7.500. Beş taksitte ödeyeceksin, ilki 2. gün akşam 8\'de. Gecikirsen motora el koyarım, ona göre!', 'Welcome, kid! I bought you the Red CG: ₺7,500. You\'ll pay me back in five installments, the first on day 2 at 8 PM. Miss one and I take the bike!'),
    [{ t: tx('Anlaştık Rıza Abi', 'Deal, Rıza'), fn: () => {
      dialog('tamirci', tx('Motorun kapının önünde. Esnafa iş yap, taksi durağından yolcu taşı, tek teker at, para kazan. Benzini bitirme, Akaryakıt haritada ⛽!', 'Your bike is outside. Do jobs for the shopkeepers, carry passengers from the taxi stand, pull wheelies, make money. Don\'t run out of fuel — the station is ⛽ on the map!'), [{ t: tx('Hadi bakalım!', 'Let\'s go!'), fn: () => { S.tut = Math.max(S.tut, 0); save(); } }]);
      return 'keep';
    } }]);
}

boot();
