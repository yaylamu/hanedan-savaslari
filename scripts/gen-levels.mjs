import { levelSpec, rng, solve, CAP, isWon } from '../src/logic.js';
import { writeFileSync } from 'fs';
const N = 300, out = [];
for (let n = 1; n <= N; n++) {
  const sp = levelSpec(n); const r = rng(n * 7349 + 11);
  let best = null;
  for (let tries = 0; tries < 60 && !best; tries++) {
    const pool = []; for (let c = 0; c < sp.colors; c++) for (let k = 0; k < CAP; k++) pool.push(c);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const T = []; for (let c = 0; c < sp.colors; c++) T.push(pool.slice(c * CAP, c * CAP + CAP));
    for (let e = 0; e < sp.empty; e++) T.push([]);
    if (isWon(T)) continue;
    // çok kolay olmasın: aynı renkli üst üste 3+ olan tüp sayısı az olsun
    const easy = T.filter(t => t.length && t.filter(x => x === t[0]).length >= 3).length;
    if (n > 5 && easy > 1) continue;
    const sol = solve(T, n < 60 ? 40000 : 120000);
    if (sol) best = { t: T, m: sol.length };
  }
  if (!best) { console.log('fail', n); process.exit(1); }
  out.push({ t: best.t, m: best.m, h: levelSpec(n).hidden ? 1 : 0 });
  if (n % 25 === 0) console.log(n, best.m);
}
// renk kodu 10,11 için join sorunu olmasın: doğrudan dizi yaz
writeFileSync('public/levels.json', JSON.stringify(out));
