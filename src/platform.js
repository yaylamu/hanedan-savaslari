// Yerel platform katmanı: kayıt, titreşim, reklam, satın alma, geri tuşu.
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { NativePurchases, PURCHASE_TYPE } from '@capgo/native-purchases';
import { CONFIG } from './config.js';

export const NATIVE = Capacitor.isNativePlatform();
export const PLATFORM = Capacitor.getPlatform();
const KEY = 'sudoku_save_v1';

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
      const ids = [...CONFIG.IAP.packs.map(g => g.id), CONFIG.IAP.double].filter(Boolean);
      const { products } = await NativePurchases.getProducts({ productIdentifiers: ids, productType: PURCHASE_TYPE.INAPP });
      (products || []).forEach(p => { this.prices[p.identifier || p.productIdentifier] = p.priceString; });
      if (CONFIG.IAP.double) await this.restore(true);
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
    const consumable = id !== CONFIG.IAP.double;
    try {
      const tx = await NativePurchases.purchaseProduct({ productIdentifier: id, productType: PURCHASE_TYPE.INAPP, quantity: 1, isConsumable: consumable });
      if (this.valid(tx)) { this.onGrant(id); return 'ok'; }
      return 'pending';
    } catch (e) {
      const m = String(e && (e.message || e.code) || '');
      return /cancel/i.test(m) ? 'cancelled' : 'failed';
    } finally { this.busy = false; }
  },

  async restore(silent) {
    try {
      if (!silent) await NativePurchases.restorePurchases();
      const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP });
      const ok = (purchases || []).some(p => p.productIdentifier === CONFIG.IAP.double && this.valid(p));
      if (ok) this.onGrant(CONFIG.IAP.double, true);
      return ok;
    } catch (e) { return false; }
  }
};
