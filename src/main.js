import './style.css';
import './akin.css';
import { RW, SPEED, genLevel, applyOp, opText, opGood, UPG, upgCost, upgDesc, powerOf, lordDmg, levelReward, startArmy } from './game.js';
import { tx, nm, setLang, detectLang, getLang } from './i18n.js';
import { loadSave, writeSave, nativeSetup, ads, iap, haptic, onBack, onPause, exitApp, NATIVE } from './platform.js';
import { askBirthYear } from './agegate.js';
import { sfx, setMusic, audio, unlockAudio } from './audio.js';
import { CONFIG } from './config.js';

/* ---------------- Kayıt ---------------- */
const DAY = () => new Date().toISOString().slice(0, 10);
let D = null;
function defaults() {
  return { v: 1, level: 1, coins: 0, up: { start: 0, power: 0, income: 0, lord: 0 }, best: 0, noAds: false,
    sound: true, music: true, vibra: true, birthYear: 0, login: { last: '', streak: 0 }, adDay: '', adCount: 0, wins: 0, runs: 0, tut: true };
}
function sanitize(d) {
  const b = defaults();
  if (!d || typeof d !== 'object') return null;
  const o = { ...b, ...d, up: { ...b.up, ...(d.up || {}) }, login: { ...b.login, ...(d.login || {}) } };
  for (const k of Object.keys(o.up)) o.up[k] = Math.max(0, Math.min(200, Math.floor(+o.up[k] || 0)));
  o.level = Math.max(1, Math.floor(+o.level || 1)); o.coins = Math.max(0, Math.floor(+o.coins || 0));
  return o;
}
let saveT = 0;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => writeSave(D), 300); };
const saveNow = () => { clearTimeout(saveT); writeSave(D); };

/* ---------------- Görseller ---------------- */
const IMG = {};
const SPR = ['p_sword', 'p_archer', 'p_knight', 'p_lord', 'e_axe', 'e_archer', 'boss', 'fort', 'gate_b', 'gate_r', 'tree', 'pine', 'rock', 'spikes', 'barrels', 'tower'];
const ICN = ['coin', 'gem', 'sword', 'shield', 'heart', 'troops', 'crown', 'chest'];
function loadImg(src) { return new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }); }
async function loadAll() {
  await Promise.all([
    ...SPR.map(async k => IMG[k] = await loadImg(`spr/${k}.webp`)),
    ...['road', 'grass'].map(async k => IMG[k] = await loadImg(`spr/${k}.webp`))
  ]);
}
const icon = (k, c = 'ic') => `<img class="${c}" src="ic/${k}.webp" alt="">`;

/* ---------------- Tuval ---------------- */
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, PAT = {};
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
}
window.addEventListener('resize', resize);

/* ---------------- Kamera / izdüşüm ---------------- */
const cam = { z: 0, x: 0, h: 8.5, back: 12.5 };
let HOR = 0, F = 0;
function proj(x, z) {
  const dz = z - cam.z;
  if (dz < 0.6) return null;
  const s = F / dz;
  return { x: W / 2 + (x - cam.x) * s, y: HOR + cam.h * s, s };
}

/* ---------------- Oyun durumu ---------------- */
let L = null;            // seviye
let mode = 'menu';       // menu | run | fight | boss | win | lose
const army = { n: 0, x: 0, tx: 0, z: 0, slots: [], lastGateN: 0, revived: false, coinsRun: 0, bossDmgT: 0 };
let boss = null;
const fx = [];           // efektler
const pops = [];         // yüzen yazılar
let shake = 0, time = 0;

function startLevel() {
  L = genLevel(D.level, D.up);
  army.n = startArmy(D.up.start); army.x = 0; army.tx = 0; army.z = 0; army.slots = [];
  army.lastGateN = army.n; army.revived = false; army.coinsRun = 0;
  boss = { hp: L.bossHp, max: L.bossHp, z: L.len, x: 0, hitT: 0, atkT: 0, dead: false, anim: 0 };
  fx.length = 0; pops.length = 0;
  cam.z = -cam.back; cam.x = 0;
  syncSlots(true);
}

// Kalabalık yerleşimi (ayçiçeği dizilimi)
const MAXDRAW = 160;
function syncSlots(snap) {
  const want = Math.min(MAXDRAW, Math.max(0, Math.round(army.n)));
  while (army.slots.length < want) {
    const i = army.slots.length;
    const type = i === 0 ? 'p_lord' : i % 11 === 6 ? 'p_knight' : i % 4 === 2 ? 'p_archer' : 'p_sword';
    army.slots.push({ i, type, ox: 0, oz: 0, x: army.x, z: army.z - 2, ph: Math.random() * 6.28 });
  }
  if (army.slots.length > want) {
    const removed = army.slots.splice(want);
    for (const s of removed.slice(0, 18)) fx.push({ k: 'puff', x: s.x, z: s.z, t: 0, c: '#9fc3ff' });
  }
  const sp = 0.52;
  for (const s of army.slots) {
    const r = s.i === 0 ? 0 : sp * Math.sqrt(s.i + 0.6);
    const a = s.i * 2.39996;
    s.ox = Math.cos(a) * r; s.oz = Math.sin(a) * r * 0.85;
    if (snap) { s.x = army.x + s.ox; s.z = army.z + s.oz; }
  }
}
const armyRadius = () => 0.52 * Math.sqrt(Math.min(MAXDRAW, army.n) + 0.6) + 0.4;

function addPop(text, x, z, color = '#fff', big = false) { pops.push({ text, x, z, t: 0, color, big }); }

/* ---------------- Güncelleme ---------------- */
function kill(n, reason) {
  if (n <= 0) return;
  army.n = Math.max(0, army.n - n);
  syncSlots();
  if (reason === 'spike') shake = Math.max(shake, 0.25);
}

function update(dt) {
  time += dt;
  if (mode === 'run' || mode === 'fight') {
    // Yönlendirme
    const lim = Math.max(0.3, RW - Math.min(armyRadius(), RW * 0.85) * 0.75);
    army.tx = Math.max(-lim, Math.min(lim, army.tx));
    army.x += (army.tx - army.x) * Math.min(1, dt * 10);
    let spd = SPEED * (mode === 'fight' ? 0.18 : 1);
    if (D.tut && army.z < 22) spd *= 0.75;
    army.z += spd * dt;
    // Nesneler
    let fighting = false;
    for (const o of L.objs) {
      if (o.kind === 'gate' && !o.used && army.z >= o.z) {
        o.used = true;
        const op = o.ops[army.x < 0 ? 0 : 1];
        const before = army.n;
        army.n = applyOp(army.n, op);
        army.lastGateN = Math.max(army.lastGateN, army.n);
        syncSlots();
        const good = army.n >= before;
        addPop(opText(op), army.x, army.z + 2, good ? '#7fd3ff' : '#ff8a80', true);
        sfx(good ? 'coin' : 'bad'); if (good) haptic.tap();
        fx.push({ k: 'ring', x: army.x, z: army.z, t: 0, c: good ? '#4fc3ff' : '#ff5252' });
        if (army.n <= 0) return lose();
      } else if (o.kind === 'coin' && !o.taken && Math.abs(army.z - o.z) < 1 && Math.abs(army.x - o.x) < armyRadius() + 0.5) {
        o.taken = true; army.coinsRun += 5; sfx('coin');
        fx.push({ k: 'spark', x: o.x, z: o.z, t: 0, c: '#ffd54f' });
      } else if (o.kind === 'spikes' && !o.hit && army.z >= o.z) {
        o.hit = true;
        let inside = 0;
        for (const s of army.slots) if (s.x > o.x0 - 0.2 && s.x < o.x1 + 0.2) inside++;
        const frac = army.slots.length ? inside / army.slots.length : 0;
        const lost = Math.round(army.n * frac * 0.6);
        if (lost > 0) { kill(lost, 'spike'); addPop('-' + lost, (o.x0 + o.x1) / 2, o.z, '#ff8a80', true); sfx('bad'); haptic.good(); }
        if (army.n <= 0) return lose();
      } else if (o.kind === 'squad' && o.n > 0) {
        const gap = o.z - army.z;
        // Okçular uzaktan atış yapar
        if (o.type === 'archer' && gap > 2 && gap < 26) {
          o.shootT -= dt;
          if (o.shootT <= 0) {
            o.shootT = 1.1;
            fx.push({ k: 'arrow', x: o.x, z: o.z, tx: army.x, tz: army.z, t: 0 });
            const dmg = Math.max(1, Math.round(o.n * 0.12));
            setTimeout(() => { if (mode === 'run' || mode === 'fight') { kill(dmg); if (army.n <= 0) lose(); } }, 380);
          }
        }
        // Düşman orduya yürür
        if (gap < 16 && gap > 0) { o.state = 'charge'; o.z -= dt * (o.fort ? 1.5 : 3.5); o.x += (army.x - o.x) * dt * 0.8; }
        const reach = armyRadius() + enemyRadius(o) * 0.8;
        if (Math.abs(o.z - army.z) < reach) {
          fighting = true;
          o.state = 'fight';
          // Karşılıklı kayıp
          o.acc = (o.acc || 0) + dt;
          while (o.acc > 0.09 && o.n > 0 && army.n > 0) {
            o.acc -= 0.09;
            const rate = Math.max(1, Math.min(o.n, army.n) * 0.09);
            const P = powerOf(D.up.power) * (o.type === 'brute' ? 0.7 : 1);
            const eLoss = Math.min(o.n, Math.max(1, Math.round(rate * P)));
            const aLoss = Math.min(army.n, Math.max(1, Math.round(rate / P)));
            o.n -= eLoss; kill(aLoss);
            if (Math.random() < 0.5) fx.push({ k: 'clash', x: (o.x + army.x) / 2 + (Math.random() - 0.5) * 2, z: (o.z + army.z) / 2, t: 0 });
          }
          if (Math.random() < dt * 8) sfx('tap');
          shake = Math.max(shake, 0.08);
          if (army.n <= 0) return lose();
          if (o.n <= 0) { addPop(tx('Zafer!', 'Victory!'), o.x, o.z, '#ffe082'); sfx('build'); haptic.good(); for (let i = 0; i < 8; i++) fx.push({ k: 'puff', x: o.x + (Math.random() - 0.5) * 3, z: o.z, t: -i * 0.03, c: '#ff8a80' }); }
        }
      }
    }
    mode = fighting ? 'fight' : 'run';
    // Kaleye vardı
    if (army.z >= L.len - 8) { army.z = L.len - 8; mode = 'boss'; sfx('open'); }
  } else if (mode === 'boss') {
    const bz = L.len;
    // Ordu kaleye yaklaşır
    if (army.z < bz - 4.5) army.z += dt * 3;
    army.x += (0 - army.x) * dt * 2;
    boss.atkT -= dt; boss.hitT -= dt; boss.anim += dt;
    // Askerler saldırır
    army.bossDmgT += dt;
    while (army.bossDmgT > 0.25 && army.n > 0 && !boss.dead) {
      army.bossDmgT -= 0.25;
      const dmg = Math.max(1, Math.round(army.n * 0.35 * powerOf(D.up.power) * lordDmg(D.up.lord)));
      boss.hp -= dmg; boss.hitT = 0.12;
      if (Math.random() < 0.7) fx.push({ k: 'clash', x: (Math.random() - 0.5) * 3, z: bz - 1.5, t: 0 });
    }
    if (boss.atkT <= 0 && !boss.dead) {
      boss.atkT = 1.0;
      const k = Math.max(1, Math.round(boss.max * 0.03 + D.level * 0.3));
      kill(Math.min(army.n, k));
      shake = 0.35; sfx('bad'); haptic.good();
      fx.push({ k: 'ring', x: 0, z: bz - 3, t: 0, c: '#ff7043' });
    }
    if (boss.hp <= 0 && !boss.dead) { boss.dead = true; boss.hp = 0; setTimeout(win, 900); sfx('level'); shake = 0.5; for (let i = 0; i < 20; i++) fx.push({ k: 'puff', x: (Math.random() - 0.5) * 5, z: bz + Math.random() * 2, t: -i * 0.03, c: '#ffd180' }); }
    else if (army.n <= 0 && !boss.dead) return lose();
  }
  // Asker pozisyonları
  const fightBoost = mode === 'fight' || mode === 'boss';
  for (const s of army.slots) {
    const tx_ = army.x + s.ox, tz = army.z + s.oz;
    s.x += (tx_ - s.x) * Math.min(1, dt * 7);
    s.z += (tz - s.z) * Math.min(1, dt * 7);
    s.ph += dt * (fightBoost ? 18 : 13);
  }
  // Kamera
  const back = cam.back + Math.min(7, Math.sqrt(Math.max(1, army.n)) * 0.3);
  const targetZ = (mode === 'menu' ? -back : army.z - back - (mode === 'boss' || mode === 'win' ? 7 : 0));
  cam.z += (targetZ - cam.z) * Math.min(1, dt * 6);
  cam.x += (army.x * 0.45 - cam.x) * Math.min(1, dt * 4);
  cam.h += ((8.5 + Math.min(5, Math.sqrt(Math.max(1, army.n)) * 0.2) + (mode === 'boss' ? 3 : 0)) - cam.h) * Math.min(1, dt * 3);
  for (const f of fx) f.t += dt;
  for (let i = fx.length - 1; i >= 0; i--) if (fx[i].t > 0.9) fx.splice(i, 1);
  for (const p of pops) p.t += dt;
  for (let i = pops.length - 1; i >= 0; i--) if (pops[i].t > 1.2) pops.splice(i, 1);
  shake = Math.max(0, shake - dt);
}
const enemyRadius = o => 0.5 * Math.sqrt(Math.min(60, o.n) + 0.6) + (o.type === 'brute' ? 0.8 : 0.3);

/* ---------------- Çizim ---------------- */
function drawGround() {
  const g = ctx.createLinearGradient(0, 0, 0, HOR);
  g.addColorStop(0, '#5ea8ff'); g.addColorStop(1, '#cfe8ff');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HOR + 2);
  // uzak tepeler
  ctx.fillStyle = '#7fb56a';
  ctx.beginPath(); ctx.moveTo(0, HOR);
  for (let x = 0; x <= W; x += 20) ctx.lineTo(x, HOR - 10 - 8 * Math.sin(x * 0.012 + 1) - 6 * Math.sin(x * 0.031));
  ctx.lineTo(W, HOR + 2); ctx.lineTo(0, HOR + 2); ctx.fill();
  const step = 3;
  const gp = PAT.grass, rp = PAT.road;
  for (let y = Math.ceil(HOR) + 1; y < H; y += step) {
    const dz = cam.h * F / (y - HOR);
    const s = F / dz;
    const z = cam.z + dz;
    if (gp) {
      const k = s / 64;                      // çim dokusu: 8 m = 512 px
      gp.setTransform(new DOMMatrix([k, 0, 0, k, W / 2 - cam.x * s, y - z * 64 * k]));
      ctx.fillStyle = gp;
    } else ctx.fillStyle = '#6fbf5a';
    ctx.fillRect(0, y, W, step);
    if (L && z > L.len + 4) continue;
    const l = W / 2 + (-RW - cam.x) * s, r = W / 2 + (RW - cam.x) * s;
    if (rp) {
      const k = (r - l) / 512;
      rp.setTransform(new DOMMatrix([k, 0, 0, k, l, y - (z / (2 * RW)) * 512 * k]));
      ctx.fillStyle = rp;
    } else ctx.fillStyle = '#c9b48a';
    ctx.fillRect(l, y, r - l, step);
    // yol kenarı
    ctx.fillStyle = 'rgba(70,50,30,.55)';
    const e = Math.max(1, s * 0.18);
    ctx.fillRect(l - e, y, e, step); ctx.fillRect(r, y, e, step);
  }
  // uzak sis
  const fg = ctx.createLinearGradient(0, HOR, 0, HOR + 60);
  fg.addColorStop(0, 'rgba(207,232,255,.9)'); fg.addColorStop(1, 'rgba(207,232,255,0)');
  ctx.fillStyle = fg; ctx.fillRect(0, HOR, W, 60);
}

function sprite(img, x, z, hM, opts = {}) {
  if (!img) return null;
  const p = proj(x, z); if (!p) return null;
  const h = hM * p.s, w = h * img.width / img.height;
  if (p.y - h > H || p.y < HOR - 5 || p.x + w < -50 || p.x - w > W + 50) return p;
  const bob = opts.bob || 0;
  ctx.save();
  if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
  if (opts.flash) ctx.filter = 'brightness(2.2)';
  if (opts.flip) { ctx.translate(p.x, 0); ctx.scale(-1, 1); ctx.drawImage(img, -w / 2, p.y - h - bob * p.s, w, h); }
  else ctx.drawImage(img, p.x - w / 2, p.y - h - bob * p.s, w, h);
  ctx.restore();
  return p;
}
function shadow(x, z, rM) {
  const p = proj(x, z); if (!p) return;
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rM * p.s, rM * p.s * 0.35, 0, 0, 6.283); ctx.fill();
}
function bubble(text, x, y, bg, size = 16) {
  ctx.font = `900 ${size}px Poppins, system-ui, sans-serif`;
  const w = ctx.measureText(text).width + size * 1.1, h = size * 1.5;
  ctx.fillStyle = bg; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}

function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  HOR = H * 0.27; F = H * 0.95;
  const sh = shake > 0 ? (Math.random() - 0.5) * shake * 14 : 0;
  ctx.translate(sh, sh * 0.5);
  drawGround();
  if (!L) return;
  // Çizim listesi (uzaktan yakına)
  const list = [];
  const zMin = cam.z + 0.8, zMax = cam.z + 95;
  for (const d of L.deco) if (d.z > zMin && d.z < zMax) list.push(d);
  for (const o of L.objs) if (o.z > zMin - 2 && o.z < zMax) list.push(o);
  list.push({ kind: 'fort', z: L.len + 3 });
  if (L.len > zMin && L.len < zMax + 10) list.push({ kind: 'boss', z: L.len - 0.5 });
  for (const s of army.slots) list.push({ kind: 'sol', s, z: s.z });
  list.sort((a, b) => b.z - a.z);
  for (const o of list) drawObj(o);
  // Efektler
  for (const f of fx) drawFx(f);
  // Ordu sayısı balonu
  if (mode !== 'menu' && army.n > 0) {
    const p = proj(army.x, army.z + armyRadius() * 0.6);
    if (p) bubble(String(Math.round(army.n)), p.x, Math.max(90, p.y - 2.3 * p.s), '#1e6ee8', 20);
  }
  for (const pp of pops) {
    const p = proj(pp.x, pp.z); if (!p) continue;
    const a = 1 - pp.t / 1.2;
    ctx.globalAlpha = Math.max(0, a);
    ctx.font = `900 ${pp.big ? 34 : 22}px Poppins, system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.6)';
    const y = p.y - 3 * p.s - pp.t * 60;
    ctx.strokeText(pp.text, p.x, y); ctx.fillStyle = pp.color; ctx.fillText(pp.text, p.x, y);
    ctx.globalAlpha = 1;
  }
  // İlerleme çubuğu
  if (mode !== 'menu') {
    const w = Math.min(260, W * 0.6), x = (W - w) / 2, y = 54 + (window.__safeTop || 0);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.roundRect(x, y, w, 10, 5); ctx.fill();
    ctx.fillStyle = '#ffd54f'; ctx.beginPath(); ctx.roundRect(x, y, w * Math.min(1, army.z / L.len), 10, 5); ctx.fill();
  }
}

function drawObj(o) {
  switch (o.kind) {
    case 'deco': {
      const map = { tree: ['tree', 3.6], pine: ['pine', 4.2], rock: ['rock', 1.6], barrels: ['barrels', 1.5], tower: ['tower', 6.5] };
      const [k, h] = map[o.k]; sprite(IMG[k], o.x, o.z, h * o.sz); break;
    }
    case 'gate': {
      if (o.z < cam.z + 1 || (o.used && o.z < army.z + 1.5)) return;
      for (let i = 0; i < 2; i++) {
        const op = o.ops[i];
        const cx = i === 0 ? -RW / 2 : RW / 2;
        const img = IMG[opGood(op) ? 'gate_b' : 'gate_r'];
        const p = proj(cx, o.z); if (!p) continue;
        const wM = RW * 1.02, hM = wM * (img ? img.height / img.width : 0.7);
        if (img) { ctx.globalAlpha = o.used ? 0.35 : 1; ctx.drawImage(img, p.x - wM * p.s / 2, p.y - hM * p.s, wM * p.s, hM * p.s); ctx.globalAlpha = 1; }
        const fs = Math.max(10, Math.min(64, p.s * 1.15));
        ctx.font = `900 ${fs}px Poppins, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = fs * 0.14; ctx.strokeStyle = 'rgba(0,0,0,.55)';
        const ty = p.y - hM * p.s * 0.52;
        ctx.strokeText(opText(op), p.x, ty); ctx.fillStyle = '#fff'; ctx.fillText(opText(op), p.x, ty);
      }
      break;
    }
    case 'coin': if (!o.taken) { const p = sprite(ICO.coin, o.x, o.z, 0.9, { bob: 0.3 + Math.sin(time * 4 + o.z) * 0.15 }); } break;
    case 'spikes': {
      const n = Math.max(1, Math.round((o.x1 - o.x0) / 1.4));
      for (let i = 0; i < n; i++) sprite(IMG.spikes, o.x0 + (i + 0.5) * (o.x1 - o.x0) / n, o.z, 1.3);
      break;
    }
    case 'squad': {
      if (o.n <= 0) return;
      const img = IMG[o.type === 'archer' ? 'e_archer' : 'e_axe'];
      const show = Math.min(60, o.n);
      if (o.type === 'brute') sprite(IMG.boss, o.x, o.z + 0.6, 3.2, { bob: Math.abs(Math.sin(time * 6)) * 0.1 });
      for (let i = show - 1; i >= 0; i--) {
        const r = 0.5 * Math.sqrt(i + 0.6), a = i * 2.39996 + 0.7;
        const x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r * 0.85;
        sprite(img, x, z, 1.25, { bob: o.state !== 'idle' ? Math.abs(Math.sin(time * 14 + i)) * 0.12 : 0 });
      }
      const p = proj(o.x, o.z);
      if (p) bubble(String(Math.round(o.n)), p.x, p.y - (2.4 + enemyRadius(o) * 0.4) * p.s, o.fort ? '#8e24aa' : '#e53935', Math.max(11, Math.min(18, p.s * 0.5)));
      break;
    }
    case 'sol': {
      const s = o.s; if (!s) return;
      shadow(s.x, s.z, s.type === 'p_knight' ? 0.55 : 0.35);
      const h = s.type === 'p_knight' ? 1.9 : s.type === 'p_lord' ? 1.75 : 1.3;
      sprite(IMG[s.type], s.x, s.z, h, { bob: Math.abs(Math.sin(s.ph)) * 0.14 });
      break;
    }
    case 'fort': sprite(IMG.fort, 0, o.z, 9.5); break;
    case 'boss': {
      if (!boss || boss.dead) return;
      const p = sprite(IMG.boss, 0, o.z, 4.6, { bob: Math.abs(Math.sin(boss.anim * 3)) * 0.2, flash: boss.hitT > 0 });
      if (p && (mode === 'boss' || army.z > L.len - 30)) {
        const w = Math.max(80, 5 * p.s), y = p.y - 5.2 * p.s;
        ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.roundRect(p.x - w / 2, y, w, 12, 6); ctx.fill();
        ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.roundRect(p.x - w / 2 + 2, y + 2, (w - 4) * Math.max(0, boss.hp / boss.max), 8, 4); ctx.fill();
      }
      break;
    }
  }
}
const ICO = {};
function drawFx(f) {
  if (f.t < 0) return;
  const a = 1 - f.t / 0.9;
  if (f.k === 'arrow') {
    const k = Math.min(1, f.t / 0.38);
    const x = f.x + (f.tx - f.x) * k, z = f.z + (f.tz - f.z) * k;
    const p = proj(x, z); if (!p) return;
    const y = p.y - (1.5 + Math.sin(k * 3.14) * 2.5) * p.s;
    if (k < 1) { ctx.strokeStyle = '#5d4037'; ctx.lineWidth = Math.max(1.5, p.s * 0.05); ctx.beginPath(); ctx.moveTo(p.x, y); ctx.lineTo(p.x + p.s * 0.35, y - p.s * 0.2); ctx.stroke(); }
    return;
  }
  const p = proj(f.x, f.z); if (!p) return;
  ctx.globalAlpha = Math.max(0, a);
  if (f.k === 'ring') {
    ctx.strokeStyle = f.c; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, (1 + f.t * 5) * p.s, (1 + f.t * 5) * p.s * 0.35, 0, 0, 6.283); ctx.stroke();
  } else if (f.k === 'puff' || f.k === 'spark') {
    ctx.fillStyle = f.c;
    for (let i = 0; i < 5; i++) { const an = i * 1.26 + f.z; const r = f.t * 1.6 * p.s; ctx.beginPath(); ctx.arc(p.x + Math.cos(an) * r, p.y - p.s * (0.8 + f.t) + Math.sin(an) * r * 0.5, Math.max(2, p.s * 0.18 * a), 0, 6.283); ctx.fill(); }
  } else if (f.k === 'clash') {
    ctx.fillStyle = '#fff59d';
    const r = p.s * (0.3 + f.t * 0.8);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const an = i * 0.785; const rr = i % 2 ? r * 0.4 : r; ctx.lineTo(p.x + Math.cos(an) * rr, p.y - p.s * 1 + Math.sin(an) * rr); }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/* ---------------- Dokunma ---------------- */
let drag = null;
cv.addEventListener('pointerdown', e => {
  unlockAudio();
  if (mode === 'menu') { if (!document.querySelector('.panel')) go(); return; }
  drag = { x: e.clientX, ax: army.tx };
});
window.addEventListener('pointermove', e => {
  if (!drag || (mode !== 'run' && mode !== 'fight')) return;
  army.tx = drag.ax + (e.clientX - drag.x) / W * RW * 3.2;
});
window.addEventListener('pointerup', () => drag = null);
window.addEventListener('pointercancel', () => drag = null);

/* ---------------- Arayüz ---------------- */
const $ = s => document.querySelector(s);
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function fmt(n) { n = Math.floor(n); if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.0', '') + 'M'; if (n >= 1e4) return (n / 1e3).toFixed(1).replace('.0', '') + (getLang() === 'tr' ? 'B' : 'K'); return n.toLocaleString(getLang() === 'tr' ? 'tr-TR' : 'en-US'); }
function toast(m) { const t = $('#toast'); t.textContent = m; t.className = 'toast show'; clearTimeout(t.__t); t.__t = setTimeout(() => t.className = 'toast', 2200); }

function buildUI() {
  const top = el('div', 'top');
  top.innerHTML = `<div class="lvl" id="lvl"></div><div class="coins" id="coins">${icon('coin')}<b></b><i>+</i></div><button class="gear" id="gear" aria-label="settings"></button>`;
  document.body.appendChild(top);
  const menu = el('div', 'menu'); menu.id = 'menu';
  menu.innerHTML = `<div class="title"><h1>${tx('AKIN', 'RUSH')}</h1><h2>${tx('Ordu Koşusu', 'Legion')}</h2></div>
    <div class="tapgo" id="tapgo">${tx('Başlamak için dokun', 'Tap to start')}</div>
    <div class="side"><button id="bDaily" class="round">${icon('chest')}<em id="dailyDot" hidden>!</em></button><button id="bShop" class="round">${icon('gem')}</button></div>
    <div class="upgs" id="upgs"></div>`;
  document.body.appendChild(menu);
  document.body.appendChild(el('div', 'toast', '')).id = 'toast';
  $('#coins').onclick = () => { sfx('open'); openShop(); };
  $('#gear').onclick = () => { sfx('open'); openSettings(); };
  $('#bShop').onclick = e => { e.stopPropagation(); sfx('open'); openShop(); };
  $('#bDaily').onclick = e => { e.stopPropagation(); sfx('open'); openDaily(); };
  $('#tapgo').onclick = () => go();
  renderMenu();
}
function renderMenu() {
  $('#lvl').textContent = tx('Seviye ', 'Level ') + D.level;
  $('#coins b').textContent = fmt(D.coins);
  $('#menu').style.display = mode === 'menu' ? '' : 'none';
  $('#dailyDot').hidden = !loginAvailable();
  const u = $('#upgs'); u.innerHTML = '';
  for (const k of Object.keys(UPG)) {
    const lv = D.up[k], c = upgCost(k, lv), ok = D.coins >= c;
    const card = el('button', 'upg' + (ok ? '' : ' no'), `${icon(UPG[k].icon, 'uic')}<b>${nm(UPG[k])}</b><small>${tx('Sv', 'Lv')} ${lv + 1} · ${upgDesc(k, lv)}</small><span>${icon('coin', 'ic s')}${fmt(c)}</span>`);
    card.onclick = e => {
      e.stopPropagation();
      if (D.coins < c) { sfx('bad'); toast(tx('Yeterli altın yok', 'Not enough gold')); return; }
      D.coins -= c; D.up[k]++; save(); sfx('build'); haptic.good(); renderMenu();
      card.classList.add('pop');
    };
    u.appendChild(card);
  }
}
function go() {
  if (mode !== 'menu') return;
  sfx('open'); startLevel(); mode = 'run'; D.runs++;
  $('#menu').style.display = 'none';
  if (D.tut) showHint();
}
function showHint() {
  const h = el('div', 'hint', `<div class="hand"></div><p>${tx('Sürükleyerek ordunu yönlendir', 'Drag to steer your army')}</p>`);
  document.body.appendChild(h);
  setTimeout(() => h.remove(), 3500);
  D.tut = false; save();
}

function closePanels() { document.querySelectorAll('.panel').forEach(p => p.remove()); }
function panel(title, cls = '') {
  closePanels();
  const p = el('div', 'panel ' + cls);
  p.innerHTML = `<div class="pbox"><div class="phead"><h2>${title}</h2><button class="x">✕</button></div><div class="pbody"></div></div>`;
  p.querySelector('.x').onclick = () => { sfx('tap'); p.remove(); };
  p.addEventListener('pointerdown', e => { if (e.target === p) p.remove(); e.stopPropagation(); });
  document.body.appendChild(p);
  return p.querySelector('.pbody');
}
function btn(label, cls, fn) { const b = el('button', 'btn ' + cls, label); b.onclick = e => { e.stopPropagation(); haptic.tap(); fn(b); }; return b; }

let interCount = 0;
function win() {
  if (mode === 'win') return;
  mode = 'win';
  const surv = Math.round(army.n);
  const reward = levelReward(D.level, surv, D.up) + army.coinsRun;
  D.wins++; D.best = Math.max(D.best, D.level);
  const lvl = D.level;
  D.level++; save();
  const p = el('div', 'panel result win');
  p.innerHTML = `<div class="pbox"><div class="rhead">${icon('crown', 'big')}<h2>${tx('Kale Düştü!', 'Fortress Taken!')}</h2><p>${tx('Seviye', 'Level')} ${lvl}</p></div>
    <div class="rstats"><div>${icon('troops')}<b>${surv}</b><small>${tx('Hayatta kalan', 'Survivors')}</small></div><div>${icon('coin')}<b>+${fmt(reward)}</b><small>${tx('Ganimet', 'Loot')}</small></div></div><div class="ract"></div></div>`;
  const act = p.querySelector('.ract');
  const done = mult => { D.coins += reward * mult; save(); p.remove(); toMenu(); interCount++; if (mult === 1) ads.maybeInter(interCount); };
  act.appendChild(btn(`▶ ${tx('Reklam izle', 'Watch ad')} ×3 ${icon('coin', 'ic s')}${fmt(reward * 3)}`, 'orange wide', async b => {
    b.disabled = true; const ok = await ads.rewarded(); b.disabled = false;
    if (ok) { sfx('coin'); done(3); } else toast(tx('Reklam şu an hazır değil', 'Ad not ready'));
  }));
  act.appendChild(btn(tx('Devam', 'Continue'), 'green wide', () => { sfx('coin'); done(1); }));
  document.body.appendChild(p);
  haptic.good();
}
function lose() {
  if (mode === 'lose' || mode === 'win') return;
  mode = 'lose';
  sfx('bad');
  const part = Math.round(levelReward(D.level, 0, D.up) * 0.25 * Math.min(1, army.z / L.len)) + army.coinsRun;
  const p = el('div', 'panel result lose');
  p.innerHTML = `<div class="pbox"><div class="rhead">${icon('shield', 'big')}<h2>${tx('Ordun Yenildi', 'Army Defeated')}</h2><p>${Math.round(100 * Math.min(1, army.z / L.len))}% ${tx('ilerledin', 'progress')}</p></div>
    <div class="rstats"><div>${icon('coin')}<b>+${fmt(part)}</b><small>${tx('Ganimet', 'Loot')}</small></div></div><div class="ract"></div></div>`;
  const act = p.querySelector('.ract');
  if (!army.revived) act.appendChild(btn(`▶ ${tx('Reklam izle, devam et', 'Watch ad to revive')}`, 'orange wide', async b => {
    b.disabled = true; const ok = await ads.rewarded(); b.disabled = false;
    if (!ok) { toast(tx('Reklam şu an hazır değil', 'Ad not ready')); return; }
    army.revived = true; army.n = Math.max(10, Math.round(army.lastGateN * 0.6)); syncSlots(true);
    // Önündeki düşmanı temizle
    for (const o of L.objs) if (o.kind === 'squad' && o.n > 0 && o.z - army.z < 10 && !o.fort) o.n = 0;
    if (mode === 'lose') mode = army.z >= L.len - 8 ? 'boss' : 'run';
    p.remove(); sfx('level');
  }));
  act.appendChild(btn(tx('Tekrar dene', 'Try again'), 'green wide', () => { D.coins += part; save(); p.remove(); toMenu(); interCount++; ads.maybeInter(interCount); }));
  document.body.appendChild(p);
}
function toMenu() { mode = 'menu'; startLevel(); renderMenu(); }

/* ---- Günlük ödül ---- */
const DAILY = [100, 150, 250, 300, 400, 500, 1000];
function loginAvailable() { return D.login.last !== DAY(); }
function openDaily() {
  const b = panel(tx('Günlük Ödül', 'Daily Reward'));
  const yest = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const next = loginAvailable() ? (D.login.last === yest ? (D.login.streak % 7) + 1 : 1) : D.login.streak;
  const g = el('div', 'days');
  DAILY.forEach((v, i) => g.insertAdjacentHTML('beforeend', `<div class="day${i + 1 < next || (!loginAvailable() && i + 1 === next) ? ' got' : ''}${loginAvailable() && i + 1 === next ? ' now' : ''}"><small>${tx('Gün', 'Day')} ${i + 1}</small>${icon('coin')}<b>${v}</b></div>`));
  b.appendChild(g);
  b.appendChild(btn(loginAvailable() ? tx('Al', 'Claim') : tx('Yarın gel', 'Come back tomorrow'), loginAvailable() ? 'green wide' : 'gray wide', () => {
    if (!loginAvailable()) return;
    D.login.streak = next; D.login.last = DAY(); D.coins += DAILY[next - 1]; save(); sfx('level'); closePanels(); renderMenu(); toast(`+${DAILY[next - 1]} ${tx('altın', 'gold')}`);
  }));
}
/* ---- Mağaza ---- */
function adAllowed() { if (D.adDay !== DAY()) { D.adDay = DAY(); D.adCount = 0; } return D.adCount < 8; }
function openShop() {
  const b = panel(tx('Mağaza', 'Shop'));
  const g = el('div', 'packs');
  CONFIG.IAP.gems.forEach(pk => {
    const c = el('button', 'pack' + (pk.tag ? ' ' + pk.tag : ''), `${icon('coin', 'ic l')}<b>${fmt(pk.gems)}</b><span>${iap.prices[pk.id] || pk.fallback}</span>`);
    c.onclick = async () => { const r = await iap.buy(pk.id); if (r === 'ok') { sfx('level'); renderMenu(); toast(tx('Teşekkürler!', 'Thank you!')); } else if (r === 'unavailable' || r === 'failed') toast(tx('Mağazaya şu an ulaşılamıyor', 'Store unavailable')); };
    g.appendChild(c);
  });
  b.appendChild(g);
  if (!D.noAds) { const na = btn(`${tx('Reklamları kaldır', 'Remove ads')} · ${iap.prices[CONFIG.IAP.removeAds] || '₺49,99'}`, 'blue wide', async () => { const r = await iap.buy(CONFIG.IAP.removeAds); if (r === 'ok') { toast(tx('Reklamlar kaldırıldı', 'Ads removed')); openShop(); } }); b.appendChild(na); }
  b.appendChild(btn(`▶ ${tx('Reklam izle', 'Watch ad')}: ${icon('coin', 'ic s')} ${150 + D.level * 10}`, 'orange wide', async () => {
    if (!adAllowed()) return toast(tx('Bugünlük hakkın doldu', 'Daily limit reached'));
    if (await ads.rewarded()) { D.adCount++; D.coins += 150 + D.level * 10; save(); sfx('coin'); renderMenu(); openShop(); }
  }));
}
/* ---- Ayarlar ---- */
function openSettings() {
  const b = panel(tx('Ayarlar', 'Settings'));
  const tog = (k, lbl) => { const r = el('label', 'toggle', `<span>${lbl}</span><input type="checkbox" ${D[k] ? 'checked' : ''}><i></i>`); r.querySelector('input').onchange = e => { D[k] = e.target.checked; save(); applySettings(); }; b.appendChild(r); };
  tog('sound', tx('Ses efektleri', 'Sound effects')); tog('music', tx('Müzik', 'Music')); tog('vibra', tx('Titreşim', 'Vibration'));
  b.appendChild(btn(tx('Gizlilik politikası', 'Privacy policy'), 'gray wide', () => window.open(CONFIG.PRIVACY_URL, '_blank')));
  if (ads.privacyRequired) b.appendChild(btn(tx('Reklam tercihleri', 'Ad preferences'), 'gray wide', () => ads.privacyOptions()));
  if (NATIVE) b.appendChild(btn(tx('Satın alımları geri yükle', 'Restore purchases'), 'gray wide', async () => { const ok = await iap.restoreNoAds(false); toast(ok ? tx('Geri yüklendi', 'Restored') : tx('Satın alım bulunamadı', 'No purchases found')); }));
  b.appendChild(el('p', 'muted', `${tx('Destek', 'Support')}: ${CONFIG.SUPPORT_EMAIL}`));
}
function applySettings() { audio.sound = D.sound; setMusic(D.music); haptic.on = D.vibra; window.__noAds = D.noAds; }

/* ---------------- Döngü ---------------- */
let last = performance.now(), uiT = 0;
function loop() {
  const t = performance.now(), dt = Math.min(0.05, (t - last) / 1000); last = t;
  if (mode !== 'win' && mode !== 'lose') update(dt);
  else { for (const f of fx) f.t += dt; time += dt; }
  draw();
  uiT += dt; if (uiT > 0.5) { uiT = 0; $('#coins b').textContent = fmt(D.coins); }
  requestAnimationFrame(loop);
}

async function boot() {
  setLang(detectLang());
  document.documentElement.lang = getLang();
  resize();
  await loadAll();
  for (const k of ICN) ICO[k] = await loadImg(`ic/${k}.webp`);
  if (IMG.grass) PAT.grass = ctx.createPattern(IMG.grass, 'repeat');
  if (IMG.road) PAT.road = ctx.createPattern(IMG.road, 'repeat');
  D = sanitize(await loadSave());
  await nativeSetup();
  document.getElementById('splash')?.remove();
  if (!D) { D = defaults(); D.birthYear = await askBirthYear(); saveNow(); }
  if (!D.birthYear) { D.birthYear = await askBirthYear(); saveNow(); }
  applySettings();
  startLevel();
  buildUI();
  iap.onGrant = id => {
    if (id === CONFIG.IAP.removeAds) { D.noAds = true; window.__noAds = true; }
    const pk = CONFIG.IAP.gems.find(g => g.id === id); if (pk) D.coins += pk.gems;
    saveNow(); renderMenu();
  };
  setTimeout(() => { ads.init(D.birthYear); iap.init(); }, 500);
  if (loginAvailable() && D.runs > 0) setTimeout(openDaily, 800);
  onBack(() => { if (document.querySelector('.panel:not(.result)')) closePanels(); else if (mode === 'run' || mode === 'fight') { /* oyun sırasında geri tuşu yok sayılır */ } else if (mode === 'menu') exitApp(); });
  onPause(() => saveNow());
  window.__ak = { get D() { return D; }, get L() { return L; }, army, boss: () => boss, get mode() { return mode; }, set mode(v) { mode = v; }, go, win, lose, renderMenu, startLevel };
  requestAnimationFrame(loop);
}
boot();
