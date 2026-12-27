// Yaş ve Tarih — yaş, iki tarih arası, tarihe gün ekleme
import { startApp, app, save, h, card, numField, seg, big, rows, shareBtn, fmt, rerender, textField, toggle } from './ui.js';
import { tx, getLang } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M7 2h2v2h6V2h2v2h3v18H4V4h3zm-1 8v10h12V10zm6 1.5c1.5 1.6 2 2.6 2 3.5a2 2 0 1 1-4 0c0-.9.5-1.9 2-3.5z"/></svg>',
  cake: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2c1.2 1.4 1.6 2.3 1.6 3a1.6 1.6 0 1 1-3.2 0c0-.7.4-1.6 1.6-3zM11 8h2v3h6a2 2 0 0 1 2 2v8H3v-8a2 2 0 0 1 2-2h6z"/></svg>',
  range: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 2h2v2h6V2h2v2h3v18H4V4h3zm-1 8v10h12V10zm1 3h4v2H7zm6 3h4v2h-4z"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg>'
};
const DAY = 86400000;
const parse = s => { const [y, m, d] = String(s || '').split('-').map(Number); return y ? new Date(y, m - 1, d) : null; };
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); };
const dim = (y, m) => new Date(y, m + 1, 0).getDate();
const daysBetween = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAY);
// a <= b varsayımıyla yıl/ay/gün farkı
export function ymd(a, b) {
  let y = b.getFullYear() - a.getFullYear(), m = b.getMonth() - a.getMonth(), d = b.getDate() - a.getDate();
  if (d < 0) { m--; d += dim(b.getFullYear(), b.getMonth() - 1); }
  if (m < 0) { y--; m += 12; }
  return { y, m, d };
}
export function addTo(d, n, unit) {
  const r = new Date(d);
  if (unit === 'd') r.setDate(r.getDate() + n);
  else if (unit === 'w') r.setDate(r.getDate() + 7 * n);
  else { const months = unit === 'm' ? n : 12 * n; const day = r.getDate(); r.setDate(1); r.setMonth(r.getMonth() + months); r.setDate(Math.min(day, dim(r.getFullYear(), r.getMonth()))); }
  return r;
}
// Sabit tarihli resmî tatiller (dini bayramlar her yıl değiştiği için dahil değil)
const FIXED = ['01-01', '04-23', '05-01', '05-19', '07-15', '08-30', '10-29'];
export function workDays(a, b, holidays) {
  let n = 0; const s = a <= b ? a : b, e = a <= b ? b : a;
  for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
    const w = d.getDay(); if (w === 0 || w === 6) continue;
    if (holidays && FIXED.includes(iso(d).slice(5))) continue;
    n++;
  }
  return n;
}
const wd = d => d.toLocaleDateString(getLang() === 'tr' ? 'tr-TR' : 'en-US', { weekday: 'long' });
const long = d => fmt.date(d) + ', ' + wd(d);
const ymdText = o => tx(`${o.y} yıl ${o.m} ay ${o.d} gün`, `${o.y} years ${o.m} months ${o.d} days`);
const ZOD = [[120, 'Oğlak', 'Capricorn'], [219, 'Kova', 'Aquarius'], [320, 'Balık', 'Pisces'], [420, 'Koç', 'Aries'], [521, 'Boğa', 'Taurus'], [621, 'İkizler', 'Gemini'], [722, 'Yengeç', 'Cancer'], [823, 'Aslan', 'Leo'], [923, 'Başak', 'Virgo'], [1023, 'Terazi', 'Libra'], [1122, 'Akrep', 'Scorpio'], [1222, 'Yay', 'Sagittarius'], [1232, 'Oğlak', 'Capricorn']];
const zodiac = d => { const k = (d.getMonth() + 1) * 100 + d.getDate(); const z = ZOD.find(x => k < x[0]); return getLang() === 'tr' ? z[1] : z[2]; };
const dateField = (label, val, on) => { const el = textField(label, val, on, { type: 'date' }); el.querySelector('input').max = '2200-12-31'; return el; };

function renderAge(page) {
  const f = app.S.age, out = h('div');
  const upd = () => {
    save(); out.innerHTML = '';
    const b = parse(f.birth), t = parse(f.at) || today();
    if (!b || b > t) { out.append(card(null, h('p', { class: 'muted center' }, tx('Doğum tarihinizi girin.', 'Enter your date of birth.')))); return; }
    const a = ymd(b, t), days = daysBetween(b, t);
    let nb = new Date(t.getFullYear(), b.getMonth(), Math.min(b.getDate(), dim(t.getFullYear(), b.getMonth())));
    if (nb < t) nb = new Date(t.getFullYear() + 1, b.getMonth(), Math.min(b.getDate(), dim(t.getFullYear() + 1, b.getMonth())));
    const left = daysBetween(t, nb);
    out.append(card(null, big(tx('Yaşınız', 'Your age'), tx(`${a.y} yaş`, `${a.y} years`), tx(`${a.m} ay ${a.d} gün`, `${a.m} months ${a.d} days`)),
      rows([
        [tx('Toplam ay', 'Total months'), fmt.num(a.y * 12 + a.m, 0)],
        [tx('Toplam hafta', 'Total weeks'), fmt.num(Math.floor(days / 7), 0)],
        [tx('Toplam gün', 'Total days'), fmt.num(days, 0)],
        [tx('Toplam saat (yaklaşık)', 'Total hours (approx.)'), fmt.num(days * 24, 0)],
        [tx('Doğduğunuz gün', 'Day you were born'), wd(b)],
        [tx('Burç', 'Star sign'), zodiac(b)],
        [tx('Sonraki doğum günü', 'Next birthday'), left === 0 ? tx('Bugün! 🎂', 'Today! 🎂') : tx(`${left} gün sonra`, `in ${left} days`), 'hl'],
        [tx('O gün', 'That day'), long(nb)]
      ]),
      shareBtn(() => tx(`${fmt.date(b)} doğumlu: ${ymdText(a)} (${fmt.num(days, 0)} gün)`, `Born ${fmt.date(b)}: ${ymdText(a)} (${fmt.num(days, 0)} days)`))));
  };
  page.append(card(null,
    dateField(tx('Doğum tarihi', 'Date of birth'), f.birth, v => { f.birth = v; upd(); }),
    dateField(tx('Hesaplama tarihi (boşsa bugün)', 'Calculate on (blank = today)'), f.at, v => { f.at = v; upd(); })), out);
  upd();
}

function renderDiff(page) {
  const f = app.S.diff, out = h('div');
  const upd = () => {
    save(); out.innerHTML = '';
    let a = parse(f.a), b = parse(f.b);
    if (!a || !b) return;
    const neg = b < a; if (neg) [a, b] = [b, a];
    const o = ymd(a, b), days = daysBetween(a, b) + (f.incl ? 1 : 0);
    const wdays = workDays(a, f.incl ? b : new Date(b.getTime() - DAY), f.hol);
    out.append(card(null, big(tx('Aradaki süre', 'Time between'), tx(`${fmt.num(days, 0)} gün`, `${fmt.num(days, 0)} days`), ymdText(o)),
      rows([
        [tx('Hafta', 'Weeks'), tx(`${Math.floor(days / 7)} hafta ${days % 7} gün`, `${Math.floor(days / 7)} weeks ${days % 7} days`)],
        [tx('Ay (toplam)', 'Months (total)'), fmt.num(o.y * 12 + o.m, 0) + tx(` ay ${o.d} gün`, ` months ${o.d} days`)],
        [tx('İş günü (hafta içi)', 'Working days (Mon–Fri)'), fmt.num(Math.max(0, wdays), 0), 'hl'],
        [tx('Saat', 'Hours'), fmt.num(days * 24, 0)],
        [tx('Başlangıç', 'Start'), long(a)], [tx('Bitiş', 'End'), long(b)]
      ]),
      f.hol ? h('p', { class: 'muted small' }, tx('İş günü hesabında sabit tarihli resmî tatiller (1 Ocak, 23 Nisan, 1 Mayıs, 19 Mayıs, 15 Temmuz, 30 Ağustos, 29 Ekim) düşülür. Ramazan ve Kurban Bayramı her yıl değiştiği için dahil değildir.', 'Fixed public holidays (Jan 1, Apr 23, May 1, May 19, Jul 15, Aug 30, Oct 29) are excluded from working days. Religious holidays move every year and are not included.')) : null,
      shareBtn(() => tx(`${fmt.date(a)} – ${fmt.date(b)}: ${fmt.num(days, 0)} gün (${ymdText(o)}), ${wdays} iş günü`, `${fmt.date(a)} – ${fmt.date(b)}: ${fmt.num(days, 0)} days (${ymdText(o)}), ${wdays} working days`))));
  };
  page.append(card(null,
    h('div', { class: 'row2' }, dateField(tx('Başlangıç', 'Start date'), f.a, v => { f.a = v; upd(); }), dateField(tx('Bitiş', 'End date'), f.b, v => { f.b = v; upd(); })),
    toggle(tx('Bitiş gününü de say', 'Include the end date'), f.incl, v => { f.incl = v; upd(); }),
    toggle(tx('Resmî tatilleri iş gününden düş', 'Exclude public holidays from working days'), f.hol, v => { f.hol = v; upd(); })), out);
  upd();
}

function renderAdd(page) {
  const f = app.S.add, out = h('div');
  const upd = () => {
    save(); out.innerHTML = '';
    const d = parse(f.d); if (!d || !isFinite(f.n)) return;
    const r = addTo(d, f.sign * Math.round(f.n), f.u);
    out.append(card(null, big(tx('Sonuç', 'Result'), fmt.date(r), wd(r)),
      rows([[tx('Bugünden uzaklık', 'From today'), (() => { const k = daysBetween(today(), r); return k === 0 ? tx('Bugün', 'Today') : k > 0 ? tx(`${k} gün sonra`, `in ${k} days`) : tx(`${-k} gün önce`, `${-k} days ago`); })()]]),
      shareBtn(() => `${fmt.date(d)} ${f.sign > 0 ? '+' : '−'} ${Math.round(f.n)} ${unitName(f.u)} = ${long(r)}`)));
  };
  const unitName = u => ({ d: tx('gün', 'days'), w: tx('hafta', 'weeks'), m: tx('ay', 'months'), y: tx('yıl', 'years') })[u];
  page.append(card(null,
    dateField(tx('Tarih', 'Date'), f.d, v => { f.d = v; upd(); }),
    seg([{ v: 1, t: tx('+ Ekle', '+ Add') }, { v: -1, t: tx('− Çıkar', '− Subtract') }], f.sign, v => { f.sign = v; upd(); }),
    numField(tx('Miktar', 'Amount'), fmt.num(f.n), v => { f.n = v; upd(); }, { int: true }),
    seg(['d', 'w', 'm', 'y'].map(u => ({ v: u, t: unitName(u) })), f.u, v => { f.u = v; upd(); }),
    h('div', { class: 'chips' }, ...[[30, 'd'], [45, 'd'], [90, 'd'], [180, 'd'], [1, 'y']].map(([n, u]) => h('button', { class: 'chip', onclick: () => { f.n = n; f.u = u; f.sign = 1; rerender(); } }, `+${n} ${unitName(u)}`)))), out);
  upd();
}

const T0 = iso(today());
startApp({
  id: 'yas', title: { tr: 'Yaş ve Tarih', en: 'Age & Date' }, color: '#e11d48', color2: '#db2777', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/yas/gizlilik.html',
  defaults: { age: { birth: '1990-05-19', at: '' }, diff: { a: T0, b: iso(addTo(today(), 100, 'd')), incl: false, hol: true }, add: { d: T0, n: 90, u: 'd', sign: 1 } },
  tabs: [
    { id: 'age', icon: ICONS.cake, label: { tr: 'Yaş', en: 'Age' }, render: renderAge },
    { id: 'diff', icon: ICONS.range, label: { tr: 'Tarih farkı', en: 'Between' }, render: renderDiff },
    { id: 'add', icon: ICONS.plus, label: { tr: 'Gün ekle', en: 'Add days' }, render: renderAdd }
  ]
});
