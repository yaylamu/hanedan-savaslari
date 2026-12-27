// Abonelik Takip — dijital ve ev abonelikleri, aylık/yıllık toplam, yenileme günü hatırlatması, kategori dağılımı
import { startApp, app, save, h, card, numField, btn, fmt, rerender, toast, textField, empty, sheet, closeSheet, confirmBox, big, rows, seg, selectField } from './ui.js';
import { tx } from './i18n.js';
import { notify } from './platform.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 4V1L8 5l4 4V6a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 4V1L8 5l4 4V6a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 2h2v2h6V2h2v2h3v18H4V4h3zm-1 8v10h12V10z"/></svg>',
  pie: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M11 2v20a10 10 0 0 1 0-20zm2 0v9h9a10 10 0 0 0-9-9zm0 11v9a10 10 0 0 0 9-9z"/></svg>'
};
const CATS = [['dizi', '🎬', 'Dizi & film', 'Video'], ['muzik', '🎵', 'Müzik', 'Music'], ['oyun', '🎮', 'Oyun', 'Gaming'], ['bulut', '☁️', 'Bulut & yazılım', 'Cloud & software'], ['internet', '📶', 'İnternet & telefon', 'Internet & phone'], ['spor', '🏋️', 'Spor salonu', 'Gym'], ['haber', '📰', 'Haber & dergi', 'News'], ['diger', '📦', 'Diğer', 'Other']];
const PRESETS = [['Netflix', 'dizi'], ['YouTube Premium', 'dizi'], ['Disney+', 'dizi'], ['Amazon Prime', 'dizi'], ['Spotify', 'muzik'], ['Apple Music', 'muzik'], ['iCloud+', 'bulut'], ['Google One', 'bulut'], ['PlayStation Plus', 'oyun'], ['Xbox Game Pass', 'oyun'], ['Ev interneti', 'internet'], ['Cep telefonu', 'internet'], ['Spor salonu', 'spor']];
const monthly = s => s.cycle === 'y' ? s.price / 12 : s.cycle === 'w' ? s.price * 52 / 12 : s.price;
function nextDate(s) {
  const T = new Date(); T.setHours(0, 0, 0, 0); const d = new Date(T.getFullYear(), T.getMonth(), Math.min(s.day, 28));
  if (s.cycle === 'y') { d.setMonth((s.month || 1) - 1); if (d < T) d.setFullYear(d.getFullYear() + 1); }
  else if (d < T) d.setMonth(d.getMonth() + 1);
  return d;
}
async function applyNotifs() {
  await notify.cancel(Array.from({ length: 100 }, (_, i) => 2000 + i));
  const items = []; app.S.subs.forEach((s, i) => { if (!s.remind) return; const d = nextDate(s); d.setDate(d.getDate() - 1); d.setHours(10, 0, 0, 0); if (d > new Date()) items.push({ id: 2000 + i, title: tx('Yarın yenileniyor', 'Renews tomorrow'), body: `${s.name} · ${fmt.money(s.price)}`, at: d }); });
  if (items.length && await notify.ask()) await notify.schedule(items);
}

function editSub(s) {
  const isNew = !s; s = s ? { ...s } : { id: Date.now(), name: '', price: NaN, cycle: 'm', day: new Date().getDate(), month: new Date().getMonth() + 1, cat: 'dizi', remind: true };
  sheet(isNew ? tx('Abonelik ekle', 'Add subscription') : tx('Düzenle', 'Edit'), b => {
    b.append(isNew ? h('div', { class: 'chips' }, ...PRESETS.map(([n, c]) => h('button', { class: 'chip', onclick: e => { s.name = n; s.cat = c; b.querySelector('input').value = n; } }, n))) : null,
      textField(tx('Ad', 'Name'), s.name, v => s.name = v),
      h('div', { class: 'row2' }, numField(tx('Ücret', 'Price'), isFinite(s.price) ? fmt.num(s.price) : '', v => s.price = v, { suffix: '₺' }), selectField(tx('Kategori', 'Category'), CATS.map(c => ({ v: c[0], t: `${c[1]} ${tx(c[2], c[3])}` })), s.cat, v => s.cat = v)),
      seg([{ v: 'w', t: tx('Haftalık', 'Weekly') }, { v: 'm', t: tx('Aylık', 'Monthly') }, { v: 'y', t: tx('Yıllık', 'Yearly') }], s.cycle, v => s.cycle = v),
      h('div', { class: 'row2' }, numField(tx('Ödeme günü', 'Billing day'), s.day, v => s.day = Math.min(31, Math.max(1, Math.round(v || 1))), { int: true }), numField(tx('Ay (yıllık için)', 'Month (yearly)'), s.month, v => s.month = Math.min(12, Math.max(1, Math.round(v || 1))), { int: true })),
      seg([{ v: true, t: tx('1 gün önce hatırlat', 'Remind 1 day before') }, { v: false, t: tx('Hatırlatma yok', 'No reminder') }], s.remind, v => s.remind = v),
      btn(tx('Kaydet', 'Save'), async () => { if (!s.name.trim() || !(s.price > 0)) return toast(tx('Ad ve ücret girin', 'Enter name and price')); const L = app.S.subs, i = L.findIndex(x => x.id === s.id); if (i >= 0) L[i] = s; else L.push(s); save(); closeSheet(); await applyNotifs(); rerender(); }),
      !isNew ? btn(tx('Sil', 'Delete'), async () => { closeSheet(); if (await confirmBox(tx(`${s.name} silinsin mi?`, `Delete ${s.name}?`), tx('Sil', 'Delete'))) { app.S.subs = app.S.subs.filter(x => x.id !== s.id); save(); await applyNotifs(); rerender(); } }, 'ghost') : null);
  });
}

function renderList(page) {
  const S = app.S, m = S.subs.reduce((a, s) => a + monthly(s), 0);
  page.append(card(null, big(tx('Aylık toplam', 'Monthly total'), fmt.money(m), tx(`Yılda ${fmt.money(m * 12)}`, `${fmt.money(m * 12)} a year`)), btn(tx('+ Abonelik ekle', '+ Add subscription'), () => editSub())));
  if (!S.subs.length) return page.append(empty(ICONS.list, tx('Netflix, Spotify, internet, spor salonu… Tüm aboneliklerinizi ekleyin, ayda ne kadar ödediğinizi görün.', 'Add all your subscriptions to see what you pay each month.')));
  const T = new Date(); T.setHours(0, 0, 0, 0);
  const list = h('div', { class: 'list' });
  [...S.subs].sort((a, b) => nextDate(a) - nextDate(b)).forEach(s => { const d = nextDate(s), days = Math.round((d - T) / 864e5), c = CATS.find(x => x[0] === s.cat) || CATS[7];
    list.append(h('div', { class: 'item', onclick: () => editSub(s) }, h('div', { class: 'ic' }, c[1]),
      h('div', { class: 'tx' }, h('b', {}, s.name), h('small', {}, days === 0 ? tx('Bugün yenileniyor', 'Renews today') : tx(`${days} gün sonra · ${fmt.date(d, { day: 'numeric', month: 'short' })}`, `in ${days} days · ${fmt.date(d, { day: 'numeric', month: 'short' })}`))),
      h('div', { class: 'rt' }, h('div', {}, fmt.money(s.price)), h('small', { class: 'muted' }, { w: tx('/hafta', '/wk'), m: tx('/ay', '/mo'), y: tx('/yıl', '/yr') }[s.cycle])))); });
  page.append(list);
}

function renderCal(page) {
  const S = app.S, T = new Date(), y = T.getFullYear(), mo = T.getMonth(), first = new Date(y, mo, 1), days = new Date(y, mo + 1, 0).getDate(), off = (first.getDay() + 6) % 7;
  const byDay = {}; S.subs.forEach(s => { if (s.cycle === 'y' && (s.month || 1) - 1 !== mo) return; const d = Math.min(s.day, days); (byDay[d] = byDay[d] || []).push(s); });
  const cells = []; for (let i = 0; i < off; i++) cells.push(h('div')); for (let d = 1; d <= days; d++) { const L = byDay[d] || []; cells.push(h('div', { style: { aspectRatio: '1', borderRadius: '10px', padding: '4px', fontSize: '12px', background: L.length ? 'var(--accent)' : 'var(--line,#eef0f3)', color: L.length ? '#fff' : 'inherit', opacity: d < T.getDate() ? 0.5 : 1, border: d === T.getDate() ? '2px solid currentColor' : 'none' } }, h('b', {}, d), L.length ? h('div', { style: { fontSize: '10px' } }, fmt.num(L.reduce((a, s) => a + s.price, 0), 0) + '₺') : null)); }
  page.append(card(fmt.date(T, { month: 'long', year: 'numeric' }), h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: '4px' } }, ...[tx('Pt', 'Mo'), tx('Sa', 'Tu'), tx('Ça', 'We'), tx('Pe', 'Th'), tx('Cu', 'Fr'), tx('Ct', 'Sa'), tx('Pz', 'Su')].map(x => h('small', { class: 'muted center' }, x)), ...cells)));
  const rest = S.subs.filter(s => { if (s.cycle === 'y' && (s.month || 1) - 1 !== mo) return false; return Math.min(s.day, days) >= T.getDate(); }).reduce((a, s) => a + s.price, 0);
  page.append(card(null, rows([[tx('Bu ay kalan ödemeler', 'Still to pay this month'), fmt.money(rest), 'hl']])));
}

function renderPie(page) {
  const S = app.S; if (!S.subs.length) return page.append(empty(ICONS.pie, tx('Abonelik ekledikçe kategorilere göre dağılım burada görünür.', 'Category breakdown appears as you add subscriptions.')));
  const tot = {}; S.subs.forEach(s => tot[s.cat] = (tot[s.cat] || 0) + monthly(s)); const all = Object.values(tot).reduce((a, b) => a + b, 0);
  const cols = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6', '#64748b']; let acc = 0;
  const ent = Object.entries(tot).sort((a, b) => b[1] - a[1]);
  const grad = ent.map(([c, v], i) => { const a0 = acc / all * 360; acc += v; return `${cols[i % 8]} ${a0}deg ${acc / all * 360}deg`; }).join(',');
  page.append(card(tx('Aylık harcama dağılımı', 'Monthly spend by category'), h('div', { class: 'pie', style: { background: `conic-gradient(${grad})` } }),
    rows(ent.map(([c, v], i) => { const k = CATS.find(x => x[0] === c) || CATS[7]; return [`${k[1]} ${tx(k[2], k[3])}`, `${fmt.money(v)} · %${fmt.num(v / all * 100, 0)}`]; }))),
    card(null, h('p', { class: 'muted small' }, tx('İpucu: Son bir ayda hiç kullanmadığınız abonelikleri iptal ederek yılda ', 'Tip: cancelling what you haven\'t used in a month could save ') + fmt.money(Math.min(...S.subs.map(monthly)) * 12) + tx(' ve üzeri tasarruf edebilirsiniz.', ' a year or more.'))));
}

startApp({
  id: 'abonelik', title: { tr: 'Abonelik Takip', en: 'Subscription Tracker' }, color: '#7c3aed', color2: '#6d28d9', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/abonelik/gizlilik.html',
  defaults: { subs: [] },
  tabs: [
    { id: 'list', icon: ICONS.list, label: { tr: 'Aboneliklerim', en: 'Subscriptions' }, render: renderList },
    { id: 'cal', icon: ICONS.cal, label: { tr: 'Takvim', en: 'Calendar' }, render: renderCal },
    { id: 'pie', icon: ICONS.pie, label: { tr: 'Dağılım', en: 'Breakdown' }, render: renderPie }
  ]
});
