// Akın: Ordu Koşusu — oyun mantığı (seviye üretimi, ordu, savaşlar)

export const RW = 4.2;            // yol yarı genişliği (m)
export const SPEED = 9.5;         // ordu hızı (m/sn)

// Deterministik rastgele
export function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/* ---------------- Geliştirmeler ---------------- */
export const UPG = {
  start: { tr: 'Başlangıç Ordusu', en: 'Starting Army', icon: 'troops', base: 60, mul: 1.42 },
  power: { tr: 'Silah Gücü', en: 'Weapon Power', icon: 'sword', base: 80, mul: 1.46 },
  income: { tr: 'Ganimet', en: 'Loot Bonus', icon: 'coin', base: 70, mul: 1.5 },
  lord: { tr: 'Komutan', en: 'Commander', icon: 'crown', base: 120, mul: 1.48 }
};
export const upgCost = (k, lv) => Math.round(UPG[k].base * Math.pow(UPG[k].mul, lv) / 5) * 5;
export const startArmy = lv => 6 + lv * 3;
export const powerOf = lv => 1 + lv * 0.09;
export const incomeOf = lv => 1 + lv * 0.12;
export const lordDmg = lv => 1 + lv * 0.15;
export const upgDesc = (k, lv) => k === 'start' ? `${startArmy(lv)}` : k === 'power' ? `×${powerOf(lv).toFixed(2)}` : k === 'income' ? `+${Math.round((incomeOf(lv) - 1) * 100)}%` : `+${Math.round((lordDmg(lv) - 1) * 100)}%`;

/* ---------------- Seviye üretimi ----------------
   Beklenen ordu büyüklüğünü (E) izleyerek kapılar, düşmanlar ve kale dengelenir. */
export function genLevel(level, up) {
  const R = rng(level * 7919 + 13);
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const P = powerOf(up.power);
  let E = startArmy(up.start);
  const len = 230 + Math.min(220, level * 9);
  const objs = [];
  const diff = Math.min(2.4, 0.45 + level * 0.065);   // zorluk katsayısı
  let z = 30;
  let k = 0;
  const themes = ['plain', 'forest', 'rocks'];
  const theme = themes[level % 3];
  while (z < len - 40) {
    const t = k % 4 === 0 || R() < 0.42 ? 'gate' : R() < 0.55 ? 'squad' : R() < 0.5 ? 'archers' : R() < 0.6 ? 'spikes' : 'coins';
    k++;
    if (t === 'gate') {
      // İyi kapı + kötü kapı; erken seviyelerde ikisi de iyi olabilir
      const good = () => {
        const r = R();
        if (E < 25 && r < 0.45) return { op: '+', v: ri(6, 14) + Math.round(level * 0.8) };
        if (r < 0.32) return { op: 'x', v: E < 60 ? (R() < 0.3 ? 3 : 2) : 2 };
        return { op: '+', v: Math.round(ri(8, 20) + E * (0.25 + R() * 0.35)) };
      };
      const bad = () => {
        const r = R();
        if (level < 3 && r < 0.5) return { op: '+', v: ri(2, 5) };
        if (r < 0.45) return { op: '-', v: Math.max(3, Math.round(E * (0.2 + R() * 0.3))) };
        if (r < 0.7) return { op: '/', v: 2 };
        return { op: '+', v: ri(2, 6) };
      };
      const g = good(), b = bad();
      const left = R() < 0.5;
      const L = left ? g : b, Rr = left ? b : g;
      objs.push({ kind: 'gate', z, ops: [L, Rr], used: false });
      E = applyOp(E, g) * 0.9 + applyOp(E, b) * 0.1;
      z += ri(24, 32);
    } else if (t === 'squad') {
      const n = Math.max(3, Math.round(E * (0.22 + R() * 0.18) * diff));
      objs.push({ kind: 'squad', z, x: (R() - 0.5) * RW * 0.6, n, n0: n, type: n > 30 && R() < 0.4 ? 'brute' : 'axe', state: 'idle' });
      E = Math.max(4, E - n / P);
      z += ri(26, 34);
    } else if (t === 'archers') {
      const n = Math.max(3, Math.round(E * (0.1 + R() * 0.08) * diff));
      objs.push({ kind: 'squad', z: z + 6, x: (R() < 0.5 ? -1 : 1) * RW * 0.45, n, n0: n, type: 'archer', state: 'idle', shootT: 0 });
      E = Math.max(4, E - n / P - E * 0.06);
      z += ri(26, 32);
    } else if (t === 'spikes') {
      const side = R() < 0.5 ? -1 : 1;
      const w = RW * (0.7 + R() * 0.35);
      objs.push({ kind: 'spikes', z, x0: side < 0 ? -RW : RW - w, x1: side < 0 ? -RW + w : RW, hit: false });
      E *= 0.95;
      z += ri(20, 26);
    } else {
      const x = (R() - 0.5) * RW * 1.2;
      for (let i = 0; i < 6; i++) objs.push({ kind: 'coin', z: z + i * 2.4, x, taken: false });
      z += 22;
    }
  }
  // Kale ve boss
  const garrison = Math.max(5, Math.round(E * 0.32 * diff));
  E = Math.max(5, E - garrison / P);
  const bossHp = Math.round(Math.max(30, E * 3.2 * diff) * (1 + level * 0.04));
  objs.push({ kind: 'squad', z: len - 14, x: 0, n: garrison, n0: garrison, type: 'axe', state: 'idle', fort: true });
  // Kenar süsleri
  const deco = [];
  for (let dz = 0; dz < len + 60; dz += 6 + R() * 7) {
    for (const s of [-1, 1]) {
      if (R() < 0.75) {
        const pick = theme === 'forest' ? (R() < 0.6 ? 'pine' : 'tree') : theme === 'rocks' ? (R() < 0.45 ? 'rock' : R() < 0.6 ? 'tree' : 'pine') : (R() < 0.5 ? 'tree' : R() < 0.75 ? 'pine' : 'barrels');
        deco.push({ kind: 'deco', k: pick, z: dz + R() * 4, x: s * (RW + 1.6 + R() * 6), sz: 0.8 + R() * 0.5 });
      }
    }
    if (R() < 0.06) deco.push({ kind: 'deco', k: 'tower', z: dz, x: (R() < 0.5 ? -1 : 1) * (RW + 4), sz: 1 });
  }
  return { level, len, objs, deco, bossHp, theme, expect: Math.round(E) };
}

export function applyOp(n, o) {
  if (o.op === '+') return n + o.v;
  if (o.op === '-') return Math.max(0, n - o.v);
  if (o.op === 'x') return n * o.v;
  if (o.op === '/') return Math.floor(n / o.v);
  return n;
}
export const opText = o => (o.op === 'x' ? '×' : o.op === '/' ? '÷' : o.op) + o.v;
export const opGood = o => o.op === '+' || o.op === 'x';

/* ---------------- Ödüller ---------------- */
export function levelReward(level, survivors, up) {
  return Math.round((40 + level * 12 + survivors * 1.5) * incomeOf(up.income));
}
