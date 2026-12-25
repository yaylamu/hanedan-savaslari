// 300 seviye üretir: public/levels.json. Her seviye çözücüyle doğrulanır.
import fs from 'node:fs';
import { rng, newState, initial, solve, moves, tap, clone, curColor } from '../src/logic.js';

const N = +process.argv[2] || 300;

function playRandom(level, r, smart) {
  const st = newState(level); initial(st);
  for (let guard = 0; guard < 500 && !st.done && !st.lost; guard++) {
    const ms = moves(st); if (!ms.length) return false;
    const c = curColor(st);
    let pick;
    const match = ms.filter(i => st.g[i] === c);
    if (match.length && r() < smart) pick = match[(r() * match.length) | 0];
    else pick = ms[(r() * ms.length) | 0];
    if (!tap(st, pick)) return false;
  }
  return st.done;
}

function make(n, seed) {
  const r = rng(seed);
  const t = Math.min(1, n / 120);
  const w = Math.min(8, 5 + Math.floor(n / 25) + (r() < 0.3 ? 1 : 0));
  const h = Math.min(9, 6 + Math.floor(n / 18) + (r() < 0.3 ? 1 : 0));
  const k = Math.min(6, 2 + Math.floor(n / 5));
  const cells = w * h;
  const obstN = n >= 8 ? Math.floor(r() * Math.min(5, 1 + n / 30)) : 0;
  let fill = 0.62 + 0.3 * t + r() * 0.06;
  let P = Math.floor((cells - obstN) * Math.min(0.97, fill) / 3) * 3;
  P = Math.max(9, P);
  const per = new Array(k).fill(0);
  for (let i = 0; i < P / 3; i++) per[i % k] += 3;
  const pas = [];
  per.forEach((c, col) => { for (let i = 0; i < c; i++) pas.push(col); });
  for (let i = pas.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [pas[i], pas[j]] = [pas[j], pas[i]]; }
  const g = new Array(cells).fill(-1);
  // engeller alt bölgede
  const order = [...Array(cells).keys()];
  for (let i = order.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [order[i], order[j]] = [order[j], order[i]]; }
  let o = 0;
  for (const c of order) { if (o >= obstN) break; if (c >= w * 2) { g[c] = -2; o++; } }
  // yolcular: önce üstten başlayarak doldur, boşluklar rastgele
  const free = [...Array(cells).keys()].filter(c => g[c] === -1);
  // boşluk sayısı
  const empties = free.length - P;
  const emptySet = new Set();
  const cand = free.slice().sort(() => r() - 0.5);
  for (const c of cand) { if (emptySet.size >= empties) break; emptySet.add(c); }
  let pi = 0;
  for (const c of free) if (!emptySet.has(c)) g[c] = pas[pi++];
  // dolmuş sırası
  const buses = [];
  per.forEach((c, col) => { for (let i = 0; i < c / 3; i++) buses.push(col); });
  for (let i = buses.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [buses[i], buses[j]] = [buses[j], buses[i]]; }
  const hid = new Array(cells).fill(0);
  if (n >= 15) {
    const hp = Math.min(0.25, 0.06 + n / 800);
    for (let i = w; i < cells; i++) if (g[i] >= 0 && r() < hp) hid[i] = 1;
  }
  const slots = n < 3 ? 6 : 5;
  return { n, w, h, g, hid: hid.some(x => x) ? hid : undefined, buses, slots };
}

const out = [];
let seed = 1234;
for (let n = 1; n <= N; n++) {
  const hard = n % 7 === 0;
  const target = n <= 3 ? [0.6, 1.01] : hard ? [0.02, 0.2] : n < 20 ? [0.25, 0.9] : [0.08, 0.6];
  let best = null, tries = 0;
  const maxT = n > 90 ? 60 : 250;
  while (tries++ < maxT) {
    const lv = make(n, seed++);
    const st = newState(lv); initial(st);
    if (!solve(st, n > 90 ? 20000 : 40000)) continue;
    const r = rng(seed * 7);
    let ok = 0; const T = n > 90 ? 24 : 40;
    for (let i = 0; i < T; i++) if (playRandom(lv, r, 0.85)) ok++;
    const rate = ok / T;
    lv.rate = rate;
    if (!best || Math.abs(rate - (target[0] + target[1]) / 2) < Math.abs(best.rate - (target[0] + target[1]) / 2)) best = lv;
    if (rate >= target[0] && rate <= target[1]) { best = lv; break; }
  }
  if (!best) throw new Error('seviye yok ' + n);
  best.hard = hard || undefined;
  out.push(best);
  if (n % 10 === 0) fs.writeFileSync('public/levels.json', JSON.stringify(out.map(({ rate, ...l }) => l)));
  if (n % 25 === 0) console.log(n, best.w + 'x' + best.h, 'renk', new Set(best.buses).size, 'oran', best.rate);
}
fs.mkdirSync('public', { recursive: true });
fs.writeFileSync('public/levels.json', JSON.stringify(out.map(({ rate, ...l }) => l)));
console.log('tamam', out.length);
