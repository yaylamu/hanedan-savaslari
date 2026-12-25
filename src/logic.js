// Kargo Yerleştir — blok kuralları
export const N = 8;

const RAW = [
  ['1', [[0, 0]], 3],
  ['2h', [[0, 0], [1, 0]], 5], ['2v', [[0, 0], [0, 1]], 5],
  ['3h', [[0, 0], [1, 0], [2, 0]], 6], ['3v', [[0, 0], [0, 1], [0, 2]], 6],
  ['4h', [[0, 0], [1, 0], [2, 0], [3, 0]], 4], ['4v', [[0, 0], [0, 1], [0, 2], [0, 3]], 4],
  ['5h', [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], 2], ['5v', [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], 2],
  ['sq2', [[0, 0], [1, 0], [0, 1], [1, 1]], 6],
  ['sq3', [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]], 2],
  ['r23', [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], 3], ['r32', [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]], 3],
  ['c3a', [[0, 0], [1, 0], [0, 1]], 5], ['c3b', [[0, 0], [1, 0], [1, 1]], 5], ['c3c', [[0, 0], [0, 1], [1, 1]], 5], ['c3d', [[1, 0], [0, 1], [1, 1]], 5],
  ['L1', [[0, 0], [0, 1], [0, 2], [1, 2]], 3], ['L2', [[0, 0], [1, 0], [2, 0], [0, 1]], 3], ['L3', [[0, 0], [1, 0], [1, 1], [1, 2]], 3], ['L4', [[2, 0], [0, 1], [1, 1], [2, 1]], 3],
  ['J1', [[1, 0], [1, 1], [1, 2], [0, 2]], 3], ['J2', [[0, 0], [0, 1], [1, 1], [2, 1]], 3], ['J3', [[0, 0], [1, 0], [0, 1], [0, 2]], 3], ['J4', [[0, 0], [1, 0], [2, 0], [2, 1]], 3],
  ['T1', [[0, 0], [1, 0], [2, 0], [1, 1]], 3], ['T2', [[1, 0], [0, 1], [1, 1], [2, 1]], 3], ['T3', [[0, 0], [0, 1], [1, 1], [0, 2]], 3], ['T4', [[1, 0], [0, 1], [1, 1], [1, 2]], 3],
  ['S1', [[1, 0], [2, 0], [0, 1], [1, 1]], 2], ['S2', [[0, 0], [0, 1], [1, 1], [1, 2]], 2], ['Z1', [[0, 0], [1, 0], [1, 1], [2, 1]], 2], ['Z2', [[1, 0], [0, 1], [1, 1], [0, 2]], 2],
  ['BL1', [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], 2], ['BL2', [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]], 2], ['BL3', [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], 2], ['BL4', [[2, 0], [2, 1], [0, 2], [1, 2], [2, 2]], 2]
];
export const SHAPES = RAW.map(([id, cells, w]) => {
  const bw = Math.max(...cells.map(c => c[0])) + 1, bh = Math.max(...cells.map(c => c[1])) + 1;
  return { id, cells, w, bw, bh };
});
const byId = Object.fromEntries(SHAPES.map(s => [s.id, s]));
// döndürme: saat yönünde
export function rotate(shape) {
  const cells = shape.cells.map(([x, y]) => [shape.bh - 1 - y, x]);
  const key = c => c.slice().sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(p => p.join(':')).join('|');
  const k = key(cells);
  const hit = SHAPES.find(s => key(s.cells) === k);
  return hit || shape;
}

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

export function fits(g, shape, x, y) {
  for (const [cx, cy] of shape.cells) {
    const px = x + cx, py = y + cy;
    if (px < 0 || py < 0 || px >= N || py >= N) return false;
    if (g[py * N + px]) return false;
  }
  return true;
}
export function anyFit(g, shape) {
  for (let y = 0; y <= N - shape.bh; y++) for (let x = 0; x <= N - shape.bw; x++) if (fits(g, shape, x, y)) return true;
  return false;
}
// Yerleştirir, tamamlanan satır/sütunları döndürür (henüz silmez)
export function place(g, shape, x, y, color) {
  for (const [cx, cy] of shape.cells) g[(y + cy) * N + x + cx] = color;
  return fullLines(g);
}
export function fullLines(g) {
  const rows = [], cols = [];
  for (let y = 0; y < N; y++) { let f = true; for (let x = 0; x < N; x++) if (!g[y * N + x]) { f = false; break; } if (f) rows.push(y); }
  for (let x = 0; x < N; x++) { let f = true; for (let y = 0; y < N; y++) if (!g[y * N + x]) { f = false; break; } if (f) cols.push(x); }
  return { rows, cols };
}
export function clearLines(g, { rows, cols }) {
  const cleared = new Set();
  rows.forEach(y => { for (let x = 0; x < N; x++) cleared.add(y * N + x); });
  cols.forEach(x => { for (let y = 0; y < N; y++) cleared.add(y * N + x); });
  cleared.forEach(i => { g[i] = 0; });
  return [...cleared];
}

// Tepsi: ağırlıklı rastgele 3 parça; en az birinin sığmasını sağlar.
// Tahta boşaldıkça daha büyük, doldukça daha küçük parçalar.
export function deal(g, r, colors = 6) {
  const fill = g.filter(v => v).length / (N * N);
  const pick = () => {
    const pool = SHAPES.map(s => {
      let w = s.w; const n = s.cells.length;
      if (fill > 0.55 && n >= 5) w *= 0.35;
      if (fill < 0.25 && n <= 2) w *= 0.5;
      return w;
    });
    const tot = pool.reduce((a, b) => a + b, 0);
    let t = r() * tot;
    for (let i = 0; i < SHAPES.length; i++) { t -= pool[i]; if (t <= 0) return SHAPES[i]; }
    return SHAPES[0];
  };
  for (let tries = 0; tries < 30; tries++) {
    const tray = [pick(), pick(), pick()].map(s => ({ shape: s, color: 1 + ((r() * colors) | 0) }));
    if (tray.some(p => anyFit(g, p.shape)) || tries === 29) {
      if (!tray.some(p => anyFit(g, p.shape))) {
        // son çare: tek kare
        tray[0] = { shape: byId['1'], color: tray[0].color };
      }
      return tray;
    }
  }
}

export function score(cells, lines, streak) {
  let s = cells;
  if (lines > 0) s += 10 * lines * lines + (lines >= 2 ? 20 * (lines - 1) : 0) + streak * 10;
  return s;
}

// Macera seviyeleri: hedef puan ve başlangıçta dolu kasalar
export function adventure(n) {
  const r = rng(n * 7919 + 13);
  const g = new Array(N * N).fill(0);
  const pre = Math.min(26, 4 + Math.floor(n * 0.6));
  // simetrik, satır tamamlamayan desenler
  let placed = 0, guard = 0;
  while (placed < pre && guard++ < 500) {
    const x = (r() * N) | 0, y = (r() * N) | 0;
    const i = y * N + x, j = y * N + (N - 1 - x);
    if (g[i]) continue;
    const c = 1 + ((r() * 6) | 0);
    g[i] = c; if (r() < 0.6 && !g[j]) { g[j] = c; placed++; }
    placed++;
    const fl = fullLines(g);
    if (fl.rows.length || fl.cols.length) { g[i] = 0; g[j] = 0; placed -= 2; }
  }
  const target = Math.round((250 + n * 45 + (n % 5 === 0 ? 150 : 0)) / 10) * 10;
  return { n, g, target, hard: n % 5 === 0 };
}
