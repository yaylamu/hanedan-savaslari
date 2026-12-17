// Oyun durumu ve kuralları
import {
  RES, BUILDINGS, BUILD_ORDER, levelCost, levelTime, prodRate, storeCap, protectCap, trainBatch, healCap,
  marchSlots, armyCap, TROOPS, TROOP_TYPES, TIER_UNLOCK, troopPower, FACTIONS, HEROES, heroXpNeed, HERO_MAX, heroMult,
  TECH, techCost, techTime, WORLD_W, WORLD_H, NODE_TYPES, nodeAmount, GATHER_RATE, RIVALS, barbarianArmy, cityGarrison, BOSS,
  DAILY, START
} from './data.js';
import { fight } from './battle.js';

export const now = () => Date.now() / 1000;
export const S = { data: null };
const listeners = {};
export function on(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); }
export function emit(ev, a) { (listeners[ev] || []).forEach(f => f(a)); }

let saver = null, saveT = 0;
export function setSaver(fn) { saver = fn; }
export function save() { clearTimeout(saveT); saveT = setTimeout(() => saver && saver(S.data), 400); }
export function saveNow() { clearTimeout(saveT); saver && saver(S.data); }

// ---------- Kurulum ----------
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));
export const HOME = [24, 24];

export function newGame(faction) {
  const t = now();
  const b = {}; BUILD_ORDER.forEach(k => b[k] = 0);
  b.kale = 1; b.ciftlik = 1; b.kereste = 1;
  const d = {
    v: 1, faction, created: t,
    res: { food: START.food, wood: START.wood, stone: START.stone, gold: START.gold }, gems: START.gems,
    items: { speed5: START.speed5, speed60: 1, chestS: 1, chestG: 0, book: 2 },
    b, collectAt: { ciftlik: t, kereste: t, tasocagi: t, altinmadeni: t },
    builders: [null, null],
    troops: { piyade: [60, 0, 0], okcu: [20, 0, 0], suvari: [0, 0, 0], kusatma: [0, 0, 0] },
    wounded: { piyade: [0, 0, 0], okcu: [0, 0, 0], suvari: [0, 0, 0], kusatma: [0, 0, 0] },
    training: {}, healing: null,
    research: Object.fromEntries(Object.keys(TECH).map(k => [k, 0])), researching: null,
    heroes: {}, marches: [], reports: [], unread: 0, nextId: 1,
    world: null,
    quest: 0, daily: { day: '', pts: 0, claimed: [], prog: {} }, login: { last: '', streak: 0 },
    tavern: { freeAt: 0, goldPity: 0 },
    stats: { barb: 0, cityWins: 0, gathered: 0, trained: 0, collects: 0, built: 0, research: 0, fortWins: 0, boss: 0 },
    adsToday: { day: '', n: 0 },
    sound: true, music: true, vibra: true, birthYear: 0, noAds: false, tutorial: 0
  };
  const hk = FACTIONS[faction].hero;
  d.heroes[hk] = { level: 1, xp: 0, stars: 1, shards: 0 };
  d.heroes.burak = { level: 1, xp: 0, stars: 1, shards: 0 };
  S.data = d;
  d.world = genWorld((Math.random() * 1e9) | 0);
  return d;
}

function genWorld(seed) {
  const r = rng(seed);
  const occ = new Set(), objs = [];
  const key = (x, y) => x + ',' + y;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) occ.add(key(HOME[0] + dx, HOME[1] + dy));
  let id = 1;
  function place(kind, extra, minD, maxD, size = 1) {
    for (let tries = 0; tries < 400; tries++) {
      const x = ri(r, 1, WORLD_W - 2), y = ri(r, 1, WORLD_H - 2);
      const dist = Math.hypot(x - HOME[0], y - HOME[1]);
      if (dist < minD || dist > maxD) continue;
      let ok = true;
      for (let a = -1; a <= size; a++) for (let b = -1; b <= size; b++) if (occ.has(key(x + a, y + b))) ok = false;
      if (!ok) continue;
      for (let a = 0; a < size; a++) for (let b = 0; b < size; b++) occ.add(key(x + a, y + b));
      const o = { id: id++, kind, x, y, ...extra(dist) };
      objs.push(o); return o;
    }
    return null;
  }
  const lvAt = d => Math.max(1, Math.min(25, Math.round(1 + (d - 3) / 1.6)));
  const types = Object.keys(NODE_TYPES);
  for (let i = 0; i < 110; i++) place('node', d => { const t = types[i % 4 === 3 && d < 8 ? 0 : i % 4]; const lv = Math.max(1, Math.min(8, Math.round(lvAt(d) / 2.5))); return { type: t, lv, amount: nodeAmount(t, lv) }; }, 3, 30);
  for (let i = 0; i < 5; i++) place('barb', () => ({ lv: 1 }), 2.5, 5.5);
  for (let i = 0; i < 4; i++) place('barb', () => ({ lv: 2 }), 3.5, 7);
  for (let i = 0; i < 61; i++) place('barb', d => ({ lv: lvAt(d) }), 3, 31);
  RIVALS.forEach((rv, i) => place('city', () => ({ ri: i, lv: rv.lv, beatenAt: 0, wins: 0 }), 6 + rv.lv * 0.9, 9 + rv.lv * 1.05, 1));
  [5, 8, 11, 14, 17, 20].forEach(lv => place('fort', () => ({ lv, beatenAt: 0 }), 6 + lv, 9 + lv * 1.05, 1));
  objs.push({ id: id++, kind: 'boss', x: 3, y: 3, lv: BOSS.lv, beatenAt: 0 }); occ.add(key(3, 3));
  // Süs: dağ, ağaç, göl, harabe
  const decor = ['t_mountain', 't_hill', 't_pines', 't_oak', 't_pond', 't_ruins'];
  const deco = [];
  for (let i = 0; i < 160; i++) {
    const x = ri(r, 0, WORLD_W - 1), y = ri(r, 0, WORLD_H - 1);
    if (occ.has(key(x, y)) || Math.hypot(x - HOME[0], y - HOME[1]) < 2.5) continue;
    occ.add(key(x, y)); deco.push([x, y, decor[Math.floor(r() * decor.length)]]);
  }
  return { seed, objs, deco, nextId: id };
}

export function sanitize(d) {
  if (!d || d.v !== 1) return null;
  for (const k of BUILD_ORDER) if (d.b[k] === undefined) d.b[k] = 0;
  for (const k of Object.keys(TECH)) if (d.research[k] === undefined) d.research[k] = 0;
  d.items = Object.assign({ speed5: 0, speed60: 0, chestS: 0, chestG: 0, book: 0 }, d.items);
  return d;
}

// ---------- Yardımcılar ----------
export const lv = k => S.data.b[k] || 0;
export function hasRes(cost) { const r = S.data.res; return RES.every(k => (r[k] || 0) >= (cost[k] || 0)); }
export function missingRes(cost) { const r = S.data.res; const m = {}; RES.forEach(k => { const n = (cost[k] || 0) - (r[k] || 0); if (n > 0) m[k] = n; }); return m; }
export function payRes(cost) { RES.forEach(k => S.data.res[k] -= (cost[k] || 0)); }
export function addRes(obj, mult = 1) { RES.forEach(k => { if (obj[k]) S.data.res[k] = Math.round((S.data.res[k] || 0) + obj[k] * mult); }); }
export function gemCostForRes(m) { let g = 0; RES.forEach(k => { if (m[k]) g += m[k] / (k === 'gold' ? 25 : k === 'stone' ? 60 : 80); }); return Math.max(1, Math.ceil(g)); }
export function gemsForTime(sec) { return Math.max(1, Math.ceil(sec / 50)); }

// Bonus toplama: hanedan + araştırma
export function bonus(key) {
  const d = S.data; let v = 0;
  const f = FACTIONS[d.faction]; if (f && f.bonus[key]) v += f.bonus[key];
  for (const [k, t] of Object.entries(TECH)) if (t.eff === key) v += t.per * (d.research[k] || 0);
  return v;
}
export function heroBonus(heroKey, key) {
  const h = HEROES[heroKey], st = S.data.heroes[heroKey];
  if (!h || !st) return 0;
  return (h.skill[key] || 0) * heroMult(st);
}

// ---------- Üretim ----------
export function capFor() { return storeCap(lv('depo')); }
export function prodPerHour(k) {
  const b = BUILDINGS[k]; if (b.kind !== 'prod') return 0;
  return Math.round(prodRate(k, lv(k)) * (1 + bonus(b.res)));
}
export function pending(k) {
  const l = lv(k); if (!l) return 0;
  const t = now(), last = S.data.collectAt[k] || t;
  const ph = prodPerHour(k);
  return Math.min(Math.floor(ph * (t - last) / 3600), Math.round(ph * 10));
}
export function collect(k) {
  const n = pending(k); if (n <= 0) return 0;
  const res = BUILDINGS[k].res;
  S.data.res[res] += n; S.data.collectAt[k] = now();
  S.data.stats.collects++; dailyAdd('collect', 1);
  save(); emit('collect', { k, res, n });
  return n;
}
export function collectAll() { let any = false; for (const k of ['ciftlik', 'kereste', 'tasocagi', 'altinmadeni']) if (collect(k) > 0) any = true; return any; }

// ---------- İnşaat ----------
export function upgradeInfo(k) {
  const cur = lv(k), to = cur + 1, b = BUILDINGS[k];
  const hall = lv('kale');
  const req = [];
  if (k !== 'kale' && to > hall) req.push({ k: 'kale', lv: to });
  if (k === 'kale') {
    // Kale yükseltmesi için başka binalar
    const need = { 2: ['ciftlik'], 3: ['kisla', 'kereste'], 4: ['sur', 'depo'], 5: ['akademi'], 6: ['sur'], 8: ['kule'], 10: ['sur', 'akademi'], 12: ['sifahane'], 15: ['sur'], 18: ['akademi'], 20: ['sur'] };
    for (const [L, arr] of Object.entries(need)) if (to >= +L) for (const x of arr) if (lv(x) < Math.min(+L - 1, 24) && BUILDINGS[x].unlock <= to - 1) req.push({ k: x, lv: Math.min(+L - 1, 24) });
  }
  if (cur === 0 && b.unlock > hall) req.push({ k: 'kale', lv: b.unlock });
  const cost = levelCost(k, to);
  const time = Math.round(levelTime(k, to) / (1 + bonus('build')));
  return { cur, to, max: to > b.max, cost, time, req: req.filter((r, i, a) => a.findIndex(z => z.k === r.k) === i && lv(r.k) < r.lv) };
}
export function isBuilding(k) { return S.data.builders.some(q => q && q.key === k); }
export function freeBuilder() { return S.data.builders.findIndex(q => !q); }
export function startUpgrade(k, useGems = false) {
  const inf = upgradeInfo(k);
  if (inf.max) return { ok: false, msg: 'max' };
  if (inf.req.length) return { ok: false, msg: 'req', req: inf.req };
  if (isBuilding(k)) return { ok: false, msg: 'busy' };
  const slot = freeBuilder(); if (slot < 0) return { ok: false, msg: 'builders' };
  if (!hasRes(inf.cost)) {
    if (!useGems) return { ok: false, msg: 'res', need: missingRes(inf.cost) };
    const g = gemCostForRes(missingRes(inf.cost)); if (S.data.gems < g) return { ok: false, msg: 'gems' };
    S.data.gems -= g; addRes(missingRes(inf.cost));
  }
  payRes(inf.cost);
  const t = now();
  S.data.builders[slot] = { key: k, to: inf.to, start: t, endAt: t + inf.time, dur: inf.time };
  save(); emit('build', k);
  return { ok: true };
}
function finishBuild(i) {
  const q = S.data.builders[i]; if (!q) return;
  if (BUILDINGS[q.key].kind === 'prod' && lv(q.key) > 0) collect(q.key);
  S.data.b[q.key] = q.to;
  if (BUILDINGS[q.key].kind === 'prod' && q.to === 1) S.data.collectAt[q.key] = now();
  S.data.builders[i] = null; S.data.stats.built++; dailyAdd('build', 1);
  emit('built', q); save();
}

// ---------- Eğitim ----------
export function trainInfo(bk, tier) {
  const type = BUILDINGS[bk].troop, t = TROOPS[type].tiers[tier];
  const l = lv(bk);
  return { type, t, unlocked: l >= TIER_UNLOCK[tier], batch: trainBatch(l), time: t.time / (1 + bonus('train')) };
}
export function startTrain(bk, tier, n) {
  const inf = trainInfo(bk, tier);
  if (!inf.unlocked) return { ok: false, msg: 'tier' };
  if (S.data.training[bk]) return { ok: false, msg: 'busy' };
  n = Math.max(1, Math.min(n, inf.batch));
  const cost = {}; for (const r of RES) if (inf.t.cost[r]) cost[r] = inf.t.cost[r] * n;
  if (!hasRes(cost)) return { ok: false, msg: 'res', need: missingRes(cost) };
  payRes(cost);
  const dur = Math.max(5, Math.round(inf.time * n));
  S.data.training[bk] = { type: inf.type, tier, n, endAt: now() + dur, dur };
  save(); emit('train', bk);
  return { ok: true };
}
function finishTrain(bk) {
  const q = S.data.training[bk]; if (!q) return;
  S.data.troops[q.type][q.tier] += q.n; S.data.stats.trained += q.n; dailyAdd('train', q.n);
  S.data.training[bk] = null; emit('trained', q); save();
}

// ---------- Şifa ----------
export function woundedTotal() { let n = 0; for (const t of TROOP_TYPES) n += S.data.wounded[t].reduce((a, b) => a + b, 0); return n; }
export function healCost() {
  const c = {}; for (const t of TROOP_TYPES) S.data.wounded[t].forEach((n, i) => { for (const r of RES) if (TROOPS[t].tiers[i].cost[r]) c[r] = (c[r] || 0) + Math.round(TROOPS[t].tiers[i].cost[r] * n * 0.35); });
  return c;
}
export function startHeal() {
  const n = woundedTotal(); if (!n || S.data.healing) return { ok: false };
  const cost = healCost(); if (!hasRes(cost)) return { ok: false, msg: 'res', need: missingRes(cost) };
  payRes(cost);
  const dur = Math.max(10, Math.round(n * 1.6 / (1 + bonus('heal'))));
  S.data.healing = { units: JSON.parse(JSON.stringify(S.data.wounded)), endAt: now() + dur, dur };
  for (const t of TROOP_TYPES) S.data.wounded[t] = [0, 0, 0];
  save(); return { ok: true };
}
function finishHeal() {
  const h = S.data.healing; if (!h) return;
  for (const t of TROOP_TYPES) h.units[t].forEach((n, i) => S.data.troops[t][i] += n);
  S.data.healing = null; emit('healed'); save();
}

// ---------- Araştırma ----------
export function techInfo(k) {
  const cur = S.data.research[k] || 0, to = cur + 1;
  return { cur, to, max: to > TECH[k].max, cost: techCost(k, to), time: Math.round(techTime(k, to) / (1 + bonus('research'))), locked: lv('akademi') < TECH[k].req };
}
export function startResearch(k) {
  if (!lv('akademi')) return { ok: false, msg: 'nobuild' };
  if (S.data.researching) return { ok: false, msg: 'busy' };
  const inf = techInfo(k); if (inf.max) return { ok: false, msg: 'max' };
  if (inf.locked) return { ok: false, msg: 'req' };
  if (!hasRes(inf.cost)) return { ok: false, msg: 'res', need: missingRes(inf.cost) };
  payRes(inf.cost);
  S.data.researching = { key: k, to: inf.to, endAt: now() + inf.time, dur: inf.time };
  save(); return { ok: true };
}
function finishResearch() {
  const q = S.data.researching; if (!q) return;
  S.data.research[q.key] = q.to; S.data.researching = null; S.data.stats.research++; dailyAdd('research', 1);
  emit('researched', q); save();
}

// ---------- Hızlandırma ----------
// target: {kind:'build',i} | {kind:'train',k} | {kind:'heal'} | {kind:'research'} | {kind:'march',id}
export function timerOf(tg) {
  const d = S.data;
  if (tg.kind === 'build') return d.builders[tg.i];
  if (tg.kind === 'train') return d.training[tg.k];
  if (tg.kind === 'heal') return d.healing;
  if (tg.kind === 'research') return d.researching;
  return null;
}
export function speedUp(tg, sec) {
  const q = timerOf(tg); if (!q) return false;
  q.endAt -= sec; tick(); save(); return true;
}
export function finishWithGems(tg) {
  const q = timerOf(tg); if (!q) return { ok: false };
  const g = gemsForTime(q.endAt - now());
  if (S.data.gems < g) return { ok: false, msg: 'gems' };
  S.data.gems -= g; q.endAt = now() - 1; tick(); save(); return { ok: true };
}
export function useSpeedItem(tg, item) {
  if (!S.data.items[item]) return false;
  S.data.items[item]--; return speedUp(tg, item === 'speed60' ? 3600 : 300);
}
export function adAllowed() {
  const d = S.data, k = dayKey();
  if (d.adsToday.day !== k) d.adsToday = { day: k, n: 0 };
  return d.adsToday.n < 25;
}
export function adUsed() { S.data.adsToday.n++; save(); }

// ---------- Ordu ve sefer ----------
export function homeTotal() { let n = 0; for (const t of TROOP_TYPES) n += S.data.troops[t].reduce((a, b) => a + b, 0); return n; }
export function maxArmy() { return Math.round(armyCap(lv('kale')) * (1 + bonus('army'))); }
export function slots() { return marchSlots(lv('kule'), lv('kale')); }
export function busyHeroes() { return new Set(S.data.marches.map(m => m.hero)); }
export function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
export function travelTime(to, heroKey) {
  const sp = 1 + bonus('march') + (heroKey ? heroBonus(heroKey, 'march') : 0);
  return Math.max(8, Math.round(dist(HOME, to) * 5.5 / sp));
}
export function armyLoad(army, heroKey) {
  let l = 0; for (const t of TROOP_TYPES) army[t].forEach((n, i) => l += n * TROOPS[t].tiers[i].load);
  return Math.round(l * (1 + (heroKey ? heroBonus(heroKey, 'load') : 0)));
}
export function armyCount(army) { let n = 0; for (const t of TROOP_TYPES) n += army[t].reduce((a, b) => a + b, 0); return n; }
export function objById(id) { return S.data.world.objs.find(o => o.id === id); }

export function visibleRadius() { return 9 + lv('kule') * 0.9 + lv('kale') * 0.6; }
export function isVisible(x, y) { return dist(HOME, [x, y]) <= visibleRadius(); }

export function sendMarch(objId, heroKey, army) {
  const d = S.data, o = objById(objId);
  if (!o) return { ok: false, msg: 'gone' };
  if (d.marches.length >= slots()) return { ok: false, msg: 'slots' };
  if (busyHeroes().has(heroKey) || !d.heroes[heroKey]) return { ok: false, msg: 'hero' };
  const n = armyCount(army); if (n <= 0) return { ok: false, msg: 'empty' };
  if (n > maxArmy()) return { ok: false, msg: 'cap' };
  for (const t of TROOP_TYPES) for (let i = 0; i < 3; i++) if (army[t][i] > d.troops[t][i]) return { ok: false, msg: 'troops' };
  if (o.kind === 'node' && d.marches.some(m => m.target === objId)) return { ok: false, msg: 'occupied' };
  for (const t of TROOP_TYPES) for (let i = 0; i < 3; i++) d.troops[t][i] -= army[t][i];
  const tt = travelTime([o.x, o.y], heroKey), t0 = now();
  const m = { id: d.nextId++, hero: heroKey, army, target: objId, tx: o.x, ty: o.y, kind: o.kind, phase: 'go', start: t0, arriveAt: t0 + tt, travel: tt, load: {} };
  d.marches.push(m); save(); emit('march', m);
  return { ok: true, m };
}
export function recallMarch(id) {
  const m = S.data.marches.find(x => x.id === id); if (!m) return;
  const t = now();
  if (m.phase === 'go') {
    const done = (t - m.start) / m.travel; m.phase = 'back'; m.backStart = t; m.backAt = t + Math.max(3, m.travel * done); m.backTravel = m.backAt - t; m.retFrom = done;
  } else if (m.phase === 'gather') {
    const frac = Math.min(1, (t - m.gStart) / (m.gEnd - m.gStart));
    const took = Math.floor(m.gAmount * frac);
    const o = objById(m.target); if (o) { o.amount -= took; if (o.amount <= 0) respawnNode(o); }
    m.load = { [m.gRes]: took };
    m.phase = 'back'; m.backStart = t; m.backAt = t + m.travel; m.backTravel = m.travel; m.retFrom = 1;
  }
  save();
}

function respawnNode(o) {
  const r = rng((Math.random() * 1e9) | 0);
  const occ = new Set(S.data.world.objs.map(x => x.x + ',' + x.y));
  const base = dist(HOME, [o.x, o.y]);
  for (let i = 0; i < 200; i++) {
    const x = ri(r, 1, WORLD_W - 2), y = ri(r, 1, WORLD_H - 2);
    if (occ.has(x + ',' + y) || Math.abs(dist(HOME, [x, y]) - base) > 4 || dist(HOME, [x, y]) < 3) continue;
    o.x = x; o.y = y; break;
  }
  if (o.kind === 'node') o.amount = nodeAmount(o.type, o.lv);
}

function enemyArmyFor(o) {
  if (o.kind === 'barb') return { army: barbarianArmy(o.lv), wall: 0, fortified: false };
  if (o.kind === 'fort') { const a = barbarianArmy(o.lv + 4); for (const t of ['piyade', 'okcu', 'suvari']) a[t] = a[t].map(n => n * 2); return { army: a, wall: o.lv, fortified: true }; }
  if (o.kind === 'boss') { const a = cityGarrison(BOSS.lv); for (const t of TROOP_TYPES) a[t] = a[t].map(n => n * 2); return { army: a, wall: 25, fortified: true }; }
  if (o.kind === 'city') {
    const g = cityGarrison(o.lv);
    const rec = o.beatenAt ? Math.min(1, 0.25 + (now() - o.beatenAt) / (6 * 3600) * 0.75) : 1;
    const a = {}; for (const t of TROOP_TYPES) a[t] = g[t].map(n => Math.round(n * rec * (1 + o.wins * 0.15)));
    return { army: a, wall: o.lv, fortified: true };
  }
  return null;
}
export function enemyPreview(o) { const e = enemyArmyFor(o); if (!e) return null; let p = 0; for (const t of TROOP_TYPES) e.army[t].forEach((n, i) => p += n * troopPower(t, i)); return { power: p, count: armyCount(e.army), wall: e.wall }; }

function heroMods(hk) {
  const m = {};
  for (const t of TROOP_TYPES) {
    m[t] = {
      atk: 1 + bonus(t + '_atk') + heroBonus(hk, t + '_atk') + heroBonus(hk, 'all_atk'),
      def: 1 + bonus(t + '_def') + heroBonus(hk, t + '_def') + heroBonus(hk, 'all_def'),
      hp: 1 + heroBonus(hk, 'hp')
    };
  }
  return m;
}

function arrive(m) {
  const o = objById(m.target), t = now();
  if (!o || (o.kind === 'node' && o.x !== m.tx)) { goBack(m, t); return; }
  if (o.kind === 'node') {
    const res = NODE_TYPES[o.type].res;
    const cap = armyLoad(m.army, m.hero);
    const amt = Math.min(cap, o.amount);
    const rate = GATHER_RATE[res] * (1 + o.lv * 0.12) * (1 + bonus('gather') + heroBonus(m.hero, 'gather'));
    m.phase = 'gather'; m.gStart = t; m.gEnd = t + Math.max(10, amt / rate); m.gAmount = amt; m.gRes = res;
    return;
  }
  const e = enemyArmyFor(o);
  const result = fight({ army: m.army, mods: heroMods(m.hero), siegeBonus: e.fortified }, { army: e.army, wall: e.wall, mods: null });
  m.army = result.attSurvivors;
  const rep = { id: S.data.nextId++, at: t, kind: o.kind, lv: o.lv, name: o.kind === 'city' ? RIVALS[o.ri].name : null, win: result.win, hero: m.hero,
    att: result.attLoss, def: result.defLoss, rounds: result.rounds, loot: {}, gems: 0, xp: 0, items: {} };
  // Yaralılar şifahaneye
  const capW = healCap(lv('sifahane')) * (1 + bonus('heal')) - woundedTotal();
  let room = Math.max(0, capW);
  for (const tp of TROOP_TYPES) result.attWounded[tp].forEach((n, i) => { const k = Math.min(room, n); S.data.wounded[tp][i] += k; room -= k; rep.att.dead = (rep.att.dead || 0) + (n - k); rep.att.wounded = Math.max(0, (rep.att.wounded || 0) - (n - k)); });
  const xp = Math.round(result.enemyPowerKilled * 0.6 + 20);
  rep.xp = xp; giveHeroXp(m.hero, xp);
  if (result.win) {
    const loadCap = armyLoad(m.army, m.hero);
    if (o.kind === 'barb') {
      const base = 900 * o.lv * (1 + 0.15 * o.lv);
      rep.loot = { food: Math.round(base), wood: Math.round(base), stone: Math.round(base * 0.5), gold: Math.round(base * 0.15) };
      if (Math.random() < 0.35) rep.items.speed5 = 1;
      if (Math.random() < 0.12 + o.lv * 0.01) rep.gems = 5 + o.lv * 2;
      if (Math.random() < 0.08) rep.items.book = 1;
      S.data.stats.barb++; dailyAdd('barb', 1);
      relocate(o);
    } else if (o.kind === 'fort') {
      const base = 4000 * o.lv * (1 + 0.2 * o.lv);
      rep.loot = { food: base, wood: base, stone: base * 0.6, gold: base * 0.25 };
      rep.gems = 40 + o.lv * 8; rep.items.chestG = 1; rep.items.speed60 = 1;
      o.beatenAt = t; S.data.stats.fortWins++;
      relocate(o);
    } else if (o.kind === 'city') {
      const base = 6000 * o.lv * (1 + 0.22 * o.lv);
      const k = Math.min(1, loadCap / (base * 2.2));
      rep.loot = { food: base * k, wood: base * k, stone: base * 0.5 * k, gold: base * 0.25 * k };
      rep.gems = 15 + o.lv * 3; o.beatenAt = t; o.wins = (o.wins || 0) + 1; S.data.stats.cityWins++; dailyAdd('city', 1);
    } else if (o.kind === 'boss') {
      rep.loot = { food: 500000, wood: 500000, stone: 300000, gold: 150000 }; rep.gems = 1000; o.beatenAt = t; S.data.stats.boss++;
      if (!S.data.heroes.karahan) { S.data.heroes.karahan = { level: 1, xp: 0, stars: 1, shards: 0 }; rep.hero2 = 'karahan'; }
    }
    for (const r of RES) if (rep.loot[r]) rep.loot[r] = Math.round(rep.loot[r]);
    m.load = rep.loot; m.bonus = { gems: rep.gems, items: rep.items };
  }
  addReport(rep);
  goBack(m, t);
}
function relocate(o) {
  if (o.kind === 'barb' || o.kind === 'fort') respawnNode(o);
}
function goBack(m, t) {
  m.phase = 'back'; m.backStart = t; m.backAt = t + m.travel; m.backTravel = m.travel; m.retFrom = 1;
}
function finishGather(m) {
  const o = objById(m.target);
  if (o) { o.amount -= m.gAmount; if (o.amount <= 0) respawnNode(o); }
  m.load = { [m.gRes]: Math.round(m.gAmount) };
  S.data.stats.gathered += m.gAmount; dailyAdd('gather', m.gAmount);
  addReport({ id: S.data.nextId++, at: now(), kind: 'gather', res: m.gRes, amount: Math.round(m.gAmount), hero: m.hero, win: true, loot: m.load });
  goBack(m, now());
}
function homecoming(m) {
  for (const t of TROOP_TYPES) m.army[t].forEach((n, i) => S.data.troops[t][i] += n);
  addRes(m.load || {});
  if (m.bonus) { S.data.gems += m.bonus.gems || 0; for (const [k, n] of Object.entries(m.bonus.items || {})) S.data.items[k] = (S.data.items[k] || 0) + n; }
  S.data.marches = S.data.marches.filter(x => x !== m);
  emit('home', m); save();
}
export function marchPos(m) {
  const t = now(), tx = m.tx, ty = m.ty;
  if (m.phase === 'go') { const p = Math.min(1, (t - m.start) / m.travel); return [HOME[0] + (tx - HOME[0]) * p, HOME[1] + (ty - HOME[1]) * p, p]; }
  if (m.phase === 'gather') return [tx, ty, 1];
  const p = Math.min(1, (t - m.backStart) / m.backTravel); const f = m.retFrom * (1 - p);
  return [HOME[0] + (tx - HOME[0]) * f, HOME[1] + (ty - HOME[1]) * f, f];
}

function addReport(r) {
  S.data.reports.unshift(r); S.data.reports = S.data.reports.slice(0, 30); S.data.unread++;
  emit('report', r);
}

// ---------- Komutanlar ----------
export function giveHeroXp(hk, xp) {
  const h = S.data.heroes[hk]; if (!h) return;
  const cap = Math.min(HERO_MAX, 10 + lv('kale') * 2);
  h.xp += xp;
  while (h.level < cap && h.xp >= heroXpNeed(h.level)) { h.xp -= heroXpNeed(h.level); h.level++; emit('herolevel', hk); }
  if (h.level >= cap) h.xp = Math.min(h.xp, heroXpNeed(h.level));
}
export function useBook(hk) { if (!S.data.items.book) return false; S.data.items.book--; giveHeroXp(hk, 500 + lv('kale') * 150); save(); return true; }
export const STAR_SHARDS = [10, 20, 40, 80];
export function openChest(kind) {
  // kind: 'S' gümüş, 'G' altın
  const pool = Object.keys(HEROES).filter(k => k !== 'karahan' || kind === 'G');
  const d = S.data;
  let pick, shards;
  if (kind === 'G') {
    d.tavern.goldPity++;
    const leg = pool.filter(k => HEROES[k].rarity === 3);
    pick = (d.tavern.goldPity >= 10 || Math.random() < 0.18) ? leg[Math.floor(Math.random() * leg.length)] : pool.filter(k => HEROES[k].rarity >= 2)[Math.floor(Math.random() * pool.filter(k => HEROES[k].rarity >= 2).length)];
    if (HEROES[pick].rarity === 3) d.tavern.goldPity = 0;
    shards = 10;
  } else {
    const p = pool.filter(k => HEROES[k].rarity <= 2);
    pick = p[Math.floor(Math.random() * p.length)]; shards = 3 + Math.floor(Math.random() * 4);
  }
  const out = { hero: pick, shards, isNew: false, items: {} };
  if (!d.heroes[pick]) { d.heroes[pick] = { level: 1, xp: 0, stars: 1, shards: 0 }; out.isNew = true; }
  else { const h = d.heroes[pick]; h.shards += shards; while (h.stars < 5 && h.shards >= STAR_SHARDS[h.stars - 1]) { h.shards -= STAR_SHARDS[h.stars - 1]; h.stars++; out.starUp = h.stars; } }
  if (Math.random() < 0.5) { out.items.book = 1; d.items.book++; }
  if (kind === 'G') { out.items.speed60 = 1; d.items.speed60++; }
  save(); return out;
}

// ---------- Güç ----------
export function power() {
  const d = S.data; let p = 0;
  for (const k of BUILD_ORDER) { const l = d.b[k]; p += Math.round(25 * l * l * (k === 'kale' ? 3 : 1)); }
  const addArmy = a => { for (const t of TROOP_TYPES) a[t].forEach((n, i) => p += n * troopPower(t, i)); };
  addArmy(d.troops); d.marches.forEach(m => addArmy(m.army));
  for (const k of Object.keys(TECH)) p += (d.research[k] || 0) * 120;
  for (const h of Object.values(d.heroes)) p += h.level * 60 + h.stars * 200;
  return p;
}

// ---------- Görevler ----------
export const QUESTS = [
  { t: { tr: 'Kışla inşa et', en: 'Build the Barracks' }, ok: () => lv('kisla') >= 1, r: { food: 1500, wood: 1500, gems: 20 } },
  { t: { tr: 'Kaleyi 2. seviyeye yükselt', en: 'Upgrade the Castle to level 2' }, ok: () => lv('kale') >= 2, r: { food: 2500, wood: 2500, stone: 500 } },
  { t: { tr: 'Çiftliği 2. seviyeye yükselt', en: 'Upgrade the Farm to level 2' }, ok: () => lv('ciftlik') >= 2, r: { food: 1500, wood: 1500 } },
  { t: { tr: '30 piyade eğit', en: 'Train 30 infantry' }, ok: () => S.data.stats.trained >= 30, r: { food: 2000, speed5: 2 } },
  { t: { tr: 'Haritada bir barbar ordusunu yen', en: 'Defeat a barbarian army on the map' }, ok: () => S.data.stats.barb >= 1, r: { gems: 30, food: 3000 } },
  { t: { tr: 'Bir kaynak noktasından toplama yap', en: 'Gather from a resource point' }, ok: () => S.data.stats.gathered >= 1, r: { wood: 3000, stone: 1000 } },
  { t: { tr: 'Ambar inşa et', en: 'Build the Storehouse' }, ok: () => lv('depo') >= 1, r: { food: 2000, wood: 2000 } },
  { t: { tr: 'Taş Ocağı inşa et', en: 'Build the Quarry' }, ok: () => lv('tasocagi') >= 1, r: { stone: 2000, speed5: 2 } },
  { t: { tr: 'Okçu Talimgâhı inşa et', en: 'Build the Archery Range' }, ok: () => lv('okcu') >= 1, r: { food: 3000, wood: 3000 } },
  { t: { tr: 'Sur inşa et', en: 'Build the City Wall' }, ok: () => lv('sur') >= 1, r: { stone: 3000, gems: 20 } },
  { t: { tr: 'Kaleyi 3. seviyeye yükselt', en: 'Upgrade the Castle to level 3' }, ok: () => lv('kale') >= 3, r: { food: 5000, wood: 5000, stone: 2000 } },
  { t: { tr: 'Akademi inşa et', en: 'Build the Academy' }, ok: () => lv('akademi') >= 1, r: { food: 4000, wood: 4000, book: 1 } },
  { t: { tr: 'Bir araştırma tamamla', en: 'Complete a research' }, ok: () => S.data.stats.research >= 1, r: { gems: 40, speed60: 1 } },
  { t: { tr: 'Şifahane inşa et', en: 'Build the Infirmary' }, ok: () => lv('sifahane') >= 1, r: { food: 4000, wood: 4000 } },
  { t: { tr: '5 barbar ordusunu yen', en: 'Defeat 5 barbarian armies' }, ok: () => S.data.stats.barb >= 5, r: { gems: 50, book: 1 } },
  { t: { tr: 'Kaleyi 4. seviyeye yükselt', en: 'Upgrade the Castle to level 4' }, ok: () => lv('kale') >= 4, r: { food: 8000, wood: 8000, stone: 3000 } },
  { t: { tr: 'Süvari Ahırı inşa et', en: 'Build the Stable' }, ok: () => lv('ahir') >= 1, r: { stone: 4000, speed5: 3 } },
  { t: { tr: 'Altın Madeni inşa et', en: 'Build the Gold Mine' }, ok: () => lv('altinmadeni') >= 1, r: { gold: 1500, gems: 30 } },
  { t: { tr: 'Bir rakip şehri yen', en: 'Defeat a rival city' }, ok: () => S.data.stats.cityWins >= 1, r: { gems: 80, chestG: 1 } },
  { t: { tr: 'Kaleyi 5. seviyeye yükselt', en: 'Upgrade the Castle to level 5' }, ok: () => lv('kale') >= 5, r: { food: 15000, wood: 15000, stone: 6000, gold: 1000 } },
  { t: { tr: 'Han inşa et ve sandık aç', en: 'Build the Tavern and open a chest' }, ok: () => lv('han') >= 1, r: { chestS: 2, gems: 30 } },
  { t: { tr: 'Kuşatma Atölyesi inşa et', en: 'Build the Siege Workshop' }, ok: () => lv('atolye') >= 1, r: { wood: 10000, stone: 5000 } },
  { t: { tr: 'Bir barbar kalesini fethet', en: 'Conquer a barbarian fort' }, ok: () => S.data.stats.fortWins >= 1, r: { gems: 150 } },
  { t: { tr: 'Kaleyi 8. seviyeye yükselt', en: 'Upgrade the Castle to level 8' }, ok: () => lv('kale') >= 8, r: { gems: 100, speed60: 2 } },
  { t: { tr: '3 rakip şehri yen', en: 'Defeat 3 rival cities' }, ok: () => S.data.stats.cityWins >= 3, r: { gems: 150, chestG: 1 } },
  { t: { tr: 'Kaleyi 12. seviyeye yükselt', en: 'Upgrade the Castle to level 12' }, ok: () => lv('kale') >= 12, r: { gems: 200, speed60: 3 } },
  { t: { tr: 'Kaleyi 16. seviyeye yükselt', en: 'Upgrade the Castle to level 16' }, ok: () => lv('kale') >= 16, r: { gems: 300, chestG: 1 } },
  { t: { tr: 'Kara Kale\'yi yık', en: 'Destroy the Black Citadel' }, ok: () => S.data.stats.boss >= 1, r: { gems: 500 } }
];
export function currentQuest() {
  const i = S.data.quest;
  if (i < QUESTS.length) return QUESTS[i];
  const target = Math.min(25, 17 + (i - QUESTS.length));
  return { t: { tr: `Kaleyi ${target}. seviyeye yükselt`, en: `Upgrade the Castle to level ${target}` }, ok: () => lv('kale') >= target, r: { gems: 100 + target * 10 } };
}
export function claimQuest() {
  const q = currentQuest(); if (!q.ok()) return null;
  grant(q.r); S.data.quest++; save(); emit('quest', q); return q.r;
}
export function grant(r) {
  addRes(r);
  if (r.gems) S.data.gems += r.gems;
  for (const k of ['speed5', 'speed60', 'chestS', 'chestG', 'book']) if (r[k]) S.data.items[k] = (S.data.items[k] || 0) + r[k];
}

// ---------- Günlük ----------
export function dayKey(t = Date.now()) { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
export const DAILY_TASKS = [
  { k: 'collect', n: 5, pts: 15, t: { tr: '5 kez kaynak topla', en: 'Collect resources 5 times' } },
  { k: 'train', n: 50, pts: 20, t: { tr: '50 asker eğit', en: 'Train 50 troops' } },
  { k: 'barb', n: 3, pts: 25, t: { tr: '3 barbar ordusunu yen', en: 'Defeat 3 barbarian armies' } },
  { k: 'gather', n: 10000, pts: 20, t: { tr: 'Haritadan 10.000 kaynak topla', en: 'Gather 10,000 resources' } },
  { k: 'build', n: 1, pts: 10, t: { tr: 'Bir bina yükselt', en: 'Upgrade a building' } },
  { k: 'research', n: 1, pts: 10, t: { tr: 'Bir araştırma bitir', en: 'Finish a research' } }
];
export const DAILY_CHESTS = [{ pts: 30, r: { food: 5000, wood: 5000 } }, { pts: 60, r: { gems: 30, speed5: 2 } }, { pts: 100, r: { gems: 60, chestS: 1, speed60: 1 } }];
function dailyCheck() { const d = S.data; const k = dayKey(); if (d.daily.day !== k) d.daily = { day: k, pts: 0, claimed: [], prog: {}, done: [] }; }
export function dailyAdd(k, n) {
  dailyCheck(); const d = S.data.daily; d.done = d.done || [];
  d.prog[k] = (d.prog[k] || 0) + n;
  const task = DAILY_TASKS.find(x => x.k === k);
  if (task && d.prog[k] >= task.n && !d.done.includes(k)) { d.done.push(k); d.pts += task.pts; emit('dailytask', task); }
}
export function claimDailyChest(i) {
  dailyCheck(); const d = S.data.daily; const c = DAILY_CHESTS[i];
  if (d.pts < c.pts || d.claimed.includes(i)) return null;
  d.claimed.push(i); grant(c.r); save(); return c.r;
}
export function loginAvailable() { return S.data.login.last !== dayKey(); }
export function claimLogin() {
  const d = S.data; if (!loginAvailable()) return null;
  const y = dayKey(Date.now() - 86400000);
  d.login.streak = d.login.last === y ? (d.login.streak % 7) + 1 : 1;
  d.login.last = dayKey();
  const r = DAILY[d.login.streak - 1];
  grant({ ...r, speed5: r.speed || 0, chestG: r.chest || 0 });
  save(); return { day: d.login.streak, r };
}

// ---------- Zaman döngüsü ----------
export function tick() {
  const d = S.data, t = now();
  d.builders.forEach((q, i) => { if (q && q.endAt <= t) finishBuild(i); });
  for (const k of Object.keys(d.training)) { const q = d.training[k]; if (q && q.endAt <= t) finishTrain(k); }
  if (d.healing && d.healing.endAt <= t) finishHeal();
  if (d.researching && d.researching.endAt <= t) finishResearch();
  for (const m of d.marches.slice()) {
    if (m.phase === 'go' && m.arriveAt <= t) arrive(m);
    if (m.phase === 'gather' && m.gEnd <= t) finishGather(m);
    if (m.phase === 'back' && m.backAt <= t) homecoming(m);
  }
}
