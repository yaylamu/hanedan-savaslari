// Türk Daması bilgisayar rakibi: alfa-beta + adım adım derinleştirme
import { legalMoves, apply, status, W } from './rules.js';
const ABORT = {};
function evaluate(s, me) {
  let sc = 0; const b = s.b;
  for (let i = 0; i < 64; i++) {
    const v = b[i]; if (!v) continue; const r = i >> 3, c = i & 7;
    let x;
    if (v === 1) x = 1 + (6 - r) * 0.06 + (c > 1 && c < 6 ? 0.03 : 0);
    else if (v === -1) x = -(1 + (r - 1) * 0.06 + (c > 1 && c < 6 ? 0.03 : 0));
    else x = v > 0 ? 3.6 : -3.6;
    sc += x;
  }
  return me === W ? sc : -sc;
}
function search(s, depth, alpha, beta, me, ctx) {
  if (++ctx.n > ctx.max) throw ABORT;
  const moves = legalMoves(s), st = status(s, moves);
  if (st) return st.draw ? 0 : (st.winner === me ? 1000 + depth : -1000 - depth);
  if (depth <= 0) { if (moves[0].caps.length && ctx.q < 6) { ctx.q++; try { return search(s, 1, alpha, beta, me, ctx); } finally { ctx.q--; } } return evaluate(s, me); }
  const maxing = s.turn === me; let v = maxing ? -1e9 : 1e9;
  for (const m of moves) {
    const r = search(apply(s, m).s, depth - 1, alpha, beta, me, ctx);
    if (maxing) { if (r > v) v = r; if (v > alpha) alpha = v; } else { if (r < v) v = r; if (v < beta) beta = v; }
    if (alpha >= beta) break;
  }
  return v;
}
export function chooseMove(s, level) {
  const me = s.turn, moves = legalMoves(s);
  if (moves.length === 1) return moves[0];
  const L = { kolay: { d: 2, max: 4000, noise: 1.2 }, orta: { d: 4, max: 60000, noise: 0.15 }, zor: { d: 20, max: 90000, noise: 0 } }[level] || { d: 4, max: 60000, noise: 0.15 };
  const ctx = { n: 0, max: L.max, q: 0 }; let scores = null;
  for (let d = 1; d <= L.d; d++) {
    try { scores = moves.map(m => ({ m, v: search(apply(s, m).s, d - 1, -1e9, 1e9, me, ctx) })); if (scores.every(x => Math.abs(x.v) >= 1000)) break; }
    catch (e) { if (e !== ABORT) throw e; break; }
  }
  let best = scores[0].m, bv = -1e9;
  for (const { m, v } of scores) { const vv = v + (Math.random() - 0.5) * L.noise; if (vv > bv) { bv = vv; best = m; } }
  return best;
}
