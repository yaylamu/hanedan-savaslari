// Ortak arayüz kabuğu: üst çubuk, sekmeler, ekran yığını, sayfa, ayarlar, bildirim, form öğeleri.
import './ui.css';
import { tx, setLang, getLang, detectLang } from './i18n.js';
import { loadSave, writeSave, haptic, nativeSetup, statusStyle, onBack, onPause, share, setSaveKey } from './platform.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}

/* ---------------- Biçimlendirme ---------------- */
export const fmt = {
  money(v, cur = '₺', dec = 2) { if (!isFinite(v)) return '—'; return (getLang() === 'tr' ? '' : '') + cur + Number(v).toLocaleString(getLang() === 'tr' ? 'tr-TR' : 'en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }); },
  num(v, dec = 2) { if (!isFinite(v)) return '—'; return Number(v).toLocaleString(getLang() === 'tr' ? 'tr-TR' : 'en-US', { minimumFractionDigits: 0, maximumFractionDigits: dec }); },
  pct(v, dec = 2) { return '%' + fmt.num(v, dec); },
  date(d, opts = { day: 'numeric', month: 'long', year: 'numeric' }) { return new Date(d).toLocaleDateString(getLang() === 'tr' ? 'tr-TR' : 'en-US', opts); }
};
// "1.234,56" ya da "1234.56" -> sayı
export function parseNum(s) {
  if (typeof s === 'number') return s;
  s = String(s || '').trim().replace(/\s/g, '').replace(/[₺$€%]/g, '');
  if (!s) return NaN;
  const hasC = s.includes(','), hasD = s.includes('.');
  if (hasC && hasD) { if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); }
  else if (hasC) s = s.replace(',', '.');
  else if (hasD && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return parseFloat(s);
}

/* ---------------- Uygulama durumu ---------------- */
export const app = { S: null, cfg: null, stack: [], tabs: [], tab: 0 };
export function save() { writeSave(app.S); }

// cfg: { id, title:{tr,en}, color, icon, defaults:{}, tabs:[{id, icon, label:{tr,en}, render(el)}], onStart?, about? }
export async function startApp(cfg) {
  app.cfg = cfg; setSaveKey(cfg.id + '_v1');
  const saved = await loadSave();
  app.S = Object.assign({ settings: { lang: null, theme: 'auto', vib: true } }, structuredClone(cfg.defaults || {}), saved || {});
  app.S.settings = Object.assign({ lang: null, theme: 'auto', vib: true }, app.S.settings || {});
  setLang(app.S.settings.lang || detectLang());
  haptic.on = app.S.settings.vib;
  document.documentElement.style.setProperty('--accent', cfg.color);
  document.documentElement.style.setProperty('--accent2', cfg.color2 || cfg.color);
  applyTheme();
  await nativeSetup(isDark());
  buildShell();
  onBack(() => { if (closeTop()) return; if (app.tab !== 0) return selectTab(0); import('./platform.js').then(m => m.exitApp()); });
  onPause(save);
  cfg.onStart && cfg.onStart();
}
export function isDark() { const t = app.S.settings.theme; return t === 'dark' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); }
function applyTheme() { document.documentElement.dataset.theme = isDark() ? 'dark' : 'light'; statusStyle(isDark()); }
export const T = o => (o ? (o[getLang()] || o.tr) : '');

function buildShell() {
  const cfg = app.cfg, root = $('#app'); root.innerHTML = '';
  const top = h('header', { class: 'top' },
    h('div', { class: 'brand' }, h('span', { class: 'logo', html: cfg.icon || '' }), h('h1', {}, T(cfg.title))),
    h('button', { class: 'ib', 'aria-label': tx('Ayarlar', 'Settings'), onclick: openSettings, html: ICON.gear }));
  const main = h('main', { id: 'main' });
  root.append(top, main);
  if (cfg.tabs.length > 1) {
    const nav = h('nav', { class: 'tabs' });
    cfg.tabs.forEach((t, i) => nav.append(h('button', { class: 'tab', 'data-i': i, onclick: () => selectTab(i) }, h('span', { class: 'ti', html: t.icon || '' }), h('span', {}, T(t.label)))));
    root.append(nav); root.classList.add('hasTabs');
  }
  selectTab(0);
}
export function selectTab(i, keep = false) {
  const prev = keep ? ($('#main')?.scrollTop || 0) : 0;
  app.tab = i; const t = app.cfg.tabs[i];
  $$('.tab').forEach((b, k) => b.classList.toggle('on', k === i));
  const m = $('#main'); m.innerHTML = ''; m.scrollTop = 0;
  const page = h('div', { class: 'page' }); m.append(page);
  t.render(page);
  if (prev) m.scrollTop = prev; else haptic.tap();
}
export function rerender() { selectTab(app.tab, true); }

/* ---------------- Bileşenler ---------------- */
export function card(title, ...kids) { return h('section', { class: 'card' }, title ? h('h2', {}, title) : null, ...kids); }
// Sayı girişi: biçimli, onay klavyesi decimal
export function numField(label, value, onInput, opts = {}) {
  const inp = h('input', { type: 'text', inputmode: opts.int ? 'numeric' : 'decimal', value: value ?? '', placeholder: opts.ph || '', autocomplete: 'off' });
  inp.addEventListener('input', () => onInput(parseNum(inp.value), inp.value));
  inp.addEventListener('focus', () => setTimeout(() => inp.select(), 10));
  if (opts.money) inp.addEventListener('blur', () => { const v = parseNum(inp.value); if (isFinite(v)) inp.value = v.toLocaleString(getLang() === 'tr' ? 'tr-TR' : 'en-US', { maximumFractionDigits: 2 }); });
  return h('label', { class: 'field' }, h('span', { class: 'fl' }, label), h('div', { class: 'fi' + (opts.suffix ? ' suf' : '') }, opts.prefix ? h('em', {}, opts.prefix) : null, inp, opts.suffix ? h('em', { class: 'sx' }, opts.suffix) : null), opts.hint ? h('small', {}, opts.hint) : null);
}
export function textField(label, value, onInput, opts = {}) {
  const inp = h(opts.area ? 'textarea' : 'input', { type: opts.type || 'text', value: value ?? '', placeholder: opts.ph || '', rows: opts.rows || 3 });
  if (opts.area) inp.value = value ?? '';
  inp.addEventListener('input', () => onInput(inp.value));
  return h('label', { class: 'field' }, label ? h('span', { class: 'fl' }, label) : null, h('div', { class: 'fi' }, inp));
}
export function seg(options, value, onChange) {
  const w = h('div', { class: 'seg' });
  options.forEach(o => { const b = h('button', { class: o.v === value ? 'on' : '', type: 'button' }, o.t); b.onclick = () => { $$('button', w).forEach(x => x.classList.remove('on')); b.classList.add('on'); haptic.tap(); onChange(o.v); }; w.append(b); });
  return w;
}
export function selectField(label, options, value, onChange) {
  const s = h('select', { onchange: e => onChange(e.target.value) }, ...options.map(o => h('option', { value: o.v, selected: o.v == value }, o.t)));
  return h('label', { class: 'field' }, h('span', { class: 'fl' }, label), h('div', { class: 'fi' }, s));
}
export function toggle(label, value, onChange) {
  const i = h('input', { type: 'checkbox', checked: !!value, onchange: e => { haptic.tap(); onChange(e.target.checked); } });
  return h('label', { class: 'tog' }, h('span', {}, label), i, h('i'));
}
export function big(label, value, sub) { return h('div', { class: 'big' }, h('span', {}, label), h('b', {}, value), sub ? h('small', {}, sub) : null); }
export function rows(list) { return h('div', { class: 'rows' }, ...list.filter(Boolean).map(([k, v, cls]) => h('div', { class: 'r ' + (cls || '') }, h('span', {}, k), h('b', {}, v)))); }
export function btn(text, onClick, cls = '') { return h('button', { class: 'btn ' + cls, type: 'button', onclick: e => { haptic.tap(); onClick(e); } }, text); }
export function empty(icon, text) { return h('div', { class: 'empty' }, h('div', { class: 'ei', html: icon }), h('p', {}, text)); }
export function shareBtn(getText) {
  return btn(tx('Paylaş', 'Share'), async () => { const r = await share(T(app.cfg.title), getText()); if (r === 'copied') toast(tx('Panoya kopyalandı', 'Copied to clipboard')); }, 'ghost');
}

/* ---------------- Alt sayfa (sheet) ---------------- */
export function sheet(title, build, opts = {}) {
  closeSheet();
  const bg = h('div', { class: 'sheetbg', onclick: e => { if (e.target === bg) closeSheet(); } });
  const sh = h('div', { class: 'sheet' }, h('div', { class: 'grab' }), h('div', { class: 'shead' }, h('h3', {}, title), h('button', { class: 'ib', onclick: closeSheet, html: ICON.close })), h('div', { class: 'sbody' }));
  bg.append(sh); document.body.append(bg);
  requestAnimationFrame(() => bg.classList.add('in'));
  build(sh.querySelector('.sbody'), closeSheet);
  app.sheet = bg;
  return sh;
}
export function closeSheet() { if (app.sheet) { const s = app.sheet; app.sheet = null; s.classList.remove('in'); setTimeout(() => s.remove(), 220); return true; } return false; }
export function closeTop() { return closeSheet(); }
export function confirmBox(text, yes, no = tx('Vazgeç', 'Cancel')) {
  return new Promise(res => sheet(tx('Emin misin?', 'Are you sure?'), (b, close) => {
    b.append(h('p', { class: 'muted' }, text), h('div', { class: 'row2' }, btn(no, () => { close(); res(false); }, 'ghost'), btn(yes, () => { close(); res(true); }, 'danger')));
  }));
}
export function toast(t, ms = 2200) {
  const e = h('div', { class: 'toast' }, t); document.body.append(e);
  requestAnimationFrame(() => e.classList.add('in'));
  setTimeout(() => { e.classList.remove('in'); setTimeout(() => e.remove(), 300); }, ms);
}

/* ---------------- Ayarlar ---------------- */
function openSettings() {
  const S = app.S, cfg = app.cfg;
  sheet(tx('Ayarlar', 'Settings'), b => {
    b.append(
      selectField(tx('Dil', 'Language'), [{ v: 'tr', t: 'Türkçe' }, { v: 'en', t: 'English' }], getLang(), v => { S.settings.lang = v; setLang(v); save(); closeSheet(); buildShell(); }),
      selectField(tx('Tema', 'Theme'), [{ v: 'auto', t: tx('Sistem', 'System') }, { v: 'light', t: tx('Açık', 'Light') }, { v: 'dark', t: tx('Koyu', 'Dark') }], S.settings.theme, v => { S.settings.theme = v; save(); applyTheme(); }),
      toggle(tx('Titreşim', 'Vibration'), S.settings.vib, v => { S.settings.vib = haptic.on = v; save(); }),
      ...(cfg.settings ? cfg.settings() : []),
      h('div', { class: 'links' },
        h('a', { href: cfg.privacy, target: '_blank' }, tx('Gizlilik politikası', 'Privacy policy')),
        h('a', { href: 'mailto:yaylamu@gmail.com?subject=' + encodeURIComponent(T(cfg.title)) }, tx('Bize yazın', 'Contact us'))),
      cfg.disclaimer ? h('p', { class: 'muted small' }, T(cfg.disclaimer)) : null,
      h('p', { class: 'muted small center' }, T(cfg.title) + ' · Myayla')
    );
  });
}

export const ICON = {
  gear: '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3h-4l-.3 2.9a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.4 7.4 0 0 0 1.7 1L11 21h4l.3-2.9a7.4 7.4 0 0 0 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" transform="translate(-1 0)"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7l1.4-1.4 6.3 6.3 6.3-6.3z" transform="translate(1.4 0)"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="24" height="24"><path fill="currentColor" d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M9 3h6l1 2h4v2H4V5h4zm-3 6h12l-1 12H7z"/></svg>',
  edit: '<svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M4 17.2V20h2.8L17 9.8 14.2 7zM19.7 7.1a1 1 0 0 0 0-1.4l-1.4-1.4a1 1 0 0 0-1.4 0l-1.2 1.2 2.8 2.8z"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>'
};
