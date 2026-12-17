// Savaş simülasyonu: tur tabanlı, karşı birlik avantajı, sur ve kuşatma etkisi
import { TROOPS, TROOP_TYPES, COUNTER, troopPower } from './data.js';

function groups(army) {
  const g = [];
  for (const t of TROOP_TYPES) army[t].forEach((n, i) => { if (n > 0) g.push({ type: t, tier: i, n, start: n }); });
  return g;
}
function total(g) { return g.reduce((a, x) => a + x.n, 0); }
function pow(g) { return g.reduce((a, x) => a + x.n * troopPower(x.type, x.tier), 0); }

// att: {army, mods, siegeBonus}  def: {army, wall, mods}
export function fight(att, def) {
  const A = groups(att.army), D = groups(def.army);
  const startA = pow(A), startD = pow(D);
  const wallDef = 1 + (def.wall || 0) * 0.025;
  const rounds = [];
  const mod = (mods, t, k) => (mods && mods[t] ? mods[t][k] : 1);
  function strike(src, dst, srcMods, dstMods, isAtt) {
    const dstTotal = total(dst); if (!dstTotal) return [];
    const kills = dst.map(() => 0);
    for (const s of src) {
      if (s.n <= 0) continue;
      const st = TROOPS[s.type].tiers[s.tier];
      let dmg = s.n * st.atk * mod(srcMods, s.type, 'atk');
      if (isAtt && s.type === 'kusatma' && att.siegeBonus) dmg *= 1.6;
      if (!isAtt && def.wall && s.type === 'okcu') dmg *= 1.1;
      dst.forEach((e, j) => {
        if (e.n <= 0) return;
        const et = TROOPS[e.type].tiers[e.tier];
        let share = dmg * (e.n / dstTotal);
        if (COUNTER[s.type] === e.type) share *= 1.3;
        if (COUNTER[e.type] === s.type) share *= 0.8;
        let tough = et.def * mod(dstMods, e.type, 'def') * 0.55 + et.hp * mod(dstMods, e.type, 'hp');
        if (!isAtt) {} else if (def.wall) tough *= wallDef;
        kills[j] += share * 0.11 / tough;
      });
    }
    return kills;
  }
  for (let r = 0; r < 14; r++) {
    if (!total(A) || !total(D)) break;
    const kd = strike(A, D, att.mods, def.mods, true);
    const ka = strike(D, A, def.mods, att.mods, false);
    let la = 0, ld = 0;
    D.forEach((e, j) => { const k = Math.min(e.n, Math.round(kd[j] * 10)); e.n -= k; ld += k; });
    A.forEach((e, j) => { const k = Math.min(e.n, Math.round(ka[j] * 10)); e.n -= k; la += k; });
    rounds.push({ a: total(A), d: total(D), la, ld });
  }
  const remA = pow(A) / Math.max(1, startA), remD = pow(D) / Math.max(1, startD);
  const win = total(D) === 0 || (total(A) > 0 && remD < 0.2 && remA > remD);
  // Kayıplar: saldıranın kaybının %65'i yaralı
  const attSurvivors = {}, attWounded = {};
  for (const t of TROOP_TYPES) { attSurvivors[t] = [0, 0, 0]; attWounded[t] = [0, 0, 0]; }
  let dead = 0, wounded = 0, startN = 0;
  A.forEach(g => {
    // Kaybeden taraf geri çekilirken ek kayıp yaşar
    let survive = g.n;
    if (!win) survive = Math.round(g.n * 0.85);
    const lost = g.start - survive;
    const w = Math.round(lost * (win ? 0.8 : 0.6));
    attSurvivors[g.type][g.tier] = survive; attWounded[g.type][g.tier] = w;
    dead += lost - w; wounded += w; startN += g.start;
  });
  const defDead = D.reduce((a, g) => a + (g.start - (win ? 0 : g.n)), 0);
  const killedPow = D.reduce((a, g) => a + (g.start - (win ? 0 : g.n)) * troopPower(g.type, g.tier), 0);
  return {
    win, rounds, attSurvivors, attWounded,
    attLoss: { start: startN, dead, wounded, left: total(A) },
    defLoss: { start: D.reduce((a, g) => a + g.start, 0), dead: defDead },
    enemyPowerKilled: killedPow
  };
}
