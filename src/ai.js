// Batak bilgisayar oyuncuları: ihale tahmini ve kart seçimi
import { SUITS, legal, winnerOf, MIN_BID, deck, play as playCard, roundScore } from './rules.js';

export function estimate(hand, T) {
  let e = 0;
  for (const s of SUITS) {
    const cs = hand.filter(c => c.s === s), n = cs.length, has = r => cs.some(c => c.r === r);
    if (s === T) {
      e += cs.filter(c => c.r >= 13).length * 0.95 + (has(12) ? 0.7 : 0) + (has(11) ? 0.4 : 0);
      e += Math.max(0, n - 3) * 0.85;
    } else {
      if (has(14)) e += n <= 5 ? 0.95 : 0.6;
      if (has(13)) e += n >= 2 && n <= 5 ? 0.7 : 0.2;
      if (has(12)) e += n >= 3 && n <= 5 ? 0.3 : 0.05;
      const tn = hand.filter(c => c.s === T).length;
      if (T && tn >= 3) { if (n === 0) e += 0.9; else if (n === 1) e += 0.45; }
    }
  }
  return e;
}
export function bestTrump(hand) { let best = SUITS[0], bv = -1; for (const s of SUITS) { const v = estimate(hand, s) + hand.filter(c => c.s === s).length * 0.01; if (v > bv) { bv = v; best = s; } } return { s: best, e: bv }; }

export function decideBid(st, p, level) {
  const { e } = bestTrump(st.hands[p]);
  const noise = level === 'kolay' ? (Math.random() - 0.3) * 2.2 : level === 'orta' ? (Math.random() - 0.5) * 0.8 : 0;
  const can = Math.floor(e + noise - (level === 'zor' ? 0.15 : 0));
  const next = Math.max(MIN_BID, st.bid + 1);
  return can >= next && next <= 13 ? next : 0;
}

const beats = (c, w, T) => (c.s === w.s ? c.r > w.r : c.s === T);
function isBoss(c, st, p, memory) {
  // bu renkte daha yüksek kart oyunda kaldı mı?
  for (let r = c.r + 1; r <= 14; r++) {
    const id = c.s + r;
    if (st.hands[p].some(x => x.id === id)) continue;
    if (memory && st.played.some(x => x.id === id)) continue;
    return false;
  }
  return true;
}
export function chooseCard(st, p, level) {
  const L = legal(st, p), T = st.trump;
  if (L.length === 1) return L[0].id;
  if (level === 'zor') return monteCarlo(st, p, L);
  if (level === 'kolay' && Math.random() < 0.45) return L[(Math.random() * L.length) | 0].id;
  const mem = level === 'zor' ? true : level === 'orta';
  const low = arr => arr.reduce((a, b) => (b.r < a.r ? b : a));
  const high = arr => arr.reduce((a, b) => (b.r > a.r ? b : a));
  if (!st.trick.length) {
    const bossNT = L.filter(c => c.s !== T && isBoss(c, st, p, mem));
    if (bossNT.length) return high(bossNT).id;
    const tr = L.filter(c => c.s === T);
    if (tr.length && st.broken) { const bt = tr.filter(c => isBoss(c, st, p, mem)); if (bt.length && tr.length >= 2) return high(bt).id; }
    // en kısa koz olmayan renkten küçük kart
    const nt = L.filter(c => c.s !== T);
    const pool = nt.length ? nt : L;
    const len = s => st.hands[p].filter(c => c.s === s).length;
    const sh = pool.slice().sort((a, b) => len(a.s) - len(b.s) || a.r - b.r);
    return sh[0].id;
  }
  // takip: masadaki kazanan
  const w = st.trick.find(t => t.p === winnerOf(st.trick, T)).c;
  const wins = L.filter(c => beats(c, w, T));
  const last = st.trick.length === 3;
  if (wins.length) {
    if (last) return low(wins).id;
    const safe = wins.filter(c => isBoss(c, st, p, mem) || c.s === T && st.trick[0].c.s !== T);
    if (safe.length) return low(safe).id;
    return level === 'zor' ? low(L).id : high(wins).id;
  }
  // kazanamıyorsa: en kısa renkten en küçük (koz olmayan)
  const nt = L.filter(c => c.s !== T), pool = nt.length ? nt : L;
  const len = s => st.hands[p].filter(c => c.s === s).length;
  return pool.slice().sort((a, b) => a.r - b.r || len(a.s) - len(b.s))[0].id;
}

// Zor seviye: bilinmeyen kartları kurallara uygun dağıtıp her kartı sonuna kadar oynayarak dener
function cloneSt(st) { return { ...st, hands: st.hands.map(h => h.slice()), trick: st.trick.slice(), tricks: st.tricks.slice(), played: st.played.slice(), voids: st.voids.map(v => ({ ...v })) }; }
function sample(st, p) {
  const known = new Set([...st.hands[p], ...st.played].map(c => c.id));
  const unk = deck().filter(c => !known.has(c.id));
  for (let tries = 0; tries < 30; tries++) {
    const pool = unk.slice().sort(() => Math.random() - 0.5), hands = st.hands.map(h => h.slice()); let ok = true;
    const others = [0, 1, 2, 3].filter(q => q !== p).sort((a, b) => Object.keys(st.voids[b]).length - Object.keys(st.voids[a]).length);
    for (const q of others) hands[q] = [];
    for (const q of others) {
      const need = st.hands[q].length;
      for (let k = 0; k < need; k++) { const i = pool.findIndex(c => !st.voids[q][c.s]); if (i < 0) { ok = false; break; } hands[q].push(pool.splice(i, 1)[0]); }
      if (!ok) break;
    }
    if (ok) return hands;
  }
  const pool = unk.slice().sort(() => Math.random() - 0.5), hands = st.hands.map(h => h.slice());
  for (const q of [0, 1, 2, 3]) if (q !== p) hands[q] = pool.splice(0, st.hands[q].length);
  return hands;
}
function monteCarlo(st, p, L) {
  const N = Math.max(12, Math.min(40, Math.floor(700 / L.length)));
  const score = new Map(L.map(c => [c.id, 0]));
  for (let i = 0; i < N; i++) {
    const hands = sample(st, p);
    for (const c of L) {
      const s2 = cloneSt(st); s2.hands = hands.map(h => h.slice());
      playCard(s2, p, c.id);
      while (s2.phase === 'play') { const q = s2.turn; playCard(s2, q, chooseCard(s2, q, 'orta')); }
      const sc = roundScore(s2), others = (sc.reduce((a, b) => a + b, 0) - sc[p]) / 3;
      score.set(c.id, score.get(c.id) + sc[p] - others * 0.5);
    }
  }
  let best = L[0].id, bv = -1e9; for (const [id, v] of score) if (v > bv) { bv = v; best = id; }
  return best;
}
