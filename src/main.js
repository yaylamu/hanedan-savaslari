// Kronometre ve Zamanlayıcı — turlu kronometre, geri sayım (bildirimle), hazır süreler (yumurta, demlik, plank)
import { startApp, app, save, h, card, numField, btn, fmt, rerender, toast, rows, textField } from './ui.js';
import { tx } from './i18n.js';
import { haptic, notify } from './platform.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 4a9 9 0 1 0 9 9 9 9 0 0 0-9-9zm1 4v5.4l3.5 2.1-1 1.7-4.5-2.7V8zM9 1h6v2H9zm10.3 3.3 1.4 1.4-1.6 1.6-1.4-1.4z"/></svg>',
  sw: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 4a9 9 0 1 0 9 9 9 9 0 0 0-9-9zm1 4v5.4l3.5 2.1-1 1.7-4.5-2.7V8zM9 1h6v2H9z"/></svg>',
  tm: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 2h12v6l-4 4 4 4v6H6v-6l4-4-4-4zm2 2v3.2l4 4 4-4V4zm4 8.8-4 4V20h8v-3.2z"/></svg>'
};
let iv = null;
const fmtSW = ms => { const t = Math.floor(ms / 10), cs = t % 100, s = Math.floor(t / 100) % 60, m = Math.floor(t / 6000) % 60, hh = Math.floor(t / 360000); return (hh ? hh + ':' : '') + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(cs).padStart(2, '0'); };
const fmtT = sec => { sec = Math.max(0, Math.ceil(sec)); const hh = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60; return (hh ? hh + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s).padStart(2, '0'); };

/* ---------- Kronometre ---------- */
const swEl = () => { const W = app.S.sw; return W.run ? W.acc + (Date.now() - W.t0) : W.acc; };
function renderSW(page) {
  const W = app.S.sw, clock = h('div', { class: 'clock' }, fmtSW(swEl()));
  clearInterval(iv); if (W.run) iv = setInterval(() => { clock.textContent = fmtSW(swEl()); }, 47);
  const laps = W.laps;
  page.append(card(null, clock, h('div', { class: 'row2' },
    W.run ? btn(tx('Tur', 'Lap'), () => { W.laps.unshift(swEl()); haptic.tap(); save(); rerender(); }, 'ghost') : btn(tx('Sıfırla', 'Reset'), () => { Object.assign(W, { acc: 0, run: false, laps: [] }); save(); rerender(); }, 'ghost'),
    W.run ? btn(tx('Durdur', 'Stop'), () => { W.acc = swEl(); W.run = false; save(); rerender(); }) : btn(W.acc ? tx('Devam', 'Resume') : tx('Başlat', 'Start'), () => { W.t0 = Date.now(); W.run = true; save(); rerender(); }))));
  if (laps.length) {
    const splits = laps.map((t, i) => t - (laps[i + 1] || 0)), best = Math.min(...splits), worst = Math.max(...splits);
    page.append(card(tx('Turlar', 'Laps'), rows(laps.map((t, i) => [tx(`${laps.length - i}. tur`, `Lap ${laps.length - i}`) + (laps.length > 2 && splits[i] === best ? ' 🟢' : laps.length > 2 && splits[i] === worst ? ' 🔴' : ''), `${fmtSW(splits[i])}  ·  ${fmtSW(t)}`]))));
  }
}

/* ---------- Zamanlayıcı ---------- */
const NID = 700;
const tmLeft = () => { const T = app.S.tm; return T.run ? (T.end - Date.now()) / 1000 : T.rest; };
async function tmStart() { const T = app.S.tm; if (!(T.rest > 0)) return toast(tx('Süre seçin', 'Pick a duration')); T.run = true; T.end = Date.now() + T.rest * 1000; save(); if (await notify.ask()) notify.schedule([{ id: NID, title: tx('Süre doldu! ⏰', 'Time\'s up! ⏰'), body: T.label || tx('Zamanlayıcı bitti', 'Timer finished'), at: new Date(T.end) }]); rerender(); }
function tmDone() { const T = app.S.tm; T.run = false; T.rest = 0; save(); haptic.good(); try { navigator.vibrate?.([400, 200, 400, 200, 400]); } catch (e) { /* yok */ } toast(tx('Süre doldu! ⏰', 'Time\'s up! ⏰') + (T.label ? ' · ' + T.label : ''), 4000); beep(); rerender(); }
function beep() { try { const a = new (window.AudioContext || window.webkitAudioContext)(); [0, 0.35, 0.7].forEach(t => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(0.25, a.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + t + 0.3); o.start(a.currentTime + t); o.stop(a.currentTime + t + 0.3); }); } catch (e) { /* yok */ } }
const PRESETS = [[3, '🥚', 'Rafadan yumurta', 'Soft egg'], [9, '🥚', 'Katı yumurta', 'Hard egg'], [15, '🫖', 'Çay demlenmesi', 'Brew tea'], [1, '🏋️', 'Plank', 'Plank'], [10, '🍝', 'Makarna', 'Pasta'], [20, '😴', 'Kısa uyku', 'Power nap'], [45, '🍗', 'Fırın', 'Oven']];
function renderTM(page) {
  const T = app.S.tm, l = tmLeft(); if (T.run && l <= 0) { setTimeout(tmDone, 30); }
  const clock = h('div', { class: 'clock' }, fmtT(l));
  clearInterval(iv); if (T.run) iv = setInterval(() => { const x = tmLeft(); clock.textContent = fmtT(x); if (x <= 0) { clearInterval(iv); tmDone(); } }, 200);
  const sel = { m: Math.floor((T.rest || 0) / 60), s: Math.round((T.rest || 0) % 60) };
  page.append(card(T.label || null, clock,
    !T.run ? h('div', { class: 'row2' }, numField(tx('Dakika', 'Minutes'), sel.m, v => { sel.m = Math.max(0, Math.round(v || 0)); T.rest = sel.m * 60 + sel.s; save(); clock.textContent = fmtT(T.rest); }, { int: true }), numField(tx('Saniye', 'Seconds'), sel.s, v => { sel.s = Math.min(59, Math.max(0, Math.round(v || 0))); T.rest = sel.m * 60 + sel.s; save(); clock.textContent = fmtT(T.rest); }, { int: true })) : null,
    h('div', { class: 'row2' }, T.run ? btn(tx('Duraklat', 'Pause'), () => { T.rest = tmLeft(); T.run = false; save(); notify.cancel([NID]); rerender(); }) : btn(tx('Başlat', 'Start'), tmStart),
      btn(tx('Sıfırla', 'Reset'), () => { T.run = false; T.rest = 0; T.label = ''; save(); notify.cancel([NID]); rerender(); }, 'ghost'))),
    card(tx('Hazır süreler', 'Presets'), h('div', { class: 'chips' }, ...PRESETS.map(([m, e, a, b]) => h('button', { class: 'chip', onclick: () => { Object.assign(T, { rest: m * 60, run: false, label: `${e} ${tx(a, b)}` }); save(); rerender(); } }, `${e} ${tx(a, b)} · ${m} ${tx('dk', 'min')}`)))),
    card(null, textField(tx('Etiket (isteğe bağlı)', 'Label (optional)'), T.label, v => { T.label = v; save(); })));
}

startApp({
  id: 'kronometre', title: { tr: 'Kronometre ve Zamanlayıcı', en: 'Stopwatch & Timer' }, color: '#f97316', color2: '#ea580c', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/kronometre/gizlilik.html',
  defaults: { sw: { acc: 0, run: false, t0: 0, laps: [] }, tm: { rest: 300, run: false, end: 0, label: '' } },
  tabs: [
    { id: 'sw', icon: ICONS.sw, label: { tr: 'Kronometre', en: 'Stopwatch' }, render: renderSW },
    { id: 'tm', icon: ICONS.tm, label: { tr: 'Zamanlayıcı', en: 'Timer' }, render: renderTM }
  ]
});
