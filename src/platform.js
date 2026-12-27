// Yerel platform katmanı: kayıt, titreşim, paylaşım, bildirim, geri tuşu.
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Share } from '@capacitor/share';
import { LocalNotifications } from '@capacitor/local-notifications';

export const NATIVE = Capacitor.isNativePlatform();
export const PLATFORM = Capacitor.getPlatform();
let KEY = 'app_save_v1';
export function setSaveKey(k) { KEY = k; }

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

export async function nativeSetup(dark) {
  if (!NATIVE) return;
  try { await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }); } catch (e) { /* yok */ }
  try { await StatusBar.setOverlaysWebView({ overlay: true }); } catch (e) { /* yok */ }
  setTimeout(() => SplashScreen.hide().catch(() => {}), 150);
}
export async function statusStyle(dark) { if (NATIVE) try { await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }); } catch (e) { /* yok */ } }
export function onBack(cb) { if (NATIVE) App.addListener('backButton', cb); }
export function onPause(cb) { if (NATIVE) App.addListener('pause', cb); else window.addEventListener('pagehide', cb); }
export function exitApp() { if (NATIVE) App.exitApp(); }

export async function share(title, text) {
  try {
    if (NATIVE) await Share.share({ title, text, dialogTitle: title });
    else if (navigator.share) await navigator.share({ title, text });
    else { await navigator.clipboard.writeText(text); return 'copied'; }
    return 'ok';
  } catch (e) { return 'cancel'; }
}
export async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { return false; } }

/* ---------------- Yerel bildirimler ---------------- */
export const notify = {
  async ask() {
    if (!NATIVE) return true;
    try { const p = await LocalNotifications.checkPermissions(); if (p.display === 'granted') return true; const r = await LocalNotifications.requestPermissions(); return r.display === 'granted'; } catch (e) { return false; }
  },
  // items: [{id, title, body, at: Date, every?: 'day'|'week'|'month', on?: {hour, minute}}]
  async schedule(items) {
    if (!NATIVE || !items.length) return;
    try {
      await LocalNotifications.schedule({ notifications: items.map(n => ({ id: n.id, title: n.title, body: n.body, schedule: n.on ? { on: n.on, repeats: true, allowWhileIdle: true } : { at: n.at, allowWhileIdle: true }, smallIcon: 'ic_stat_notify', iconColor: '#16a34a', sound: null })) });
    } catch (e) { console.warn('[notify]', e); }
  },
  async cancel(ids) { if (!NATIVE || !ids.length) return; try { await LocalNotifications.cancel({ notifications: ids.map(id => ({ id })) }); } catch (e) { /* yok */ } },
  async cancelAll() { if (!NATIVE) return; try { const p = await LocalNotifications.getPending(); if (p.notifications.length) await LocalNotifications.cancel({ notifications: p.notifications.map(n => ({ id: n.id })) }); } catch (e) { /* yok */ } }
};
