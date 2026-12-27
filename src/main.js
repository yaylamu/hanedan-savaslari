// Tapu Harcı Hesaplama — alıcı/satıcı tapu harcı, ev alım toplam masrafı, kira getirisi ve amortisman
import { startApp, app, save, h, card, numField, rows, fmt, big, shareBtn, seg, rerender } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M6 2h9l5 5v15H6zm8 1.5V8h4.5zM8 12v2h8v-2zm0 4v2h6v-2z"/></svg>',
  doc: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 2h9l5 5v15H6zm8 1.5V8h4.5zM8 12v2h8v-2zm0 4v2h6v-2z"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3 2 12h3v8h6v-6h2v6h6v-8h3z"/></svg>',
  roi: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 17l6-6 4 4 7-7v4h2V4h-8v2h4l-5 5-4-4-8 8z"/></svg>'
};
// Harçlar Kanunu: satış bedeli üzerinden binde 20 alıcı + binde 20 satıcı (toplam %4)
const RATE = 2;

function renderHarc(page) {
  const f = app.S.h, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.price > 0)) return;
    const base = Math.max(f.price, f.ev || 0), one = base * RATE / 100;
    const buyer = f.who === 'split' ? one : f.who === 'buyer' ? one * 2 : 0, seller = f.who === 'split' ? one : f.who === 'seller' ? one * 2 : 0;
    out.append(card(null, big(tx('Toplam tapu harcı', 'Total title deed fee'), fmt.money(one * 2), tx('%4 (alıcı %2 + satıcı %2)', '4% (buyer 2% + seller 2%)')),
      rows([[tx('Harç matrahı', 'Fee base'), fmt.money(base)], [tx('Alıcının ödeyeceği', 'Buyer pays'), fmt.money(buyer + (f.doner || 0)), 'hl'], [tx('Satıcının ödeyeceği', 'Seller pays'), fmt.money(seller)],
        f.doner ? [tx('Döner sermaye (alıcı)', 'Land registry service fee (buyer)'), fmt.money(f.doner)] : null]),
      f.ev > f.price ? h('p', { class: 'muted small' }, tx('Beyan edilen bedel emlak vergi değerinden düşük olamayacağı için harç emlak vergi değerinden hesaplandı.', 'The declared price cannot be below the property tax value, so the fee was based on the tax value.')) : null,
      shareBtn(() => tx(`Satış bedeli: ${fmt.money(f.price)}\nTapu harcı toplam: ${fmt.money(one * 2)}\nAlıcı: ${fmt.money(buyer + (f.doner || 0))} · Satıcı: ${fmt.money(seller)}`, `Price: ${fmt.money(f.price)}\nTotal fee: ${fmt.money(one * 2)}\nBuyer: ${fmt.money(buyer + (f.doner || 0))} · Seller: ${fmt.money(seller)}`))));
  };
  page.append(card(null,
    numField(tx('Satış bedeli', 'Sale price'), fmt.num(f.price), v => { f.price = v; update(); }, { suffix: '₺', money: true }),
    numField(tx('Emlak vergi değeri (isteğe bağlı)', 'Property tax value (optional)'), f.ev ? fmt.num(f.ev) : '', v => { f.ev = v || 0; update(); }, { suffix: '₺', hint: tx('Belediyeden öğrenilir; harç bu değerin altında hesaplanamaz', 'From the municipality; the fee cannot be based below it') }),
    numField(tx('Döner sermaye ücreti (isteğe bağlı)', 'Service fee (optional)'), f.doner ? fmt.num(f.doner) : '', v => { f.doner = v || 0; update(); }, { suffix: '₺', hint: tx('Her yıl güncellenen sabit ücret; tapu müdürlüğünden öğrenin', 'A fixed fee updated yearly') }),
    h('span', { class: 'fl' }, tx('Harcı kim ödüyor', 'Who pays the fee')),
    seg([{ v: 'split', t: tx('Yarı yarıya', 'Split') }, { v: 'buyer', t: tx('Hepsi alıcı', 'All buyer') }, { v: 'seller', t: tx('Hepsi satıcı', 'All seller') }], f.who, v => { f.who = v; update(); })), out);
  update();
}

function renderTotal(page) {
  const f = app.S.t, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.price > 0)) return;
    const harc = f.price * RATE / 100, kom = f.price * f.kom / 100 * 1.2, loanFee = f.loan ? f.loan * f.lfee / 100 : 0;
    const items = [[tx('Tapu harcı (alıcı payı %2)', 'Title fee (buyer 2%)'), harc], [tx(`Emlakçı komisyonu (%${fmt.num(f.kom)} + KDV)`, `Agent fee (${fmt.num(f.kom)}% + VAT)`), kom], [tx('Döner sermaye', 'Service fee'), f.doner || 0], [tx('DASK + konut sigortası', 'Earthquake + home insurance'), f.ins || 0], [tx('Ekspertiz', 'Appraisal'), f.exp || 0], [tx('Kredi tahsis ücreti', 'Loan fee'), loanFee], [tx('Taşınma, tadilat vb.', 'Moving, repairs, etc.'), f.other || 0]].filter(x => x[1] > 0);
    const tot = items.reduce((s, x) => s + x[1], 0);
    out.append(card(null, big(tx('Ek masraflar toplamı', 'Extra costs total'), fmt.money(tot), tx(`Evin fiyatının %${fmt.num(tot / f.price * 100, 1)}'i`, `${fmt.num(tot / f.price * 100, 1)}% of the price`)),
      rows([...items.map(([n, v]) => [n, fmt.money(v)]), [tx('Toplam nakit ihtiyacı', 'Total cash needed'), fmt.money(f.price - (f.loan || 0) + tot), 'hl']])));
  };
  page.append(card(null,
    numField(tx('Ev fiyatı', 'Home price'), fmt.num(f.price), v => { f.price = v; update(); }, { suffix: '₺', money: true }),
    h('div', { class: 'row2' }, numField(tx('Emlakçı komisyonu', 'Agent fee'), fmt.num(f.kom), v => { f.kom = v || 0; update(); }, { prefix: '%' }), numField(tx('Döner sermaye', 'Service fee'), f.doner ? fmt.num(f.doner) : '', v => { f.doner = v || 0; update(); }, { suffix: '₺' })),
    h('div', { class: 'row2' }, numField(tx('DASK + sigorta', 'Insurance'), f.ins ? fmt.num(f.ins) : '', v => { f.ins = v || 0; update(); }, { suffix: '₺' }), numField(tx('Ekspertiz', 'Appraisal'), f.exp ? fmt.num(f.exp) : '', v => { f.exp = v || 0; update(); }, { suffix: '₺' })),
    h('div', { class: 'row2' }, numField(tx('Konut kredisi tutarı', 'Mortgage amount'), f.loan ? fmt.num(f.loan) : '', v => { f.loan = v || 0; update(); }, { suffix: '₺' }), numField(tx('Tahsis ücreti', 'Loan fee'), fmt.num(f.lfee, 2), v => { f.lfee = v || 0; update(); }, { prefix: '%' })),
    numField(tx('Diğer (taşınma, tadilat…)', 'Other (moving, repairs…)'), f.other ? fmt.num(f.other) : '', v => { f.other = v || 0; update(); }, { suffix: '₺' }),
    h('p', { class: 'muted small' }, tx('Emlakçı hizmet bedeli yönetmelikte her taraf için %2 + KDV ile sınırlıdır.', 'Agent fees are capped at 2% + VAT per side by regulation.'))), out);
  update();
}

function renderRoi(page) {
  const f = app.S.r, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.price > 0 && f.rent > 0)) return;
    const year = f.rent * 12, net = year - (f.aidat || 0) * 12 - (f.tax || 0);
    out.append(card(null, big(tx('Amortisman süresi', 'Payback period'), tx(`${fmt.num(f.price / year, 1)} yıl`, `${fmt.num(f.price / year, 1)} years`), tx(`Brüt kira getirisi %${fmt.num(year / f.price * 100, 2)}`, `Gross yield ${fmt.num(year / f.price * 100, 2)}%`)),
      rows([[tx('Yıllık kira geliri', 'Yearly rent'), fmt.money(year)], [tx('Net yıllık gelir', 'Net yearly income'), fmt.money(net)], [tx('Net getiri', 'Net yield'), fmt.pct(net / f.price * 100), 'hl'], [tx('Net amortisman', 'Net payback'), tx(`${fmt.num(f.price / Math.max(net, 1), 1)} yıl`, `${fmt.num(f.price / Math.max(net, 1), 1)} years`)]])));
  };
  page.append(card(null, numField(tx('Ev fiyatı', 'Home price'), fmt.num(f.price), v => { f.price = v; update(); }, { suffix: '₺', money: true }),
    numField(tx('Aylık kira', 'Monthly rent'), fmt.num(f.rent), v => { f.rent = v; update(); }, { suffix: '₺' }),
    h('div', { class: 'row2' }, numField(tx('Aylık aidat (sahip öderse)', 'Monthly fees (if owner pays)'), f.aidat ? fmt.num(f.aidat) : '', v => { f.aidat = v || 0; update(); }, { suffix: '₺' }), numField(tx('Yıllık vergi / gider', 'Yearly tax / costs'), f.tax ? fmt.num(f.tax) : '', v => { f.tax = v || 0; update(); }, { suffix: '₺' }))), out);
  update();
}

startApp({
  id: 'tapu', title: { tr: 'Tapu Harcı Hesaplama', en: 'Title Deed Fee Calculator' }, color: '#475569', color2: '#334155', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/tapu/gizlilik.html',
  disclaimer: { tr: 'Hesaplamalar bilgilendirme amaçlıdır; kesin tutarı tapu müdürlüğü belirler.', en: 'For information only; the land registry sets the exact amount.' },
  defaults: { h: { price: 5000000, ev: 0, doner: 0, who: 'split' }, t: { price: 5000000, kom: 2, doner: 0, ins: 0, exp: 0, loan: 0, lfee: 0.5, other: 0 }, r: { price: 5000000, rent: 25000, aidat: 0, tax: 0 } },
  tabs: [
    { id: 'harc', icon: ICONS.doc, label: { tr: 'Tapu harcı', en: 'Deed fee' }, render: renderHarc },
    { id: 'total', icon: ICONS.home, label: { tr: 'Alım masrafı', en: 'Buying costs' }, render: renderTotal },
    { id: 'roi', icon: ICONS.roi, label: { tr: 'Kira getirisi', en: 'Rental yield' }, render: renderRoi }
  ]
});
