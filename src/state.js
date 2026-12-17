// Köy durumu, kayıt ve ekonomi
import { N, B, T, TROOPS, OBST, costOf, timeOf, maxLvFor, countFor, prodRate, prodCap, storeCap, hallCap, campCap, tLvMul, rng } from './data.js';
import { loadSave, writeSave } from './platform.js';

export const S = { D: null };
export const DAY = () => new Date().toISOString().slice(0, 10);
export const now = () => Date.now();

function starter() {
  const c = Math.floor(N / 2) - 2;
  const bld = [
    { k: 'hall', x: c, y: c, lv: 1 },
    { k: 'builder', x: c - 4, y: c - 5, lv: 1 },
    { k: 'goldmine', x: c - 5, y: c, lv: 1 },
    { k: 'farm', x: c - 5, y: c + 5, lv: 1 },
    { k: 'barracks', x: c + 6, y: c + 1, lv: 1 },
    { k: 'camp', x: c + 1, y: c + 6, lv: 1 },
    { k: 'cannon', x: c + 6, y: c - 4, lv: 1 }
  ];
  let id = 1;
  const t = now();
  bld.forEach(b => { b.id = id++; b.up = null; b.acc = b.k === 'goldmine' || b.k === 'farm' ? 120 : 0; b.t = t; });
  // engeller
  const R = rng(12345);
  const obs = [];
  const occ = new Set();
  for (const b of bld) for (let i = 0; i < B[b.k].s; i++) for (let j = 0; j < B[b.k].s; j++) occ.add((b.y + j) * N + b.x + i);
  const keys = Object.keys(OBST);
  for (let n = 0; n < 60 && obs.length < 22; n++) {
    const k = keys[Math.floor(R() * keys.length)], s = OBST[k].s;
    const x = 2 + Math.floor(R() * (N - 4 - s)), y = 2 + Math.floor(R() * (N - 4 - s));
    if (Math.abs(x - c - 2) < 9 && Math.abs(y - c - 2) < 9) continue;
    let ok = true; for (let i = -1; i <= s; i++) for (let j = -1; j <= s; j++) if (occ.has((y + j) * N + x + i)) ok = false;
    if (!ok) continue;
    for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) occ.add((y + j) * N + x + i);
    obs.push({ id: id++, k, x, y });
  }
  return { bld, obs, nextId: id };
}

export function defaults() {
  const st = starter();
  return {
    v: 1, g: 750, f: 750, gems: 250, trophies: 0, bld: st.bld, obs: st.obs, nextId: st.nextId, builders: 1,
    army: { warrior: 0, archer: 0, brute: 0, bomber: 0, knight: 0 }, queue: [], qT: 0,
    camp: [], raids: 0, wins: 0, battles: 0, trained: 0, collected: 0, quest: 0,
    noAds: false, sound: true, music: true, vibra: true, lang: '', birthYear: 0,
    login: { last: '', streak: 0 }, adDay: '', adCount: 0, adSkip: {}, created: now()
  };
}
function sanitize(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.bld)) return null;
  const b = defaults();
  const o = { ...b, ...d, army: { ...b.army, ...(d.army || {}) }, login: { ...b.login, ...(d.login || {}) } };
  o.bld = d.bld.filter(x => x && B[x.k]);
  o.obs = (d.obs || []).filter(x => x && OBST[x.k]);
  o.queue = (d.queue || []).filter(q => q && T[q.k]);
  o.camp = Array.isArray(d.camp) ? d.camp : [];
  for (const k of ['g', 'f', 'gems', 'trophies']) o[k] = Math.max(0, Math.floor(+o[k] || 0));
  if (!o.bld.some(x => x.k === 'hall')) return null;
  return o;
}
export async function load() { S.D = sanitize(await loadSave()); return S.D; }
let saveT = 0;
export const save = () => { clearTimeout(saveT); saveT = setTimeout(() => writeSave(S.D), 400); };
export const saveNow = () => { clearTimeout(saveT); if (S.D) writeSave(S.D); };

/* ---- sorgular ---- */
export const hallLv = () => S.D.bld.find(b => b.k === 'hall').lv;
export const countOf = k => S.D.bld.filter(b => b.k === k).length;
export const busyBuilders = () => S.D.bld.filter(b => b.up).length;
export const freeBuilders = () => S.D.builders - busyBuilders();
export function cap(r) {
  let c = hallCap(hallLv());
  for (const b of S.D.bld) if (B[b.k].store === r && !(b.up && b.up.to === 1)) c += storeCap(b.up && b.up.to === 1 ? 1 : b.lv);
  return c;
}
export function campCapacity() { let c = 0; for (const b of S.D.bld) if (b.k === 'camp' && !(b.up && b.up.to === 1)) c += campCap(b.lv); return c; }
export function armySpace() { let n = 0; for (const k of TROOPS) n += (S.D.army[k] || 0) * T[k].sp; return n; }
export function queueSpace() { let n = 0; for (const q of S.D.queue) n += T[q.k].sp; return n; }
export function barracksLv() { let m = 0; for (const b of S.D.bld) if (b.k === 'barracks' && !(b.up && b.up.to === 1)) m = Math.max(m, b.lv); return m; }
export function barracksCount() { return S.D.bld.filter(b => b.k === 'barracks' && !(b.up && b.up.to === 1)).length; }
export const troopUnlocked = k => barracksLv() >= T[k].bar;
export const troopMul = () => tLvMul(barracksLv());

export function stored(b, t = now()) {
  const d = B[b.k];
  if (d.kind !== 'res' || (b.up && b.up.to === 1)) return 0;
  const lv = b.lv;
  // yükseltme sırasında üretim durur
  const end = b.up ? b.up.start : t;
  const add = Math.max(0, (Math.min(t, end) - b.t) / 3600000) * prodRate(lv);
  return Math.min(prodCap(lv), (b.acc || 0) + add);
}
// toplama: alınan miktarı döner
export function collect(b) {
  const r = B[b.k].prod, have = stored(b);
  const room = Math.max(0, cap(r) - S.D[r]);
  const take = Math.floor(Math.min(have, room));
  b.acc = have - take; b.t = b.up ? b.up.start : now();
  S.D[r] += take; S.D.collected += take;
  return take;
}
export function canAfford(r, n) { return S.D[r] >= n; }

/* ---- inşa/yükseltme ---- */
export function upgradeInfo(b) {
  const to = b.lv + 1;
  const hl = hallLv();
  if (b.k === 'builder') return { max: true };
  if (b.lv >= B[b.k].max) return { max: true };
  if (to > maxLvFor(b.k, b.k === 'hall' ? 99 : hl)) return { needHall: (b.k === 'goldmine' || b.k === 'farm') ? to - 1 : to };
  return { to, cost: costOf(b.k, to), res: b.k === 'hall' ? 'g' : B[b.k].res, time: timeOf(b.k, to) };
}
export function startUpgrade(b) {
  const u = upgradeInfo(b);
  if (!u.to) return 'max';
  if (u.time > 0 && freeBuilders() <= 0) return 'builder';
  if (S.D[u.res] < u.cost) return 'res';
  S.D[u.res] -= u.cost;
  if (B[b.k].kind === 'res') { b.acc = stored(b); b.t = now(); }
  if (u.time <= 0) { b.lv = u.to; return 'done'; }
  b.up = { to: u.to, start: now(), end: now() + u.time * 1000 };
  return 'ok';
}
export function placeNew(k, x, y) {
  const lv1 = 1, cost = costOf(k, lv1), res = B[k].res, time = timeOf(k, lv1);
  if (countOf(k) >= countFor(k, hallLv())) return 'limit';
  if (time > 0 && freeBuilders() <= 0) return 'builder';
  if (S.D[res] < cost) return 'res';
  S.D[res] -= cost;
  const b = { id: S.D.nextId++, k, x, y, lv: time > 0 ? 0 : 1, up: null, acc: 0, t: now() };
  if (time > 0) b.up = { to: 1, start: now(), end: now() + time * 1000 };
  S.D.bld.push(b);
  return b;
}
export function finishUp(b) {
  if (!b.up) return false;
  const res = B[b.k].kind === 'res';
  if (res) { b.acc = stored(b, b.up.start); }
  b.lv = b.up.to; b.up = null; if (res) b.t = now();
  return true;
}
// zamanlayıcıları ilerlet; bitenleri döndür
export function tick() {
  const t = now(), done = [];
  for (const b of S.D.bld) if (b.up && t >= b.up.end) { finishUp(b); done.push(b); }
  // eğitim kuyruğu (kışla sayısı kadar hızlı)
  const speed = Math.max(1, barracksCount());
  if (S.D.queue.length && barracksCount() > 0) {
    if (!S.D.qT) S.D.qT = t;
    let guard = 0;
    while (S.D.queue.length && guard++ < 500) {
      const q = S.D.queue[0], need = T[q.k].t * 1000 / speed;
      if (t - S.D.qT < need) break;
      S.D.qT += need; S.D.queue.shift();
      S.D.army[q.k] = (S.D.army[q.k] || 0) + 1; S.D.trained++;
    }
    if (!S.D.queue.length) S.D.qT = 0;
  } else S.D.qT = 0;
  return done;
}
export function queueLeft() {
  if (!S.D.queue.length) return 0;
  const speed = Math.max(1, barracksCount());
  let s = 0; for (const q of S.D.queue) s += T[q.k].t / speed;
  return Math.max(0, s - (now() - (S.D.qT || now())) / 1000);
}
export function enqueue(k) {
  if (!troopUnlocked(k)) return 'locked';
  if (armySpace() + queueSpace() + T[k].sp > campCapacity()) return 'full';
  if (S.D.f < T[k].food) return 'res';
  S.D.f -= T[k].food;
  if (!S.D.queue.length) S.D.qT = now();
  S.D.queue.push({ k });
  return 'ok';
}
export function dequeue(k) {
  for (let i = S.D.queue.length - 1; i >= 0; i--) if (S.D.queue[i].k === k) {
    if (i === 0) S.D.qT = now();
    S.D.queue.splice(i, 1); S.D.f = Math.min(cap('f'), S.D.f + T[k].food); return true;
  }
  return false;
}
export function finishQueue() {
  for (const q of S.D.queue) S.D.army[q.k] = (S.D.army[q.k] || 0) + 1;
  S.D.trained += S.D.queue.length; S.D.queue = []; S.D.qT = 0;
}

/* ---- yer kontrolü ---- */
export function occMap(exceptId) {
  const m = new Int32Array(N * N);
  for (const b of S.D.bld) if (b.id !== exceptId) { const s = B[b.k].s; for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) m[(b.y + j) * N + b.x + i] = b.id; }
  for (const o of S.D.obs) if (o.id !== exceptId) { const s = OBST[o.k].s; for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) m[(o.y + j) * N + o.x + i] = -o.id; }
  return m;
}
export function fits(x, y, s, exceptId) {
  if (x < 1 || y < 1 || x + s > N - 1 || y + s > N - 1) return false;
  const m = occMap(exceptId);
  for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) if (m[(y + j) * N + x + i]) return false;
  return true;
}
export function findSpot(s, near) {
  const c = near || { x: N / 2, y: N / 2 };
  const m = occMap();
  const free = (x, y, w) => { for (let i = 0; i < w; i++) for (let j = 0; j < w; j++) { const xx = x + i, yy = y + j; if (xx < 1 || yy < 1 || xx >= N - 1 || yy >= N - 1 || m[yy * N + xx]) return false; } return true; };
  for (const mg of [1, 0]) {
    let best = null, bd = 1e9;
    for (let y = 1; y + s <= N - 1; y++) for (let x = 1; x + s <= N - 1; x++) {
      if (!free(x, y, s)) continue;
      if (mg && s > 1 && !free(x - 1, y - 1, s + 2)) continue;
      const d = (x + s / 2 - c.x) ** 2 + (y + s / 2 - c.y) ** 2;
      if (d < bd) { bd = d; best = { x, y }; }
    }
    if (best) return best;
  }
  return null;
}
