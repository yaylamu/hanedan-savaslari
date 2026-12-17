// Savaş simülasyonu
import { N, B, T, hpOf, dmgOf, prodCap, storeCap, hallCap } from './data.js';

export const BATTLE_TIME = 180;

// list: [{k,x,y,lv}] ; loot: {g,f} toplam ganimet (kampanya) ya da null (yağma: depolardan)
export function makeBattle(list, opts) {
  const bs = list.map((b, i) => {
    const d = B[b.k];
    const hp = hpOf(b.k, b.lv);
    return { i, k: b.k, x: b.x, y: b.y, s: d.s, lv: b.lv, hp, max: hp, dead: false, cd: Math.random(), kind: d.kind, loot: { g: 0, f: 0 }, hit: 0, aim: 0.6 };
  });
  // ganimet dağıtımı
  const holders = bs.filter(b => b.kind === 'res' || b.kind === 'store' || b.k === 'hall');
  if (opts.loot) {
    let w = 0; const wt = b => b.k === 'hall' ? 3 : b.kind === 'store' ? 2 : 1;
    holders.forEach(b => w += wt(b));
    for (const b of holders) for (const r of ['g', 'f']) {
      if (b.kind === 'res' && B[b.k].prod !== r) continue;
      if (b.kind === 'store' && B[b.k].store !== r) continue;
      b.loot[r] = Math.round(opts.loot[r] * wt(b) / w * (b.k === 'hall' ? 1 : 2));
    }
    // normalize
    for (const r of ['g', 'f']) { const s = holders.reduce((a, b) => a + b.loot[r], 0); if (s > 0) holders.forEach(b => b.loot[r] = Math.round(b.loot[r] * opts.loot[r] / s)); }
  } else {
    const R = opts.rand || Math.random;
    for (const b of holders) {
      if (b.k === 'hall') { b.loot.g = Math.round(hallCap(b.lv) * 0.12 * (0.5 + R())); b.loot.f = b.loot.g; }
      else if (b.kind === 'store') b.loot[B[b.k].store] = Math.round(storeCap(b.lv) * 0.14 * (0.4 + R() * 0.6));
      else b.loot[B[b.k].prod] = Math.round(prodCap(b.lv) * 0.4 * (0.3 + R() * 0.7));
    }
  }
  const occ = new Int32Array(N * N).fill(-1);
  for (const b of bs) for (let i = 0; i < b.s; i++) for (let j = 0; j < b.s; j++) occ[(b.y + j) * N + b.x + i] = b.i;
  // konuşlanma yasağı: binaların 1 karo çevresi
  const noDep = new Uint8Array(N * N);
  for (const b of bs) for (let i = -1; i <= b.s; i++) for (let j = -1; j <= b.s; j++) { const x = b.x + i, y = b.y + j; if (x >= 0 && y >= 0 && x < N && y < N) noDep[y * N + x] = 1; }
  const total = bs.filter(b => b.kind !== 'wall').length;
  const lootTotal = { g: 0, f: 0 }; holders.forEach(b => { lootTotal.g += b.loot.g; lootTotal.f += b.loot.f; });
  return {
    bs, occ, noDep, total, destroyed: 0, units: [], shots: [], fx: [], time: BATTLE_TIME, started: false, over: false,
    pool: { ...opts.pool }, used: {}, mul: opts.mul || 1, gained: { g: 0, f: 0 }, lootTotal, ver: 1, fields: new Map(), hallDead: false, stars: 0
  };
}

export const pct = bt => bt.total ? Math.round(100 * bt.destroyed / bt.total) : 0;
export function starsOf(bt) { const p = pct(bt); return (p >= 50 ? 1 : 0) + (bt.hallDead ? 1 : 0) + (p >= 100 ? 1 : 0); }

export function canDeploy(bt, gx, gy) {
  const x = Math.floor(gx), y = Math.floor(gy);
  if (x < 0 || y < 0 || x >= N || y >= N) return false;
  return !bt.noDep[y * N + x];
}
export function deploy(bt, k, gx, gy) {
  if (!(bt.pool[k] > 0) || !canDeploy(bt, gx, gy)) return null;
  bt.pool[k]--; bt.used[k] = (bt.used[k] || 0) + 1; bt.started = true;
  const d = T[k], hp = d.hp * bt.mul;
  const u = { k, x: gx, y: gy, hp, max: hp, t: null, wall: null, cd: 0.2, face: 1, step: Math.random() * 6, ox: (Math.random() - 0.5) * 0.5, oy: (Math.random() - 0.5) * 0.5, dead: false, hitT: 0 };
  bt.units.push(u);
  return u;
}

// hedef seçimi
function rectDist(u, b) {
  const dx = Math.max(b.x - u.x, 0, u.x - (b.x + b.s)), dy = Math.max(b.y - u.y, 0, u.y - (b.y + b.s));
  return Math.hypot(dx, dy);
}
function pick(bt, u) {
  const pref = T[u.k].target;
  const ok = {
    any: b => b.kind !== 'wall',
    def: b => b.kind === 'def',
    res: b => b.kind === 'res' || b.kind === 'store' || b.k === 'hall',
    wall: b => b.kind === 'wall'
  };
  let best = null, bd = 1e9;
  const tryF = f => { for (const b of bt.bs) if (!b.dead && f(b)) { const d = rectDist(u, b); if (d < bd) { bd = d; best = b; } } };
  tryF(ok[pref]);
  if (!best && pref === 'wall') {
    // duvar yoksa en yakın binaya
    tryF(ok.any);
  }
  if (!best) tryF(ok.any);
  return best;
}

// Hedefe uzaklık alanı (Dijkstra)
function field(bt, t) {
  const key = t.i;
  let f = bt.fields.get(key);
  if (f && f.ver === bt.ver) return f.d;
  const d = new Float32Array(N * N).fill(1e9);
  const heap = [];
  const push = (c, v) => { heap.push([v, c]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  for (let i = 0; i < t.s; i++) for (let j = 0; j < t.s; j++) { const c = (t.y + j) * N + t.x + i; d[c] = 0; push(c, 0); }
  const cost = c => {
    const o = bt.occ[c];
    if (o < 0) return 1;
    const b = bt.bs[o];
    if (b.dead || b === t) return 1;
    if (b.kind === 'wall') return 1 + b.hp / 45;
    return 1e9;
  };
  while (heap.length) {
    const [v, c] = pop();
    if (v > d[c]) continue;
    const x = c % N, y = (c / N) | 0;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const nc = ny * N + nx;
      if (dx && dy && (cost(y * N + nx) >= 1e8 || cost(ny * N + x) >= 1e8)) continue;
      const w = cost(nc);
      if (w >= 1e8) continue;
      const nv = v + w * (dx && dy ? 1.414 : 1);
      if (nv < d[nc]) { d[nc] = nv; push(nc, nv); }
    }
  }
  bt.fields.set(key, { ver: bt.ver, d });
  return d;
}

function hurtB(bt, b, dmg, ev) {
  if (b.dead) return;
  b.hp -= dmg; b.hit = 0.15;
  if (b.hp <= 0) {
    b.hp = 0; b.dead = true; bt.ver++;
    if (b.kind !== 'wall') bt.destroyed++;
    if (b.k === 'hall') bt.hallDead = true;
    bt.gained.g += b.loot.g; bt.gained.f += b.loot.f;
    bt.fx.push({ k: 'boom', x: b.x + b.s / 2, y: b.y + b.s / 2, s: b.s, t: 0 });
    if (b.loot.g || b.loot.f) bt.fx.push({ k: 'loot', x: b.x + b.s / 2, y: b.y + b.s / 2, g: b.loot.g, f: b.loot.f, t: 0 });
    ev && ev('destroy', b);
  }
}
function hurtU(bt, u, dmg) {
  if (u.dead) return;
  u.hp -= dmg; u.hitT = 0.12;
  if (u.hp <= 0) { u.dead = true; bt.fx.push({ k: 'puff', x: u.x, y: u.y, t: 0 }); }
}

export function step(bt, dt, ev) {
  if (bt.over) return;
  if (bt.started) bt.time -= dt;
  // birlikler
  for (const u of bt.units) {
    if (u.dead) continue;
    const d = T[u.k];
    u.hitT = Math.max(0, u.hitT - dt); u.atk = Math.max(0, (u.atk || 0) - dt);
    if (!u.t || u.t.dead) { u.t = pick(bt, u); u.wall = null; }
    if (!u.t) continue;
    if (u.wall && u.wall.dead) u.wall = null;
    const tgt = u.wall || u.t;
    const dist = rectDist(u, tgt);
    if (dist <= d.range) {
      u.moving = false;
      u.cd -= dt;
      const cx = tgt.x + tgt.s / 2, cy = tgt.y + tgt.s / 2;
      u.face = (cx - cy) - (u.x - u.y) >= 0 ? 1 : -1;
      if (u.cd <= 0) {
        u.cd = d.rate;
        let dmg = d.dmg * bt.mul;
        if (u.k === 'bomber') {
          // patlayarak kendini feda eder
          for (const b of bt.bs) if (!b.dead && rectDist(u, b) <= d.splash) hurtB(bt, b, b.kind === 'wall' ? dmg * d.wallX : dmg, ev);
          bt.fx.push({ k: 'boom', x: u.x, y: u.y, s: 1.2, t: 0 });
          u.dead = true; ev && ev('bomb');
          continue;
        }
        if (u.k === 'archer') bt.shots.push({ k: 'arrow', fx: u.x, fy: u.y, tx: cx, ty: cy, t: 0, dur: 0.35, tb: tgt, dmg });
        else { hurtB(bt, tgt, dmg, ev); u.atk = 0.18; ev && ev('hit', u); }
      }
      continue;
    }
    // hareket
    u.moving = true;
    const fd = field(bt, u.t);
    const cx = Math.floor(u.x), cy = Math.floor(u.y);
    let tx = u.t.x + u.t.s / 2, ty = u.t.y + u.t.s / 2;
    if (cx >= 0 && cy >= 0 && cx < N && cy < N && fd[cy * N + cx] < 1e8) {
      let best = fd[cy * N + cx], bx = cx, by = cy;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const v = fd[ny * N + nx];
        if (v < best - 0.01) { best = v; bx = nx; by = ny; }
      }
      const o = bt.occ[by * N + bx];
      if (o >= 0 && !bt.bs[o].dead && bt.bs[o].kind === 'wall' && bt.bs[o] !== u.t) { u.wall = bt.bs[o]; continue; }
      if (bx !== cx || by !== cy) { tx = bx + 0.5; ty = by + 0.5; }
    }
    const vx = tx - u.x, vy = ty - u.y, L = Math.hypot(vx, vy) || 1;
    const sp = d.speed * dt;
    u.x += vx / L * Math.min(sp, L); u.y += vy / L * Math.min(sp, L);
    u.face = (vx - vy) >= 0 ? 1 : -1;
    u.step += dt * d.speed * 6;
  }
  // savunmalar
  for (const b of bt.bs) {
    if (b.dead || b.kind !== 'def') continue;
    b.hit = Math.max(0, b.hit - dt);
    b.cd -= dt;
    if (b.cd > 0) continue;
    const d = B[b.k], cx = b.x + b.s / 2, cy = b.y + b.s / 2;
    let best = null, bd = 1e9;
    for (const u of bt.units) {
      if (u.dead) continue;
      const dd = Math.hypot(u.x - cx, u.y - cy);
      if (dd <= d.range + b.s / 2 && (!d.min || dd >= d.min) && dd < bd) { bd = dd; best = u; }
    }
    if (!best) { b.cd = 0.15; continue; }
    b.cd = d.rate;
    b.aim = Math.atan2(best.y - cy, best.x - cx);
    const dmg = dmgOf(b.k, b.lv);
    const kind = b.k === 'archer' ? 'arrow' : b.k === 'cannon' ? 'ball' : b.k === 'catapult' ? 'rock' : 'magic';
    const dur = kind === 'rock' ? 1.3 : kind === 'arrow' ? 0.35 : kind === 'ball' ? 0.3 : 0.45;
    bt.shots.push({ k: kind, fx: cx, fy: cy, tx: best.x, ty: best.y, t: 0, dur, tu: d.splash ? null : best, dmg, splash: d.splash, from: b });
    ev && ev('shoot', b);
  }
  for (const b of bt.bs) if (b.kind !== 'def') b.hit = Math.max(0, b.hit - dt);
  // mermiler
  for (const s of bt.shots) {
    s.t += dt;
    if (s.tu && !s.tu.dead) { s.tx = s.tu.x; s.ty = s.tu.y; }
    if (s.t >= s.dur && !s.done) {
      s.done = true;
      if (s.tb) hurtB(bt, s.tb, s.dmg, ev);
      else if (s.splash) {
        for (const u of bt.units) if (!u.dead && Math.hypot(u.x - s.tx, u.y - s.ty) <= s.splash) hurtU(bt, u, s.dmg);
        bt.fx.push({ k: s.k === 'magic' ? 'zap' : 'dust', x: s.tx, y: s.ty, t: 0 });
      } else if (s.tu) hurtU(bt, s.tu, s.dmg);
    }
  }
  bt.shots = bt.shots.filter(s => !s.done);
  for (const f of bt.fx) f.t += dt;
  bt.fx = bt.fx.filter(f => f.t < (f.k === 'loot' ? 1.4 : 0.9));
  bt.units = bt.units.filter(u => !u.dead || false);
  // bitiş
  const left = Object.values(bt.pool).reduce((a, b) => a + b, 0);
  if (bt.time <= 0 || bt.destroyed >= bt.total || (bt.started && left === 0 && bt.units.length === 0)) {
    bt.over = true; bt.stars = starsOf(bt);
  }
}
