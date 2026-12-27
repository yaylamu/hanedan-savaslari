// Pişti bilgisayar rakibi: kolay / orta / zor
import { J, top, cardPts, pilePts } from './rules.js';

// Bilgisayarın görebildiği kartlar: oynanan tüm kartlar + masanın açık kartı + kendi eli
function seenCounts(st, p, memory) {
  const cnt = new Array(14).fill(0);
  const log = memory === 'full' ? st.log : st.log.slice(-6);
  for (const e of log) cnt[e.c.r]++;
  // masanın açık kartları (ilk dağıtımın kapalı 3 kartı hariç)
  if (st.hidden === 3 && st.table.length >= 4) cnt[st.table[3].r]++; // açılıştaki açık kart
  for (const c of st.hands[p]) cnt[c.r]++;
  return cnt;
}

// Rakibin elinde belli bir değerde kart olma olasılığı (kabaca)
function oppHas(st, p, r, cnt) {
  const unseen = Math.max(0, 4 - cnt[r]);
  const pool = Math.max(1, st.deck.length + st.hands[1 - p].length);
  const k = st.hands[1 - p].length;
  if (!unseen || !k) return 0;
  // en az bir tane gelme olasılığı (hipergeometrik yaklaşık)
  let q = 1; for (let i = 0; i < k; i++) q *= Math.max(0, (pool - unseen - i) / (pool - i));
  return 1 - q;
}

export function chooseCard(st, p, level) {
  const hand = st.hands[p], t = top(st), rnd = Math.random;
  if (hand.length === 1) return hand[0].id;
  const pileVal = pilePts(st.table), pileN = st.table.length;

  if (level === 'kolay') {
    const caps = hand.filter(c => t && (c.r === t.r || c.r === J));
    if (caps.length && rnd() < 0.65) return caps[(rnd() * caps.length) | 0].id;
    const nonJ = hand.filter(c => c.r !== J);
    const pool = nonJ.length ? nonJ : hand;
    return pool[(rnd() * pool.length) | 0].id;
  }

  const cnt = seenCounts(st, p, level === 'zor' ? 'full' : 'part');
  let best = null, bestV = -1e9;
  for (const c of hand) {
    let v = 0;
    const takes = t && (c.r === t.r || c.r === J);
    if (takes) {
      const pisti = pileN === 1 && c.r === t.r;
      const gain = pileVal + cardPts(c) + pileN * 0.35 + (pisti ? (c.r === J ? 20 : 10) : 0);
      v = gain + 2;
      if (c.r === J && !pisti) v -= (pileN <= 1 ? 6 : pileN <= 2 ? 3 : 0) + 1.5; // valeyi boşa harcama
    } else {
      // atılan kart: rakibe ne kadar fırsat verir?
      const newVal = pileVal + cardPts(c), newN = pileN + 1;
      const pr = oppHas(st, p, c.r, cnt), pj = oppHas(st, p, J, cnt);
      const risk = pr * (newVal + newN * 0.35 + (pileN === 0 ? 10 : 0)) + pj * 0.6 * (newVal + newN * 0.35);
      v = -risk - cardPts(c) * 1.2;
      if (c.r === J) v -= 8; // valeyi atmak kötü
    }
    if (level === 'orta') v += (rnd() - 0.5) * 2.5;
    if (v > bestV) { bestV = v; best = c; }
  }
  return best.id;
}
