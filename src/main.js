// KDV Hesaplama — dahil/hariç, tevkifat, çok kalemli fatura
import { startApp, app, save, h, card, numField, seg, big, rows, btn, shareBtn, fmt, rerender, toggle, empty, toast } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M6 2h12v20l-3-2-3 2-3-2-3 2zm3.5 5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm5 5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM14.6 7 8 15.4l1.4 1L16 8z"/></svg>',
  calc: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm1 3v4h10V5zm0 7v2h2v-2zm4 0v2h2v-2zm4 0v6h2v-6zm-8 4v2h2v-2zm4 0v2h2v-2z"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 5h2v2H3zm4 0h14v2H7zm-4 6h2v2H3zm4 0h14v2H7zm-4 6h2v2H3zm4 0h14v2H7z"/></svg>',
  info: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1 8v7h2v-7zm0-3v2h2V7z"/></svg>',
  del: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M9 3h6l1 2h4v2H4V5h4zm-3 6h12l-1 12H7z"/></svg>'
};
const RATES = [1, 10, 20];
const TEV = [0, 2, 3, 4, 5, 7, 9, 10];

// Saf hesap: mode 'ex' = tutar KDV hariç, 'in' = tutar KDV dahil
export function vat(amount, rate, mode, tev = 0) {
  const r = rate / 100;
  const base = mode === 'in' ? amount / (1 + r) : amount;
  const tax = base * r;
  const total = base + tax;
  const withheld = tax * tev / 10;
  return { base, tax, total, withheld, sellerVat: tax - withheld, payable: total - withheld };
}

/* ---------------- Hesapla ---------------- */
function renderCalc(page) {
  const f = app.S.calc, out = h('div');
  const rate = () => (f.rate === 'c' ? f.custom : f.rate);
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.amount > 0) || !(rate() >= 0)) return;
    const v = vat(f.amount, rate(), f.mode, f.tevOn ? f.tev : 0);
    const R = fmt.num(rate());
    out.append(card(null,
      big(f.mode === 'ex' ? tx('KDV dahil toplam', 'Total incl. VAT') : tx('KDV hariç tutar', 'Amount excl. VAT'), fmt.money(f.mode === 'ex' ? v.total : v.base), tx(`KDV (%${R}): ${fmt.money(v.tax)}`, `VAT (${R}%): ${fmt.money(v.tax)}`)),
      rows([
        [tx('KDV hariç tutar (matrah)', 'Net amount (tax base)'), fmt.money(v.base)],
        [tx(`KDV (%${R})`, `VAT (${R}%)`), fmt.money(v.tax)],
        [tx('KDV dahil toplam', 'Total incl. VAT'), fmt.money(v.total), 'hl'],
        f.tevOn && f.tev ? [tx(`Tevkif edilen KDV (${f.tev}/10)`, `Withheld VAT (${f.tev}/10)`), fmt.money(v.withheld)] : null,
        f.tevOn && f.tev ? [tx('Satıcının beyan edeceği KDV', 'VAT declared by seller'), fmt.money(v.sellerVat)] : null,
        f.tevOn && f.tev ? [tx('Alıcının satıcıya ödeyeceği', 'Buyer pays seller'), fmt.money(v.payable), 'hl'] : null
      ]),
      h('div', { class: 'row2' },
        btn(tx('Faturaya ekle', 'Add to invoice'), () => { app.S.lines.push({ amount: v.base, rate: rate() }); save(); toast(tx('Fatura sekmesine eklendi', 'Added to the invoice tab')); }, 'ghost'),
        shareBtn(() => tx(`Matrah ${fmt.money(v.base)} + KDV %${R} ${fmt.money(v.tax)} = ${fmt.money(v.total)}`, `Net ${fmt.money(v.base)} + VAT ${R}% ${fmt.money(v.tax)} = ${fmt.money(v.total)}`)))));
  };
  const rateSeg = seg([...RATES.map(r => ({ v: r, t: '%' + r })), { v: 'c', t: tx('Diğer', 'Other') }], f.rate, v => { f.rate = v; customBox.style.display = v === 'c' ? '' : 'none'; update(); });
  const customBox = h('div', { style: f.rate === 'c' ? '' : 'display:none' }, numField(tx('KDV oranı', 'VAT rate'), fmt.num(f.custom), v => { f.custom = v; update(); }, { prefix: '%' }));
  const tevBox = h('div', { style: f.tevOn ? '' : 'display:none' }, h('span', { class: 'fl' }, tx('Tevkifat oranı', 'Withholding ratio')), seg(TEV.filter(t => t).map(t => ({ v: t, t: t + '/10' })), f.tev, v => { f.tev = v; update(); }));
  page.append(
    card(null,
      seg([{ v: 'ex', t: tx('KDV hariç → dahil', 'Excl. → Incl.') }, { v: 'in', t: tx('KDV dahil → hariç', 'Incl. → Excl.') }], f.mode, v => { f.mode = v; rerender(); }),
      numField(f.mode === 'ex' ? tx('KDV hariç tutar', 'Amount excluding VAT') : tx('KDV dahil tutar', 'Amount including VAT'), fmt.num(f.amount), v => { f.amount = v; update(); }, { suffix: '₺', money: true }),
      h('span', { class: 'fl' }, tx('KDV oranı', 'VAT rate')), rateSeg, customBox,
      toggle(tx('KDV tevkifatı uygula', 'Apply VAT withholding'), f.tevOn, v => { f.tevOn = v; if (v && !f.tev) f.tev = 5; tevBox.style.display = v ? '' : 'none'; rerender(); }),
      tevBox),
    out);
  update();
}

/* ---------------- Çok kalemli fatura ---------------- */
function renderInvoice(page) {
  const L = app.S.lines, sum = h('div'), list = h('div');
  const draw = () => {
    save(); sum.innerHTML = '';
    if (!L.length) { sum.append(empty(ICONS.list, tx('Kalem ekleyin; KDV oranlarına göre ayrı ayrı ve toplam olarak hesaplanır.', 'Add lines; VAT is totalled per rate and overall.'))); return; }
    const by = {};
    let base = 0, tax = 0;
    L.forEach(l => { if (!(l.amount > 0)) return; const t = l.amount * l.rate / 100; base += l.amount; tax += t; by[l.rate] = by[l.rate] || { b: 0, t: 0 }; by[l.rate].b += l.amount; by[l.rate].t += t; });
    const rs = Object.keys(by).sort((a, b) => a - b).map(r => [tx(`%${fmt.num(+r)} KDV (matrah ${fmt.money(by[r].b)})`, `${fmt.num(+r)}% VAT (base ${fmt.money(by[r].b)})`), fmt.money(by[r].t)]);
    sum.append(card(tx('Fatura özeti', 'Invoice summary'),
      big(tx('Genel toplam', 'Grand total'), fmt.money(base + tax), tx(`${L.length} kalem`, `${L.length} lines`)),
      rows([[tx('Toplam matrah', 'Total net'), fmt.money(base)], ...rs, [tx('Toplam KDV', 'Total VAT'), fmt.money(tax)], [tx('Genel toplam', 'Grand total'), fmt.money(base + tax), 'hl']]),
      shareBtn(() => L.map((l, i) => `${i + 1}) ${fmt.money(l.amount)} + %${fmt.num(l.rate)}`).join('\n') + '\n' + tx(`Matrah ${fmt.money(base)}, KDV ${fmt.money(tax)}, Toplam ${fmt.money(base + tax)}`, `Net ${fmt.money(base)}, VAT ${fmt.money(tax)}, Total ${fmt.money(base + tax)}`))));
  };
  const lineEl = (l, i) => h('div', { class: 'card line' },
    h('div', { class: 'row2' },
      numField(tx(`${i + 1}. kalem (KDV hariç)`, `Line ${i + 1} (excl. VAT)`), fmt.num(l.amount), v => { l.amount = v; draw(); }, { suffix: '₺', money: true }),
      h('div', {}, h('span', { class: 'fl' }, tx('Oran', 'Rate')), seg(RATES.map(r => ({ v: r, t: '%' + r })), l.rate, v => { l.rate = v; draw(); }))),
    btn(tx('Kalemi sil', 'Remove line'), () => { L.splice(i, 1); rerender(); }, 'ghost small'));
  const paint = () => { list.innerHTML = ''; L.forEach((l, i) => list.append(lineEl(l, i))); };
  page.append(list,
    h('div', { class: 'row2' }, btn(tx('+ Kalem ekle', '+ Add line'), () => { L.push({ amount: 0, rate: 20 }); paint(); draw(); const ins = list.querySelectorAll('input'); ins[ins.length - 1]?.focus(); }), L.length ? btn(tx('Temizle', 'Clear'), () => { L.length = 0; rerender(); }, 'ghost') : h('span')),
    sum);
  paint(); draw();
}

/* ---------------- Oranlar ---------------- */
function renderInfo(page) {
  page.append(
    card(tx('Türkiye\'de KDV oranları', 'VAT rates in Turkey'), rows([
      [tx('Genel oran', 'Standard rate'), '%20'],
      [tx('İndirimli oran', 'Reduced rate'), '%10'],
      [tx('İndirimli oran', 'Reduced rate'), '%1']]),
      h('p', { class: 'muted small' }, tx('%10: temel gıda dışındaki birçok gıda ürünü, lokanta hizmetleri, bazı tekstil ürünleri gibi. %1: ekmek, un, bazı tarım ürünleri, gazete ve dergi gibi. Hangi oranın uygulanacağı mal veya hizmete göre değişir; emin olmadığınızda mali müşavirinize danışın.', '10%: many foods, restaurant services, some textiles. 1%: bread, flour, some agricultural products, newspapers and magazines. The rate depends on the goods or service; ask your accountant when unsure.'))),
    card(tx('Formüller', 'Formulas'), rows([
      [tx('KDV hariç → dahil', 'Excl. → Incl.'), tx('Tutar × (1 + oran)', 'Amount × (1 + rate)')],
      [tx('KDV dahil → hariç', 'Incl. → Excl.'), tx('Tutar ÷ (1 + oran)', 'Amount ÷ (1 + rate)')],
      [tx('KDV tutarı', 'VAT amount'), tx('Matrah × oran', 'Base × rate')]])),
    card(tx('KDV tevkifatı nedir?', 'What is VAT withholding?'),
      h('p', { class: 'muted small' }, tx('Tevkifatta KDV\'nin bir kısmı (ör. 5/10) satıcı yerine alıcı tarafından doğrudan vergi dairesine beyan edilir. Satıcı kalan kısmı faturada tahsil eder. Yapım işleri, temizlik, güvenlik, işgücü temin hizmetleri gibi işlemlerde uygulanır. Oranlar işlem türüne göre değişir.', 'With withholding, part of the VAT (e.g. 5/10) is declared to the tax office by the buyer instead of the seller, who collects only the rest. It applies to services such as construction, cleaning, security and staffing; the ratio depends on the type of transaction.'))));
}

startApp({
  id: 'kdv', title: { tr: 'KDV Hesaplama', en: 'VAT Calculator' }, color: '#ea580c', color2: '#c2410c', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/kdv/gizlilik.html',
  disclaimer: { tr: 'Hesaplamalar bilgilendirme amaçlıdır; vergi beyanı için mali müşavirinize danışın.', en: 'Calculations are for information only; ask your accountant for tax filings.' },
  defaults: { calc: { mode: 'ex', amount: 1000, rate: 20, custom: 18, tevOn: false, tev: 5 }, lines: [] },
  tabs: [
    { id: 'calc', icon: ICONS.calc, label: { tr: 'Hesapla', en: 'Calculate' }, render: renderCalc },
    { id: 'inv', icon: ICONS.list, label: { tr: 'Fatura', en: 'Invoice' }, render: renderInvoice },
    { id: 'info', icon: ICONS.info, label: { tr: 'Oranlar', en: 'Rates' }, render: renderInfo }
  ]
});
