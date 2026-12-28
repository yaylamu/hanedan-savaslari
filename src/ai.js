// Mangala bilgisayar rakibi: alfa-beta + adım adım derinleştirme
import { legal, move, pitsOf, STORE } from './rules.js';

const ABORT = {};
function evaluate(s, me) {
  const b = s.b, op = 1 - me;
  const d = b[STORE[me]] - b[STORE[op]];
  if (s.over) return d > 0 ? 1000 + d : d < 0 ? -1000 + d : 0;
  const side = p => pitsOf(p).reduce((a, j) => a + b[j], 0);
  return d + (side(me) - side(op)) * 0.12;
}
function search(s, depth, alpha, beta, me, ctx) {
  if (++ctx.n > ctx.max) throw ABORT;
  if (s.over || depth <= 0) return evaluate(s, me);
  const moves = legal(s);
  if (!moves.length) return evaluate(s, me);
  const kids = moves.map(m => move(s, m));
  kids.sort((x, y) => (y.ev.extra * 2 + !!y.ev.capture) - (x.ev.extra * 2 + !!x.ev.capture));
  const maxing = s.turn === me;
  let v = maxing ? -1e9 : 1e9;
  for (const k of kids) {
    const r = search(k.s, depth - 1, alpha, beta, me, ctx);
    if (maxing) { if (r > v) v = r; if (v > alpha) alpha = v; } else { if (r < v) v = r; if (v < beta) beta = v; }
    if (alpha >= beta) break;
  }
  return v;
}
export function chooseMove(s, level) {
  const me = s.turn, moves = legal(s);
  if (moves.length === 1) return moves[0];
  const L = { kolay: { d: 2, max: 3000, noise: 5 }, orta: { d: 5, max: 40000, noise: 0.8 }, zor: { d: 30, max: 400000, noise: 0 } }[level] || { d: 5, max: 40000, noise: 1 };
  const ctx = { n: 0, max: L.max };
  let scores = null;
  for (let d = 1; d <= L.d; d++) {
    try {
      const sc = moves.map(m => { const k = move(s, m); return { m, v: search(k.s, d - 1, -1e9, 1e9, me, ctx) }; });
      scores = sc;
      if (sc.every(x => Math.abs(x.v) >= 1000)) break;
    } catch (e) { if (e !== ABORT) throw e; break; }
  }
  let best = scores[0].m, bv = -1e9;
  for (const { m, v } of scores) { const vv = v + (Math.random() - 0.5) * L.noise; if (vv > bv) { bv = vv; best = m; } }
  return best;
}
