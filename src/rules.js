// Mangala (Türk kuralları)
// Kuyular: 0..5 = 1. oyuncu (alt sıra, soldan sağa), 6 = 1. oyuncunun hazinesi,
// 7..12 = 2. oyuncu (üst sıra, sağdan sola), 13 = 2. oyuncunun hazinesi. Taşlar saat yönünün tersine dağıtılır.
export const STORE = [6, 13];
export const pitsOf = p => (p === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12]);
export const owner = i => (i <= 6 ? 0 : 1);
export const opposite = i => 12 - i;

export function initial() { const b = new Array(14).fill(4); b[6] = 0; b[13] = 0; return { b, turn: 0, over: false }; }
export const clone = s => ({ b: s.b.slice(), turn: s.turn, over: s.over });
export const legal = s => s.over ? [] : pitsOf(s.turn).filter(i => s.b[i] > 0);

// Hamle uygula; olay listesi (animasyon için) ile yeni durumu döndürür
export function move(s, pit) {
  const n = clone(s), b = n.b, p = n.turn, myStore = STORE[p], oppStore = STORE[1 - p];
  let k = b[pit]; if (!k || owner(pit) !== p || pit === myStore) throw new Error('geçersiz hamle');
  const steps = [];
  b[pit] = 0;
  let i = pit;
  if (k === 1) { i = (i + 1) % 14; if (i === oppStore) i = (i + 1) % 14; b[i]++; steps.push(i); }
  else {
    b[pit]++; steps.push(pit); k--; // ilk taş aynı kuyuya
    while (k > 0) { i = (i + 1) % 14; if (i === oppStore) continue; b[i]++; steps.push(i); k--; }
  }
  const ev = { pit, steps, last: i, extra: false, capture: null };
  if (i === myStore) ev.extra = true;
  else if (owner(i) !== p && b[i] % 2 === 0) { ev.capture = { kind: 'cift', pits: [i], n: b[i] }; b[myStore] += b[i]; b[i] = 0; }
  else if (owner(i) === p && b[i] === 1 && b[opposite(i)] > 0) { const o = opposite(i); ev.capture = { kind: 'bos', pits: [i, o], n: b[o] + 1 }; b[myStore] += b[o] + 1; b[i] = 0; b[o] = 0; }
  // Oyun sonu: hamleyi yapanın tarafı boşaldıysa rakibin tarafındaki taşları o alır
  const mine = pitsOf(p).reduce((a, j) => a + b[j], 0);
  const theirs = pitsOf(1 - p).reduce((a, j) => a + b[j], 0);
  if (mine === 0 || theirs === 0) {
    n.over = true;
    if (mine === 0) { ev.sweep = { to: p, n: theirs }; for (const j of pitsOf(1 - p)) { b[myStore] += b[j]; b[j] = 0; } }
    else { ev.sweep = { to: 1 - p, n: mine }; for (const j of pitsOf(p)) { b[oppStore] += b[j]; b[j] = 0; } }
  }
  if (!n.over && !ev.extra) n.turn = 1 - p;
  return { s: n, ev };
}
export function result(s) { const a = s.b[6], c = s.b[13]; return { a, b: c, winner: a > c ? 0 : c > a ? 1 : -1 }; }
