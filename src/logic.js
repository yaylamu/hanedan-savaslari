// Kahvehane Ustası — oyun mantığı (DOM'dan bağımsız, testte de kullanılır)
export const ITEMS = [
  { k: 'tea', tr: 'Çay', en: 'Tea', price: 5, prep: 1.4, unlock: 1 },
  { k: 'coffee', tr: 'Türk kahvesi', en: 'Turkish coffee', price: 12, prep: 3.2, unlock: 1 },
  { k: 'simit', tr: 'Simit', en: 'Simit', price: 8, prep: 1.0, unlock: 3 },
  { k: 'lokum', tr: 'Lokum', en: 'Turkish delight', price: 10, prep: 1.2, unlock: 6 },
  { k: 'ayran', tr: 'Ayran', en: 'Ayran', price: 7, prep: 1.8, unlock: 10 },
  { k: 'sahlep', tr: 'Sahlep', en: 'Sahlep', price: 14, prep: 3.6, unlock: 15 },
  { k: 'baklava', tr: 'Baklava', en: 'Baklava', price: 18, prep: 1.5, unlock: 21 },
  { k: 'juice', tr: 'Portakal suyu', en: 'Orange juice', price: 15, prep: 2.8, unlock: 28 }
];
export const LEVELS = 60;
export const TABLES = 6;

// Kalıcı geliştirmeler
export const UPGRADES = [
  { k: 'speed', tr: 'Usta eller', en: 'Skilled hands', dtr: 'Tüm hazırlıklar %10 hızlı', den: 'All prep 10% faster', base: 120, mul: 2.1, max: 6 },
  { k: 'tray', tr: 'Büyük tepsi', en: 'Bigger tray', dtr: 'Tepsiye +1 ürün sığar', den: 'Tray holds +1 item', base: 200, mul: 2.6, max: 3 },
  { k: 'patience', tr: 'Rahat sandalyeler', en: 'Comfy chairs', dtr: 'Müşteriler %12 daha sabırlı', den: 'Customers 12% more patient', base: 150, mul: 2.2, max: 5 },
  { k: 'tips', tr: 'Güler yüz', en: 'Warm smile', dtr: 'Bahşişler %20 artar', den: 'Tips +20%', base: 180, mul: 2.3, max: 5 },
  { k: 'double', tr: 'İkinci ocak', en: 'Second burner', dtr: 'Her istasyon 2 ürünü aynı anda hazırlar', den: 'Every station prepares 2 at once', base: 900, mul: 1, max: 1 }
];
export const upCost = (k, lv) => { const u = UPGRADES.find(x => x.k === k); return Math.round(u.base * Math.pow(u.mul, lv) / 10) * 10; };

// Basit, tekrarlanabilir rastgele sayı
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

export function levelDef(n) {
  const menu = ITEMS.map((it, i) => i).filter(i => ITEMS[i].unlock <= n);
  const hard = n % 10 === 0;
  const spawn = Math.max(3.1, 6.2 - n * 0.06) * (hard ? 0.85 : 1);
  const patience = Math.max(15, 26 - n * 0.16);
  const maxItems = n < 4 ? 1 : n < 12 ? 2 : 3;
  const duration = 90;
  const avg = menu.reduce((a, i) => a + ITEMS[i].price, 0) / menu.length;
  const avgItems = maxItems === 1 ? 1 : maxItems === 2 ? 1.55 : 1.9;
  // Beklenen müşteri sayısı ve hedef (iyi oyuncunun yaklaşık %60'ı)
  const customers = duration / spawn;
  const factor = n <= 2 ? 0.45 : (hard ? 0.78 : 0.7) * (n < 8 ? 0.85 : n >= 45 ? 0.7 : n >= 35 ? 0.82 : 1);
  const target = Math.max(40, Math.round(customers * avg * avgItems * factor / 5) * 5);
  return { n, menu, spawn, patience, maxItems, duration, target, hard, newItem: ITEMS.findIndex(it => it.unlock === n) };
}
export const stars = (def, coins) => coins >= def.target * 1.6 ? 3 : coins >= def.target * 1.3 ? 2 : coins >= def.target ? 1 : 0;

export function newLevel(n, up, seed) {
  const def = levelDef(n);
  return {
    def, up, r: rng(seed || n * 7919 + 13), t: 0, coins: 0, served: 0, lost: 0, over: false,
    seats: Array.from({ length: TABLES }, () => null),
    spawnT: 1.2, stations: ITEMS.map(() => ({ jobs: [] })),
    tray: [], trayMax: 4 + (up.tray || 0), boostFast: 0, nextId: 1, events: []
  };
}
export const prepTime = (L, i) => ITEMS[i].prep * Math.pow(0.9, L.up.speed || 0) * (L.boostFast > 0 ? 0.5 : 1);
export const stationSlots = L => 1 + (L.up.double || 0);
export const patienceOf = L => L.def.patience * (1 + 0.12 * (L.up.patience || 0));

function makeOrder(L) {
  const m = L.def.menu;
  const cnt = 1 + Math.floor(L.r() * L.def.maxItems * 0.999);
  const items = [];
  for (let k = 0; k < cnt; k++) {
    // yeni ürün açıldıysa onu biraz daha sık iste
    let i = m[Math.floor(L.r() * m.length)];
    if (L.def.newItem >= 0 && L.r() < 0.3) i = L.def.newItem;
    items.push(i);
  }
  return items.sort((a, b) => a - b);
}
function spawn(L) {
  const free = L.seats.map((s, i) => s ? -1 : i).filter(i => i >= 0);
  if (!free.length) return;
  const seat = free[Math.floor(L.r() * free.length)];
  const p = patienceOf(L);
  L.seats[seat] = { id: L.nextId++, spr: Math.floor(L.r() * 8), order: makeOrder(L), got: [], pat: p, patMax: p, state: 'wait', leaveT: 0 };
  L.events.push({ e: 'arrive', seat });
}

// İstasyona dokun: yer varsa hazırlık başlar
export function tapStation(L, i) {
  if (L.over || !L.def.menu.includes(i)) return false;
  const st = L.stations[i];
  const inTray = L.tray.length + L.stations.reduce((a, s) => a + s.jobs.length, 0);
  if (st.jobs.length >= stationSlots(L)) return 'busy';
  if (inTray >= L.trayMax) return 'full';
  st.jobs.push({ t: 0, need: prepTime(L, i) });
  return true;
}
export function discard(L, idx) { if (idx >= 0 && idx < L.tray.length) { L.tray.splice(idx, 1); return true; } return false; }

// Müşteriye servis: tepsideki uygun ürünleri ver
export function serve(L, seat) {
  const c = L.seats[seat];
  if (!c || c.state !== 'wait') return 0;
  let given = 0;
  const need = c.order.slice();
  c.got.forEach(g => { const k = need.indexOf(g); if (k >= 0) need.splice(k, 1); });
  for (let k = 0; k < need.length; k++) {
    const ti = L.tray.indexOf(need[k]);
    if (ti >= 0) { L.tray.splice(ti, 1); c.got.push(need[k]); given++; }
  }
  if (given) {
    c.pat = Math.min(c.patMax, c.pat + c.patMax * 0.15);
    if (c.got.length === c.order.length) {
      const base = c.order.reduce((a, i) => a + ITEMS[i].price, 0);
      const tip = Math.round(base * 0.5 * (c.pat / c.patMax) * (1 + 0.2 * (L.up.tips || 0)));
      c.state = 'paid'; c.leaveT = 0.9; c.pay = base + tip; c.tip = tip;
      L.coins += c.pay; L.served++;
      L.events.push({ e: 'paid', seat, pay: c.pay, tip });
    } else L.events.push({ e: 'part', seat });
  }
  return given;
}

export function step(L, dt) {
  if (L.over) return;
  L.t += dt;
  if (L.boostFast > 0) L.boostFast -= dt;
  // istasyonlar
  L.stations.forEach((st, i) => {
    for (const j of st.jobs) j.t += dt;
    while (st.jobs.length && st.jobs[0].t >= st.jobs[0].need) {
      st.jobs.shift(); L.tray.push(i); L.events.push({ e: 'ready', item: i });
    }
  });
  // müşteriler
  L.seats.forEach((c, s) => {
    if (!c) return;
    if (c.state === 'wait') {
      c.pat -= dt;
      if (c.pat <= 0) { c.state = 'angry'; c.leaveT = 1.0; L.lost++; L.events.push({ e: 'angry', seat: s }); }
    } else {
      c.leaveT -= dt;
      if (c.leaveT <= 0) { L.seats[s] = null; L.events.push({ e: 'leave', seat: s }); }
    }
  });
  // yeni müşteri (son 4 saniyede gelmez)
  L.spawnT -= dt;
  if (L.spawnT <= 0 && L.t < L.def.duration - 4) {
    spawn(L);
    L.spawnT = L.def.spawn * (0.75 + L.r() * 0.5);
  }
  if (L.t >= L.def.duration) { L.over = true; L.events.push({ e: 'end' }); }
}
