// Obalar: Köy Savaşları — oyun kuralları ve dengesi
export const N = 32;              // harita kenarı (karo)
export const MAXHALL = 8;

// count: ana çadır seviyesine göre izin verilen adet (indeks = seviye-1)
export const B = {
  hall:      { tr: 'Oba Çadırı', en: 'Clan Hall', s: 4, count: [1,1,1,1,1,1,1,1], max: 8, hp: 1600, res: 'g', cost: 0, cmul: 2.6, base: 1000, t: 30, kind: 'core' },
  builder:   { tr: 'Usta Kulübesi', en: "Builder's Hut", s: 2, count: [1,1,1,1,1,1,1,1], max: 1, hp: 250, res: 'g', cost: 0, t: 0, kind: 'other' },
  goldmine:  { tr: 'Altın Madeni', en: 'Gold Mine', s: 3, count: [1,2,3,4,5,6,6,7], max: 8, hp: 400, res: 'f', cost: 150, cmul: 1.85, t: 10, kind: 'res', prod: 'g' },
  farm:      { tr: 'Çiftlik', en: 'Farm', s: 3, count: [1,2,3,4,5,6,6,7], max: 8, hp: 400, res: 'g', cost: 150, cmul: 1.85, t: 10, kind: 'res', prod: 'f' },
  goldstore: { tr: 'Hazine', en: 'Treasury', s: 3, count: [1,1,2,2,2,3,3,4], max: 8, hp: 800, res: 'f', cost: 300, cmul: 1.9, t: 20, kind: 'store', store: 'g' },
  foodstore: { tr: 'Ambar', en: 'Granary', s: 3, count: [1,1,2,2,2,3,3,4], max: 8, hp: 800, res: 'g', cost: 300, cmul: 1.9, t: 20, kind: 'store', store: 'f' },
  barracks:  { tr: 'Kışla', en: 'Barracks', s: 3, count: [1,1,1,1,2,2,2,2], max: 8, hp: 500, res: 'f', cost: 200, cmul: 2.0, t: 15, kind: 'army' },
  camp:      { tr: 'Ordugâh', en: 'Army Camp', s: 4, count: [1,1,2,2,3,3,4,4], max: 8, hp: 300, res: 'f', cost: 250, cmul: 2.1, t: 20, kind: 'army' },
  archer:    { tr: 'Okçu Kulesi', en: 'Archer Tower', s: 3, count: [1,1,2,2,3,3,4,5], max: 8, hp: 420, res: 'g', cost: 600, cmul: 1.9, t: 30, kind: 'def',
               range: 7, dmg: 9, rate: 0.9, splash: 0 },
  cannon:    { tr: 'Top', en: 'Cannon', s: 3, count: [1,2,2,2,3,3,4,4], max: 8, hp: 450, res: 'g', cost: 450, cmul: 1.9, t: 25, kind: 'def',
               range: 6, dmg: 16, rate: 1.0, splash: 0 },
  catapult:  { tr: 'Mancınık', en: 'Catapult', s: 3, count: [0,0,1,1,1,2,2,3], max: 8, hp: 500, res: 'g', cost: 4000, cmul: 1.8, t: 120, kind: 'def',
               range: 10, min: 3.5, dmg: 34, rate: 4.0, splash: 1.6 },
  mage:      { tr: 'Büyü Kulesi', en: 'Wizard Tower', s: 3, count: [0,0,0,0,1,1,2,2], max: 8, hp: 480, res: 'g', cost: 25000, cmul: 1.7, t: 600, kind: 'def',
               range: 5.5, dmg: 22, rate: 1.4, splash: 1.1 },
  wall:      { tr: 'Sur', en: 'Wall', s: 1, count: [0,25,50,75,100,125,150,175], max: 8, hp: 300, res: 'g', cost: 50, cmul: 2.5, t: 0, kind: 'wall' }
};
export const SHOP_ORDER = {
  res: ['goldmine', 'farm', 'goldstore', 'foodstore'],
  army: ['barracks', 'camp'],
  def: ['cannon', 'archer', 'catapult', 'mage', 'wall']
};

const r10 = v => v < 1000 ? Math.round(v / 5) * 5 : v < 20000 ? Math.round(v / 50) * 50 : Math.round(v / 500) * 500;

// Yükseltme maliyeti (lv: varılacak seviye)
export function costOf(k, lv) {
  const d = B[k];
  if (k === 'hall') return lv <= 1 ? 0 : r10(d.base * Math.pow(d.cmul, lv - 2));
  if (k === 'builder') return 0;
  return r10(d.cost * Math.pow(d.cmul, lv - 1));
}
// Süre (saniye)
export function timeOf(k, lv) {
  const d = B[k];
  if (!d.t) return 0;
  if (k === 'hall') return lv <= 1 ? 0 : Math.round(60 * Math.pow(3.1, lv - 2));
  return Math.round(d.t * Math.pow(2.6, lv - 1));
}
export const hpOf = (k, lv) => Math.round(B[k].hp * Math.pow(1.22, lv - 1));
export const dmgOf = (k, lv) => B[k].dmg * Math.pow(1.22, lv - 1);
export const maxLvFor = (k, hall) => k === 'hall' ? MAXHALL : k === 'builder' ? 1 : Math.min(B[k].max, k === 'wall' ? hall : hall + (k === 'goldmine' || k === 'farm' ? 1 : 0));
export const countFor = (k, hall) => B[k].count[Math.max(0, Math.min(7, hall - 1))];
export const unlockHall = k => { const i = B[k].count.findIndex(c => c > 0); return i < 0 ? 99 : i + 1; };

// Üretim (saat başına) ve depo
export const prodRate = lv => Math.round(300 * Math.pow(1.45, lv - 1));        // saatlik
export const prodCap = lv => Math.round(prodRate(lv) * 6);                         // 6 saatlik birikim
export const storeCap = lv => r10(1500 * Math.pow(1.85, lv - 1));
export const hallCap = lv => r10(2000 * Math.pow(1.6, lv - 1));
export const campCap = lv => 20 + 5 * (lv - 1);

// Birlikler
export const T = {
  warrior: { tr: 'Savaşçı', en: 'Warrior', sp: 1, food: 25, t: 12, hp: 70, dmg: 11, rate: 1, range: 0.7, speed: 1.7, target: 'any', bar: 1 },
  archer:  { tr: 'Okçu', en: 'Archer', sp: 1, food: 50, t: 18, hp: 28, dmg: 9, rate: 1, range: 3.6, speed: 1.8, target: 'any', bar: 2 },
  brute:   { tr: 'Dev', en: 'Giant', sp: 5, food: 350, t: 90, hp: 560, dmg: 15, rate: 2, range: 0.8, speed: 1.1, target: 'def', bar: 3 },
  bomber:  { tr: 'Lağımcı', en: 'Sapper', sp: 2, food: 500, t: 60, hp: 24, dmg: 40, rate: 1, range: 0.5, speed: 2.4, target: 'wall', bar: 4, wallX: 40, splash: 1.3 },
  knight:  { tr: 'Atlı', en: 'Knight', sp: 6, food: 1200, t: 180, hp: 380, dmg: 55, rate: 1.2, range: 0.9, speed: 2.4, target: 'res', bar: 5 }
};
export const TROOPS = Object.keys(T);
export const tLvMul = blv => 1 + 0.22 * (Math.max(1, blv) - 1);

// Kampanya: haydut obaları
export const CAMPAIGN = 45;
export function campaignHall(i) { return Math.min(MAXHALL, 1 + Math.floor(i / 5)); }
export function campaignLoot(i) { const h = campaignHall(i); return { g: r10(350 * Math.pow(1.55, h - 1) * (1 + (i % 5) * 0.15)), f: r10(350 * Math.pow(1.55, h - 1) * (1 + (i % 5) * 0.15)) }; }

// Hız atlatma
export const gemsForSec = s => s <= 0 ? 0 : Math.max(1, Math.ceil(Math.pow(s / 60, 0.82)));
export const gemsForRes = n => Math.max(1, Math.ceil(Math.pow(n, 0.72) / 6));

// Engeller (ağaç, kaya): kaldırma bedeli altın, ödül elmas
export const OBST = { tree: { s: 2, cost: 100 }, pine: { s: 1, cost: 60 }, pine2: { s: 1, cost: 60 }, rock: { s: 2, cost: 150 }, bush: { s: 2, cost: 80 }, crates: { s: 2, cost: 120 } };

export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// Düşman köyü üretimi
export function genBase(seed, hall, opts = {}) {
  const ds = opts.defScale == null ? 1 : opts.defScale;
  const R = rng(seed * 7919 + hall * 131);
  const occ = new Uint8Array(N * N);
  const list = [];
  const fits = (x, y, s) => { if (x < 3 || y < 3 || x + s > N - 3 || y + s > N - 3) return false; for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) if (occ[(y + j) * N + x + i]) return false; return true; };
  const put = (k, x, y, lv) => { const s = B[k].s; for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) occ[(y + j) * N + x + i] = 1; list.push({ k, x, y, lv }); };
  const lvFor = k => Math.max(1, Math.min(maxLvFor(k, hall), opts.weak ? hall - 1 - (R() < 0.4 ? 1 : 0) : hall - (R() < 0.5 ? 1 : 0) + (R() < 0.2 ? 1 : 0)));
  const c = Math.floor(N / 2) - 2;
  put('hall', c, c, hall);
  // çekirdek: savunmalar ve depolar halka hâlinde
  const core = [];
  for (const k of ['cannon', 'archer', 'catapult', 'mage', 'goldstore', 'foodstore']) {
    const isDef = B[k].kind === 'def';
    const n = Math.max(isDef && k === 'cannon' ? 1 : 0, Math.round(countFor(k, hall) * (opts.full ? 1 : 0.75 + R() * 0.25) * (isDef ? ds : 1)));
    for (let i = 0; i < n; i++) core.push(k);
  }
  core.sort(() => R() - 0.5);
  let ang = R() * 6.28;
  for (const k of core) {
    for (let tries = 0; tries < 60; tries++) {
      const rad = 4.2 + R() * (2.5 + hall * 0.4) + tries * 0.05;
      ang += 0.9 + R() * 0.6;
      const x = Math.round(c + 2 + Math.cos(ang) * rad - 1.5), y = Math.round(c + 2 + Math.sin(ang) * rad - 1.5);
      if (fits(x, y, 3)) { put(k, x, y, lvFor(k)); break; }
    }
  }
  // sur halkası
  if (hall >= 2) {
    let minx = N, miny = N, maxx = 0, maxy = 0;
    for (const b of list) { minx = Math.min(minx, b.x); miny = Math.min(miny, b.y); maxx = Math.max(maxx, b.x + B[b.k].s); maxy = Math.max(maxy, b.y + B[b.k].s); }
    minx--; miny--;
    const wl = Math.max(1, Math.min(maxLvFor('wall', hall), hall - 1));
    const gaps = hall < 4 ? 3 : 1;
    let cells = [];
    for (let x = minx; x <= maxx; x++) { cells.push([x, miny]); cells.push([x, maxy]); }
    for (let y = miny + 1; y < maxy; y++) { cells.push([minx, y]); cells.push([maxx, y]); }
    const skip = new Set(); for (let g = 0; g < gaps; g++) { const i = Math.floor(R() * cells.length); skip.add(i); skip.add(i + 2); }
    cells.forEach(([x, y], i) => { if (!skip.has(i) && x > 1 && y > 1 && x < N - 2 && y < N - 2 && !occ[y * N + x]) put('wall', x, y, wl); });
  }
  // dış halka: kaynaklar, kışla, ordugâh
  const outer = [];
  for (const k of ['goldmine', 'farm', 'barracks', 'camp', 'builder']) { const n = Math.max(1, Math.round(countFor(k, hall) * (0.6 + R() * 0.4))); for (let i = 0; i < n; i++) outer.push(k); }
  for (const k of outer) {
    const s = B[k].s;
    const lv = Math.max(1, Math.min(maxLvFor(k, hall), hall - 1 + (R() < 0.3 ? 1 : 0)));
    let done = false;
    for (let tries = 0; tries < 120 && !done; tries++) {
      const rad = 8 + hall * 0.4 + R() * 5; ang += 0.7 + R();
      const x = Math.round(c + 2 + Math.cos(ang) * rad - s / 2), y = Math.round(c + 2 + Math.sin(ang) * rad - s / 2);
      if (fits(x, y, s)) { put(k, x, y, lv); done = true; }
    }
    if (!done) {
      const spots = [];
      for (let y = 3; y + s <= N - 3; y++) for (let x = 3; x + s <= N - 3; x++) if (fits(x, y, s)) spots.push([x, y]);
      if (spots.length) { const [x, y] = spots[Math.floor(R() * spots.length)]; put(k, x, y, lv); }
    }
  }
  return list;
}
