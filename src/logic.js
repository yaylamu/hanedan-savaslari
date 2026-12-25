// Dolmuş Doldur — oyun kuralları (tarayıcı ve Node ortak)
// Hücre: -1 boş, -2 engel (bank), 0..5 yolcu rengi. Gizli yolcular ayrı dizide.
export const COLORS = 6;
export const SEATS = 3;

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// Hücreden üst kenara (satır 0'ın üstü) boş hücrelerden yol var mı?
export function reachable(st, idx) {
  const { w, h, g } = st;
  if (idx < w) return true;
  const seen = new Uint8Array(w * h);
  const q = [idx]; seen[idx] = 1;
  while (q.length) {
    const c = q.pop(); const x = c % w, y = (c / w) | 0;
    const nb = [];
    if (y > 0) nb.push(c - w); else return true;
    if (x > 0) nb.push(c - 1);
    if (x < w - 1) nb.push(c + 1);
    if (y < h - 1) nb.push(c + w);
    for (const n of nb) {
      if (seen[n]) continue;
      if (g[n] !== -1) continue;
      if (n < w) return true;
      seen[n] = 1; q.push(n);
    }
  }
  return false;
}

// Yol (yürüme animasyonu için): idx'ten üst kenara en kısa yol
export function pathUp(st, idx) {
  const { w, h, g } = st;
  const prev = new Int32Array(w * h).fill(-2);
  const q = [idx]; prev[idx] = -1; let head = 0;
  while (head < q.length) {
    const c = q[head++]; const x = c % w, y = (c / w) | 0;
    if (y === 0) { const p = []; let k = c; while (k !== -1) { p.push(k); k = prev[k]; } return p.reverse(); }
    for (const n of [c - w, c - 1, c + 1, c + w]) {
      if (n < 0 || n >= w * h) continue;
      const nx = n % w; if (Math.abs(nx - x) > 1) continue;
      if (prev[n] !== -2 || g[n] !== -1) continue;
      prev[n] = c; q.push(n);
    }
  }
  return [idx];
}

export function newState(level) {
  return {
    w: level.w, h: level.h,
    g: level.g.slice(),
    hid: (level.hid || []).slice(),            // 1 = gizli
    buses: level.buses.slice(), bi: 0, seats: 0,
    slots: new Array(level.slots).fill(-1),
    left: level.g.filter(v => v >= 0).length,
    done: false, lost: false
  };
}

export function clone(st) {
  return { ...st, g: st.g.slice(), hid: st.hid.slice(), buses: st.buses, slots: st.slots.slice() };
}

export const curColor = st => (st.bi < st.buses.length ? st.buses[st.bi] : -1);

// Gizli yolcular: yanındaki hücre boşalınca ya da yolu açılınca görünür olur
function reveal(st) {
  const { w, h, g, hid } = st;
  for (let i = 0; i < w * h; i++) {
    if (!hid[i] || g[i] < 0) continue;
    const x = i % w, y = (i / w) | 0;
    const open = y === 0 || g[i - w] === -1 || (x > 0 && g[i - 1] === -1) || (x < w - 1 && g[i + 1] === -1) || (y < h - 1 && g[i + w] === -1);
    if (open) hid[i] = 0;
  }
}

// Dolmuş doluysa kalkar, sıradaki gelir, bekleyenlerden binenler biner.
// events: animasyon için olay listesi
function settle(st, ev) {
  for (;;) {
    if (st.seats >= SEATS) {
      ev && ev.push({ t: 'depart', bus: st.bi });
      st.bi++; st.seats = 0;
      if (st.bi >= st.buses.length) break;
      ev && ev.push({ t: 'arrive', bus: st.bi });
    }
    const c = curColor(st); if (c < 0) break;
    const k = st.slots.indexOf(c);
    if (k < 0) break;
    st.slots[k] = -1; st.seats++;
    ev && ev.push({ t: 'slot2bus', slot: k, color: c });
  }
  if (st.left === 0 && st.slots.every(s => s < 0)) st.done = true;
  else if (st.slots.every(s => s >= 0)) {
    // Bekleme dolu: sadece mevcut renkte, ulaşılabilir yolcu varsa devam
    const c = curColor(st);
    let can = false;
    for (let i = 0; i < st.g.length && !can; i++) if (st.g[i] === c && !st.hid[i] && reachable(st, i)) can = true;
    if (!can) st.lost = true;
  }
}

// Bir yolcuya dokun. Başarılıysa true.
export function tap(st, idx, ev) {
  if (st.done || st.lost) return false;
  const c = st.g[idx];
  if (c < 0 || st.hid[idx]) return false;
  if (!reachable(st, idx)) return false;
  st.g[idx] = -1; st.left--;
  if (c === curColor(st) && st.seats < SEATS) {
    st.seats++;
    ev && ev.push({ t: 'cell2bus', idx, color: c });
  } else {
    const k = st.slots.indexOf(-1);
    if (k < 0) { st.g[idx] = c; st.left++; return false; }
    st.slots[k] = c;
    ev && ev.push({ t: 'cell2slot', idx, slot: k, color: c });
  }
  reveal(st);
  settle(st, ev);
  return true;
}

export function initial(st) { reveal(st); }

export function moves(st) {
  const out = [];
  for (let i = 0; i < st.g.length; i++) if (st.g[i] >= 0 && !st.hid[i] && reachable(st, i)) out.push(i);
  return out;
}

// Çözücü (seviye üretimi ve ipucu için). Bulursa hamle dizisi döner.
export function solve(st0, limit = 60000) {
  let nodes = 0;
  const seen = new Set();
  const key = st => st.g.join(',') + '|' + st.hid.join('') + '|' + st.bi + ':' + st.seats + '|' + st.slots.slice().sort().join(',');
  const path = [];
  function rec(st) {
    if (st.done) return true;
    if (st.lost || ++nodes > limit) return false;
    const k = key(st); if (seen.has(k)) return false; seen.add(k);
    const c = curColor(st);
    const ms = moves(st);
    // sıralama: önce dolmuş rengi, sonra bekleme alanında eşi olanlar
    ms.sort((a, b) => score(st, b, c) - score(st, a, c));
    for (const m of ms) {
      const s2 = clone(st);
      if (!tap(s2, m)) continue;
      path.push(m);
      if (rec(s2)) return true;
      path.pop();
      if (nodes > limit) return false;
    }
    return false;
  }
  function score(st, i, c) {
    const col = st.g[i];
    if (col === c) return 100;
    const same = st.slots.filter(s => s === col).length;
    const nxt = st.buses.indexOf(col, st.bi);
    return same * 10 - (nxt < 0 ? 50 : nxt - st.bi);
  }
  const s = clone(st0);
  const ok = rec(s);
  return ok ? path.slice() : null;
}
