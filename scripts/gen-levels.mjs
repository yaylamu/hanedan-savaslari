// 300 bölüm üretir, benzetimle zorluk bandına uyanları seçer
import { makeLevel, simulate } from '../src/logic.js';
import { writeFileSync } from 'fs';
const band = n => n <= 10 ? [0.97, 1.01] : n % 10 === 0 ? [0.4, 0.7] : n <= 30 ? [0.85, 1.01] : n <= 80 ? [0.65, 0.95] : [0.5, 0.9];
const out = [];
for (let n = 1; n <= 300; n++) {
  const [lo, hi] = band(n);
  let best = null, bd = 9;
  for (let v = 0; v < 60; v++) {
    const L = makeLevel(n, v); let w = 0; const K = 60;
    for (let k = 0; k < K; k++) if (simulate(L).win) w++;
    const r = w / K, d = r < lo ? lo - r : r > hi ? r - hi : 0;
    if (d < bd) { bd = d; best = { L, r }; }
    if (d === 0) break;
  }
  out.push({ s: best.L.spec.types, w: +best.r.toFixed(2), t: best.L.tiles.map(t => [t.x, t.y, t.z, t.t]) });
  if (n % 25 === 0) console.log(n, best.r.toFixed(2), 'off', bd.toFixed(2));
}
writeFileSync(new URL('../public/levels.json', import.meta.url), JSON.stringify(out));
