// Tavla kuralları — tahta temsili, yasal hamle üretimi, zar kuralları, toplama ve oyun sonu
// Konumlar: pts[0..23], pozitif = beyaz (oyuncu, 23 → 0 yönünde ilerler, evi 0..5), negatif = siyah (0 → 23, evi 18..23)
// bar.w / bar.b: kırılan pullar, off.w / off.b: toplanan pullar

export const W = 1, B = -1;

export function initial() {
  const pts = new Array(24).fill(0);
  pts[23] = 2; pts[12] = 5; pts[7] = 3; pts[5] = 5;      // beyaz
  pts[0] = -2; pts[11] = -5; pts[16] = -3; pts[18] = -5; // siyah
  return { pts, bar: { w: 0, b: 0 }, off: { w: 0, b: 0 } };
}
export const clone = s => ({ pts: s.pts.slice(), bar: { ...s.bar }, off: { ...s.off } });
const own = (v, side) => side === W ? v > 0 : v < 0;
const cnt = (v, side) => side === W ? Math.max(0, v) : Math.max(0, -v);
const key = side => side === W ? 'w' : 'b';

export function allHome(s, side) {
  if (s.bar[key(side)]) return false;
  for (let i = 0; i < 24; i++) {
    if (!own(s.pts[i], side)) continue;
    if (side === W && i > 5) return false;
    if (side === B && i < 18) return false;
  }
  return true;
}

// Tek zarla tek pul hareketleri: {from, to, die, hit}; from = 'bar' ya da 0..23, to = 'off' ya da 0..23
export function singleMoves(s, side, die) {
  const out = [], k = key(side), dir = side === W ? -1 : 1;
  const canLand = i => { const v = s.pts[i]; return own(v, side) || v === 0 || cnt(v, -side) === 1; };
  if (s.bar[k] > 0) {
    const to = side === W ? 24 - die : die - 1;
    if (canLand(to)) out.push({ from: 'bar', to, die, hit: cnt(s.pts[to], -side) === 1 });
    return out;
  }
  const home = allHome(s, side);
  for (let i = 0; i < 24; i++) {
    if (!own(s.pts[i], side)) continue;
    const to = i + dir * die;
    if (to >= 0 && to <= 23) { if (canLand(to)) out.push({ from: i, to, die, hit: cnt(s.pts[to], -side) === 1 }); continue; }
    if (!home) continue;
    // toplama: tam zar ya da daha geride pul yoksa büyük zar
    const dist = side === W ? i + 1 : 24 - i;
    if (dist === die) { out.push({ from: i, to: 'off', die, hit: false }); continue; }
    if (die > dist) {
      let farther = false;
      if (side === W) { for (let j = i + 1; j <= 5; j++) if (own(s.pts[j], W)) { farther = true; break; } }
      else { for (let j = i - 1; j >= 18; j--) if (own(s.pts[j], B)) { farther = true; break; } }
      if (!farther) out.push({ from: i, to: 'off', die, hit: false });
    }
  }
  return out;
}

export function apply(s, side, m) {
  const n = clone(s), k = key(side), ok = key(-side);
  if (m.from === 'bar') n.bar[k]--; else n.pts[m.from] -= side;
  if (m.to === 'off') { n.off[k]++; return n; }
  if (cnt(n.pts[m.to], -side) === 1) { n.pts[m.to] = 0; n.bar[ok]++; }
  n.pts[m.to] += side;
  return n;
}

// Zar sırasının tüm tam dizileri; en çok zar kullanan diziler yasaldır, tek zar kullanılabiliyorsa büyüğü zorunludur
export function sequences(s, side, dice) {
  const ds = dice[0] === dice[1] ? [dice[0], dice[0], dice[0], dice[0]] : [dice[0], dice[1]];
  const res = []; const seen = new Set();
  const rec = (st, rem, path) => {
    let moved = false;
    const tried = new Set();
    for (let i = 0; i < rem.length; i++) {
      const d = rem[i]; if (tried.has(d)) continue; tried.add(d);
      for (const m of singleMoves(st, side, d)) {
        moved = true;
        rec(apply(st, side, m), rem.slice(0, i).concat(rem.slice(i + 1)), path.concat([m]));
      }
    }
    if (!moved) {
      const sig = path.map(m => `${m.from}>${m.to}`).sort().join('|') + '#' + path.length;
      if (!seen.has(sig) || path.length === 0) { seen.add(sig); res.push({ moves: path, end: st }); }
    }
  };
  rec(s, ds, []);
  const maxLen = Math.max(0, ...res.map(r => r.moves.length));
  let legal = res.filter(r => r.moves.length === maxLen);
  if (maxLen === 1 && dice[0] !== dice[1]) {
    const hi = Math.max(dice[0], dice[1]);
    if (legal.some(r => r.moves[0].die === hi)) legal = legal.filter(r => r.moves[0].die === hi);
  }
  return legal;
}

// Kullanıcı arayüzü için: o anki durumda (kalan zarlarla) yapılabilecek ilk adımlar
export function firstSteps(s, side, remaining, legalSeqs) {
  // legalSeqs tur başında hesaplanır; oynanmış adımlar sonrası kalan diziler filtrelenir
  const steps = new Map();
  for (const seq of legalSeqs) { const m = seq.moves[0]; if (!m) continue; const k = `${m.from}>${m.to}>${m.die}`; if (!steps.has(k)) steps.set(k, m); }
  return [...steps.values()];
}

export function pips(s, side) {
  let p = 0;
  for (let i = 0; i < 24; i++) { const c = cnt(s.pts[i], side); if (c) p += c * (side === W ? i + 1 : 24 - i); }
  return p + s.bar[key(side)] * 25;
}

export function winner(s) {
  if (s.off.w === 15) return { side: W, mars: s.off.b === 0 };
  if (s.off.b === 15) return { side: B, mars: s.off.w === 0 };
  return null;
}
