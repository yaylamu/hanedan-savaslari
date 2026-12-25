// Mağaza ayarları (reklamlar sonraki sürümde eklenecek)
export const CONFIG = {
  IAP: {
    packs: [
      { id: 'coins_small', coins: 1000, fallback: '₺39,99' },
      { id: 'coins_medium', coins: 3000, fallback: '₺99,99', tag: 'popular' },
      { id: 'coins_large', coins: 8000, fallback: '₺219,99', tag: 'best' }
    ]
  },
  COST: { undo: 60, shuffle: 90, slot: 150 },
  PRIVACY_URL: 'https://yaylamu.github.io/hanedan-savaslari/dolmus/gizlilik.html',
  SUPPORT_EMAIL: 'yaylamu@gmail.com'
};
