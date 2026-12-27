// Gün Sayacı — özel günlere geri sayım, geçen gün sayacı, iki tarih arası fark, tarihe gün ekleme
import { startApp, app, save, h, card, seg, big, rows, btn, fmt, ICON, rerender, shareBtn, textField, numField, toast, empty, sheet, closeSheet, confirmBox } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M7 2h2v2h6V2h2v2h3v18H4V4h3zm-1 8v10h12V10zm5 2h2v4h-2z"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 2h2v2h6V2h2v2h3v18H4V4h3zm-1 8v10h12V10zm5 2h2v4h-2z"/></svg>',
  diff: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 11h16v2H4zm4-6 4 4H9v4H7V9H4zm8 14-4-4h3v-4h2v4h3z"/></svg>',
  add: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg>'
};
const DAY = 864e5, EMO = ['🎂', '💍', '✈️', '🎓', '🎉', '❤️', '👶', '🏖️', '📅', '⭐'];
const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
const toISO = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const parse = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
// Yıllık tekrarlayanlarda bir sonraki tarih
function nextOcc(ev) {
  let t = parse(ev.date); if (!ev.yearly) return t;
  const d = new Date(t), T = today0(); d.setFullYear(new Date(T).getFullYear());
  if (d.getTime() < T) d.setFullYear(d.getFullYear() + 1);
  return d.getTime();
}
function ymd(a, b) { // a<b
  const A = new Date(a), B = new Date(b);
  let y = B.getFullYear() - A.getFullYear(), m = B.getMonth() - A.getMonth(), d = B.getDate() - A.getDate();
  if (d < 0) { m--; d += new Date(B.getFullYear(), B.getMonth(), 0).getDate(); }
  if (m < 0) { y--; m += 12; }
  return { y, m, d };
}
const ymdText = o => [o.y ? tx(`${o.y} yıl`, `${o.y} y`) : '', o.m ? tx(`${o.m} ay`, `${o.m} mo`) : '', tx(`${o.d} gün`, `${o.d} d`)].filter(Boolean).join(' ');

function editEvent(ev) {
  const isNew = !ev; ev = ev ? { ...ev } : { id: Date.now(), name: '', date: toISO(today0() + 30 * DAY), yearly: false, emo: EMO[0] };
  sheet(isNew ? tx('Yeni gün', 'New event') : tx('Düzenle', 'Edit'), b => {
    const emoBox = h('div', { class: 'chips' }, ...EMO.map(e => { const c = h('button', { class: 'chip' + (ev.emo === e ? ' on' : '') }, e); c.onclick = () => { ev.emo = e; [...emoBox.children].forEach(x => x.classList.remove('on')); c.classList.add('on'); }; return c; }));
    b.append(textField(tx('Ad', 'Name'), ev.name, v => ev.name = v, { ph: tx('Doğum günü, düğün, tatil...', 'Birthday, wedding, holiday...') }),
      textField(tx('Tarih', 'Date'), ev.date, v => ev.date = v, { type: 'date' }),
      seg([{ v: false, t: tx('Tek sefer', 'One-off') }, { v: true, t: tx('Her yıl', 'Every year') }], ev.yearly, v => ev.yearly = v), emoBox,
      btn(tx('Kaydet', 'Save'), () => {
        if (!ev.name.trim() || !ev.date) return toast(tx('Ad ve tarih girin', 'Enter a name and date'));
        const L = app.S.events, i = L.findIndex(x => x.id === ev.id); if (i >= 0) L[i] = ev; else L.push(ev);
        save(); closeSheet(); rerender();
      }),
      !isNew ? btn(tx('Sil', 'Delete'), async () => { closeSheet(); if (await confirmBox(tx('Silinsin mi?', 'Delete?'), tx('Sil', 'Delete'))) { app.S.events = app.S.events.filter(x => x.id !== ev.id); save(); rerender(); } }, 'ghost') : null);
  });
}

function renderList(page) {
  const L = app.S.events, T = today0();
  page.append(btn(tx('+ Yeni gün ekle', '+ Add event'), () => editEvent()));
  if (!L.length) return page.append(empty(ICONS.list, tx('Doğum günleri, yıl dönümleri, tatiller... Kaç gün kaldığını ya da kaç gün geçtiğini burada görün.', 'Birthdays, anniversaries, holidays... see how many days are left or have passed.')));
  const items = L.map(ev => { const t = nextOcc(ev); return { ev, t, d: Math.round((t - T) / DAY) }; }).sort((a, b) => (a.d < 0) - (b.d < 0) || Math.abs(a.d) - Math.abs(b.d));
  const top = items.find(x => x.d >= 0);
  if (top) page.append(card(null, big(top.ev.emo + ' ' + top.ev.name, top.d === 0 ? tx('Bugün!', 'Today!') : tx(`${top.d} gün`, `${top.d} days`), fmt.date(top.t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })),
    top.d > 0 ? rows([[tx('Kalan', 'Left'), ymdText(ymd(T, top.t))], [tx('Hafta', 'Weeks'), fmt.num(top.d / 7, 1)]]) : null,
    shareBtn(() => tx(`${top.ev.name}: ${top.d === 0 ? 'bugün!' : top.d + ' gün kaldı'} (${fmt.date(top.t)})`, `${top.ev.name}: ${top.d === 0 ? 'today!' : top.d + ' days left'} (${fmt.date(top.t)})`))));
  const list = h('div', { class: 'list' });
  items.forEach(x => list.append(h('div', { class: 'item', onclick: () => editEvent(x.ev) }, h('div', { class: 'ic' }, x.ev.emo),
    h('div', { class: 'tx' }, h('b', {}, x.ev.name), h('small', {}, fmt.date(x.t) + (x.ev.yearly ? tx(' · her yıl', ' · yearly') : ''))),
    h('div', { class: 'rt' }, x.d === 0 ? tx('Bugün', 'Today') : x.d > 0 ? tx(`${x.d} gün kaldı`, `${x.d} days left`) : tx(`${-x.d} gün geçti`, `${-x.d} days ago`)))));
  page.append(list);
}

function renderDiff(page) {
  const f = app.S.diff, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    let a = parse(f.a), b = parse(f.b); if (!isFinite(a) || !isFinite(b)) return;
    if (a > b) [a, b] = [b, a];
    const days = Math.round((b - a) / DAY) + (f.incl ? 1 : 0);
    let work = 0; for (let t = a; t <= b - (f.incl ? 0 : DAY); t += DAY) { const w = new Date(t).getDay(); if (w && w !== 6) work++; }
    out.append(card(null, big(tx('Aradaki süre', 'Difference'), tx(`${fmt.num(days)} gün`, `${fmt.num(days)} days`), ymdText(ymd(a, b))),
      rows([[tx('Hafta', 'Weeks'), fmt.num(days / 7, 2)], [tx('Ay (yaklaşık)', 'Months (approx.)'), fmt.num(days / 30.44, 2)], [tx('Hafta içi gün', 'Weekdays'), fmt.num(work)], [tx('Saat', 'Hours'), fmt.num(days * 24)]])));
  };
  page.append(card(null, h('div', { class: 'row2' }, textField(tx('Başlangıç', 'Start'), f.a, v => { f.a = v; update(); }, { type: 'date' }), textField(tx('Bitiş', 'End'), f.b, v => { f.b = v; update(); }, { type: 'date' })),
    seg([{ v: false, t: tx('Bitiş günü hariç', 'Exclude end day') }, { v: true, t: tx('Bitiş günü dahil', 'Include end day') }], f.incl, v => { f.incl = v; update(); })), out);
  update();
}

function renderAdd(page) {
  const f = app.S.add, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    const a = parse(f.from); if (!isFinite(a) || !isFinite(f.n)) return;
    const d = new Date(a), n = f.n * (f.sign === '-' ? -1 : 1);
    if (f.unit === 'd') d.setDate(d.getDate() + n); else if (f.unit === 'w') d.setDate(d.getDate() + n * 7); else if (f.unit === 'm') d.setMonth(d.getMonth() + n); else if (f.unit === 'y') d.setFullYear(d.getFullYear() + n);
    else { let k = Math.abs(n); const s = Math.sign(n) || 1; while (k > 0) { d.setDate(d.getDate() + s); const w = d.getDay(); if (w && w !== 6) k--; } }
    out.append(card(null, big(tx('Sonuç tarihi', 'Resulting date'), fmt.date(d), fmt.date(d, { weekday: 'long' }))));
  };
  page.append(card(null, textField(tx('Başlangıç tarihi', 'Start date'), f.from, v => { f.from = v; update(); }, { type: 'date' }),
    seg([{ v: '+', t: tx('Ekle', 'Add') }, { v: '-', t: tx('Çıkar', 'Subtract') }], f.sign, v => { f.sign = v; update(); }),
    numField(tx('Miktar', 'Amount'), f.n, v => { f.n = Math.round(v || 0); update(); }, { int: true }),
    seg([{ v: 'd', t: tx('Gün', 'Days') }, { v: 'b', t: tx('İş günü', 'Workdays') }, { v: 'w', t: tx('Hafta', 'Weeks') }, { v: 'm', t: tx('Ay', 'Months') }, { v: 'y', t: tx('Yıl', 'Years') }], f.unit, v => { f.unit = v; update(); })), out);
  update();
}

const T0 = today0();
startApp({
  id: 'gunsayaci', title: { tr: 'Gün Sayacı', en: 'Day Counter' }, color: '#7c3aed', color2: '#6d28d9', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/gunsayaci/gizlilik.html',
  defaults: { events: [], diff: { a: toISO(T0), b: toISO(T0 + 100 * DAY), incl: false }, add: { from: toISO(T0), sign: '+', n: 90, unit: 'd' } },
  tabs: [
    { id: 'list', icon: ICONS.list, label: { tr: 'Günlerim', en: 'My days' }, render: renderList },
    { id: 'diff', icon: ICONS.diff, label: { tr: 'Tarih farkı', en: 'Difference' }, render: renderDiff },
    { id: 'add', icon: ICONS.add, label: { tr: 'Gün ekle', en: 'Add days' }, render: renderAdd }
  ]
});
