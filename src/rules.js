// Türk Daması kuralları
// Tahta: 64 kare, i = r*8+c (r=0 üst). 1 = beyaz taş, 2 = beyaz dama, -1 = siyah taş, -2 = siyah dama.
// Beyaz (0. oyuncu) alttadır ve yukarı (r azalan) ilerler.
export const W = 0, B = 1;
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
export const sideOf = v => (v > 0 ? W : v < 0 ? B : -1);
export function initial() {
  const b = new Array(64).fill(0);
  for (let c = 0; c < 8; c++) { b[8 + c] = -1; b[16 + c] = -1; b[40 + c] = 1; b[48 + c] = 1; }
  return { b, turn: W, quiet: 0 };
}
export const clone = s => ({ b: s.b.slice(), turn: s.turn, quiet: s.quiet });
const inb = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
function manDirs(side) { return side === W ? [[-1, 0], [0, -1], [0, 1]] : [[1, 0], [0, -1], [0, 1]]; }

// Bir taştan tüm alma dizileri (taşlar alındıkça hemen kaldırılır; 180° dönüş yok)
function capturesFrom(b, from, side, king, prevDir, path, caps, out) {
  const r0 = from >> 3, c0 = from & 7; let found = false;
  const dirs = king ? DIRS : manDirs(side);
  for (const [dr, dc] of dirs) {
    if (prevDir && dr === -prevDir[0] && dc === -prevDir[1]) continue;
    if (!king) {
      const r1 = r0 + dr, c1 = c0 + dc, r2 = r0 + 2 * dr, c2 = c0 + 2 * dc;
      if (!inb(r2, c2)) continue;
      const m = r1 * 8 + c1, t = r2 * 8 + c2;
      if (sideOf(b[m]) === 1 - side && b[t] === 0) {
        const v = b[m], me = b[from]; b[m] = 0; b[from] = 0; b[t] = me;
        found = true; capturesFrom(b, t, side, king, [dr, dc], [...path, t], [...caps, m], out);
        b[t] = 0; b[from] = me; b[m] = v;
      }
    } else {
      let r = r0 + dr, c = c0 + dc;
      while (inb(r, c) && b[r * 8 + c] === 0) { r += dr; c += dc; }
      if (!inb(r, c) || sideOf(b[r * 8 + c]) !== 1 - side) continue;
      const m = r * 8 + c; r += dr; c += dc;
      while (inb(r, c) && b[r * 8 + c] === 0) {
        const t = r * 8 + c, v = b[m], me = b[from]; b[m] = 0; b[from] = 0; b[t] = me;
        found = true; capturesFrom(b, t, side, king, [dr, dc], [...path, t], [...caps, m], out);
        b[t] = 0; b[from] = me; b[m] = v;
        r += dr; c += dc;
      }
    }
  }
  if (!found && caps.length) out.push({ from: path[0], path: path.slice(1), caps, to: path[path.length - 1] });
}
export function legalMoves(s) {
  const b = s.b, side = s.turn, caps = [], quiet = [];
  for (let i = 0; i < 64; i++) {
    if (sideOf(b[i]) !== side) continue;
    const king = Math.abs(b[i]) === 2;
    capturesFrom(b, i, side, king, null, [i], [], caps);
  }
  if (caps.length) { const mx = Math.max(...caps.map(m => m.caps.length)); return caps.filter(m => m.caps.length === mx); }
  for (let i = 0; i < 64; i++) {
    if (sideOf(b[i]) !== side) continue;
    const king = Math.abs(b[i]) === 2, r0 = i >> 3, c0 = i & 7;
    for (const [dr, dc] of king ? DIRS : manDirs(side)) {
      let r = r0 + dr, c = c0 + dc;
      while (inb(r, c) && b[r * 8 + c] === 0) { quiet.push({ from: i, path: [r * 8 + c], caps: [], to: r * 8 + c }); if (!king) break; r += dr; c += dc; }
    }
  }
  return quiet;
}
export function apply(s, m) {
  const n = clone(s), b = n.b, v = b[m.from];
  b[m.from] = 0; for (const x of m.caps) b[x] = 0; b[m.to] = v;
  const r = m.to >> 3;
  let promo = false;
  if (v === 1 && r === 0) { b[m.to] = 2; promo = true; }
  if (v === -1 && r === 7) { b[m.to] = -2; promo = true; }
  n.quiet = m.caps.length || Math.abs(v) === 1 ? 0 : s.quiet + 1;
  n.turn = 1 - s.turn;
  return { s: n, promo };
}
export function counts(s) { const k = [0, 0, 0, 0]; for (const v of s.b) { if (v === 1) k[0]++; else if (v === 2) k[1]++; else if (v === -1) k[2]++; else if (v === -2) k[3]++; } return { wm: k[0], wk: k[1], bm: k[2], bk: k[3], w: k[0] + k[1], b: k[2] + k[3] }; }
// Sonuç: null (sürüyor), {winner: 0|1} veya {draw: true}
export function status(s, moves = legalMoves(s)) {
  const k = counts(s);
  if (!k.w) return { winner: B }; if (!k.b) return { winner: W };
  if (!moves.length) return { winner: 1 - s.turn };
  if (k.w === 1 && k.b === 1 && k.wk && k.bk) return { draw: true, why: 'kings' };
  if (s.quiet >= 50) return { draw: true, why: 'quiet' };
  return null;
}
