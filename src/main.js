import './style.css';
import './oba.css';
import { N, B, T, TROOPS, OBST, SHOP_ORDER, costOf, timeOf, maxLvFor, countFor, unlockHall, prodRate, prodCap, storeCap, campCap, hpOf, dmgOf, gemsForSec, gemsForRes, CAMPAIGN, campaignHall, campaignLoot, genBase, rng, MAXHALL } from './data.js';
import { S, DAY, now, defaults, load, save, saveNow, hallLv, countOf, freeBuilders, busyBuilders, cap, campCapacity, armySpace, queueSpace, barracksLv, troopUnlocked, troopMul, stored, collect, upgradeInfo, startUpgrade, placeNew, finishUp, tick, queueLeft, enqueue, dequeue, finishQueue, fits, findSpot } from './state.js';
import { makeBattle, step, deploy, canDeploy, pct, starsOf } from './battle.js';
import { tx, nm, setLang, detectLang, getLang } from './i18n.js';
import { nativeSetup, ads, iap, haptic, onBack, onPause, exitApp, NATIVE } from './platform.js';
import { askBirthYear } from './agegate.js';
import { sfx, setMusic, audio, unlockAudio } from './audio.js';
import { CONFIG } from './config.js';

const D = () => S.D;
const TW = 64, TH = 32;
const $ = s => document.querySelector(s);
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
const icon = (k, c = 'ic') => `<img class="${c}" src="ic/${k}.webp" alt="">`;
const RICON = { g: 'gold', f: 'food' };
function fmt(n) { n = Math.floor(n); if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.0', '') + 'M'; if (n >= 1e5) return Math.round(n / 1e3) + (getLang() === 'tr' ? 'B' : 'K'); return n.toLocaleString(getLang() === 'tr' ? 'tr-TR' : 'en-US'); }
function fmtT(s) {
  s = Math.max(0, Math.ceil(s));
  const tr = getLang() === 'tr';
  const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
  if (d) return `${d}${tr ? 'g' : 'd'} ${h}${tr ? 'sa' : 'h'}`;
  if (h) return `${h}${tr ? 'sa' : 'h'} ${m}${tr ? 'dk' : 'm'}`;
  if (m) return `${m}${tr ? 'dk' : 'm'}${sec ? ' ' + sec + (tr ? 'sn' : 's') : ''}`;
  return `${sec}${tr ? 'sn' : 's'}`;
}
function toast(m, cls = '') { const t = $('#toast'); t.textContent = m; t.className = 'toast show ' + cls; clearTimeout(t.__t); t.__t = setTimeout(() => t.className = 'toast', 2300); }

/* ---------------- Görseller ---------------- */
const IMG = {};
const SPR = ['hall', 'goldmine', 'farm', 'goldstore', 'foodstore', 'barracks', 'camp', 'archer', 'cannon', 'catapult', 'wall', 'builder', 'mage',
  't_warrior', 't_archer', 't_brute', 't_bomber', 't_knight', 'tree', 'pine', 'pine2', 'rock', 'bush', 'crates', 'grass'];
const ICN = ['gold', 'food', 'gem', 'shield', 'star', 'hammer', 'trophy', 'time'];
function loadImg(src) { return new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }); }
async function loadAll() { await Promise.all([...SPR.map(async k => IMG[k] = await loadImg(`spr/${k}.webp`)), ...ICN.map(async k => IMG['i_' + k] = await loadImg(`ic/${k}.webp`))]); }
// Bina görselinin taban hizası: genişlik çarpanı, dikey kaydırma (karo yüksekliği oranı)
const FIT = { hall: [1.04, 0.10], goldmine: [1.02, 0.1], farm: [1.02, 0.1], goldstore: [1.0, 0.1], foodstore: [1.0, 0.1], barracks: [1.02, 0.1], camp: [1.0, 0.08],
  archer: [0.78, 0.07], cannon: [0.95, 0.06], catapult: [0.98, 0.08], wall: [1.0, 0.04], builder: [1.0, 0.1], mage: [0.8, 0.07],
  tree: [1.0, 0.2], pine: [0.9, 0.2], pine2: [0.9, 0.2], rock: [1.1, 0.15], bush: [1.0, 0.15], crates: [1.0, 0.12] };
const UH = { warrior: 62, archer: 62, brute: 86, bomber: 54, knight: 78 };

/* ---------------- Tuval ve kamera ---------------- */
const cv = document.getElementById('map');
const ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, PAT = null;
const cam = { x: 0, y: 0, z: 0.6 };
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  clampCam();
}
window.addEventListener('resize', resize);
const iso = (gx, gy) => ({ x: (gx - gy) * TW / 2, y: (gx + gy) * TH / 2 });
const toScreen = (gx, gy) => { const p = iso(gx, gy); return { x: p.x * cam.z + cam.x, y: p.y * cam.z + cam.y }; };
function toGrid(sx, sy) {
  const wx = (sx - cam.x) / cam.z, wy = (sy - cam.y) / cam.z;
  return { x: (wx / (TW / 2) + wy / (TH / 2)) / 2, y: (wy / (TH / 2) - wx / (TW / 2)) / 2 };
}
const zMin = () => Math.max(0.3, Math.min(W / (N * TW) * 1.25, 0.6));
const zMax = 1.5;
function clampCam() {
  cam.z = Math.max(zMin(), Math.min(zMax, cam.z));
  const mw = N * TW / 2 * cam.z, mh = N * TH * cam.z;
  cam.x = Math.max(W / 2 - mw - 40, Math.min(W / 2 + mw + 40, cam.x));
  const top = cam.y, bot = cam.y + mh;
  if (top > H * 0.55) cam.y = H * 0.55; if (bot < H * 0.45) cam.y = H * 0.45 - mh;
}
function centerOn(gx, gy, z) { if (z) cam.z = z; const p = iso(gx, gy); cam.x = W / 2 - p.x * cam.z; cam.y = H / 2 - p.y * cam.z; clampCam(); }

/* ---------------- Durum ---------------- */
let view = 'home';         // home | battle
let sel = null;            // seçili bina/engel
let place = null;          // { k, x, y, newB?, moveB? }
let drag = null;
let BT = null;             // savaş
let battleInfo = null;     // { type:'camp'|'raid', idx, list }
let troopSel = null;
const pops = [];
let time = 0;

/* ---------------- Çizim ---------------- */
function diamond(gx, gy, sx, sy) {
  const a = iso(gx, gy), b = iso(gx + sx, gy), c = iso(gx + sx, gy + sy), d = iso(gx, gy + sy);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath();
}
function drawSprite(img, k, gx, gy, s, alpha = 1, tint) {
  if (!img) return;
  const f = FIT[k] || [1, 0.1];
  const bot = iso(gx + s, gy + s);
  const w = s * TW * f[0], h = w * img.height / img.width;
  const x = bot.x - w / 2, y = bot.y + f[1] * s * TH - h;
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, x, y, w, h);
  if (tint) { ctx.globalCompositeOperation = 'source-atop'; }
  ctx.globalAlpha = 1;
  return { x, y, w, h };
}
const edgeTrees = [];
(function () { const R = rng(77); for (let i = -2; i < N + 2; i += 1.4) { edgeTrees.push({ gx: i + R() * 0.6, gy: -2.2 - R() * 1.5, k: R() < 0.5 ? 'pine' : 'pine2', s: 0.9 + R() * 0.5 }); edgeTrees.push({ gx: -2.2 - R() * 1.5, gy: i + R() * 0.6, k: R() < 0.6 ? 'pine2' : 'tree', s: 0.9 + R() * 0.5 }); } })();

function drawGround() {
  ctx.fillStyle = '#3d6b22'; ctx.fillRect(-1e5, -1e5, 2e5, 2e5);
  // dış çimen bandı
  diamond(-6, -6, N + 12, N + 12); ctx.fillStyle = PAT || '#5c8f2e'; ctx.fill();
  ctx.fillStyle = 'rgba(20,50,10,.28)'; ctx.fill();
  diamond(0, 0, N, N); ctx.fillStyle = PAT || '#6da337'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.stroke();
  for (const t of edgeTrees) { const img = IMG[t.k]; if (!img) continue; const p = iso(t.gx, t.gy); const h = 90 * t.s, w = h * img.width / img.height; ctx.drawImage(img, p.x - w / 2, p.y - h + 8, w, h); }
  if (place || view === 'battle' && BT && !BT.started && showDeploy > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i <= N; i++) { let a = iso(i, 0), b = iso(i, N); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); a = iso(0, i); b = iso(N, i); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    ctx.stroke();
  }
}
let showDeploy = 0;
function drawNoDeploy() {
  if (!BT || showDeploy <= 0) return;
  ctx.fillStyle = `rgba(255,60,40,${Math.min(0.28, showDeploy * 0.3)})`;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (BT.noDep[y * N + x]) { diamond(x, y, 1, 1); ctx.fill(); }
}
function bar(cx, y, w, frac, col) {
  const h = 7 / cam.z, ww = w / cam.z;
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(cx - ww / 2 - 1 / cam.z, y - 1 / cam.z, ww + 2 / cam.z, h + 2 / cam.z);
  ctx.fillStyle = col; ctx.fillRect(cx - ww / 2, y, ww * Math.max(0, frac), h);
}
function label(text, x, y, size = 13, col = '#fff') {
  ctx.font = `900 ${size / cam.z}px Nunito, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 3.5 / cam.z; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(text, x, y); ctx.fillStyle = col; ctx.fillText(text, x, y);
}
function drawIcon(k, x, y, size) { const img = IMG['i_' + k]; if (img) { const s = size / cam.z; ctx.drawImage(img, x - s / 2, y - s / 2, s, s * img.height / img.width); } }

function drawHome() {
  const t = now();
  const items = [];
  for (const b of D().bld) if (!(place && place.moveB === b)) items.push({ d: b.x + b.y + B[b.k].s * 2, b });
  for (const o of D().obs) items.push({ d: o.x + o.y + OBST[o.k].s * 2, o });
  // ordugâhta bekleyen askerler
  const camps = D().bld.filter(b => b.k === 'camp' && b.lv > 0);
  if (camps.length) {
    let ci = 0, slot = 0;
    for (const k of TROOPS) for (let i = 0; i < Math.min(D().army[k] || 0, 40); i++) {
      const c = camps[ci % camps.length]; const n = slot++;
      const ang = n * 2.399, r = 0.9 + (n % 7) * 0.22;
      items.push({ d: c.x + c.y + 4 + Math.sin(ang) * r * 2, u: { k, x: c.x + 2 + Math.cos(ang) * r, y: c.y + 2 + Math.sin(ang) * r, face: n % 2 ? 1 : -1, step: time * 2 + n, moving: false, idle: true } });
      if (slot % 14 === 0) ci++;
    }
  }
  items.sort((a, b) => a.d - b.d);
  for (const it of items) {
    if (it.b) drawBuilding(it.b, t);
    else if (it.o) { const s = OBST[it.o.k].s; drawSprite(IMG[it.o.k], it.o.k, it.o.x, it.o.y, s); if (sel === it.o) { diamond(it.o.x, it.o.y, s, s); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 / cam.z; ctx.stroke(); } }
    else drawUnit(it.u);
  }
  if (place) drawPlacement();
  // toplama baloncukları
  for (const b of D().bld) {
    if (B[b.k].kind !== 'res' || b.lv < 1) continue;
    const v = stored(b, t), c = prodCap(b.lv);
    if (v < Math.max(15, c * 0.08)) continue;
    const p = iso(b.x + 1.5, b.y + 1.5);
    const bob = Math.sin(time * 3 + b.id) * 4;
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.beginPath(); ctx.arc(p.x, p.y - 95 + bob, 22, 0, 7); ctx.fill();
    ctx.strokeStyle = v >= c ? '#e53935' : '#8a5a2b'; ctx.lineWidth = 3; ctx.stroke();
    const img = IMG['i_' + RICON[B[b.k].prod]]; if (img) ctx.drawImage(img, p.x - 16, p.y - 111 + bob, 32, 32);
  }
}
function drawBuilding(b, t) {
  const d = B[b.k], s = d.s;
  const building = b.up && b.up.to === 1;
  if (sel === b) { diamond(b.x, b.y, s, s); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fill(); }
  if (building) {
    diamond(b.x + 0.1, b.y + 0.1, s - 0.2, s - 0.2); ctx.fillStyle = '#a07845'; ctx.fill();
    drawSprite(IMG[b.k], b.k, b.x, b.y, s, 0.45);
  } else {
    const pulse = sel === b ? 1 + Math.sin(time * 6) * 0.015 : 1;
    if (pulse !== 1) { const c = iso(b.x + s / 2, b.y + s / 2); ctx.save(); ctx.translate(c.x, c.y); ctx.scale(pulse, pulse); ctx.translate(-c.x, -c.y); }
    drawSprite(IMG[b.k], b.k, b.x, b.y, s);
    if (pulse !== 1) ctx.restore();
  }
  if (sel === b && d.range) { const c = iso(b.x + s / 2, b.y + s / 2); ctx.beginPath(); ctx.ellipse(c.x, c.y, (d.range + s / 2) * TW / 1.414, (d.range + s / 2) * TH / 1.414, 0, 0, 7); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2 / cam.z; ctx.stroke(); }
  if (b.up) {
    const c = iso(b.x + s / 2, b.y + s / 2), top = c.y - s * TH * 0.9 - 30;
    const f = Math.min(1, (t - b.up.start) / (b.up.end - b.up.start));
    bar(c.x, top, 70, f, '#7bd34a');
    label(fmtT((b.up.end - t) / 1000), c.x, top - 12 / cam.z, 12);
    drawIcon('hammer', c.x + 48 / cam.z, top + 3 / cam.z, 20 + Math.sin(time * 8) * 2);
  }
}
function drawPlacement() {
  const k = place.k, s = B[k].s, ok = place.ok;
  diamond(place.x, place.y, s, s); ctx.fillStyle = ok ? 'rgba(80,220,80,.45)' : 'rgba(240,60,40,.5)'; ctx.fill();
  drawSprite(IMG[k], k, place.x, place.y, s, 0.85);
  const c = iso(place.x + s / 2, place.y + s / 2);
  // ok işaretleri
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
    const p = iso(place.x + s / 2 + dx * (s / 2 + 0.6), place.y + s / 2 + dy * (s / 2 + 0.6));
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 7); ctx.fill();
  }
  if (B[k].range) { ctx.beginPath(); ctx.ellipse(c.x, c.y, (B[k].range + s / 2) * TW / 1.414, (B[k].range + s / 2) * TH / 1.414, 0, 0, 7); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2 / cam.z; ctx.stroke(); }
}
function drawUnit(u) {
  const img = IMG['t_' + u.k]; if (!img) return;
  const p = iso(u.x + (u.ox || 0), u.y + (u.oy || 0));
  const h = UH[u.k], w = h * img.width / img.height;
  const bob = u.moving ? Math.abs(Math.sin(u.step)) * 4 : u.atk > 0 ? -3 : 0;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 0.32, w * 0.14, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(p.x, p.y - bob);
  if (u.face < 0) ctx.scale(-1, 1);
  if (u.atk > 0) ctx.rotate(0.15);
  ctx.drawImage(img, -w / 2, -h + 4, w, h);
  ctx.restore();
  if (u.hitT > 0) { ctx.globalAlpha = 0.5; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y - h / 2, w * 0.35, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  if (!u.idle && u.hp < u.max) bar(p.x, p.y - h - 8, 32, u.hp / u.max, '#7bd34a');
}

function drawBattle() {
  const items = [];
  for (const b of BT.bs) items.push({ d: b.x + b.y + b.s * 2 - (b.dead ? 100 : 0), b });
  for (const u of BT.units) items.push({ d: u.x + u.y + 0.5, u });
  items.sort((a, b) => a.d - b.d);
  for (const it of items) {
    if (it.b) {
      const b = it.b;
      if (b.dead) { diamond(b.x + 0.15, b.y + 0.15, b.s - 0.3, b.s - 0.3); ctx.fillStyle = 'rgba(70,50,30,.65)'; ctx.fill(); const c = iso(b.x + b.s / 2, b.y + b.s / 2); ctx.fillStyle = '#5a4a3a'; for (let i = 0; i < b.s * 2; i++) { ctx.beginPath(); ctx.arc(c.x + Math.sin(i * 7 + b.i) * b.s * 9, c.y + Math.cos(i * 5 + b.i) * b.s * 4, 4 + (i % 3) * 2, 0, 7); ctx.fill(); } continue; }
      const r = drawSprite(IMG[b.k], b.k, b.x, b.y, b.s);
      if (b.hit > 0 && r) { ctx.globalAlpha = 0.35 * (b.hit / 0.15); ctx.fillStyle = '#fff'; diamond(b.x, b.y, b.s, b.s); ctx.fill(); ctx.globalAlpha = 1; }
      if (b.hp < b.max) { const c = iso(b.x + b.s / 2, b.y + b.s / 2); bar(c.x, c.y - b.s * TH * 0.9 - (b.kind === 'wall' ? 10 : 34), b.kind === 'wall' ? 26 : 56, b.hp / b.max, b.kind === 'def' ? '#ff7043' : '#7bd34a'); }
    } else drawUnit(it.u);
  }
  // mermiler
  for (const s of BT.shots) {
    const f = Math.min(1, s.t / s.dur);
    const x = s.fx + (s.tx - s.fx) * f, y = s.fy + (s.ty - s.fy) * f;
    const p = iso(x, y);
    const arc = s.k === 'rock' ? Math.sin(f * Math.PI) * 120 : s.k === 'arrow' ? Math.sin(f * Math.PI) * 25 + 30 * (1 - f) : 30 * (1 - f) + 10;
    if (s.k === 'arrow') { const p2 = iso(s.fx + (s.tx - s.fx) * Math.max(0, f - 0.08), s.fy + (s.ty - s.fy) * Math.max(0, f - 0.08)); ctx.strokeStyle = '#4a2c12'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(p2.x, p2.y - arc - 4); ctx.lineTo(p.x, p.y - arc); ctx.stroke(); }
    else if (s.k === 'ball') { ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(p.x, p.y - arc, 6, 0, 7); ctx.fill(); }
    else if (s.k === 'rock') { ctx.fillStyle = '#7a6a5a'; ctx.beginPath(); ctx.arc(p.x, p.y - arc, 11, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 10, 5, 0, 0, 7); ctx.fill(); }
    else { const g = ctx.createRadialGradient(p.x, p.y - arc, 1, p.x, p.y - arc, 14); g.addColorStop(0, '#fff'); g.addColorStop(0.4, '#d18bff'); g.addColorStop(1, 'rgba(150,60,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y - arc, 14, 0, 7); ctx.fill(); }
  }
  for (const f of BT.fx) drawFx(f);
}
function drawFx(f) {
  const p = iso(f.x, f.y);
  if (f.k === 'boom' || f.k === 'dust' || f.k === 'zap') {
    const k = f.t / 0.9, r = (f.k === 'boom' ? 26 * (f.s || 1) : 22) * (0.4 + k);
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = f.k === 'zap' ? '#c77dff' : f.k === 'boom' ? '#ffb74d' : '#c8b08a';
    ctx.beginPath(); ctx.arc(p.x, p.y - 10, r, 0, 7); ctx.fill();
    if (f.k === 'boom') { ctx.fillStyle = '#6d5a4a'; ctx.beginPath(); ctx.arc(p.x + r * 0.3, p.y - 10 - r * 0.4, r * 0.6, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
  } else if (f.k === 'puff') {
    ctx.globalAlpha = 1 - f.t / 0.9; ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.arc(p.x, p.y - 20 - f.t * 30, 10 + f.t * 14, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  } else if (f.k === 'loot') {
    const y = p.y - 60 - f.t * 50; ctx.globalAlpha = Math.min(1, 1.6 - f.t);
    let dx = 0;
    if (f.g) { drawIcon('gold', p.x - 26 / cam.z, y, 22); label('+' + fmt(f.g), p.x + 8 / cam.z, y, 13, '#ffe066'); dx = 1; }
    if (f.f) { drawIcon('food', p.x - 26 / cam.z, y + dx * 22 / cam.z, 22); label('+' + fmt(f.f), p.x + 8 / cam.z, y + dx * 22 / cam.z, 13, '#ffcf8a'); }
    ctx.globalAlpha = 1;
  }
}
function drawPops(dt) {
  for (const p of pops) {
    p.t += dt;
    const s = toScreen(p.gx, p.gy);
    ctx.globalAlpha = Math.max(0, 1 - p.t / 1.3);
    ctx.font = '900 18px Nunito, system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(p.text, s.x, s.y - 90 - p.t * 40); ctx.fillStyle = p.col; ctx.fillText(p.text, s.x, s.y - 90 - p.t * 40);
    ctx.globalAlpha = 1;
  }
  for (let i = pops.length - 1; i >= 0; i--) if (pops[i].t > 1.3) pops.splice(i, 1);
}
function draw(dt) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.setTransform(DPR * cam.z, 0, 0, DPR * cam.z, DPR * cam.x, DPR * cam.y);
  drawGround();
  if (view === 'battle' && BT) { drawNoDeploy(); drawBattle(); }
  else drawHome();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawPops(dt);
}

/* ---------------- Dokunma ---------------- */
const ptrs = new Map();
let gest = null;
cv.addEventListener('pointerdown', e => {
  unlockAudio();
  cv.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; gest = { pinch: true, d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, cx: cam.x, cy: cam.y }; return; }
  const g = toGrid(e.clientX, e.clientY);
  gest = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false, t: performance.now() };
  if (view === 'home') {
    if (place && inRect(g, place.x, place.y, B[place.k].s)) gest.dragPlace = { ox: g.x - place.x, oy: g.y - place.y };
    else if (!place && sel && sel.k && B[sel.k] && inRect(g, sel.x, sel.y, B[sel.k].s) && sel.k !== 'hall_lock') gest.dragSel = { b: sel, ox: g.x - sel.x, oy: g.y - sel.y };
  } else if (view === 'battle' && BT && !BT.over) {
    gest.deploy = true; gest.g = g; gest.lastDep = 0;
  }
});
cv.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!gest) return;
  if (gest.pinch && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    const z = Math.max(zMin(), Math.min(zMax, gest.z * d / gest.d));
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    cam.x = mx - (gest.mx - gest.cx) * z / gest.z; cam.y = my - (gest.my - gest.cy) * z / gest.z; cam.z = z; clampCam();
    return;
  }
  const dx = e.clientX - gest.x, dy = e.clientY - gest.y;
  if (!gest.moved && Math.hypot(dx, dy) > 8) gest.moved = true;
  if (!gest.moved) return;
  const g = toGrid(e.clientX, e.clientY);
  if (gest.dragPlace) { place.x = Math.round(g.x - gest.dragPlace.ox); place.y = Math.round(g.y - gest.dragPlace.oy); validatePlace(); return; }
  if (gest.dragSel) { startMove(gest.dragSel.b); gest.dragPlace = { ox: gest.dragSel.ox, oy: gest.dragSel.oy }; gest.dragSel = null; return; }
  if (gest.held) return;
  cam.x = gest.cx + dx; cam.y = gest.cy + dy; clampCam();
});
const endPtr = e => {
  ptrs.delete(e.pointerId);
  if (!gest) return;
  if (gest.pinch) { if (ptrs.size === 0) gest = null; return; }
  if (!gest.moved && view === 'home' && !gest.dragPlace) tap(toGrid(e.clientX, e.clientY));
  if (!gest.moved && view === 'battle' && gest.deploy && !gest.held && BT && !BT.over) tryDeploy(gest.g);
  if (gest.dragPlace && place && place.moveB && place.ok) commitMove();
  gest = null;
};
cv.addEventListener('pointerup', endPtr);
cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('wheel', e => { e.preventDefault(); const z = Math.max(zMin(), Math.min(zMax, cam.z * (e.deltaY < 0 ? 1.1 : 0.9))); cam.x = e.clientX - (e.clientX - cam.x) * z / cam.z; cam.y = e.clientY - (e.clientY - cam.y) * z / cam.z; cam.z = z; clampCam(); }, { passive: false });
const inRect = (g, x, y, s) => g.x >= x && g.y >= y && g.x < x + s && g.y < y + s;

function tap(g) {
  if (place) return;
  const b = D().bld.find(b => inRect(g, b.x, b.y, B[b.k].s));
  if (b) {
    if (B[b.k].kind === 'res' && b.lv > 0) {
      const v = stored(b);
      if (v >= 1) {
        const got = collect(b);
        if (got > 0) { pops.push({ text: '+' + fmt(got), gx: b.x + 1.5, gy: b.y + 1.5, t: 0, col: b.k === 'goldmine' ? '#ffe066' : '#ffcf8a' }); sfx('coin'); haptic.tap(); save(); renderHUD(); questCheck(); }
        else if (v >= 1) toast(tx('Depolar dolu! Hazine veya ambar yükselt.', 'Storage full! Upgrade your storages.'), 'bad');
      }
    }
    select(b); return;
  }
  const o = D().obs.find(o => inRect(g, o.x, o.y, OBST[o.k].s));
  if (o) { select(o); return; }
  select(null);
}

/* ---------------- Seçim alt sayfası ---------------- */
function select(x) {
  sel = x;
  const sh = $('#sheet');
  if (!x) { sh.hidden = true; return; }
  sfx('tap');
  renderSheet();
}
function renderSheet() {
  const sh = $('#sheet');
  const x = sel; if (!x) { sh.hidden = true; return; }
  sh.hidden = false; sh.innerHTML = '';
  if (x.k && OBST[x.k] && !B[x.k]) {
    const c = OBST[x.k].cost * Math.max(1, hallLv());
    sh.innerHTML = `<div class="sname">${tx('Engel', 'Obstacle')}</div>`;
    const row = el('div', 'sacts');
    row.appendChild(act(`${icon('gold', 'ic s')} ${fmt(c)}`, tx('Kaldır', 'Remove'), () => {
      if (D().g < c) return need('g', c);
      D().g -= c; D().obs = D().obs.filter(o => o !== x);
      const gem = 1 + Math.floor(Math.random() * 5); D().gems += gem;
      pops.push({ text: `+${gem} 💎`, gx: x.x + 1, gy: x.y + 1, t: 0, col: '#8cff8c' });
      sfx('build'); save(); select(null); renderHUD();
    }));
    sh.appendChild(row); return;
  }
  const b = x, d = B[b.k];
  sh.innerHTML = `<div class="sname">${nm(d)} <small>${b.lv ? tx('Seviye', 'Level') + ' ' + b.lv : tx('İnşa ediliyor', 'Building')}</small></div>`;
  const row = el('div', 'sacts');
  row.appendChild(act('ℹ️', tx('Bilgi', 'Info'), () => openInfo(b)));
  if (b.up) {
    const left = (b.up.end - now()) / 1000, g = gemsForSec(left);
    row.appendChild(act(`${icon('gem', 'ic s')} ${g}`, tx('Bitir', 'Finish'), () => {
      if (D().gems < g) return need('gems', g);
      D().gems -= g; finishUp(b); onBuilt(b); save(); renderSheet(); renderHUD();
    }, 'gem'));
    const sk = D().adSkip[b.id] || 0;
    if (sk < 2 && left > 60) row.appendChild(act('▶ -30' + tx('dk', 'm'), tx('Reklam', 'Ad'), async () => {
      if (!adAllowed()) return toast(tx('Bugünlük reklam hakkın doldu', 'Daily ad limit reached'));
      if (await ads.rewarded()) { D().adCount++; D().adSkip[b.id] = sk + 1; b.up.end -= 1800000; b.up.start -= 1800000; tick(); save(); renderSheet(); } else toast(tx('Reklam şu an hazır değil', 'Ad not ready'));
    }, 'ad'));
  } else {
    const u = upgradeInfo(b);
    if (u.to) row.appendChild(act(`${icon(RICON[u.res], 'ic s')} ${fmt(u.cost)}`, tx('Yükselt', 'Upgrade'), () => openUpgrade(b), 'up'));
    else if (u.needHall) row.appendChild(act('🔒', `${nm(B.hall)} ${u.needHall}`, () => toast(tx(`Önce ${nm(B.hall)} seviye ${u.needHall} olmalı`, `Requires ${nm(B.hall)} level ${u.needHall}`)), 'off'));
  }
  if (d.kind === 'res' && b.lv > 0) { const v = Math.floor(stored(b)); row.appendChild(act(`${icon(RICON[d.prod], 'ic s')} ${fmt(v)}`, tx('Topla', 'Collect'), () => { const got = collect(b); if (got) { sfx('coin'); pops.push({ text: '+' + fmt(got), gx: b.x + 1.5, gy: b.y + 1.5, t: 0, col: '#ffe066' }); } else toast(tx('Depo dolu veya boş', 'Storage full or empty')); save(); renderHUD(); renderSheet(); questCheck(); })); }
  if ((b.k === 'barracks' || b.k === 'camp') && b.lv > 0) row.appendChild(act('⚔️', tx('Eğit', 'Train'), () => openTrain()));
  if (b.k === 'builder') row.appendChild(act(`${icon('hammer', 'ic s')} ${D().builders}`, tx('Ustalar', 'Builders'), () => openBuilders()));
  if (b.k === 'wall' && !b.up) {
    const u = upgradeInfo(b);
    const same = D().bld.filter(w => w.k === 'wall' && w.lv === b.lv && !w.up);
    if (u.to && same.length > 1) row.appendChild(act(`${same.length}×`, tx('Hepsini yükselt', 'Upgrade all'), () => {
      const n = Math.min(same.length, Math.floor(D().g / u.cost));
      if (n < 1) return need('g', u.cost);
      for (let i = 0; i < n; i++) { D().g -= u.cost; same[i].lv = u.to; }
      sfx('build'); toast(tx(`${n} sur yükseltildi`, `${n} walls upgraded`)); save(); renderHUD(); renderSheet(); questCheck();
    }));
  }
  sh.appendChild(row);
}
function act(top, lbl, fn, cls = '') { const b = el('button', 'sact ' + cls, `<b>${top}</b><small>${lbl}</small>`); b.onclick = e => { e.stopPropagation(); haptic.tap(); sfx('tap'); fn(b); }; return b; }
function need(r, n) {
  sfx('bad');
  const lack = n - (D()[r] || 0);
  if (r === 'gems') { toast(tx('Yeterli elmas yok', 'Not enough gems'), 'bad'); openGemShop(); return; }
  const g = gemsForRes(lack);
  const bdy = panel(tx('Kaynak yetersiz', 'Not enough resources'));
  bdy.innerHTML = `<p class="center">${icon(RICON[r], 'ic l')}<br><b>${fmt(lack)}</b> ${r === 'g' ? tx('altın eksik', 'gold missing') : tx('erzak eksik', 'food missing')}</p>`;
  if (D()[r] + lack <= cap(r)) bdy.appendChild(btn(`${tx('Eksiği tamamla', 'Buy the rest')} · ${icon('gem', 'ic s')} ${g}`, 'green wide', () => {
    if (D().gems < g) { closePanels(); return need('gems', g); }
    D().gems -= g; D()[r] += lack; save(); renderHUD(); closePanels(); toast(tx('Tamamlandı', 'Done'), 'good');
  }));
  else bdy.appendChild(el('p', 'muted', tx('Depo kapasiten yetmiyor. Hazine/ambar inşa et veya yükselt.', 'Not enough storage capacity. Build or upgrade storages.')));
  bdy.appendChild(btn(tx('Yağmaya çık', 'Go raiding'), 'orange wide', () => { closePanels(); openAttack(); }));
}

function statLine(b, lv) {
  const d = B[b.k || b];
  const k = b.k || b, out = [];
  out.push(`❤️ ${fmt(hpOf(k, lv))}`);
  if (d.kind === 'def') out.push(`⚔️ ${Math.round(dmgOf(k, lv) / d.rate)}/${tx('sn', 's')}`, `🎯 ${d.range}`);
  if (d.kind === 'res') out.push(`${icon(RICON[d.prod], 'ic s')} ${fmt(prodRate(lv))}/${tx('sa', 'h')}`, `📦 ${fmt(prodCap(lv))}`);
  if (d.kind === 'store') out.push(`📦 ${fmt(storeCap(lv))}`);
  if (k === 'camp') out.push(`👥 ${campCap(lv)}`);
  if (k === 'barracks') { const tr = Object.keys(T).filter(t => T[t].bar === lv); if (tr.length) out.push(`🔓 ${tr.map(t => nm(T[t])).join(', ')}`); out.push(`💪 +${Math.round((lv - 1) * 22)}%`); }
  return out.join(' &nbsp; ');
}
function openInfo(b) {
  const d = B[b.k];
  const bdy = panel(`${nm(d)} · ${tx('Sv', 'Lv')} ${b.lv || 1}`);
  bdy.innerHTML = `<div class="binfo"><img src="spr/${b.k}.webp" alt=""><div>${DESC[b.k] ? nm(DESC[b.k]) : ''}</div></div><div class="stats">${statLine(b, Math.max(1, b.lv))}</div>`;
}
function openUpgrade(b) {
  const d = B[b.k], u = upgradeInfo(b);
  const bdy = panel(`${nm(d)} → ${tx('Sv', 'Lv')} ${u.to}`);
  bdy.innerHTML = `<div class="binfo"><img src="spr/${b.k}.webp" alt=""><div><div class="stats">${statLine(b, b.lv)}</div><div class="arrow">⬇</div><div class="stats new">${statLine(b, u.to)}</div></div></div>`;
  if (b.k === 'hall') {
    const un = Object.keys(B).filter(k => k !== 'hall' && countFor(k, u.to) > countFor(k, b.lv));
    if (un.length) bdy.insertAdjacentHTML('beforeend', `<div class="unlock">${tx('Açılanlar', 'Unlocks')}: ${un.map(k => `<span>${nm(B[k])} +${countFor(k, u.to) - countFor(k, b.lv)}</span>`).join('')}</div>`);
  }
  bdy.insertAdjacentHTML('beforeend', `<div class="cost">${icon(RICON[u.res])} <b>${fmt(u.cost)}</b> &nbsp; ${u.time ? icon('time') + ' <b>' + fmtT(u.time) + '</b>' : ''}</div>`);
  bdy.appendChild(btn(tx('Yükselt', 'Upgrade'), 'green wide', () => {
    const r = startUpgrade(b);
    if (r === 'res') { closePanels(); return need(u.res, u.cost); }
    if (r === 'builder') { closePanels(); return noBuilder(); }
    sfx('build'); haptic.good(); closePanels(); save(); renderHUD(); renderSheet();
    if (r === 'done') onBuilt(b);
    questCheck();
  }));
}
function noBuilder() {
  sfx('bad');
  const busy = D().bld.filter(b => b.up).sort((a, b) => a.up.end - b.up.end)[0];
  const bdy = panel(tx('Tüm ustalar meşgul', 'All builders are busy'));
  if (busy) {
    const g = gemsForSec((busy.up.end - now()) / 1000);
    bdy.innerHTML = `<p class="center">${nm(B[busy.k])}: ${fmtT((busy.up.end - now()) / 1000)}</p>`;
    bdy.appendChild(btn(`${tx('Hemen bitir', 'Finish now')} · ${icon('gem', 'ic s')} ${g}`, 'green wide', () => { if (D().gems < g) { closePanels(); return need('gems', g); } D().gems -= g; finishUp(busy); onBuilt(busy); save(); closePanels(); renderHUD(); }));
  }
  bdy.appendChild(btn(`${tx('Yeni usta', 'New builder')} · ${icon('gem', 'ic s')} ${builderPrice()}`, 'blue wide', () => { closePanels(); openBuilders(); }));
}
const builderPrice = () => [0, 250, 500, 1000, 2000][D().builders] || 0;
function openBuilders() {
  const bdy = panel(tx('Ustalar', 'Builders'));
  bdy.innerHTML = `<p class="center">${icon('hammer', 'ic l')}<br>${tx('Usta sayısı', 'Builders')}: <b>${D().builders}</b> · ${tx('Meşgul', 'Busy')}: <b>${busyBuilders()}</b></p><p class="muted small">${tx('Her usta aynı anda bir yapı inşa eder.', 'Each builder works on one building at a time.')}</p>`;
  if (D().builders < 5) bdy.appendChild(btn(`${tx('Usta kirala', 'Hire builder')} · ${icon('gem', 'ic s')} ${builderPrice()}`, 'green wide', () => {
    const p = builderPrice(); if (D().gems < p) { closePanels(); return need('gems', p); }
    D().gems -= p; D().builders++; save(); sfx('level'); closePanels(); renderHUD(); toast(tx('Yeni usta işe başladı!', 'New builder hired!'), 'good');
  }));
}
function onBuilt(b) {
  sfx('level'); haptic.good();
  pops.push({ text: b.lv === 1 ? tx('Tamamlandı!', 'Done!') : `${tx('Seviye', 'Level')} ${b.lv}!`, gx: b.x + B[b.k].s / 2, gy: b.y + B[b.k].s / 2, t: 0, col: '#9cff6b' });
  questCheck();
}

/* ---------------- Yerleştirme ---------------- */
function validatePlace() { if (!place) return; place.ok = fits(place.x, place.y, B[place.k].s, place.moveB ? place.moveB.id : undefined); }
function startPlace(k) {
  closePanels(); select(null);
  const s = B[k].s;
  const c = toGrid(W / 2, H / 2);
  let near = { x: c.x, y: c.y };
  if (k === 'wall' && place && place.lastWall) near = place.lastWall;
  const sp = findSpot(s, near) || { x: Math.round(c.x), y: Math.round(c.y) };
  place = { k, x: sp.x, y: sp.y };
  validatePlace();
  showPlaceBar();
}
function startMove(b) { place = { k: b.k, x: b.x, y: b.y, moveB: b }; validatePlace(); $('#sheet').hidden = true; }
function commitMove() {
  const b = place.moveB; b.x = place.x; b.y = place.y; place = null; save(); sfx('build'); select(b);
}
function showPlaceBar() {
  const pb = $('#placebar'); pb.hidden = false;
  pb.querySelector('.ok').onclick = () => {
    if (!place || !place.ok) { sfx('bad'); return; }
    const k = place.k;
    const r = placeNew(k, place.x, place.y);
    if (r === 'res') { cancelPlace(); return need(B[k].res, costOf(k, 1)); }
    if (r === 'builder') { cancelPlace(); return noBuilder(); }
    if (r === 'limit') { cancelPlace(); return toast(tx('Bu yapı için sınıra ulaştın', 'Limit reached for this building')); }
    sfx('build'); haptic.good(); save(); renderHUD(); questCheck();
    if (k === 'wall' && countOf('wall') < countFor('wall', hallLv()) && D().g >= costOf('wall', 1)) {
      // bir sonraki surun yeri: yan yana
      const lx = place.x, ly = place.y; const dir = place.dir || [1, 0];
      let nx = lx + dir[0], ny = ly + dir[1];
      if (!fits(nx, ny, 1)) { nx = lx; ny = ly + 1; place.dir = [0, 1]; }
      place.x = nx; place.y = ny; validatePlace(); return;
    }
    cancelPlace(); if (r.lv === 1) onBuilt(r);
  };
  pb.querySelector('.no').onclick = () => cancelPlace();
}
function cancelPlace() { place = null; $('#placebar').hidden = true; }

/* ---------------- Paneller ---------------- */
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

const DESC = {
  hall: { tr: 'Obanın kalbi. Yükseltince yeni yapılar ve seviyeler açılır.', en: 'The heart of your clan. Upgrade it to unlock new buildings and levels.' },
  builder: { tr: 'Ustalar burada yaşar. Daha fazla usta, aynı anda daha çok inşaat demektir.', en: 'Your builders live here. More builders means more construction at once.' },
  goldmine: { tr: 'Sürekli altın çıkarır. Dolunca dokunup topla.', en: 'Mines gold over time. Tap to collect.' },
  farm: { tr: 'Askerlerini besleyecek erzakı üretir.', en: 'Grows the food that feeds your army.' },
  goldstore: { tr: 'Altınlarını saklar. Kapasiteyi artırır.', en: 'Stores your gold and raises your capacity.' },
  foodstore: { tr: 'Erzakını saklar. Kapasiteyi artırır.', en: 'Stores your food and raises your capacity.' },
  barracks: { tr: 'Asker eğitir. Yükseldikçe yeni birlikler açılır ve askerler güçlenir.', en: 'Trains troops. Higher levels unlock new troops and make them stronger.' },
  camp: { tr: 'Ordun burada bekler. Ne kadar büyükse o kadar asker.', en: 'Your army waits here. Bigger camps hold more troops.' },
  archer: { tr: 'Uzak menzilli, hızlı atış yapan savunma kulesi.', en: 'Long range tower that fires fast.' },
  cannon: { tr: 'Yakındaki düşmanlara ağır gülleler atar.', en: 'Fires heavy cannonballs at nearby enemies.' },
  catapult: { tr: 'Uzağa kaya fırlatır, toplu düşmanları ezer. Yakını vuramaz.', en: 'Hurls boulders far away and crushes groups. Cannot hit close targets.' },
  mage: { tr: 'Büyülü ateş topu atar, çevresindekilere de zarar verir.', en: 'Casts magic blasts that damage nearby enemies too.' },
  wall: { tr: 'Düşmanları yavaşlatır, savunmalarına zaman kazandırır.', en: 'Slows enemies down and buys time for your defenses.' }
};

function openBuildShop(tab = 'res') {
  const bdy = panel(tx('İnşa Et', 'Build'), 'wide');
  const tabs = el('div', 'tabs');
  const TABS = { res: tx('Kaynak', 'Resources'), army: tx('Ordu', 'Army'), def: tx('Savunma', 'Defense') };
  for (const t of Object.keys(TABS)) { const b = el('button', 'tab' + (t === tab ? ' on' : ''), TABS[t]); b.onclick = () => openBuildShop(t); tabs.appendChild(b); }
  bdy.appendChild(tabs);
  const g = el('div', 'cards');
  const hl = hallLv();
  for (const k of SHOP_ORDER[tab]) {
    const have = countOf(k), maxc = countFor(k, hl), c = costOf(k, 1), t = timeOf(k, 1);
    const locked = maxc === 0, full = have >= maxc;
    const nextAt = full ? B[k].count.findIndex((n, i) => n > have && i + 1 > hl) + 1 : 0;
    const card = el('div', 'card' + (locked ? ' locked' : full ? ' dim' : ''),
      `<div class="cimg"><img src="spr/${k}.webp" alt=""></div><div class="cname">${nm(B[k])}</div>
       <div class="cinfo">${locked ? '🔒 ' + nm(B.hall) + ' ' + unlockHall(k) : `${have}/${maxc}${full && nextAt ? ' · 🔒' + nextAt : ''}`}${t ? ' · ⏱' + fmtT(t) : ''}</div>
       <div class="cprice">${icon(RICON[B[k].res], 'ic s')} ${fmt(c)}</div>`);
    card.onclick = () => {
      if (locked) return toast(tx(`${nm(B.hall)} seviye ${unlockHall(k)} gerekiyor`, `Requires ${nm(B.hall)} level ${unlockHall(k)}`));
      if (full) return toast(nextAt ? tx(`Daha fazlası için ${nm(B.hall)} seviye ${nextAt}`, `${nm(B.hall)} level ${nextAt} for more`) : tx('Sınıra ulaştın', 'Limit reached'));
      if (D()[B[k].res] < c) { closePanels(); return need(B[k].res, c); }
      if (t > 0 && freeBuilders() <= 0) { closePanels(); return noBuilder(); }
      sfx('open'); startPlace(k);
    };
    g.appendChild(card);
  }
  bdy.appendChild(g);
}

function openTrain() {
  const bdy = panel(tx('Ordu Eğitimi', 'Train Army'), 'wide');
  const capN = campCapacity(), used = armySpace(), q = queueSpace();
  bdy.innerHTML = `<div class="armyhead"><span>👥 ${used + q}/${capN}</span><div class="capbar"><div style="width:${Math.min(100, (used + q) / Math.max(1, capN) * 100)}%"></div></div><span>${icon('food', 'ic s')} ${fmt(D().f)}</span></div>`;
  const qd = el('div', 'tqueue');
  const counts = {}; for (const x of D().queue) counts[x.k] = (counts[x.k] || 0) + 1;
  if (D().queue.length) {
    for (const k of Object.keys(counts)) { const s = el('button', 'tq', `<img src="spr/t_${k}.webp" alt=""><b>${counts[k]}</b><i>✕</i>`); s.onclick = () => { dequeue(k); save(); renderHUD(); openTrain(); }; qd.appendChild(s); }
    const left = queueLeft(), g = gemsForSec(left);
    const fin = btn(`⏱ ${fmtT(left)} · ${icon('gem', 'ic s')} ${g}`, 'green small', () => { if (D().gems < g) { closePanels(); return need('gems', g); } D().gems -= g; finishQueue(); save(); renderHUD(); openTrain(); questCheck(); });
    qd.appendChild(fin);
  } else qd.innerHTML = `<span class="muted">${tx('Eğitim sırası boş', 'Training queue is empty')}</span>`;
  bdy.appendChild(qd);
  const army = el('div', 'tarmy');
  for (const k of TROOPS) if (D().army[k]) army.insertAdjacentHTML('beforeend', `<div><img src="spr/t_${k}.webp" alt=""><b>×${D().army[k]}</b></div>`);
  if (army.children.length) { bdy.appendChild(el('h4', '', tx('Hazır ordu', 'Ready army'))); bdy.appendChild(army); }
  const g = el('div', 'cards troops');
  const mul = troopMul();
  for (const k of TROOPS) {
    const d = T[k], un = troopUnlocked(k);
    const card = el('div', 'card' + (un ? '' : ' locked'),
      `<div class="cimg"><img src="spr/t_${k}.webp" alt=""></div><div class="cname">${nm(d)}</div>
       <div class="cinfo">${un ? `❤️${Math.round(d.hp * mul)} ⚔️${Math.round(d.dmg * mul / d.rate)} 👥${d.sp}` : `🔒 ${nm(B.barracks)} ${d.bar}`}</div>
       <div class="cprice">${icon('food', 'ic s')} ${fmt(d.food)} · ${fmtT(d.t)}</div>`);
    card.onclick = () => {
      const r = enqueue(k);
      if (r === 'locked') return toast(tx(`${nm(B.barracks)} seviye ${d.bar} gerekiyor`, `Requires ${nm(B.barracks)} level ${d.bar}`));
      if (r === 'full') return toast(tx('Ordugâh dolu', 'Army camps are full'), 'bad');
      if (r === 'res') { closePanels(); return need('f', d.food); }
      sfx('plant'); haptic.tap(); save(); renderHUD(); openTrain();
    };
    g.appendChild(card);
  }
  bdy.appendChild(g);
  bdy.appendChild(el('p', 'muted small', tx('Kışla sayın arttıkça eğitim hızlanır. Ordugâh kapasitesi orduyu sınırlar.', 'More barracks train faster. Camp capacity limits your army size.')));
}

/* ---------------- Saldırı ---------------- */
function openAttack() {
  const bdy = panel(tx('Saldırı', 'Attack'), 'wide');
  const n = Object.values(D().army).reduce((a, b) => a + b, 0);
  const cost = raidCost();
  const top = el('div', 'atop');
  const raid = el('button', 'raidbtn', `<b>${tx('Ganimet Avı', 'Find a Raid')}</b><small>${tx('Yakındaki obalara saldır, altın ve erzak yağmala', 'Raid nearby clans for gold and food')}</small><span>${icon('gold', 'ic s')} ${fmt(cost)}</span>`);
  raid.onclick = () => { if (!n) return noArmy(); if (D().g < cost) { closePanels(); return need('g', cost); } D().g -= cost; closePanels(); startRaid(); };
  top.appendChild(raid);
  bdy.appendChild(top);
  bdy.appendChild(el('h4', '', `${tx('Haydut Obaları', 'Bandit Camps')} · ${icon('star', 'ic s')} ${D().camp.reduce((a, b) => a + (b || 0), 0)}/${CAMPAIGN * 3}`));
  const g = el('div', 'camps');
  const open = D().camp.length;
  for (let i = 0; i < CAMPAIGN; i++) {
    const st = D().camp[i] || 0, lock = i > open;
    const c = el('button', 'campc' + (lock ? ' locked' : '') + (i === open ? ' next' : ''), `<b>${i + 1}</b><span>${[0, 1, 2].map(s => `<i class="${s < st ? 'on' : ''}">★</i>`).join('')}</span><small>${lock ? '🔒' : nm(B.hall) + ' ' + campaignHall(i)}</small>`);
    c.onclick = () => { if (lock) return toast(tx('Önce önceki obayı yen', 'Beat the previous camp first')); if (!n) return noArmy(); closePanels(); startCamp(i); };
    g.appendChild(c);
  }
  bdy.appendChild(g);
  setTimeout(() => g.querySelector('.next')?.scrollIntoView({ block: 'center' }), 50);
}
function noArmy() { sfx('bad'); toast(tx('Önce asker eğit!', 'Train some troops first!'), 'bad'); closePanels(); openTrain(); }
const raidCost = () => 25 * hallLv() * hallLv() + 25;
function startCamp(i) {
  const hl = campaignHall(i);
  const list = genBase(1000 + i, hl, { full: i % 5 === 4, weak: i % 5 < 2, defScale: i < 4 ? 0.4 + i * 0.15 : 1 });
  const loot = campaignLoot(i);
  const first = !(D().camp[i] > 0);
  const l = first ? loot : { g: Math.round(loot.g * 0.2), f: Math.round(loot.f * 0.2) };
  beginBattle({ type: 'camp', idx: i, list, loot: l });
}
function startRaid() {
  const seed = Math.floor(Math.random() * 1e9);
  const hl = Math.max(1, Math.min(MAXHALL, hallLv() + (Math.random() < 0.3 ? -1 : 0) + (Math.random() < 0.15 ? 1 : 0)));
  const list = genBase(seed, hl);
  beginBattle({ type: 'raid', seed, hl, list, name: raidName(seed), trophies: 8 + Math.floor(Math.random() * 14) });
}
const NAMES = ['Kurtoğlu', 'Demirpençe', 'Akdoğan', 'Karakartal', 'Bozkurt', 'Tunçyürek', 'Ateşbaş', 'Yıldırımhan', 'Kayakalkan', 'Gökbörü', 'Ironfang', 'Stormhold', 'Redmane', 'Ashgrove', 'Wolfden'];
const raidName = s => NAMES[s % NAMES.length] + ' ' + tx('Obası', 'Clan');
function beginBattle(info) {
  select(null); cancelPlace();
  battleInfo = info;
  BT = makeBattle(info.list, { loot: info.loot, pool: { ...D().army }, mul: troopMul() });
  view = 'battle';
  troopSel = TROOPS.find(k => BT.pool[k] > 0) || null;
  showDeploy = 2.5;
  centerOn(N / 2, N / 2, Math.max(zMin(), Math.min(0.62, W / (N * TW) * 2.6)));
  document.body.classList.add('inbattle');
  renderBattleUI(); sfx('open');
}
function tryDeploy(g, silent) {
  if (!troopSel || !(BT.pool[troopSel] > 0)) { if (!silent) { sfx('bad'); toast(tx('Bir birlik seç', 'Select a troop')); } return false; }
  if (!canDeploy(BT, g.x, g.y)) { if (!silent) { showDeploy = 1.5; sfx('bad'); } return false; }
  const u = deploy(BT, troopSel, g.x, g.y);
  if (!u) return false;
  D().army[troopSel]--; save();
  sfx('tap'); haptic.tap();
  if (!(BT.pool[troopSel] > 0)) troopSel = TROOPS.find(k => BT.pool[k] > 0) || null;
  renderBattleUI();
  return true;
}
function renderBattleUI() {
  const ui = $('#bui'); ui.hidden = view !== 'battle';
  if (view !== 'battle') return;
  const name = battleInfo.type === 'camp' ? `${tx('Haydut Obası', 'Bandit Camp')} ${battleInfo.idx + 1}` : battleInfo.name;
  $('#bname').innerHTML = `${name}<small>${nm(B.hall)} ${battleInfo.type === 'camp' ? campaignHall(battleInfo.idx) : battleInfo.hl}</small>`;
  $('#bloot').innerHTML = `<span>${icon('gold', 'ic s')} ${fmt(BT.lootTotal.g)}</span><span>${icon('food', 'ic s')} ${fmt(BT.lootTotal.f)}</span>${battleInfo.type === 'raid' ? `<span>${icon('trophy', 'ic s')} ${battleInfo.trophies}</span>` : ''}`;
  const tb = $('#troopbar'); tb.innerHTML = '';
  for (const k of TROOPS) {
    if (!(BT.pool[k] > 0) && !(BT.used[k] > 0)) continue;
    const b = el('button', 'tb' + (troopSel === k ? ' on' : '') + (BT.pool[k] > 0 ? '' : ' empty'), `<img src="spr/t_${k}.webp" alt=""><b>×${BT.pool[k] || 0}</b>`);
    b.onclick = e => { e.stopPropagation(); if (BT.pool[k] > 0) { troopSel = k; sfx('tap'); renderBattleUI(); } };
    tb.appendChild(b);
  }
  $('#bnext').hidden = !(battleInfo.type === 'raid' && !BT.started);
  $('#bnext').innerHTML = `${tx('Sonraki', 'Next')}<small>${icon('gold', 'ic s')} ${fmt(raidCost())}</small>`;
  $('#bend').textContent = BT.started ? tx('Savaşı bitir', 'End battle') : tx('Geri dön', 'Return');
}
function battleHUD() {
  if (!BT) return;
  const t = Math.max(0, BT.time);
  $('#btime').textContent = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const st = starsOf(BT);
  $('#bstars').innerHTML = [0, 1, 2].map(i => `<i class="${i < st ? 'on' : ''}">★</i>`).join('') + `<b>${pct(BT)}%</b>`;
  $('#bgain').innerHTML = `${icon('gold', 'ic s')} ${fmt(BT.gained.g)} &nbsp; ${icon('food', 'ic s')} ${fmt(BT.gained.f)}`;
}
let interN = 0;
function endBattle() {
  if (!BT || BT.ended) return;
  BT.ended = true; BT.over = true;
  const st = starsOf(BT), p = pct(BT);
  const gain = { g: BT.gained.g, f: BT.gained.f };
  let troph = 0;
  if (battleInfo.type === 'raid') { troph = st > 0 ? Math.round(battleInfo.trophies * (0.6 + st * 0.2)) : -Math.min(D().trophies, 6); D().trophies = Math.max(0, D().trophies + troph); }
  else { const i = battleInfo.idx; if (st > 0) { while (D().camp.length < i) D().camp.push(0); D().camp[i] = Math.max(D().camp[i] || 0, st); } }
  D().battles++; if (st > 0) D().wins++;
  const add = (r, n) => { const room = Math.max(0, cap(r) - D()[r]); const v = Math.min(room, n); D()[r] += v; return v; };
  const got = { g: add('g', gain.g), f: add('f', gain.f) };
  save(); questCheck();
  sfx(st > 0 ? 'level' : 'bad');
  const pnl = el('div', 'panel result');
  pnl.innerHTML = `<div class="pbox"><div class="rhead"><div class="bigstars">${[0, 1, 2].map(i => `<i class="${i < st ? 'on' : ''}" style="animation-delay:${i * 0.25}s">★</i>`).join('')}</div>
    <h2>${st > 0 ? tx('Zafer!', 'Victory!') : tx('Yenilgi', 'Defeat')}</h2><p>${p}% ${tx('yıkım', 'destruction')}</p></div>
    <div class="rstats"><div>${icon('gold')}<b>+${fmt(got.g)}</b></div><div>${icon('food')}<b>+${fmt(got.f)}</b></div>${troph ? `<div>${icon('trophy')}<b>${troph > 0 ? '+' : ''}${troph}</b></div>` : ''}</div>
    ${got.g < gain.g || got.f < gain.f ? `<p class="muted small">${tx('Depoların doldu, ganimetin bir kısmı sığmadı.', 'Your storages are full; some loot did not fit.')}</p>` : ''}<div class="ract"></div></div>`;
  const a = pnl.querySelector('.ract');
  const home = () => { pnl.remove(); goHome(); interN++; ads.maybeInter(interN); };
  if ((got.g + got.f) > 0 && adAllowed() && (cap('g') > D().g || cap('f') > D().f)) a.appendChild(btn(`▶ ${tx('Reklam izle, ganimeti 2 katına çıkar', 'Watch ad to double loot')}`, 'orange wide', async b => {
    b.disabled = true; const ok = await ads.rewarded(); b.disabled = false;
    if (!ok) return toast(tx('Reklam şu an hazır değil', 'Ad not ready'));
    D().adCount++; add('g', got.g); add('f', got.f); save(); sfx('coin'); pnl.remove(); goHome();
  }));
  a.appendChild(btn(tx('Obaya dön', 'Return home'), 'green wide', home));
  document.body.appendChild(pnl);
}
function goHome() {
  view = 'home'; BT = null; battleInfo = null; troopSel = null;
  document.body.classList.remove('inbattle');
  renderBattleUI(); renderHUD();
  const h = D().bld.find(b => b.k === 'hall'); centerOn(h.x + 2, h.y + 2, 0.62);
}

/* ---------------- Görevler (rehber) ---------------- */
const QUESTS = [
  { tr: 'Altın madeninden altın topla', en: 'Collect gold from the mine', ok: () => D().collected > 0, gems: 10 },
  { tr: '10 savaşçı eğit', en: 'Train 10 warriors', ok: () => D().trained >= 10, gems: 15, go: () => openTrain() },
  { tr: 'Haydut Obası 1\'e saldır', en: 'Attack Bandit Camp 1', ok: () => (D().camp[0] || 0) > 0, gems: 20, go: () => openAttack() },
  { tr: 'Bir okçu kulesi kur', en: 'Build an archer tower', ok: () => D().bld.some(b => b.k === 'archer' && b.lv > 0), gems: 15, go: () => openBuildShop('def') },
  { tr: 'Bir hazine kur', en: 'Build a treasury', ok: () => D().bld.some(b => b.k === 'goldstore' && b.lv > 0), gems: 15, go: () => openBuildShop('res') },
  { tr: 'Oba Çadırını seviye 2 yap', en: 'Upgrade Clan Hall to level 2', ok: () => hallLv() >= 2, gems: 25 },
  { tr: '10 sur kur', en: 'Build 10 walls', ok: () => countOf('wall') >= 10, gems: 20, go: () => openBuildShop('def') },
  { tr: 'Haydut Obası 3\'ü 3 yıldızla geç', en: '3-star Bandit Camp 3', ok: () => (D().camp[2] || 0) >= 3, gems: 30, go: () => openAttack() },
  { tr: 'Bir ganimet avı kazan', en: 'Win a raid', ok: () => D().trophies > 0, gems: 25, go: () => openAttack() },
  { tr: 'Kışlayı seviye 3 yap (Dev açılır)', en: 'Barracks level 3 (unlocks Giant)', ok: () => barracksLv() >= 3, gems: 30 },
  { tr: 'Oba Çadırını seviye 3 yap', en: 'Upgrade Clan Hall to level 3', ok: () => hallLv() >= 3, gems: 40 },
  { tr: 'Bir mancınık kur', en: 'Build a catapult', ok: () => D().bld.some(b => b.k === 'catapult' && b.lv > 0), gems: 40, go: () => openBuildShop('def') },
  { tr: '100 kupaya ulaş', en: 'Reach 100 trophies', ok: () => D().trophies >= 100, gems: 50, go: () => openAttack() },
  { tr: 'Oba Çadırını seviye 4 yap', en: 'Upgrade Clan Hall to level 4', ok: () => hallLv() >= 4, gems: 60 },
  { tr: 'İkinci bir usta kirala', en: 'Hire a second builder', ok: () => D().builders >= 2, gems: 50, go: () => openBuilders() },
  { tr: '15 haydut obasını yen', en: 'Beat 15 bandit camps', ok: () => D().camp.filter(s => s > 0).length >= 15, gems: 60, go: () => openAttack() },
  { tr: 'Oba Çadırını seviye 5 yap', en: 'Upgrade Clan Hall to level 5', ok: () => hallLv() >= 5, gems: 80 },
  { tr: '300 kupaya ulaş', en: 'Reach 300 trophies', ok: () => D().trophies >= 300, gems: 80, go: () => openAttack() },
  { tr: 'Oba Çadırını seviye 6 yap', en: 'Upgrade Clan Hall to level 6', ok: () => hallLv() >= 6, gems: 100 },
  { tr: '30 haydut obasını yen', en: 'Beat 30 bandit camps', ok: () => D().camp.filter(s => s > 0).length >= 30, gems: 100, go: () => openAttack() },
  { tr: 'Oba Çadırını seviye 7 yap', en: 'Upgrade Clan Hall to level 7', ok: () => hallLv() >= 7, gems: 150 },
  { tr: 'Tüm haydut obalarını yen', en: 'Beat all bandit camps', ok: () => D().camp.filter(s => s > 0).length >= CAMPAIGN, gems: 200, go: () => openAttack() },
  { tr: 'Oba Çadırını seviye 8 yap', en: 'Upgrade Clan Hall to level 8', ok: () => hallLv() >= 8, gems: 250 }
];
function questCheck() { renderQuest(); }
function renderQuest() {
  const q = QUESTS[D().quest], qe = $('#quest');
  if (!q || view !== 'home') { qe.hidden = true; return; }
  qe.hidden = false;
  const done = q.ok();
  qe.className = 'quest' + (done ? ' done' : '');
  qe.innerHTML = `<small>${tx('Görev', 'Quest')} ${D().quest + 1}</small><b>${nm(q)}</b><span>${done ? tx('Ödülü al', 'Claim') : ''} ${icon('gem', 'ic s')} ${q.gems}</span>`;
}
function questTap() {
  const q = QUESTS[D().quest]; if (!q) return;
  if (q.ok()) { D().gems += q.gems; D().quest++; save(); sfx('level'); haptic.good(); toast(`+${q.gems} ${tx('elmas', 'gems')}`, 'good'); renderHUD(); renderQuest(); return; }
  sfx('tap');
  if (q.go) q.go(); else {
    // ilgili binayı göster
    const k = /altın/i.test(q.tr) ? 'goldmine' : /Kışla/.test(q.tr) ? 'barracks' : 'hall';
    const b = D().bld.find(x => x.k === k); if (b) { centerOn(b.x + B[k].s / 2, b.y + B[k].s / 2); select(b); }
  }
}

/* ---------------- Mağaza, günlük ödül, ayarlar ---------------- */
function adAllowed() { if (D().adDay !== DAY()) { D().adDay = DAY(); D().adCount = 0; } return D().adCount < 10; }
function openGemShop() {
  const bdy = panel(tx('Hazine Sandığı', 'Treasure Shop'), 'wide');
  bdy.appendChild(el('h4', '', tx('Elmaslar', 'Gems')));
  const g = el('div', 'gemgrid');
  CONFIG.IAP.gems.forEach(pk => {
    const c = el('button', 'gemcard' + (pk.tag ? ' ' + pk.tag : ''), `${icon('gem', 'ic l')}<b>${fmt(pk.gems)}</b><span>${iap.prices[pk.id] || pk.fallback}</span>`);
    c.onclick = async () => { const r = await iap.buy(pk.id); if (r === 'ok') { sfx('level'); renderHUD(); toast(tx('Teşekkürler!', 'Thank you!'), 'good'); openGemShop(); } else if (r === 'unavailable' || r === 'failed') toast(tx('Mağazaya şu an ulaşılamıyor', 'Store unavailable')); };
    g.appendChild(c);
  });
  bdy.appendChild(g);
  bdy.appendChild(btn(`▶ ${tx('Reklam izle', 'Watch ad')}: ${icon('gem', 'ic s')} 3`, 'orange wide', async () => {
    if (!adAllowed()) return toast(tx('Bugünlük hakkın doldu', 'Daily limit reached'));
    if (await ads.rewarded()) { D().adCount++; D().gems += 3; save(); sfx('coin'); renderHUD(); toast('+3 💎', 'good'); } else toast(tx('Reklam şu an hazır değil', 'Ad not ready'));
  }));
  bdy.appendChild(el('h4', '', tx('Kaynaklar', 'Resources')));
  const rg = el('div', 'resgrid');
  for (const r of ['g', 'f']) for (const frac of [0.1, 0.5, 1]) {
    const c = cap(r), amt = Math.max(0, Math.floor(frac === 1 ? c - D()[r] : c * frac));
    const real = Math.min(amt, c - D()[r]);
    const price = gemsForRes(Math.max(1, real));
    const b = el('button', 'rescard' + (real <= 0 ? ' dim' : ''), `${icon(RICON[r], 'ic l')}<small>${frac === 1 ? tx('Depoyu doldur', 'Fill storage') : '%' + frac * 100}</small><b>${fmt(real)}</b><span>${icon('gem', 'ic s')} ${price}</span>`);
    b.onclick = () => { if (real <= 0) return toast(tx('Depo dolu', 'Storage full')); if (D().gems < price) return toast(tx('Yeterli elmas yok', 'Not enough gems'), 'bad'); D().gems -= price; D()[r] += real; save(); sfx('coin'); renderHUD(); openGemShop(); };
    rg.appendChild(b);
  }
  bdy.appendChild(rg);
  if (!D().noAds) bdy.appendChild(btn(`${tx('Reklamları kaldır', 'Remove ads')} · ${iap.prices[CONFIG.IAP.removeAds] || '₺49,99'}`, 'blue wide', async () => { const r = await iap.buy(CONFIG.IAP.removeAds); if (r === 'ok') { toast(tx('Reklamlar kaldırıldı', 'Ads removed'), 'good'); openGemShop(); } }));
}
const DAILY = [{ g: 500 }, { f: 800 }, { gems: 10 }, { g: 1500 }, { f: 2000 }, { gems: 25 }, { gems: 60 }];
function loginAvailable() { return D().login.last !== DAY(); }
function openDaily() {
  const bdy = panel(tx('Günlük Ödül', 'Daily Reward'));
  const yest = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const next = loginAvailable() ? (D().login.last === yest ? (D().login.streak % 7) + 1 : 1) : D().login.streak;
  const g = el('div', 'days');
  const rw = r => r.g ? [icon('gold'), fmt(r.g)] : r.f ? [icon('food'), fmt(r.f)] : [icon('gem'), r.gems];
  DAILY.forEach((r, i) => { const [ic, v] = rw(r); g.insertAdjacentHTML('beforeend', `<div class="day${i + 1 < next || (!loginAvailable() && i + 1 === next) ? ' got' : ''}${loginAvailable() && i + 1 === next ? ' now' : ''}"><small>${tx('Gün', 'Day')} ${i + 1}</small>${ic}<b>${v}</b></div>`); });
  bdy.appendChild(g);
  bdy.appendChild(btn(loginAvailable() ? tx('Al', 'Claim') : tx('Yarın tekrar gel', 'Come back tomorrow'), loginAvailable() ? 'green wide' : 'gray wide', () => {
    if (!loginAvailable()) return;
    const r = DAILY[next - 1];
    D().login.streak = next; D().login.last = DAY();
    if (r.g) D().g = Math.min(cap('g'), D().g + r.g); if (r.f) D().f = Math.min(cap('f'), D().f + r.f); if (r.gems) D().gems += r.gems;
    save(); sfx('level'); closePanels(); renderHUD(); toast(tx('Ödül alındı!', 'Reward claimed!'), 'good');
  }));
}
function openSettings() {
  const bdy = panel(tx('Ayarlar', 'Settings'));
  const tog = (k, lbl) => { const r = el('label', 'toggle', `<span>${lbl}</span><input type="checkbox" ${D()[k] ? 'checked' : ''}><i></i>`); r.querySelector('input').onchange = e => { D()[k] = e.target.checked; save(); applySettings(); }; bdy.appendChild(r); };
  tog('sound', tx('Ses efektleri', 'Sound effects')); tog('music', tx('Müzik', 'Music')); tog('vibra', tx('Titreşim', 'Vibration'));
  const lr = el('div', 'toggle', `<span>${tx('Dil', 'Language')}</span>`);
  const ls = el('div', 'langs');
  for (const [l, n] of [['tr', 'Türkçe'], ['en', 'English']]) { const b = el('button', 'tab' + (getLang() === l ? ' on' : ''), n); b.onclick = () => { D().lang = l; setLang(l); save(); buildUI(); openSettings(); }; ls.appendChild(b); }
  lr.appendChild(ls); bdy.appendChild(lr);
  bdy.appendChild(btn(tx('Gizlilik politikası', 'Privacy policy'), 'gray wide', () => window.open(CONFIG.PRIVACY_URL, '_blank')));
  if (ads.privacyRequired) bdy.appendChild(btn(tx('Reklam tercihleri', 'Ad preferences'), 'gray wide', () => ads.privacyOptions()));
  if (NATIVE) bdy.appendChild(btn(tx('Satın alımları geri yükle', 'Restore purchases'), 'gray wide', async () => { const ok = await iap.restoreNoAds(false); toast(ok ? tx('Geri yüklendi', 'Restored') : tx('Satın alım bulunamadı', 'No purchases found')); }));
  bdy.appendChild(el('p', 'muted small', `${tx('Destek', 'Support')}: ${CONFIG.SUPPORT_EMAIL}`));
}
function applySettings() { audio.sound = D().sound; setMusic(D().music); haptic.on = D().vibra; window.__noAds = D().noAds; }

/* ---------------- HUD ---------------- */
function buildUI() {
  document.querySelectorAll('.ui').forEach(e => e.remove());
  const hud = el('div', 'hud ui');
  hud.innerHTML = `<div class="tro" id="hTro">${icon('trophy')}<b></b></div><div class="bld" id="hBld">${icon('hammer')}<b></b></div>
    <div class="res"><div class="rr" id="hG">${icon('gold')}<div><b></b><i><u></u></i></div></div><div class="rr f" id="hF">${icon('food')}<div><b></b><i><u></u></i></div></div><div class="rr gem" id="hGem">${icon('gem')}<div><b></b></div><em>+</em></div></div>`;
  document.body.appendChild(hud);
  const q = el('button', 'quest ui'); q.id = 'quest'; q.onclick = questTap; document.body.appendChild(q);
  const bb = el('div', 'bbar ui');
  bb.innerHTML = `<button id="bAtk" class="atk"><span>⚔️</span><b>${tx('Saldır!', 'Attack!')}</b></button>
    <div class="right"><button id="bDaily" class="sq"><span>🎁</span><em id="dailyDot" hidden>!</em></button><button id="bSet" class="sq"><span>⚙️</span></button><button id="bArmy" class="sq"><span>🛡️</span><small>${tx('Ordu', 'Army')}</small></button><button id="bShop" class="sq big"><span>🏗️</span><small>${tx('İnşa', 'Build')}</small></button></div>`;
  document.body.appendChild(bb);
  const sh = el('div', 'sheet2 ui'); sh.id = 'sheet'; sh.hidden = true; document.body.appendChild(sh);
  const pb = el('div', 'placebar ui', `<button class="pb no">✕</button><button class="pb ok">✓</button>`); pb.id = 'placebar'; pb.hidden = true; document.body.appendChild(pb);
  const bui = el('div', 'bui ui');
  bui.id = 'bui'; bui.hidden = true;
  bui.innerHTML = `<div class="btop"><div id="bname" class="bname"></div><div class="bmid"><div id="btime" class="btime"></div><div id="bstars" class="bstars"></div></div><div class="bright"><div id="bloot" class="bloot"></div><div id="bgain" class="bgain"></div></div></div>
    <div class="bbot"><button id="bend" class="btn gray small"></button><div id="troopbar" class="troopbar"></div><button id="bnext" class="btn orange small"></button></div>`;
  document.body.appendChild(bui);
  if (!$('#toast')) document.body.appendChild(el('div', 'toast', '')).id = 'toast';
  $('#hGem').onclick = () => { sfx('open'); openGemShop(); };
  $('#hG').onclick = $('#hF').onclick = () => { sfx('open'); openGemShop(); };
  $('#hBld').onclick = () => { sfx('open'); openBuilders(); };
  $('#bAtk').onclick = () => { sfx('open'); openAttack(); };
  $('#bShop').onclick = () => { sfx('open'); openBuildShop(); };
  $('#bArmy').onclick = () => { sfx('open'); openTrain(); };
  $('#bSet').onclick = () => { sfx('open'); openSettings(); };
  $('#bDaily').onclick = () => { sfx('open'); openDaily(); };
  $('#bend').onclick = () => {
    if (!BT) return;
    if (!BT.started) { // iade
      goHome(); return;
    }
    endBattle();
  };
  $('#bnext').onclick = () => { if (!BT || BT.started) return; const c = raidCost(); if (D().g < c) return need('g', c); D().g -= c; save(); startRaid(); };
  renderHUD(); renderQuest(); renderBattleUI();
}
function renderHUD() {
  if (!$('#hG')) return;
  const g = D().g, f = D().f, cg = cap('g'), cf = cap('f');
  $('#hG b').textContent = fmt(g); $('#hG u').style.width = Math.min(100, g / cg * 100) + '%';
  $('#hF b').textContent = fmt(f); $('#hF u').style.width = Math.min(100, f / cf * 100) + '%';
  $('#hGem b').textContent = fmt(D().gems);
  $('#hTro b').textContent = fmt(D().trophies);
  $('#hBld b').textContent = `${freeBuilders()}/${D().builders}`;
  $('#dailyDot').hidden = !loginAvailable();
  document.querySelector('.hud').classList.toggle('battle', view === 'battle');
  const n = Object.values(D().army).reduce((a, b) => a + b, 0);
  $('#bAtk').classList.toggle('pulse', n > 0 && D().quest >= 2 && D().quest < 4);
}

/* ---------------- Döngü ---------------- */
let last = performance.now(), uiT = 0, tickT = 0;
function loop() {
  const t = performance.now(), dt = Math.min(0.05, (t - last) / 1000); last = t;
  time += dt;
  if (view === 'battle' && BT) {
    if (!BT.over) step(BT, dt, ev);
    else if (!BT.ended) endBattle();
    showDeploy = Math.max(0, showDeploy - dt);
    if (gest && gest.deploy && !gest.moved && !BT.over && performance.now() - gest.t > 280) {
      gest.held = true;
      if (performance.now() - gest.lastDep > 100) { gest.lastDep = performance.now(); tryDeploy({ x: gest.g.x + (Math.random() - 0.5) * 0.8, y: gest.g.y + (Math.random() - 0.5) * 0.8 }, true); }
    }
    battleHUD();
  }
  tickT += dt;
  if (tickT > 0.5) {
    tickT = 0;
    const done = tick();
    for (const b of done) onBuilt(b);
    if (done.length) { save(); if (sel && done.includes(sel)) renderSheet(); }
    renderHUD(); if (view === 'home') renderQuest();
    if (sel && sel.up && !document.querySelector('.panel')) { uiT++; if (uiT % 2 === 0) renderSheet(); }
  }
  draw(dt);
  requestAnimationFrame(loop);
}
function ev(type, b) {
  if (type === 'destroy') { sfx(b.kind === 'wall' ? 'chop' : 'build'); haptic.tap(); }
  else if (type === 'shoot' && Math.random() < 0.3) sfx(b.k === 'cannon' || b.k === 'catapult' ? 'chop' : 'tap');
  else if (type === 'bomb') sfx('bad');
}

async function boot() {
  resize();
  await loadAll();
  if (IMG.grass) PAT = ctx.createPattern(IMG.grass, 'repeat');
  await load();
  setLang(S.D && S.D.lang ? S.D.lang : detectLang());
  document.documentElement.lang = getLang();
  await nativeSetup();
  document.getElementById('splash')?.remove();
  if (!S.D) { S.D = defaults(); S.D.birthYear = await askBirthYear(); saveNow(); }
  if (!S.D.birthYear) { S.D.birthYear = await askBirthYear(); saveNow(); }
  tick();
  applySettings();
  buildUI();
  const h = D().bld.find(b => b.k === 'hall'); centerOn(h.x + 2, h.y + 2, 0.62);
  iap.onGrant = id => {
    if (id === CONFIG.IAP.removeAds) { D().noAds = true; window.__noAds = true; }
    const pk = CONFIG.IAP.gems.find(g => g.id === id); if (pk) D().gems += pk.gems;
    saveNow(); renderHUD();
  };
  setTimeout(() => { ads.init(D().birthYear); iap.init(); }, 600);
  if (loginAvailable() && D().battles > 0) setTimeout(openDaily, 900);
  onBack(() => {
    if (document.querySelector('.panel:not(.result)')) closePanels();
    else if (place) cancelPlace();
    else if (sel) select(null);
    else if (view === 'battle') { if (BT && !BT.started) goHome(); }
    else exitApp();
  });
  onPause(() => saveNow());
  window.__ob = { S, genBase, buildUI, setLang, beginBattle, renderBattleUI, get BT() { return BT; }, get view() { return view; }, cam, centerOn, openAttack, startCamp, startRaid, endBattle, goHome, openTrain, openBuildShop, select, tick, renderHUD, deploy: (k, x, y) => { troopSel = k; return tryDeploy({ x, y }); }, toScreen, questTap, startPlace, get place() { return place; } };
  requestAnimationFrame(loop);
}
boot();
