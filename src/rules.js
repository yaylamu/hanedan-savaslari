// Pişti kuralları: deste, dağıtım, alma, pişti ve puanlama
export const SUITS = ['S', 'H', 'D', 'C']; // maça, kupa, karo, sinek
export const J = 11;
export const card = (s, r) => ({ s, r, id: s + r });

export function deck() { const d = []; for (const s of SUITS) for (let r = 1; r <= 13; r++) d.push(card(s, r)); return d; }
export function shuffle(a, rnd = Math.random) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }

// Kartın puan değeri (el sonunda)
export function cardPts(c) { if (c.s === 'D' && c.r === 10) return 3; if (c.s === 'C' && c.r === 2) return 2; if (c.r === 1 || c.r === J) return 1; return 0; }
export const pilePts = cards => cards.reduce((a, c) => a + cardPts(c), 0);

// Yeni el: 0 = oyuncu (sen / 1. oyuncu), 1 = rakip
export function newRound(dealer, rnd = Math.random) {
  let d = shuffle(deck(), rnd);
  // Masanın üstündeki açık kart vale olmasın (yaygın kural: vale desteye geri konur)
  let table = d.splice(0, 4);
  while (table[3].r === J) { d.splice((rnd() * d.length) | 0, 0, table[3]); table[3] = d.shift(); }
  const st = { deck: d, table, hidden: 3, hands: [[], []], won: [[], []], pisti: [[], []], lastTaker: -1, turn: 1 - dealer, dealer, log: [] };
  deal(st);
  return st;
}
export function deal(st) { for (let k = 0; k < 4; k++) for (const p of [1 - st.dealer, st.dealer]) st.hands[p].push(st.deck.shift()); }

export const top = st => st.table[st.table.length - 1] || null;
export function captures(st, c) { const t = top(st); return !!t && (c.r === t.r || c.r === J); }

// Kart oyna; sonucu döndürür: { took, pisti (0/10/20), cards }
export function play(st, p, cardId) {
  const h = st.hands[p], i = h.findIndex(c => c.id === cardId); if (i < 0) throw new Error('kart elde yok');
  const c = h.splice(i, 1)[0], t = top(st);
  let res = { card: c, took: false, pisti: 0, cards: [] };
  if (t && (c.r === t.r || c.r === J)) {
    const isP = st.table.length === 1 && c.r === t.r;
    res = { card: c, took: true, pisti: isP ? (c.r === J ? 20 : 10) : 0, cards: [...st.table, c] };
    st.won[p].push(...st.table, c); st.table = []; st.hidden = 0; st.lastTaker = p;
    if (isP) st.pisti[p].push(res.pisti);
  } else st.table.push(c);
  st.log.push({ p, c, took: res.took, pisti: res.pisti });
  st.turn = 1 - p;
  // eller boşaldıysa yeniden dağıt ya da eli bitir
  if (!st.hands[0].length && !st.hands[1].length) {
    if (st.deck.length) deal(st);
    else { res.roundOver = true; if (st.table.length && st.lastTaker >= 0) { res.leftover = { p: st.lastTaker, cards: st.table.slice() }; st.won[st.lastTaker].push(...st.table); st.table = []; } }
  }
  return res;
}

// El sonu puanı
export function score(st) {
  const s = [0, 1].map(p => ({ cards: st.won[p].length, pts: pilePts(st.won[p]), pisti: st.pisti[p].reduce((a, b) => a + b, 0), npisti: st.pisti[p].length, most: 0 }));
  if (s[0].cards > s[1].cards) s[0].most = 3; else if (s[1].cards > s[0].cards) s[1].most = 3;
  for (const x of s) x.total = x.pts + x.pisti + x.most;
  return s;
}
