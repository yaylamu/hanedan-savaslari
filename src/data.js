// Pazar Tezgâhı — ekonomi verileri
export const STALLS = [
  { k: 'tomato', tr: 'Domates', en: 'Tomatoes', price: 1, serve: 1.2, restock: 4, cap: 6, unlock: 0, up: 4 },
  { k: 'cucumber', tr: 'Salatalık', en: 'Cucumbers', price: 6, serve: 1.5, restock: 6, cap: 6, unlock: 60, up: 40 },
  { k: 'pepper', tr: 'Biber', en: 'Peppers', price: 32, serve: 1.8, restock: 9, cap: 6, unlock: 700, up: 320 },
  { k: 'eggplant', tr: 'Patlıcan', en: 'Eggplants', price: 170, serve: 2.2, restock: 13, cap: 7, unlock: 8000, up: 2800 },
  { k: 'tangerine', tr: 'Mandalina', en: 'Tangerines', price: 900, serve: 2.6, restock: 18, cap: 8, unlock: 90000, up: 24000 },
  { k: 'watermelon', tr: 'Karpuz', en: 'Watermelons', price: 5200, serve: 3.2, restock: 25, cap: 8, unlock: 1.1e6, up: 2.1e5 },
  { k: 'strawberry', tr: 'Çilek', en: 'Strawberries', price: 30000, serve: 3.8, restock: 34, cap: 9, unlock: 1.4e7, up: 1.9e6 },
  { k: 'cheese', tr: 'Peynir', en: 'Cheese', price: 180000, serve: 4.5, restock: 45, cap: 10, unlock: 1.8e8, up: 1.8e7 },
  { k: 'olive', tr: 'Zeytin', en: 'Olives', price: 1.1e6, serve: 5.2, restock: 60, cap: 10, unlock: 2.4e9, up: 1.7e8 },
  { k: 'honey', tr: 'Bal', en: 'Honey', price: 7e6, serve: 6, restock: 80, cap: 12, unlock: 3.2e10, up: 1.6e9 }
];

export const upCost = (i, lv) => STALLS[i].up * Math.pow(1.15, lv - 1);
// lv seviyesinden n seviye almanın toplam maliyeti
export function bulkCost(i, lv, n) { let s = 0; for (let k = 0; k < n; k++) s += upCost(i, lv + k); return s; }
export function maxAffordable(i, lv, coins) { let n = 0, s = 0; while (n < 1000) { const c = upCost(i, lv + n); if (s + c > coins) break; s += c; n++; } return { n, cost: s }; }
export const milestone = lv => Math.floor(lv / 25);
export const priceOf = (i, lv) => STALLS[i].price * lv * Math.pow(2, milestone(lv));
export const serveOf = (i, lv) => STALLS[i].serve * Math.pow(0.85, Math.floor(lv / 50));
export const restockOf = (i, lv, cart) => STALLS[i].restock * Math.pow(0.9, cart) * Math.pow(0.85, Math.floor(lv / 50));
export const capOf = (i, lv) => STALLS[i].cap + Math.floor(lv / 10);
export const apprenticeCost = i => Math.max(80, STALLS[i].unlock * 12);

// Genel geliştirmeler (altınla)
export const GLOBAL = [
  { k: 'sign', tr: 'Tabela', en: 'Signboard', dtr: 'Daha çok müşteri gelir', den: 'More customers arrive', base: 150, mul: 6 },
  { k: 'cart', tr: 'Pazar arabası', en: 'Market cart', dtr: 'Tezgâhlar daha hızlı dolar', den: 'Stalls restock faster', base: 400, mul: 7 },
  { k: 'scale', tr: 'Altın terazi', en: 'Golden scale', dtr: 'Tüm fiyatlar +%25', den: 'All prices +25%', base: 1000, mul: 9 }
];
export const globalCost = (g, lv) => GLOBAL[g].base * Math.pow(GLOBAL[g].mul, lv);

export function fmt(n) {
  if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1) : Math.floor(n).toString();
  const u = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx'];
  let i = -1; while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
  return (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)).replace(/\.?0+$/, '') + u[i];
}

// Ünvan basamakları: toplam kazanca göre
export const RANKS = [0, 500, 5000, 5e4, 5e5, 5e6, 5e7, 5e8, 5e9, 5e10, 5e11, 5e12];
export const RANK_TR = ['Çırak satıcı', 'Seyyar satıcı', 'Tezgâhtar', 'Usta tezgâhtar', 'Pazar esnafı', 'Pazar ağası', 'Pazar şefi', 'Semt pazarcısı', 'Hal tüccarı', 'Pazar kralı', 'Efsane pazarcı', 'Pazarların sultanı'];
export const RANK_EN = ['Apprentice seller', 'Street vendor', 'Stall keeper', 'Master stall keeper', 'Market trader', 'Market boss', 'Market chief', 'District trader', 'Wholesaler', 'Market king', 'Legendary trader', 'Sultan of markets'];
