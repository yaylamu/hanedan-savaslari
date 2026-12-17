// Mağaza ve reklam ayarları
export const CONFIG = {
  USE_TEST_ADS: false,
  ADS: {
    android: { rewarded: 'ca-app-pub-8647614182701788/9920228093', interstitial: 'ca-app-pub-8647614182701788/7294064755' },
    ios: { rewarded: 'ca-app-pub-3940256099942544/1712485313', interstitial: 'ca-app-pub-3940256099942544/4411468910' },
    test: {
      android: { rewarded: 'ca-app-pub-3940256099942544/5224354917', interstitial: 'ca-app-pub-3940256099942544/1033173712' },
      ios: { rewarded: 'ca-app-pub-3940256099942544/1712485313', interstitial: 'ca-app-pub-3940256099942544/4411468910' }
    },
    INTERSTITIAL_EVERY_ORDERS: 2,
    INTERSTITIAL_MIN_SECONDS: 150
  },
  IAP: {
    removeAds: 'remove_ads',
    gems: [
      { id: 'gems_small', gems: 500, fallback: '₺39,99' },
      { id: 'gems_medium', gems: 1400, fallback: '₺99,99', tag: 'popular' },
      { id: 'gems_large', gems: 3500, fallback: '₺229,99', tag: 'best' }
    ]
  },
  PRIVACY_URL: 'https://yaylamu.github.io/hanedan-savaslari/obalar/gizlilik.html',
  SUPPORT_EMAIL: 'yaylamu@gmail.com'
};
