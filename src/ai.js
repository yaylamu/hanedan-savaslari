// Tavla yapay zekâsı — konum değerlendirme ve hamle seçimi (Kolay / Orta / Zor)
import { W, B, sequences, pips, allHome } from './rules.js';

const own = (v, side) => side === W ? v > 0 : v < 0;
const cnt = (v, side) => side === W ? Math.max(0, v) : Math.max(0, -v);
// side açısından i noktasının "ilerleme" sırası: 0 = toplamaya en yakın
const rank = (i, side) => side === W ? i : 23 - i;

// Bir açık pulun (blot) vurulma olasılığı: rakibin onu vurabileceği zar kombinasyonları / 36
function shotProb(s, side, i) {
  const opp = -side, hits = new Set();
  const sources = [];
  for (let j = 0; j < 24; j++) if (own(s.pts[j], opp)) sources.push(j);
  const oppBar = s.bar[opp === W ? 'w' : 'b'];
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
    const dists = a === b ? [a, 2 * a, 3 * a, 4 * a] : [a, b, a + b];
    let hit = false;
    const check = from => { for (const d of dists) { const to = opp === W ? from - d : from + d; if (to === i) return true; } return false; };
    if (oppBar) { const entry = opp === W ? 24 : -1; if (check(entry)) hit = true; }
    else for (const f of sources) if (check(f)) { hit = true; break; }
    if (hit) hits.add(a * 10 + b);
  }
  return hits.size / 36;
}

export function evaluate(s, side) {
  const opp = -side, k = side === W ? 'w' : 'b', ok = opp === W ? 'w' : 'b';
  const racing = isRace(s);
  let v = 0;
  v += (pips(s, opp) - pips(s, side)) * (racing ? 1.6 : 0.9);
  v += s.off[k] * (racing ? 9 : 5) - s.off[ok] * 4;
  v += s.bar[ok] * 18 - s.bar[k] * 20;
  if (racing) return v;
  // yapılmış kapılar, ev tahtası, prim (art arda kapı)
  let prime = 0, best = 0;
  for (let i = 0; i < 24; i++) {
    const c = cnt(s.pts[i], side), r = rank(i, side);
    if (c >= 2) { v += r <= 5 ? 7 : r <= 11 ? 4 : 2; if (r <= 5 && s.bar[ok]) v += 4; prime++; best = Math.max(best, prime); }
    else prime = 0;
    if (c > 4) v -= (c - 4) * 1.5; // yığılma
  }
  v += best >= 3 ? best * best * 1.2 : 0;
  // açık pullar: vurulma riski × kaybedilecek ilerleme
  const oppHomeBoard = countHomePoints(s, opp);
  for (let i = 0; i < 24; i++) if (cnt(s.pts[i], side) === 1) {
    const p = shotProb(s, side, i), loss = 25 - rank(i, side) + 1;
    v -= p * (6 + loss * 0.55) * (1 + oppHomeBoard * 0.18);
  }
  // rakibin açık pulları (bizim fırsatımız)
  for (let i = 0; i < 24; i++) if (cnt(s.pts[i], opp) === 1) v += 1.2;
  return v;
}
function countHomePoints(s, side) { let n = 0; for (let i = 0; i < 24; i++) if (cnt(s.pts[i], side) >= 2 && rank(i, side) <= 5) n++; return n; }
function isRace(s) {
  if (s.bar.w || s.bar.b) return false;
  let minW = 99, maxB = -1;
  for (let i = 0; i < 24; i++) { if (s.pts[i] > 0) minW = Math.min(minW, i); if (s.pts[i] < 0) maxB = Math.max(maxB, i); }
  // beyaz 23→0, siyah 0→23 gider: tüm beyazlar tüm siyahların "altında" ise temas yok
  let maxW = -1, minB = 99;
  for (let i = 0; i < 24; i++) { if (s.pts[i] > 0) maxW = Math.max(maxW, i); if (s.pts[i] < 0) minB = Math.min(minB, i); }
  return maxW < minB;
}

export function chooseMove(s, side, dice, level = 'orta') {
  const seqs = sequences(s, side, dice);
  if (!seqs.length || !seqs[0].moves.length) return [];
  const scored = seqs.map(q => ({ q, v: evaluate(q.end, side) })).sort((a, b) => b.v - a.v);
  if (level === 'kolay') {
    // ilk yarıdan rastgele, bazen düpedüz rastgele
    const pool = Math.random() < 0.3 ? scored : scored.slice(0, Math.max(1, Math.ceil(scored.length / 2)));
    return pool[(Math.random() * pool.length) | 0].q.moves;
  }
  if (level === 'zor' && scored.length > 1) {
    // en iyi 5 aday için rakibin ortalama en iyi cevabını hesaba kat (1 adım derinlik)
    const top = scored.slice(0, 5), opp = -side;
    for (const c of top) {
      let sum = 0, n = 0;
      for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) {
        const w = a === b ? 1 : 2;
        const rs = sequences(c.q.end, opp, [a, b]);
        let bestOpp = -1e9;
        for (const r of rs.slice(0, 60)) bestOpp = Math.max(bestOpp, evaluate(r.end, opp));
        if (bestOpp === -1e9) bestOpp = evaluate(c.q.end, opp);
        sum += bestOpp * w; n += w;
      }
      c.v2 = c.v * 0.35 - (sum / n) * 0.65;
    }
    top.sort((a, b) => b.v2 - a.v2);
    return top[0].q.moves;
  }
  return scored[0].q.moves;
}
export { allHome };
