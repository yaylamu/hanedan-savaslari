// Kâr Marjı Hesaplama — kâr marjı / kâr oranı (markup), satış fiyatı belirleme, KDV ve komisyonlu pazaryeri fiyatı, başabaş
import { startApp, app, save, h, card, numField, seg, big, rows, fmt, rerender, shareBtn } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M3 17l6-6 4 4 8-8v5h2V3h-9v2h5l-6 6-4-4-8 8z"/></svg>',
  pct: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7.5 4A3.5 3.5 0 1 1 4 7.5 3.5 3.5 0 0 1 7.5 4zm9 9a3.5 3.5 0 1 1-3.5 3.5 3.5 3.5 0 0 1 3.5-3.5zM18.4 4 20 5.6 5.6 20 4 18.4z"/></svg>',
  price: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M21.4 11.6 12.4 2.6A2 2 0 0 0 11 2H4a2 2 0 0 0-2 2v7c0 .55.22 1.05.59 1.42l9 9a2 2 0 0 0 2.82 0l7-7a2 2 0 0 0 0-2.82zM6.5 8A1.5 1.5 0 1 1 8 6.5 1.5 1.5 0 0 1 6.5 8z"/></svg>',
  shop: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 4h16l1 5a3 3 0 0 1-5 2.2A3 3 0 0 1 12 12a3 3 0 0 1-4-.8A3 3 0 0 1 3 9zm1 9.5a5 5 0 0 0 3-.5 5 5 0 0 0 4 1 5 5 0 0 0 4-1 5 5 0 0 0 3 .5V20H5z"/></svg>',
  be: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 20V4h2v14h16v2zm4-4 4-6 3 3 5-7 1.6 1.2L14.3 16 11 13l-2.4 3.6z"/></svg>'
};

function renderMargin(page) {
  const f = app.S.m, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.cost > 0 && f.price > 0)) return;
    const p = f.price - f.cost, margin = p / f.price * 100, markup = p / f.cost * 100;
    out.append(card(null, big(p >= 0 ? tx('Kâr', 'Profit') : tx('Zarar', 'Loss'), fmt.money(Math.abs(p)), tx(`Birim başına`, `Per unit`)),
      rows([[tx('Kâr marjı (satışa göre)', 'Profit margin (on price)'), fmt.pct(margin), 'hl'], [tx('Kâr oranı / markup (maliyete göre)', 'Markup (on cost)'), fmt.pct(markup)],
        f.qty > 1 ? [tx(`${fmt.num(f.qty)} adet toplam kâr`, `Total profit, ${fmt.num(f.qty)} units`), fmt.money(p * f.qty)] : null]),
      h('p', { class: 'muted small' }, tx('Kâr marjı kârın satış fiyatına, kâr oranı (markup) kârın maliyete oranıdır. %50 markup, %33,3 kâr marjına denk gelir.', 'Margin is profit over price; markup is profit over cost. A 50% markup equals a 33.3% margin.')),
      shareBtn(() => tx(`Maliyet ${fmt.money(f.cost)} · Satış ${fmt.money(f.price)}\nKâr ${fmt.money(p)} · Marj %${fmt.num(margin)} · Markup %${fmt.num(markup)}`, `Cost ${fmt.money(f.cost)} · Price ${fmt.money(f.price)}\nProfit ${fmt.money(p)} · Margin ${fmt.num(margin)}% · Markup ${fmt.num(markup)}%`))));
  };
  page.append(card(null, h('div', { class: 'row2' }, numField(tx('Maliyet', 'Cost'), fmt.num(f.cost), v => { f.cost = v; update(); }, { suffix: '₺', money: true }), numField(tx('Satış fiyatı', 'Selling price'), fmt.num(f.price), v => { f.price = v; update(); }, { suffix: '₺', money: true })),
    numField(tx('Adet (isteğe bağlı)', 'Quantity (optional)'), f.qty, v => { f.qty = v || 1; update(); }, { int: true })), out);
  update();
}

function renderPrice(page) {
  const f = app.S.p, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.cost > 0 && f.val >= 0)) return;
    if (f.mode === 'margin' && f.val >= 100) { out.append(card(null, h('p', { class: 'muted center' }, tx('Kâr marjı %100 veya üstü olamaz.', 'Margin must be below 100%.')))); return; }
    const net = f.mode === 'margin' ? f.cost / (1 - f.val / 100) : f.cost * (1 + f.val / 100);
    const gross = net * (1 + f.vat / 100);
    out.append(card(null, big(tx('Satış fiyatı (KDV hariç)', 'Price (excl. VAT)'), fmt.money(net)),
      rows([[tx(`KDV (%${f.vat})`, `VAT (${f.vat}%)`), fmt.money(gross - net)], [tx('KDV dahil fiyat', 'Price incl. VAT'), fmt.money(gross), 'hl'], [tx('Birim kâr', 'Unit profit'), fmt.money(net - f.cost)],
        [f.mode === 'margin' ? tx('Karşılık gelen markup', 'Equivalent markup') : tx('Karşılık gelen kâr marjı', 'Equivalent margin'), fmt.pct(f.mode === 'margin' ? (net - f.cost) / f.cost * 100 : (net - f.cost) / net * 100)]])));
  };
  page.append(card(null, numField(tx('Maliyet (KDV hariç)', 'Cost (excl. VAT)'), fmt.num(f.cost), v => { f.cost = v; update(); }, { suffix: '₺', money: true }),
    seg([{ v: 'margin', t: tx('Kâr marjı', 'Margin') }, { v: 'markup', t: tx('Kâr oranı', 'Markup') }], f.mode, v => { f.mode = v; update(); }),
    numField(tx('İstenen oran', 'Target rate'), fmt.num(f.val), v => { f.val = v; update(); }, { prefix: '%' }),
    h('span', { class: 'fl' }, tx('KDV oranı', 'VAT rate')),
    seg([0, 1, 10, 20].map(v => ({ v, t: '%' + v })), f.vat, v => { f.vat = v; update(); })), out);
  update();
}

// Pazaryeri: komisyon + kargo + hizmet bedeli + KDV ile istenen net kâra ulaşan satış fiyatı
function renderShop(page) {
  const f = app.S.s, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.cost > 0)) return;
    const v = f.vat / 100, c = f.com / 100;
    // X = KDV hariç fiyat: X(1-c) - sabit - maliyet = net kâr; komisyon/kargo KDV'si indirilebilir kabul edilir
    const fixed = (f.ship + f.fee) / (1 + v);
    const target = f.mode === 'amt' ? f.cost + f.profit : null;
    let P;
    if (f.mode === 'amt') P = (target + fixed) * (1 + v) / (1 - c);
    else { const mm = f.profit / 100; P = (f.cost + fixed) * (1 + v) / (1 - c - mm); }
    if (!(P > 0) || !isFinite(P)) { out.append(card(null, h('p', { class: 'muted center' }, tx('Bu oranlarla kârlı fiyat oluşmuyor.', 'No profitable price with these rates.')))); return; }
    const exVat = P / (1 + v), comm = P * c / (1 + v), net = exVat - comm - fixed - f.cost;
    out.append(card(null, big(tx('Önerilen satış fiyatı', 'Suggested price'), fmt.money(P), tx('KDV dahil', 'incl. VAT')),
      rows([[tx('KDV hariç', 'Excl. VAT'), fmt.money(exVat)], [tx(`Komisyon (%${fmt.num(f.com)})`, `Commission (${fmt.num(f.com)}%)`), '−' + fmt.money(comm)], [tx('Kargo + hizmet bedeli', 'Shipping + fees'), '−' + fmt.money(fixed)],
        [tx('Ürün maliyeti', 'Product cost'), '−' + fmt.money(f.cost)], [tx('Net kâr', 'Net profit'), fmt.money(net), 'hl'], [tx('Net kâr marjı', 'Net margin'), fmt.pct(net / exVat * 100)]]),
      h('p', { class: 'muted small' }, tx('Tutarlar KDV hariç hesaplanır; komisyon, kargo ve hizmet bedelinin KDV\'si indirilebilir kabul edilmiştir.', 'Figures are excl. VAT; VAT on commission, shipping and fees is treated as deductible.'))));
  };
  page.append(card(null, numField(tx('Ürün maliyeti (KDV hariç)', 'Product cost (excl. VAT)'), fmt.num(f.cost), v => { f.cost = v; update(); }, { suffix: '₺', money: true }),
    h('div', { class: 'row3' }, numField(tx('Komisyon', 'Commission'), fmt.num(f.com), v => { f.com = v || 0; update(); }, { prefix: '%' }), numField(tx('Kargo', 'Shipping'), fmt.num(f.ship), v => { f.ship = v || 0; update(); }, { suffix: '₺' }), numField(tx('Hizmet bedeli', 'Fee'), fmt.num(f.fee), v => { f.fee = v || 0; update(); }, { suffix: '₺' })),
    seg([0, 1, 10, 20].map(v => ({ v, t: tx('KDV %', 'VAT %') + v })), f.vat, v => { f.vat = v; update(); }),
    seg([{ v: 'amt', t: tx('Net kâr tutarı', 'Net profit amount') }, { v: 'pct', t: tx('Net kâr marjı', 'Net margin') }], f.mode, v => { f.mode = v; rerender(); }),
    f.mode === 'amt' ? numField(tx('İstenen net kâr', 'Target net profit'), fmt.num(f.profit), v => { f.profit = v || 0; update(); }, { suffix: '₺' }) : numField(tx('İstenen net marj', 'Target net margin'), fmt.num(f.profit), v => { f.profit = v || 0; update(); }, { prefix: '%' })), out);
  update();
}

function renderBE(page) {
  const f = app.S.b, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    const cm = f.price - f.vc; if (!(f.fixed > 0 && cm > 0)) { if (f.price > 0) out.append(card(null, h('p', { class: 'muted center' }, tx('Satış fiyatı birim değişken maliyetten yüksek olmalı.', 'Price must exceed unit variable cost.')))); return; }
    const q = f.fixed / cm;
    out.append(card(null, big(tx('Başabaş noktası', 'Break-even point'), tx(`${fmt.num(Math.ceil(q))} adet`, `${fmt.num(Math.ceil(q))} units`), tx(`Aylık ciro ${fmt.money(q * f.price)}`, `Revenue ${fmt.money(q * f.price)}`)),
      rows([[tx('Birim katkı payı', 'Contribution per unit'), fmt.money(cm)], [tx('Katkı payı oranı', 'Contribution ratio'), fmt.pct(cm / f.price * 100)], f.target > 0 ? [tx(`${fmt.money(f.target)} kâr için`, `For ${fmt.money(f.target)} profit`), tx(`${fmt.num(Math.ceil((f.fixed + f.target) / cm))} adet`, `${fmt.num(Math.ceil((f.fixed + f.target) / cm))} units`), 'hl'] : null])));
  };
  page.append(card(null, numField(tx('Aylık sabit gider (kira, maaş...)', 'Monthly fixed costs'), fmt.num(f.fixed), v => { f.fixed = v; update(); }, { suffix: '₺', money: true }),
    h('div', { class: 'row2' }, numField(tx('Birim satış fiyatı', 'Unit price'), fmt.num(f.price), v => { f.price = v; update(); }, { suffix: '₺' }), numField(tx('Birim değişken maliyet', 'Unit variable cost'), fmt.num(f.vc), v => { f.vc = v; update(); }, { suffix: '₺' })),
    numField(tx('Hedef aylık kâr (isteğe bağlı)', 'Target profit (optional)'), f.target ? fmt.num(f.target) : '', v => { f.target = v || 0; update(); }, { suffix: '₺' })), out);
  update();
}

startApp({
  id: 'karmarji', title: { tr: 'Kâr Marjı Hesaplama', en: 'Profit Margin Calculator' }, color: '#2563eb', color2: '#1d4ed8', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/karmarji/gizlilik.html',
  disclaimer: { tr: 'Hesaplamalar bilgilendirme amaçlıdır; vergi konularında mali müşavirinize danışın.', en: 'For information only; consult your accountant on tax matters.' },
  defaults: { m: { cost: 600, price: 1000, qty: 1 }, p: { cost: 600, mode: 'margin', val: 30, vat: 20 }, s: { cost: 300, com: 18, ship: 60, fee: 10, vat: 20, mode: 'amt', profit: 100 }, b: { fixed: 50000, price: 250, vc: 150, target: 0 } },
  tabs: [
    { id: 'm', icon: ICONS.pct, label: { tr: 'Marj', en: 'Margin' }, render: renderMargin },
    { id: 'p', icon: ICONS.price, label: { tr: 'Fiyat belirle', en: 'Set price' }, render: renderPrice },
    { id: 's', icon: ICONS.shop, label: { tr: 'Pazaryeri', en: 'Marketplace' }, render: renderShop },
    { id: 'b', icon: ICONS.be, label: { tr: 'Başabaş', en: 'Break-even' }, render: renderBE }
  ]
});
