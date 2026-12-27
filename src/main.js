// Yüzde Hesaplama — yüzde, değişim, indirim, kâr marjı
import { startApp, app, save, h, card, numField, seg, big, rows, shareBtn, fmt, rerender } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M7.5 4a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zm9 9a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM17.6 4 19 5.4 6.4 20 5 18.6z"/></svg>',
  pct: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6zm10 10a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM17.6 4 19 5.4 6.4 20 5 18.6z"/></svg>',
  tag: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 3h9l9 9-9 9-9-9zm4.5 3a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/></svg>',
  chart: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 3h2v16h16v2H3zm4 10h3v4H7zm5-4h3v8h-3zm5-5h3v13h-3z"/></svg>'
};
export const P = {
  of: (p, x) => x * p / 100,
  whatPct: (a, b) => (b ? a / b * 100 : NaN),
  change: (a, b) => (a ? (b - a) / Math.abs(a) * 100 : NaN),
  addPct: (x, p) => x * (1 + p / 100),
  subPct: (x, p) => x * (1 - p / 100),
  margin: (cost, price) => (price ? (price - cost) / price * 100 : NaN),
  markup: (cost, price) => (cost ? (price - cost) / cost * 100 : NaN)
};
const n = v => (isFinite(v) ? fmt.num(v, 4) : '—');
const np = v => (isFinite(v) ? fmt.num(v, 2) : '—');

// Tek satırlık hesap kartı: alanlar + canlı sonuç
function mini(title, fields, calc, explain) {
  const res = h('div', { class: 'big sm' });
  const vals = fields.map(f => f.v);
  const upd = () => { save(); const r = calc(...vals); res.innerHTML = ''; res.append(h('span', {}, explain(...vals)), h('b', {}, r)); };
  const el = card(title, h('div', { class: 'row2' }, ...fields.map((f, i) => numField(f.label, fmt.num(f.v), v => { vals[i] = v; f.set(v); upd(); }, { suffix: f.suf }))), res);
  upd();
  return el;
}

function renderPct(page) {
  const s = app.S.p;
  page.append(
    mini(tx('Bir sayının yüzdesi', 'Percent of a number'), [
      { label: tx('Yüzde', 'Percent'), v: s.a1, set: v => s.a1 = v, suf: '%' },
      { label: tx('Sayı', 'Number'), v: s.a2, set: v => s.a2 = v }],
      (p, x) => n(P.of(p, x)), (p, x) => tx(`${n(x)} sayısının %${n(p)}'i`, `${n(p)}% of ${n(x)}`)),
    mini(tx('Yüzde kaçı?', 'What percent?'), [
      { label: tx('Sayı', 'Number'), v: s.b1, set: v => s.b1 = v },
      { label: tx('Toplam', 'Total'), v: s.b2, set: v => s.b2 = v }],
      (a, b) => '%' + np(P.whatPct(a, b)), (a, b) => tx(`${n(a)}, ${n(b)} sayısının`, `${n(a)} is this share of ${n(b)}`)),
    mini(tx('Yüzde değişim', 'Percent change'), [
      { label: tx('Eski değer', 'Old value'), v: s.c1, set: v => s.c1 = v },
      { label: tx('Yeni değer', 'New value'), v: s.c2, set: v => s.c2 = v }],
      (a, b) => { const c = P.change(a, b); return isFinite(c) ? (c > 0 ? '+' : '') + '%' + np(c) : '—'; }, (a, b) => tx(`${n(a)} → ${n(b)} ${b >= a ? 'artış' : 'azalış'}`, `${n(a)} → ${n(b)} ${b >= a ? 'increase' : 'decrease'}`)),
    mini(tx('Yüzde ekle', 'Add a percentage'), [
      { label: tx('Sayı', 'Number'), v: s.d1, set: v => s.d1 = v },
      { label: tx('Yüzde', 'Percent'), v: s.d2, set: v => s.d2 = v, suf: '%' }],
      (x, p) => n(P.addPct(x, p)), (x, p) => tx(`${n(x)} + %${n(p)}`, `${n(x)} + ${n(p)}%`)),
    mini(tx('Yüzde çıkar', 'Subtract a percentage'), [
      { label: tx('Sayı', 'Number'), v: s.e1, set: v => s.e1 = v },
      { label: tx('Yüzde', 'Percent'), v: s.e2, set: v => s.e2 = v, suf: '%' }],
      (x, p) => n(P.subPct(x, p)), (x, p) => tx(`${n(x)} − %${n(p)}`, `${n(x)} − ${n(p)}%`)));
}

function renderDiscount(page) {
  const f = app.S.d, out = h('div');
  const upd = () => {
    save(); out.innerHTML = '';
    if (!(f.price > 0)) return;
    const p1 = P.subPct(f.price, f.d1 || 0), fin = f.two ? P.subPct(p1, f.d2 || 0) : p1;
    const saved = f.price - fin, eff = P.whatPct(saved, f.price);
    out.append(card(null, big(tx('İndirimli fiyat', 'Sale price'), fmt.money(fin), tx(`${fmt.money(saved)} kazanç`, `You save ${fmt.money(saved)}`)),
      rows([[tx('Etiket fiyatı', 'Original price'), fmt.money(f.price)], [tx(`%${n(f.d1 || 0)} indirim`, `${n(f.d1 || 0)}% off`), '−' + fmt.money(f.price - p1), 'neg'],
        f.two ? [tx(`Ek %${n(f.d2 || 0)} indirim`, `Extra ${n(f.d2 || 0)}% off`), '−' + fmt.money(p1 - fin), 'neg'] : null,
        [tx('Toplam indirim oranı', 'Total discount'), '%' + np(eff)], [tx('Ödenecek', 'You pay'), fmt.money(fin), 'hl']]),
      f.two ? h('p', { class: 'muted small' }, tx(`Art arda %${n(f.d1)} ve %${n(f.d2)} indirim, %${n(f.d1 + f.d2)} değil %${np(eff)} indirime eşittir.`, `${n(f.d1)}% then ${n(f.d2)}% off equals ${np(eff)}% off, not ${n(f.d1 + f.d2)}%.`)) : null,
      shareBtn(() => tx(`${fmt.money(f.price)} → ${fmt.money(fin)} (%${np(eff)} indirim)`, `${fmt.money(f.price)} → ${fmt.money(fin)} (${np(eff)}% off)`))));
  };
  page.append(card(null,
    numField(tx('Etiket fiyatı', 'Original price'), fmt.num(f.price), v => { f.price = v; upd(); }, { suffix: '₺', money: true }),
    numField(tx('İndirim', 'Discount'), fmt.num(f.d1), v => { f.d1 = v; upd(); }, { prefix: '%' }),
    h('div', { class: 'chips' }, ...[10, 20, 25, 30, 40, 50, 70].map(d => h('button', { class: 'chip', onclick: () => { f.d1 = d; rerender(); } }, '%' + d))),
    seg([{ v: false, t: tx('Tek indirim', 'Single discount') }, { v: true, t: tx('Ek indirim var', 'Extra discount') }], f.two, v => { f.two = v; rerender(); }),
    f.two ? numField(tx('Ek indirim (sepette)', 'Extra discount (at checkout)'), fmt.num(f.d2), v => { f.d2 = v; upd(); }, { prefix: '%' }) : null), out);
  upd();
}

function renderProfit(page) {
  const f = app.S.m, out = h('div');
  const upd = () => {
    save(); out.innerHTML = '';
    if (f.mode === 'price') {
      if (!(f.cost > 0) || !(f.price > 0)) return;
      const profit = f.price - f.cost;
      out.append(card(null, big(tx('Kâr marjı', 'Profit margin'), '%' + np(P.margin(f.cost, f.price)), tx(`Kâr ${fmt.money(profit)}`, `Profit ${fmt.money(profit)}`)),
        rows([[tx('Maliyet', 'Cost'), fmt.money(f.cost)], [tx('Satış fiyatı', 'Selling price'), fmt.money(f.price)], [tx('Kâr', 'Profit'), fmt.money(profit), profit < 0 ? 'neg' : ''], [tx('Kâr marjı (satışa göre)', 'Margin (on price)'), '%' + np(P.margin(f.cost, f.price)), 'hl'], [tx('Kâr oranı / markup (maliyete göre)', 'Markup (on cost)'), '%' + np(P.markup(f.cost, f.price))]]),
        shareBtn(() => tx(`Maliyet ${fmt.money(f.cost)}, satış ${fmt.money(f.price)}: marj %${n(P.margin(f.cost, f.price))}, markup %${n(P.markup(f.cost, f.price))}`, `Cost ${fmt.money(f.cost)}, price ${fmt.money(f.price)}: margin ${n(P.margin(f.cost, f.price))}%, markup ${n(P.markup(f.cost, f.price))}%`))));
    } else {
      if (!(f.cost > 0) || !(f.target >= 0)) return;
      const byMargin = f.target < 100 ? f.cost / (1 - f.target / 100) : NaN, byMarkup = f.cost * (1 + f.target / 100);
      out.append(card(null, big(tx(`%${n(f.target)} marj için satış fiyatı`, `Price for a ${n(f.target)}% margin`), fmt.money(byMargin), tx(`%${n(f.target)} markup ile: ${fmt.money(byMarkup)}`, `With a ${n(f.target)}% markup: ${fmt.money(byMarkup)}`)),
        rows([[tx('Marja göre fiyat', 'Price by margin'), fmt.money(byMargin), 'hl'], [tx('Marja göre kâr', 'Profit by margin'), fmt.money(byMargin - f.cost)], [tx('Markup\'a göre fiyat', 'Price by markup'), fmt.money(byMarkup)], [tx('Markup\'a göre kâr', 'Profit by markup'), fmt.money(byMarkup - f.cost)]]),
        h('p', { class: 'muted small' }, tx('Marj kârın satış fiyatına, markup ise maliyete oranıdır. Aynı yüzde farklı fiyat verir.', 'Margin is profit relative to price; markup is profit relative to cost. The same percentage gives different prices.'))));
    }
  };
  page.append(card(null,
    seg([{ v: 'price', t: tx('Marjı bul', 'Find margin') }, { v: 'target', t: tx('Fiyatı bul', 'Find price') }], f.mode, v => { f.mode = v; rerender(); }),
    numField(tx('Maliyet', 'Cost'), fmt.num(f.cost), v => { f.cost = v; upd(); }, { suffix: '₺', money: true }),
    f.mode === 'price' ? numField(tx('Satış fiyatı', 'Selling price'), fmt.num(f.price), v => { f.price = v; upd(); }, { suffix: '₺', money: true })
      : numField(tx('Hedef oran', 'Target percentage'), fmt.num(f.target), v => { f.target = v; upd(); }, { prefix: '%' })), out);
  upd();
}

startApp({
  id: 'yuzde', title: { tr: 'Yüzde Hesaplama', en: 'Percentage Calculator' }, color: '#7c3aed', color2: '#c026d3', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/yuzde/gizlilik.html',
  defaults: {
    p: { a1: 20, a2: 250, b1: 45, b2: 180, c1: 80, c2: 100, d1: 1000, d2: 18, e1: 1000, e2: 15 },
    d: { price: 1500, d1: 30, two: false, d2: 10 },
    m: { mode: 'price', cost: 100, price: 150, target: 30 }
  },
  tabs: [
    { id: 'p', icon: ICONS.pct, label: { tr: 'Yüzde', en: 'Percent' }, render: renderPct },
    { id: 'd', icon: ICONS.tag, label: { tr: 'İndirim', en: 'Discount' }, render: renderDiscount },
    { id: 'm', icon: ICONS.chart, label: { tr: 'Kâr marjı', en: 'Margin' }, render: renderProfit }
  ]
});
