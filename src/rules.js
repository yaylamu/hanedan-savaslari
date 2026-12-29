// İhaleli Batak kuralları (4 kişi, tekli)
export const SUITS = ['S', 'H', 'D', 'C'];
export const card = (s, r) => ({ s, r, id: s + r }); // r: 2..14 (14 = as)
export function deck() { const d = []; for (const s of SUITS) for (let r = 2; r <= 14; r++) d.push(card(s, r)); return d; }
export function shuffle(a, rnd = Math.random) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
const ORDER = { S: 0, H: 1, C: 2, D: 3 };
export const sortHand = h => h.slice().sort((a, b) => ORDER[a.s] - ORDER[b.s] || b.r - a.r);
export const MIN_BID = 5;

export function newRound(dealer, rnd = Math.random) {
  const d = shuffle(deck(), rnd), hands = [[], [], [], []];
  for (let i = 0; i < 52; i++) hands[(dealer + 1 + i) % 4].push(d[i]);
  return { dealer, hands: hands.map(sortHand), phase: 'bid', bids: [null, null, null, null], passed: [false, false, false, false], bidTurn: (dealer + 1) % 4, bid: 0, bidder: -1, trump: null, trick: [], leader: -1, turn: -1, tricks: [0, 0, 0, 0], broken: false, played: [], lastTrick: null, voids: [{}, {}, {}, {}] };
}
// İhale: amount = sayı ya da 0 (pas)
export function placeBid(st, p, amount) {
  if (st.phase !== 'bid' || st.bidTurn !== p) throw new Error('sıra değil');
  if (amount) { if (amount <= st.bid || amount < MIN_BID || amount > 13) throw new Error('geçersiz ihale'); st.bid = amount; st.bidder = p; st.bids[p] = amount; }
  else { st.passed[p] = true; st.bids[p] = 0; }
  const active = [0, 1, 2, 3].filter(i => !st.passed[i]);
  if (st.bidder >= 0 && active.length === 1 && active[0] === st.bidder) { st.phase = 'trump'; return 'won'; }
  if (active.length === 0) { st.bidder = st.dealer; st.bid = 4; st.phase = 'trump'; return 'forced'; }
  let n = (p + 1) % 4; while (st.passed[n]) n = (n + 1) % 4; st.bidTurn = n;
  if (st.bidder === n && active.length === 1) { st.phase = 'trump'; return 'won'; }
  return 'next';
}
export function chooseTrump(st, s) { st.trump = s; st.phase = 'play'; st.leader = st.bidder; st.turn = st.bidder; }

export function legal(st, p) {
  const h = st.hands[p], T = st.trump;
  if (!st.trick.length) { const nt = h.filter(c => c.s !== T); return !st.broken && nt.length ? nt : h; }
  const led = st.trick[0].c.s, same = h.filter(c => c.s === led);
  const trumped = led !== T && st.trick.some(t => t.c.s === T);
  if (same.length) {
    if (trumped) return same;
    const high = Math.max(...st.trick.filter(t => t.c.s === led).map(t => t.c.r));
    const up = same.filter(c => c.r > high); return up.length ? up : same;
  }
  const tr = h.filter(c => c.s === T);
  if (tr.length) { const hiT = Math.max(0, ...st.trick.filter(t => t.c.s === T).map(t => t.c.r)); const up = tr.filter(c => c.r > hiT); return up.length ? up : tr; }
  return h;
}
export function winnerOf(trick, T) {
  const led = trick[0].c.s; let best = trick[0];
  for (const t of trick.slice(1)) { const b = best.c; if (t.c.s === b.s ? t.c.r > b.r : t.c.s === T) best = t; }
  return best.p;
}
// Kart oyna; { trickDone, winner, roundOver }
export function play(st, p, id) {
  if (st.phase !== 'play' || st.turn !== p) throw new Error('sıra değil');
  const L = legal(st, p), c = L.find(x => x.id === id); if (!c) throw new Error('kurala aykırı kart');
  st.hands[p] = st.hands[p].filter(x => x.id !== id);
  if (st.trick.length) { const led = st.trick[0].c.s; if (c.s !== led) { st.voids[p][led] = true; if (c.s !== st.trump) st.voids[p][st.trump] = true; } }
  st.trick.push({ p, c }); st.played.push(c); if (c.s === st.trump) st.broken = true;
  if (st.trick.length < 4) { st.turn = (p + 1) % 4; return { trickDone: false }; }
  const w = winnerOf(st.trick, st.trump); st.tricks[w]++; st.lastTrick = st.trick; st.trick = []; st.leader = w; st.turn = w;
  const roundOver = st.hands.every(h => !h.length); if (roundOver) st.phase = 'done';
  return { trickDone: true, winner: w, roundOver };
}
export function roundScore(st) {
  return [0, 1, 2, 3].map(p => p === st.bidder ? (st.tricks[p] >= st.bid ? st.tricks[p] : -st.bid) : st.tricks[p]);
}
