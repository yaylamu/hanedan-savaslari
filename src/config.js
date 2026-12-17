// Mağaza ve reklam ayarları
export const CONFIG = {
  USE_TEST_ADS: false,
  ADS: {
    android: { rewarded: 'ca-app-pub-8647614182701788/7792758206', interstitial: 'ca-app-pub-8647614182701788/4975023170' },
    ios: { rewarded: 'ca-app-pub-3940256099942544/1712485313', interstitial: 'ca-app-pub-3940256099942544/4411468910' },
    test: {
      android: { rewarded: 'ca-app-pub-3940256099942544/5224354917', interstitial: 'ca-app-pub-3940256099942544/1033173712' },
      ios: { rewarded: 'ca-app-pub-3940256099942544/1712485313', interstitial: 'ca-app-pub-3940256099942544/4411468910' }
    },
    INTERSTITIAL_EVERY_ORDERS: 3,
    INTERSTITIAL_MIN_SECONDS: 120
  },
  IAP: {
    removeAds: 'remove_ads',
    gems: [
      { id: 'coins_small', gems: 5000, fallback: '₺39,99' },
      { id: 'coins_medium', gems: 15000, fallback: '₺99,99', tag: 'popular' },
      { id: 'coins_large', gems: 40000, fallback: '₺229,99', tag: 'best' }
    ]
  },
  PRIVACY_URL: 'https://yaylamu.github.io/hanedan-savaslari/akin/gizlilik.html',
  SUPPORT_EMAIL: 'yaylamu@gmail.com'
};
