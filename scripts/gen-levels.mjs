// Kilim Bağla — 300 bölüm üretir (çözümü garanti: rastgele Hamilton yolu parçalara bölünür)
import { writeFileSync } from 'fs';

function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

export function spec(n) {
  const size = n <= 20 ? 5 : n <= 55 ? 6 : n <= 100 ? 7 : n <= 160 ? 8 : n <= 230 ? 9 : 10;
  const base = { 5: 4, 6: 5, 7: 6, 8: 7, 9: 8, 10: 9 }[size];
  const extra = Math.floor(((n * 7) % 10) / 4); // 0..2 çeşitlilik
  return { size, colors: Math.min(12, base + extra) };
}

function hamilton(N, R) {
  // yılan şekli ile başla, backbite hareketleriyle karıştır
  let p = [];
  for (let y = 0; y < N; y++) for (let i = 0; i < N; i++) { const x = y % 2 ? N - 1 - i : i; p.push(y * N + x); }
  const nb = c => { const x = c % N, y = (c / N) | 0, r = []; if (x > 0) r.push(c - 1); if (x < N - 1) r.push(c + 1); if (y > 0) r.push(c - N); if (y < N - 1) r.push(c + N); return r; };
  const iters = N * N * 40;
  for (let k = 0; k < iters; k++) {
    if (R() < 0.5) p.reverse();
    const head = p[0], ns = nb(head).filter(c => c !== p[1]);
    const n = ns[Math.floor(R() * ns.length)];
    const j = p.indexOf(n);
    if (j < 2) continue;
    p = p.slice(0, j).reverse().concat(p.slice(j));
  }
  return p;
}

function adj(N, a, b) { const ax = a % N, ay = (a / N) | 0, bx = b % N, by = (b / N) | 0; return Math.abs(ax - bx) + Math.abs(ay - by) === 1; }

export function make(n, variant = 0) {
  const { size: N, colors: K } = spec(n);
  const R = rng(n * 92821 + 7 + variant * 15485863);
  for (let tries = 0; tries < 200; tries++) {
    const p = hamilton(N, R);
    // K parçaya böl, her parça >= 3
    const L = p.length, cuts = new Set();
    let guard = 0;
    while (cuts.size < K - 1 && guard++ < 1000) { const c = 3 + Math.floor(R() * (L - 5)); cuts.add(c); }
    const cs = [...cuts].sort((a, b) => a - b);
    const segs = []; let s = 0;
    for (const c of [...cs, L]) { segs.push(p.slice(s, c)); s = c; }
    if (segs.some(g => g.length < 3)) continue;
    // çok kolay parçaları ele: uçları komşu olan parça (tek hamle) olmasın
    if (segs.some(g => adj(N, g[0], g[g.length - 1]) && g.length > 2)) continue;
    // çok uzun tek parça olmasın
    if (Math.max(...segs.map(g => g.length)) > (N * N) / K * 2.6) continue;
    return { N, segs };
  }
  return null;
}

// basit kolaylık ölçüsü: uç noktası başka uçlara bitişik olanlar az olsun
const out = [];
for (let n = 1; n <= 300; n++) {
  let L = null;
  for (let v = 0; v < 50 && !L; v++) L = make(n, v);
  if (!L) throw new Error('üretilemedi ' + n);
  out.push({ n: L.N, p: L.segs }); // p: her renk için hücre yolu (çözüm)
}
writeFileSync(new URL('../public/levels.json', import.meta.url), JSON.stringify(out));
console.log('ok', out.length, 'boyutlar', [...new Set(out.map(o => o.n))].join(','));
