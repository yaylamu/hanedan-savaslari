// Yerel platform katmanı: kayıt, titreşim, reklam, satın alma, geri tuşu.
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { AdMob, RewardAdPluginEvents, InterstitialAdPluginEvents, AdmobConsentStatus, MaxAdContentRating } from '@capacitor-community/admob';
import { NativePurchases, PURCHASE_TYPE } from '@capgo/native-purchases';
import { CONFIG } from './config.js';
import { ageOf } from './agegate.js';

export const NATIVE = Capacitor.isNativePlatform();
export const PLATFORM = Capacitor.getPlatform();
const KEY = 'hanedan_save_v1';

export async function loadSave() {
  try {
    const raw = NATIVE ? (await Preferences.get({ key: KEY })).value : localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}
export async function writeSave(d) {
  const s = JSON.stringify(d);
  try { if (NATIVE) await Preferences.set({ key: KEY, value: s }); else localStorage.setItem(KEY, s); } catch (e) { /* dolu */ }
}

export const haptic = {
  on: true,
  tap() { if (NATIVE && this.on) Haptics.impact({ style: ImpactStyle.Light }).catch(() => {}); },
  good() { if (NATIVE && this.on) Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {}); }
};

export async function nativeSetup() {
  if (!NATIVE) return;
  try { await StatusBar.setStyle({ style: Style.Dark }); } catch (e) { /* yok */ }
  try { await StatusBar.setOverlaysWebView({ overlay: true }); } catch (e) { /* yok */ }
  setTimeout(() => SplashScreen.hide().catch(() => {}), 200);
}
export function onBack(cb) { if (NATIVE) App.addListener('backButton', cb); }
export function onPause(cb) { if (NATIVE) App.addListener('pause', cb); else window.addEventListener('pagehide', cb); }
export function exitApp() { if (NATIVE) App.exitApp(); }

/* ---------------- Reklamlar ---------------- */
export const ads = {
  started: false, canRequest: false, showing: false, privacyRequired: false,
  rewardLoaded: false, interLoaded: false, lastInter: Date.now(), child: true, npa: true,
  _earned: null, _done: null, _interDone: null,

  ids() {
    const p = PLATFORM === 'ios' ? 'ios' : 'android';
    return (CONFIG.USE_TEST_ADS ? CONFIG.ADS.test : CONFIG.ADS)[p];
  },

  async init(birthYear) {
    if (!NATIVE || this.started) return;
    this.started = true;
    const age = ageOf(birthYear);
    this.child = age === null || age < 13;
    this.npa = this.child || age < 16;
    try {
      await AdMob.initialize({
        initializeForTesting: CONFIG.USE_TEST_ADS,
        tagForChildDirectedTreatment: this.child,
        tagForUnderAgeOfConsent: this.npa,
        maxAdContentRating: this.child ? MaxAdContentRating.General : MaxAdContentRating.ParentalGuidance
      });
      let info = { canRequestAds: true };
      if (!this.child) {
        info = await AdMob.requestConsentInfo({ tagForUnderAgeOfConsent: this.npa });
        if (info.isConsentFormAvailable && info.status === AdmobConsentStatus.REQUIRED) info = await AdMob.showConsentForm();
        this.privacyRequired = info.privacyOptionsRequirementStatus === 'REQUIRED';
        if (PLATFORM === 'ios') {
          try {
            const s = await AdMob.trackingAuthorizationStatus();
            if (s.status === 'notDetermined') await AdMob.requestTrackingAuthorization();
          } catch (e) { /* yok */ }
        }
      }
      this.canRequest = info.canRequestAds !== false;
      AdMob.addListener(RewardAdPluginEvents.Rewarded, () => { if (this._earned) this._earned(); });
      AdMob.addListener(RewardAdPluginEvents.Dismissed, () => { if (this._done) this._done(); });
      AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => { if (this._done) this._done(); });
      AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => { if (this._interDone) this._interDone(); });
      AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => { if (this._interDone) this._interDone(); });
      this.loadReward(); this.loadInter();
    } catch (e) { console.warn('[ads]', e); }
  },

  async loadReward() {
    if (!this.canRequest || this.rewardLoaded) return;
    try { await AdMob.prepareRewardVideoAd({ adId: this.ids().rewarded, isTesting: CONFIG.USE_TEST_ADS, npa: this.npa }); this.rewardLoaded = true; }
    catch (e) { setTimeout(() => this.loadReward(), 30000); }
  },
  async loadInter() {
    if (!this.canRequest || this.interLoaded || window.__noAds) return;
    try { await AdMob.prepareInterstitial({ adId: this.ids().interstitial, isTesting: CONFIG.USE_TEST_ADS, npa: this.npa }); this.interLoaded = true; }
    catch (e) { setTimeout(() => this.loadInter(), 45000); }
  },

  rewardReady() { return !NATIVE || this.rewardLoaded; },

  // Ödüllü reklam: izlenirse true
  async rewarded() {
    if (this.showing) return false;
    if (!NATIVE) { return await mockAd(); }
    if (!this.rewardLoaded) { this.loadReward(); return false; }
    this.showing = true;
    const ok = await new Promise(resolve => {
      let earned = false, done = false;
      const fin = () => { if (done) return; done = true; this._earned = null; this._done = null; clearTimeout(tm); resolve(earned); };
      const tm = setTimeout(fin, 120000);
      this._earned = () => { earned = true; };
      this._done = () => setTimeout(fin, 150);
      AdMob.showRewardVideoAd().then(r => { if (r && r.amount !== undefined) earned = true; }).catch(fin);
    });
    this.rewardLoaded = false; this.showing = false; this.loadReward();
    return ok;
  },

  async maybeInter(count) {
    if (window.__noAds || this.showing) return;
    if (count % CONFIG.ADS.INTERSTITIAL_EVERY_ORDERS !== 0) return;
    if (Date.now() - this.lastInter < CONFIG.ADS.INTERSTITIAL_MIN_SECONDS * 1000) return;
    if (!NATIVE) return;
    if (!this.interLoaded) { this.loadInter(); return; }
    this.showing = true;
    await new Promise(resolve => {
      let done = false;
      const fin = () => { if (done) return; done = true; this._interDone = null; clearTimeout(tm); resolve(); };
      const tm = setTimeout(fin, 120000);
      this._interDone = () => setTimeout(fin, 150);
      AdMob.showInterstitial().catch(fin);
    });
    this.lastInter = Date.now(); this.interLoaded = false; this.showing = false; this.loadInter();
  },

  async privacyOptions() { if (NATIVE) { try { await AdMob.showPrivacyOptionsForm(); } catch (e) { /* yok */ } } }
};

function mockAd() {
  return new Promise(res => {
    const el = document.createElement('div');
    el.className = 'mockad';
    el.textContent = 'Reklam (deneme)';
    document.body.appendChild(el);
    setTimeout(() => { el.remove(); res(true); }, 900);
  });
}

/* ---------------- Satın alma ---------------- */
export const iap = {
  available: false, busy: false, prices: {}, onGrant: () => {},

  valid(tx) { return tx && (tx.purchaseState == null || String(tx.purchaseState) === '1' || tx.purchaseState === 'PURCHASED'); },

  async init() {
    if (!NATIVE) return;
    try {
      const { isBillingSupported } = await NativePurchases.isBillingSupported();
      if (!isBillingSupported) return;
      this.available = true;
      const ids = [CONFIG.IAP.removeAds, ...CONFIG.IAP.gems.map(g => g.id)];
      const { products } = await NativePurchases.getProducts({ productIdentifiers: ids, productType: PURCHASE_TYPE.INAPP });
      (products || []).forEach(p => { this.prices[p.identifier || p.productIdentifier] = p.priceString; });
      await this.restoreNoAds(true);
    } catch (e) { console.warn('[iap]', e); }
  },

  // Ürünler yüklenmediyse bir kez daha dener
  async ensure() {
    if (!NATIVE) return true;
    if (!this.available) await this.init();
    return this.available;
  },

  async buy(id) {
    if (!NATIVE) { this.onGrant(id); return 'ok'; }
    if (this.busy) return 'busy';
    if (!(await this.ensure())) return 'unavailable';
    this.busy = true;
    const consumable = id !== CONFIG.IAP.removeAds;
    try {
      const tx = await NativePurchases.purchaseProduct({ productIdentifier: id, productType: PURCHASE_TYPE.INAPP, quantity: 1, isConsumable: consumable });
      if (this.valid(tx)) { this.onGrant(id); return 'ok'; }
      return 'pending';
    } catch (e) {
      const m = String(e && (e.message || e.code) || '');
      return /cancel/i.test(m) ? 'cancelled' : 'failed';
    } finally { this.busy = false; }
  },

  async restoreNoAds(silent) {
    try {
      if (!silent) await NativePurchases.restorePurchases();
      const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP });
      const ok = (purchases || []).some(p => p.productIdentifier === CONFIG.IAP.removeAds && this.valid(p));
      if (ok) this.onGrant(CONFIG.IAP.removeAds);
      return ok;
    } catch (e) { return false; }
  }
};
