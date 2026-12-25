// Renk Sırala — su sıralama mantığı
export const CAP = 4;
export const COLORS = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa', '#fb8c00', '#00bcd4', '#ec407a', '#6d4c41', '#7cb342', '#3949ab', '#9e9e9e'];

export const top = t => t.length ? t[t.length - 1] : -1;
export function topRun(t) { if (!t.length) return 0; const c = top(t); let n = 0; for (let i = t.length - 1; i >= 0 && t[i] === c; i--) n++; return n; }
export function canPour(T, a, b) {
  if (a === b) return false;
  const A = T[a], Bt = T[b];
  if (!A.length || Bt.length >= CAP) return false;
  if (Bt.length && top(Bt) !== top(A)) return false;
  // tek renkle dolu tüpü boşa dökmek anlamsız
  if (!Bt.length && topRun(A) === A.length && A.length === CAP) return false;
  return true;
}
export function pour(T, a, b) {
  const n = Math.min(topRun(T[a]), CAP - T[b].length);
  for (let i = 0; i < n; i++) T[b].push(T[a].pop());
  return n;
}
export const solvedTube = t => !t.length || (t.length === CAP && t.every(c => c === t[0]));
export const isWon = T => T.every(solvedTube);
const key = T => T.map(t => t.join(',')).sort().join('|');

// DFS çözücü: çözüm hamle listesi ya da null
export function solve(T0, limit = 60000) {
  const seen = new Set(); let nodes = 0;
  const T = T0.map(t => t.slice()); const path = [];
  function rec() {
    if (isWon(T)) return true;
    if (++nodes > limit) return false;
    const k = key(T); if (seen.has(k)) return false; seen.add(k);
    const moves = [];
    for (let a = 0; a < T.length; a++) for (let b = 0; b < T.length; b++) if (canPour(T, a, b)) {
      // tamamlanmaya yaklaşan hamleler önce
      let s = 0; if (T[b].length) s += 3; if (topRun(T[a]) === T[a].length) s += 1;
      moves.push([s, a, b]);
    }
    moves.sort((x, y) => y[0] - x[0]);
    for (const [, a, b] of moves) {
      const n = pour(T, a, b); path.push([a, b]);
      if (rec()) return true;
      path.pop(); for (let i = 0; i < n; i++) T[a].push(T[b].pop());
    }
    return false;
  }
  return rec() ? path : null;
}

export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export function levelSpec(n) {
  const colors = Math.min(12, 3 + Math.floor((n - 1) / 5));
  return { colors, empty: n < 3 ? 2 : 2, hidden: n >= 30 && n % 4 === 0 };
}
