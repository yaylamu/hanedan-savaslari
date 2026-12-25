// Sur Muhafızları — kule savunma mantığı (çizimden bağımsız)
export const COLS = 9, ROWS = 15;

// Haritalar: ızgara üzerindeki dönüş noktaları (giriş üstte, kale altta)
export const MAPS = [
  [[4, -1], [4, 3], [7, 3], [7, 7], [1, 7], [1, 11], [6, 11], [6, 15]],
  [[1, -1], [1, 4], [7, 4], [7, 8], [2, 8], [2, 12], [7, 12], [7, 15]],
  [[7, -1], [7, 2], [1, 2], [1, 6], [5, 6], [5, 9], [2, 9], [2, 13], [4, 13], [4, 15]],
  [[2, -1], [2, 2], [6, 2], [6, 5], [2, 5], [2, 8], [6, 8], [6, 11], [2, 11], [2, 13], [4, 13], [4, 15]],
  [[4, -1], [4, 2], [1, 2], [1, 5], [7, 5], [7, 9], [4, 9], [4, 12], [1, 12], [1, 15]],
  [[7, -1], [7, 3], [4, 3], [4, 1], [1, 1], [1, 7], [7, 7], [7, 12], [3, 12], [3, 15]]
];

export const TOWERS = {
  archer: { tr: 'Okçu', en: 'Archer', cost: [70, 90, 140], dmg: [9, 15, 24], rate: [0.7, 0.62, 0.52], range: [2.5, 2.8, 3.1], air: true },
  cannon: { tr: 'Top', en: 'Cannon', cost: [110, 140, 210], dmg: [24, 40, 64], rate: [1.6, 1.5, 1.4], range: [2.2, 2.4, 2.6], splash: [0.9, 1.0, 1.2], air: false },
  mage: { tr: 'Büyücü', en: 'Mage', cost: [120, 150, 220], dmg: [12, 20, 32], rate: [1.0, 0.92, 0.85], range: [2.4, 2.6, 2.9], slow: [0.35, 0.45, 0.55], air: true }
};
export const TKEYS = ['archer', 'cannon', 'mage'];
export const towerValue = t => TOWERS[t.k].cost.slice(0, t.lv + 1).reduce((a, b) => a + b, 0);

export const ENEMIES = {
  goblin: { tr: 'Goblin', en: 'Goblin', hp: 32, spd: 1.0, gold: 5, armor: 0 },
  wolf: { tr: 'Kurt', en: 'Wolf', hp: 24, spd: 1.8, gold: 5, armor: 0 },
  orc: { tr: 'Ork', en: 'Orc', hp: 90, spd: 0.75, gold: 10, armor: 3 },
  bat: { tr: 'Yarasa', en: 'Bat', hp: 30, spd: 1.35, gold: 7, armor: 0, fly: true },
  troll: { tr: 'Trol', en: 'Troll', hp: 220, spd: 0.6, gold: 18, armor: 2 },
  skeleton: { tr: 'İskelet', en: 'Skeleton', hp: 55, spd: 1.1, gold: 7, armor: 1 },
  imp: { tr: 'Ateş cini', en: 'Fire imp', hp: 45, spd: 1.55, gold: 8, armor: 0, fly: true },
  ogre: { tr: 'Dev', en: 'Ogre', hp: 1100, spd: 0.45, gold: 80, armor: 4, boss: true }
};
export const EKEYS = Object.keys(ENEMIES);
export const LEVELS = 30;

export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// Yol hücreleri ve sürekli yol uzunluğu
export function buildPath(map) {
  const pts = map.map(([x, y]) => ({ x: x + 0.5, y: y + 0.5 }));
  const segs = []; let total = 0;
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y); segs.push({ a, b, len, start: total }); total += len; }
  const cells = new Set();
  for (let i = 0; i < map.length - 1; i++) {
    const [x0, y0] = map[i], [x1, y1] = map[i + 1];
    const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0);
    let x = x0, y = y0;
    while (true) { if (y >= 0 && y < ROWS) cells.add(x + ',' + y); if (x === x1 && y === y1) break; x += dx; y += dy; }
  }
  return { segs, total, cells };
}
export function posAt(path, d) {
  for (const s of path.segs) if (d <= s.start + s.len) { const f = (d - s.start) / s.len; return { x: s.a.x + (s.b.x - s.a.x) * f, y: s.a.y + (s.b.y - s.a.y) * f, dir: Math.sign(s.b.x - s.a.x) }; }
  const l = path.segs[path.segs.length - 1]; return { x: l.b.x, y: l.b.y, dir: 0 };
}

// Bölüm tanımı: dalgalar
export function levelDef(n) {
  const map = (n - 1) % MAPS.length;
  const waves = Math.min(16, 7 + Math.floor(n / 3));
  const hpMul = 1 + (n - 1) * 0.11;
  const r = rng(n * 977 + 3);
  const pool = ['goblin', 'wolf'];
  if (n >= 2) pool.push('orc'); if (n >= 3) pool.push('bat'); if (n >= 5) pool.push('skeleton'); if (n >= 7) pool.push('imp'); if (n >= 9) pool.push('troll');
  const list = [];
  for (let w = 0; w < waves; w++) {
    const groups = [];
    const budget = 6 + w * 2.2 + n * 0.8;
    let b = budget;
    while (b > 0) {
      const k = w < 2 ? (r() < 0.7 ? 'goblin' : 'wolf') : pool[Math.floor(r() * pool.length)];
      const cost = { goblin: 1, wolf: 1, bat: 1.4, skeleton: 1.6, imp: 1.6, orc: 2.6, troll: 5 }[k];
      const cnt = Math.max(1, Math.min(8, Math.floor((2 + r() * 4)))) ;
      groups.push({ k, cnt, gap: k === 'wolf' ? 0.55 : 0.85 });
      b -= cost * cnt;
    }
    if (w === waves - 1 && n % 5 === 0) groups.push({ k: 'ogre', cnt: 1 + Math.floor(n / 20), gap: 4 });
    list.push(groups);
  }
  return { n, map, waves: list, hpMul, gold: 220 + Math.min(200, n * 8), lives: 20 };
}
export const starsFor = (lives, max) => lives <= 0 ? 0 : lives >= max - 2 ? 3 : lives >= max / 2 ? 2 : 1;

export function newGame(n, up) {
  const def = levelDef(n);
  const path = buildPath(MAPS[def.map]);
  const lives = def.lives + 5 * (up.walls || 0);
  return {
    def, path, up, t: 0, gold: def.gold + 50 * (up.purse || 0), lives, livesMax: lives,
    towers: [], enemies: [], shots: [], fx: [], wave: 0, waveT: 6, spawning: [], over: false, won: false,
    nextId: 1, rainCd: 0, events: [], kills: 0
  };
}
export const canBuild = (G, x, y) => x >= 0 && x < COLS && y >= 0 && y < ROWS && !G.path.cells.has(x + ',' + y) && !G.towers.some(t => t.x === x && t.y === y) && !(G.blocked && G.blocked.has(x + ',' + y));
const dmgMul = (G, k) => 1 + 0.1 * (G.up['p_' + k] || 0);

export function build(G, k, x, y) {
  const c = TOWERS[k].cost[0];
  if (!canBuild(G, x, y) || G.gold < c) return false;
  G.gold -= c; G.towers.push({ id: G.nextId++, k, lv: 0, x, y, cd: 0, ang: 0 }); return true;
}
export function upgrade(G, t) {
  if (t.lv >= 2) return false;
  const c = TOWERS[t.k].cost[t.lv + 1]; if (G.gold < c) return false;
  G.gold -= c; t.lv++; return true;
}
export function sell(G, t) { G.gold += Math.floor(towerValue(t) * 0.6); G.towers = G.towers.filter(x => x !== t); }

// Bir sonraki dalgayı erken çağır: kalan süre kadar altın
export function callWave(G) {
  if (G.over || G.wave >= G.def.waves.length || G.waveT <= 0) return 0;
  const bonus = Math.round(G.waveT * 2);
  G.gold += bonus; G.waveT = 0; return bonus;
}
// Ok yağmuru: alan hasarı
export function arrowRain(G, x, y) {
  if (G.rainCd > 0) return false;
  G.rainCd = 35;
  for (const e of G.enemies) if (Math.hypot(e.x - x, e.y - y) <= 1.6) hurt(G, e, 60 + G.def.n * 6, true);
  G.fx.push({ k: 'rain', x, y, t: 0 });
  return true;
}
function hurt(G, e, dmg, pierce) {
  const d = Math.max(1, dmg - (pierce ? 0 : e.armor));
  e.hp -= d; e.hit = 0.12;
  if (e.hp <= 0 && !e.dead) { e.dead = true; G.gold += e.gold; G.kills++; G.events.push({ e: 'kill', x: e.x, y: e.y, gold: e.gold, boss: e.boss }); }
}
function spawnEnemy(G, k) {
  const b = ENEMIES[k];
  const hp = Math.round(b.hp * G.def.hpMul);
  const p = posAt(G.path, 0);
  G.enemies.push({ id: G.nextId++, k, hp, hpMax: hp, spd: b.spd, armor: b.armor, gold: b.gold, fly: !!b.fly, boss: !!b.boss, d: 0, x: p.x, y: p.y, dir: 1, slowT: 0, slow: 0, hit: 0, wob: Math.random() * 6 });
}

export function step(G, dt) {
  if (G.over) return;
  G.t += dt; if (G.rainCd > 0) G.rainCd -= dt;
  // dalgalar
  if (G.wave < G.def.waves.length) {
    G.waveT -= dt;
    if (G.waveT <= 0) {
      const groups = G.def.waves[G.wave]; let t = 0;
      for (const g of groups) { for (let i = 0; i < g.cnt; i++) { G.spawning.push({ k: g.k, t }); t += g.gap; } t += 1.2; }
      G.wave++; G.events.push({ e: 'wave', n: G.wave });
      G.waveT = G.wave < G.def.waves.length ? Math.max(14, t + 8) : 0;
    }
  }
  for (const s of G.spawning) s.t -= dt;
  while (G.spawning.length && G.spawning[0].t <= 0) spawnEnemy(G, G.spawning.shift().k);
  G.spawning.sort((a, b) => a.t - b.t);
  // düşmanlar
  for (const e of G.enemies) {
    if (e.dead) continue;
    if (e.slowT > 0) e.slowT -= dt; else e.slow = 0;
    if (e.hit > 0) e.hit -= dt;
    e.d += e.spd * (1 - e.slow) * dt;
    const p = posAt(G.path, e.d); e.x = p.x; e.y = p.y; if (p.dir) e.dir = p.dir;
    if (e.d >= G.path.total) { e.dead = true; e.escaped = true; G.lives -= e.boss ? 5 : 1; G.events.push({ e: 'leak' }); }
  }
  // kuleler
  for (const t of G.towers) {
    const T = TOWERS[t.k]; t.cd -= dt;
    if (t.cd > 0) continue;
    const range = T.range[t.lv];
    let best = null;
    for (const e of G.enemies) {
      if (e.dead || (e.fly && !T.air)) continue;
      if (Math.hypot(e.x - (t.x + 0.5), e.y - (t.y + 0.5)) > range) continue;
      if (!best || e.d > best.d) best = e;
    }
    if (!best) continue;
    t.cd = T.rate[t.lv];
    t.ang = Math.atan2(best.y - (t.y + 0.5), best.x - (t.x + 0.5));
    G.shots.push({ k: t.k, lv: t.lv, x: t.x + 0.5, y: t.y + 0.2, tg: best, sx: t.x + 0.5, sy: t.y + 0.2, spd: t.k === 'cannon' ? 7 : 11, dmg: T.dmg[t.lv] * dmgMul(G, t.k) });
    G.events.push({ e: 'shot', k: t.k });
  }
  // mermiler
  for (const s of G.shots) {
    const tx = s.tg.x, ty = s.tg.y;
    const dx = tx - s.x, dy = ty - s.y, dd = Math.hypot(dx, dy);
    const mv = s.spd * dt;
    if (dd <= mv || s.tg.dead) {
      s.done = true;
      if (s.k === 'cannon') {
        const R = TOWERS.cannon.splash[s.lv];
        for (const e of G.enemies) if (!e.dead && !e.fly && Math.hypot(e.x - tx, e.y - ty) <= R) hurt(G, e, s.dmg);
        G.fx.push({ k: 'boom', x: tx, y: ty, t: 0, r: R });
      } else if (!s.tg.dead) {
        hurt(G, s.tg, s.dmg, s.k === 'mage');
        if (s.k === 'mage') { s.tg.slow = Math.max(s.tg.slow, TOWERS.mage.slow[s.lv]); s.tg.slowT = 1.6; G.fx.push({ k: 'ice', x: tx, y: ty, t: 0 }); }
      }
    } else { s.x += dx / dd * mv; s.y += dy / dd * mv; }
  }
  G.shots = G.shots.filter(s => !s.done);
  G.enemies = G.enemies.filter(e => !e.dead);
  for (const f of G.fx) f.t += dt;
  G.fx = G.fx.filter(f => f.t < 0.6);
  if (G.lives <= 0) { G.lives = 0; G.over = true; G.won = false; G.events.push({ e: 'end' }); }
  else if (G.wave >= G.def.waves.length && !G.spawning.length && !G.enemies.length) { G.over = true; G.won = true; G.events.push({ e: 'end' }); }
}
