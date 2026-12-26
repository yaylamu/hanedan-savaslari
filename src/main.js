// Kredi Hesaplama — ihtiyaç, konut, taşıt ve ticari kredi; KKDF/BSMV dahil ödeme planı
import { startApp, app, save, h, card, numField, seg, big, rows, btn, shareBtn, sheet, toast, empty, fmt, T, ICON, rerender, confirmBox } from './ui.js';
import { tx } from './i18n.js';

const TYPES = {
  ihtiyac: { tr: 'İhtiyaç', en: 'Personal', kkdf: 15, bsmv: 15, rate: 3.59 },
  konut: { tr: 'Konut', en: 'Mortgage', kkdf: 0, bsmv: 0, rate: 2.79 },
  tasit: { tr: 'Taşıt', en: 'Auto', kkdf: 15, bsmv: 15, rate: 3.2 },
  ticari: { tr: 'Ticari', en: 'Business', kkdf: 0, bsmv: 5, rate: 3.1 }
};
const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M4 4h16v4H4zm0 6h7v10H4zm9 0h7v4h-7zm0 6h7v4h-7z"/></svg>',
  calc: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 2v4h12V4zm1 7v2h2v-2zm4 0v2h2v-2zm4 0v6h2v-6zM7 15v2h2v-2zm4 0v2h2v-2z"/></svg>',
  rev: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3a9 9 0 1 0 9 9h-2a7 7 0 1 1-2.05-4.95L14 10h7V3l-2.64 2.64A8.96 8.96 0 0 0 12 3zm-1 4h2v5.4l3.5 2.1-1 1.7L11 13.5z"/></svg>',
  cmp: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 20V10h4v10zm6 0V4h4v16zm6 0v-7h4v7z"/></svg>',
  saved: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 2h12a1 1 0 0 1 1 1v19l-7-4-7 4V3a1 1 0 0 1 1-1z"/></svg>'
};

// Eşit taksitli ödeme planı: faiz üzerinden KKDF ve BSMV
export function calc({ amount, months, rate, kkdf, bsmv, fee = 0 }) {
  const P = amount, n = Math.round(months), r = rate / 100;
  const k = 1 + kkdf / 100 + bsmv / 100, re = r * k;
  if (!(P > 0) || !(n > 0) || !(r >= 0)) return null;
  const pay = re === 0 ? P / n : P * re / (1 - Math.pow(1 + re, -n));
  let rem = P; const plan = []; let ti = 0, tk = 0, tb = 0;
  for (let i = 1; i <= n; i++) {
    const it = rem * r, kk = it * kkdf / 100, bs = it * bsmv / 100;
    let pr = pay - it - kk - bs; if (i === n) pr = rem;
    rem = Math.max(0, rem - pr); ti += it; tk += kk; tb += bs;
    plan.push({ i, pay: i === n ? pr + it + kk + bs : pay, pr, it, kk, bs, rem });
  }
  const total = plan.reduce((s, p) => s + p.pay, 0);
  const feeAmt = fee > 0 ? P * fee / 100 : 0;
  // Yıllık maliyet oranı (masraf dahil, yaklaşık IRR)
  const irr = monthlyIRR(P - feeAmt, plan.map(p => p.pay));
  return { pay, total, interest: ti, kkdf: tk, bsmv: tb, cost: total - P + feeAmt, feeAmt, plan, eff: re * 100, apr: (Math.pow(1 + irr, 12) - 1) * 100, mrate: irr * 100 };
}
function monthlyIRR(pv, flows) {
  let lo = 0, hi = 1;
  const f = r => flows.reduce((s, c, i) => s + c / Math.pow(1 + r, i + 1), 0) - pv;
  if (f(0) <= 0) return 0;
  for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
// Taksitten tutar: bütçeye göre çekilebilecek kredi
function reverse({ pay, months, rate, kkdf, bsmv }) {
  const re = rate / 100 * (1 + kkdf / 100 + bsmv / 100), n = months;
  if (!(pay > 0) || !(n > 0)) return NaN;
  return re === 0 ? pay * n : pay * (1 - Math.pow(1 + re, -n)) / re;
}

const typeSeg = (val, on) => seg(Object.entries(TYPES).map(([v, t]) => ({ v, t: T(t) })), val, on);

/* ---------------- Hesapla ---------------- */
function renderCalc(page) {
  const S = app.S, f = S.form;
  const out = h('div');
  const update = () => {
    save();
    const r = calc(f);
    out.innerHTML = '';
    if (!r) { out.append(card(null, h('p', { class: 'muted center' }, tx('Tutar, vade ve faiz oranını girin.', 'Enter the amount, term and interest rate.')))); return; }
    const t = TYPES[f.type];
    const pie = h('div', { class: 'pie', style: { background: `conic-gradient(var(--accent) 0 ${f.amount / (r.total + r.feeAmt) * 360}deg, #f59e0b 0 ${(f.amount + r.interest) / (r.total + r.feeAmt) * 360}deg, #ef4444 0)` } });
    out.append(
      card(null,
        big(tx('Aylık taksit', 'Monthly payment'), fmt.money(r.pay), tx(`${f.months} ay · vergiler dahil`, `${f.months} months · taxes included`)),
        pie,
        h('div', { class: 'legend' }, h('span', {}, h('i', { style: { background: 'var(--accent)' } }), tx('Anapara', 'Principal')), h('span', {}, h('i', { style: { background: '#f59e0b' } }), tx('Faiz', 'Interest')), h('span', {}, h('i', { style: { background: '#ef4444' } }), tx('Vergi ve masraf', 'Taxes & fees'))),
        rows([
          [tx('Kredi tutarı', 'Loan amount'), fmt.money(f.amount)],
          [tx('Toplam faiz', 'Total interest'), fmt.money(r.interest)],
          r.kkdf > 0 ? ['KKDF (%' + f.kkdf + ')', fmt.money(r.kkdf)] : null,
          r.bsmv > 0 ? ['BSMV (%' + f.bsmv + ')', fmt.money(r.bsmv)] : null,
          r.feeAmt > 0 ? [tx('Dosya masrafı', 'Arrangement fee'), fmt.money(r.feeAmt)] : null,
          [tx('Toplam geri ödeme', 'Total repayment'), fmt.money(r.total + r.feeAmt), 'hl'],
          [tx('Toplam maliyet', 'Total cost'), fmt.money(r.cost), 'neg'],
          [tx('Vergi dahil aylık oran', 'Monthly rate incl. taxes'), fmt.pct(r.eff, 3)],
          [tx('Yıllık maliyet oranı', 'Annual cost rate'), fmt.pct(r.apr, 2)]
        ]),
        h('div', { class: 'row2' }, btn(tx('Ödeme planı', 'Payment plan'), () => planSheet(f, r), 'ghost'), btn(tx('Kaydet', 'Save'), () => saveCalc(f, r))),
        shareBtn(() => shareText(f, r))
      )
    );
  };
  page.append(
    card(tx('Kredi türü', 'Loan type'), typeSeg(f.type, v => { f.type = v; f.kkdf = TYPES[v].kkdf; f.bsmv = TYPES[v].bsmv; rerender(); })),
    card(null,
      numField(tx('Kredi tutarı', 'Loan amount'), fmt.num(f.amount), v => { f.amount = v; update(); }, { suffix: '₺', money: true }),
      h('div', { class: 'row2' },
        numField(tx('Vade', 'Term'), f.months, v => { f.months = v; update(); }, { suffix: tx('ay', 'mo'), int: true }),
        numField(tx('Aylık faiz', 'Monthly rate'), fmt.num(f.rate, 3), v => { f.rate = v; update(); }, { prefix: '%' })),
      h('div', { class: 'chips' }, ...[12, 24, 36, 48, 60, 120].map(m => h('button', { class: 'chip' + (f.months === m ? ' on' : ''), onclick: () => { f.months = m; rerender(); } }, m + tx(' ay', ' mo')))),
      h('details', { class: 'adv' }, h('summary', {}, tx('Vergi ve masraf ayarları', 'Tax & fee settings')),
        h('div', { class: 'row3' },
          numField('KKDF', f.kkdf, v => { f.kkdf = v || 0; update(); }, { prefix: '%' }),
          numField('BSMV', f.bsmv, v => { f.bsmv = v || 0; update(); }, { prefix: '%' }),
          numField(tx('Masraf', 'Fee'), f.fee, v => { f.fee = v || 0; update(); }, { prefix: '%' })),
        h('p', { class: 'muted small' }, tx('İhtiyaç ve taşıt kredilerinde faiz üzerinden %15 KKDF ve %15 BSMV alınır. Konut kredisi vergiden muaftır; ticari kredide BSMV %5\'tir. Dosya masrafı yasal olarak en fazla tutarın %0,5\'i olabilir.', 'Personal and auto loans carry 15% KKDF and 15% BSMV on interest. Mortgages are exempt; business loans carry 5% BSMV. The arrangement fee is legally capped at 0.5% of the amount.'))))
    , out);
  update();
}
function planSheet(f, r) {
  sheet(tx('Ödeme planı', 'Payment plan'), b => {
    const showTax = r.kkdf + r.bsmv > 0;
    const tbl = h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, tx('Taksit', 'Payment')), h('th', {}, tx('Anapara', 'Principal')), h('th', {}, tx('Faiz', 'Interest')), showTax ? h('th', {}, tx('Vergi', 'Tax')) : null, h('th', {}, tx('Kalan', 'Balance')))),
      h('tbody', {}, ...r.plan.map(p => h('tr', {}, h('td', {}, p.i), h('td', {}, fmt.num(p.pay)), h('td', {}, fmt.num(p.pr)), h('td', {}, fmt.num(p.it)), showTax ? h('td', {}, fmt.num(p.kk + p.bs)) : null, h('td', {}, fmt.num(p.rem))))));
    b.append(h('div', { class: 'scrollx' }, tbl), shareBtn(() => shareText(f, r, true)));
  });
}
function shareText(f, r, full) {
  let s = tx(`${T(TYPES[f.type])} kredisi: ${fmt.money(f.amount)}, ${f.months} ay, aylık %${fmt.num(f.rate, 3)}\nAylık taksit: ${fmt.money(r.pay)}\nToplam geri ödeme: ${fmt.money(r.total + r.feeAmt)}\nToplam faiz: ${fmt.money(r.interest)}`,
    `${T(TYPES[f.type])} loan: ${fmt.money(f.amount)}, ${f.months} months, ${fmt.num(f.rate, 3)}% monthly\nMonthly payment: ${fmt.money(r.pay)}\nTotal repayment: ${fmt.money(r.total + r.feeAmt)}\nTotal interest: ${fmt.money(r.interest)}`);
  if (full) s += '\n\n' + r.plan.map(p => `${p.i}. ${fmt.num(p.pay)} (${tx('kalan', 'balance')} ${fmt.num(p.rem)})`).join('\n');
  return s;
}
function saveCalc(f, r) {
  app.S.saved.unshift({ id: Date.now(), ...f, pay: r.pay, total: r.total + r.feeAmt, at: Date.now() });
  app.S.saved = app.S.saved.slice(0, 50); save(); toast(tx('Kaydedildi', 'Saved'));
}

/* ---------------- Ne kadar çekebilirim ---------------- */
function renderReverse(page) {
  const S = app.S, f = S.rev;
  const out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    const amt = reverse(f);
    if (!isFinite(amt) || amt <= 0) { out.append(card(null, h('p', { class: 'muted center' }, tx('Ödeyebileceğiniz aylık taksiti girin.', 'Enter the monthly payment you can afford.')))); return; }
    const r = calc({ ...f, amount: amt });
    out.append(card(null, big(tx('Çekebileceğiniz kredi', 'You can borrow'), fmt.money(amt), tx(`${f.months} ay boyunca aylık ${fmt.money(f.pay)}`, `${fmt.money(f.pay)} a month for ${f.months} months`)),
      rows([[tx('Toplam geri ödeme', 'Total repayment'), fmt.money(r.total)], [tx('Toplam faiz', 'Total interest'), fmt.money(r.interest)], [tx('Vergiler', 'Taxes'), fmt.money(r.kkdf + r.bsmv)]]),
      btn(tx('Bu tutarla hesapla', 'Calculate with this amount'), () => { Object.assign(S.form, { amount: Math.round(amt), months: f.months, rate: f.rate, type: f.type, kkdf: f.kkdf, bsmv: f.bsmv }); save(); import('./ui.js').then(m => m.selectTab(0)); }, 'ghost')));
  };
  page.append(
    card(tx('Kredi türü', 'Loan type'), typeSeg(f.type, v => { f.type = v; f.kkdf = TYPES[v].kkdf; f.bsmv = TYPES[v].bsmv; rerender(); })),
    card(null,
      numField(tx('Ödeyebileceğim aylık taksit', 'Monthly payment I can afford'), fmt.num(f.pay), v => { f.pay = v; update(); }, { suffix: '₺', money: true }),
      h('div', { class: 'row2' },
        numField(tx('Vade', 'Term'), f.months, v => { f.months = v; update(); }, { suffix: tx('ay', 'mo'), int: true }),
        numField(tx('Aylık faiz', 'Monthly rate'), fmt.num(f.rate, 3), v => { f.rate = v; update(); }, { prefix: '%' }))),
    out);
  update();
}

/* ---------------- Karşılaştır ---------------- */
function renderCompare(page) {
  const S = app.S, c = S.cmp;
  const out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    const res = c.offers.map(o => ({ o, r: calc({ amount: c.amount, months: o.months, rate: o.rate, kkdf: TYPES[c.type].kkdf, bsmv: TYPES[c.type].bsmv, fee: o.fee }) })).filter(x => x.r);
    if (!res.length) return;
    const best = res.reduce((a, b) => (a.r.total + a.r.feeAmt <= b.r.total + b.r.feeAmt ? a : b));
    out.append(card(tx('Sonuç', 'Result'), ...res.map(({ o, r }) => h('div', { class: 'cmpres' + (best.o === o ? ' best' : '') },
      h('div', { class: 'cmph' }, h('b', {}, o.name || tx('Teklif', 'Offer')), best.o === o ? h('span', { class: 'chip on' }, tx('En uygun', 'Best')) : null),
      rows([[tx('Aylık taksit', 'Monthly'), fmt.money(r.pay)], [tx('Toplam geri ödeme', 'Total repayment'), fmt.money(r.total + r.feeAmt), 'hl'], [tx('Yıllık maliyet', 'Annual cost'), fmt.pct(r.apr)]])))));
  };
  const offersBox = h('div');
  const drawOffers = () => {
    offersBox.innerHTML = '';
    c.offers.forEach((o, i) => offersBox.append(card(null,
      h('div', { class: 'cmph' }, h('input', { class: 'nameIn', value: o.name, placeholder: tx('Banka adı', 'Bank name'), oninput: e => { o.name = e.target.value; update(); } }), c.offers.length > 1 ? h('button', { class: 'ib', html: ICON.trash, onclick: () => { c.offers.splice(i, 1); drawOffers(); update(); } }) : null),
      h('div', { class: 'row3' },
        numField(tx('Faiz', 'Rate'), fmt.num(o.rate, 3), v => { o.rate = v; update(); }, { prefix: '%' }),
        numField(tx('Vade', 'Term'), o.months, v => { o.months = v; update(); }, { int: true }),
        numField(tx('Masraf', 'Fee'), fmt.num(o.fee, 2), v => { o.fee = v || 0; update(); }, { prefix: '%' })))));
    if (c.offers.length < 4) offersBox.append(btn(tx('+ Teklif ekle', '+ Add offer'), () => { c.offers.push({ name: '', rate: c.offers[0]?.rate || 3.5, months: c.offers[0]?.months || 24, fee: 0 }); drawOffers(); update(); }, 'ghost'));
  };
  page.append(
    card(tx('Kredi türü', 'Loan type'), typeSeg(c.type, v => { c.type = v; update(); })),
    card(null, numField(tx('Kredi tutarı', 'Loan amount'), fmt.num(c.amount), v => { c.amount = v; update(); }, { suffix: '₺', money: true })),
    offersBox, out);
  drawOffers(); update();
}

/* ---------------- Kayıtlı ---------------- */
function renderSaved(page) {
  const S = app.S;
  if (!S.saved.length) return page.append(empty(ICONS.saved, tx('Kaydettiğiniz hesaplamalar burada görünür.', 'Your saved calculations appear here.')));
  const list = h('div', { class: 'list' });
  S.saved.forEach((s, i) => list.append(h('div', { class: 'item', onclick: () => { Object.assign(S.form, { type: s.type, amount: s.amount, months: s.months, rate: s.rate, kkdf: s.kkdf, bsmv: s.bsmv, fee: s.fee || 0 }); save(); import('./ui.js').then(m => m.selectTab(0)); } },
    h('div', { class: 'ic' }, T(TYPES[s.type]).slice(0, 1)),
    h('div', { class: 'tx' }, h('b', {}, `${fmt.money(s.amount, '₺', 0)} · ${s.months} ${tx('ay', 'mo')}`), h('small', {}, `${T(TYPES[s.type])} · %${fmt.num(s.rate, 3)} · ${fmt.date(s.at, { day: 'numeric', month: 'short' })}`)),
    h('div', { class: 'rt' }, fmt.money(s.pay), h('br'), h('small', { class: 'muted' }, tx('aylık', 'monthly'))),
    h('button', { class: 'ib', html: ICON.trash, onclick: async e => { e.stopPropagation(); if (await confirmBox(tx('Bu kayıt silinsin mi?', 'Delete this item?'), tx('Sil', 'Delete'))) { S.saved.splice(i, 1); save(); rerender(); } } }))));
  page.append(list);
}

startApp({
  id: 'kredi', title: { tr: 'Kredi Hesaplama', en: 'Loan Calculator' }, color: '#0e9f6e', color2: '#0b7f75', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/kredi/gizlilik.html',
  disclaimer: { tr: 'Hesaplamalar bilgilendirme amaçlıdır; bankanızın sunduğu ödeme planı esastır.', en: 'Calculations are for information only; your bank\'s payment plan is binding.' },
  defaults: {
    form: { type: 'ihtiyac', amount: 100000, months: 24, rate: 3.59, kkdf: 15, bsmv: 15, fee: 0 },
    rev: { type: 'ihtiyac', pay: 5000, months: 24, rate: 3.59, kkdf: 15, bsmv: 15 },
    cmp: { type: 'ihtiyac', amount: 100000, offers: [{ name: 'A', rate: 3.49, months: 24, fee: 0.5 }, { name: 'B', rate: 3.69, months: 24, fee: 0 }] },
    saved: []
  },
  tabs: [
    { id: 'calc', icon: ICONS.calc, label: { tr: 'Hesapla', en: 'Calculate' }, render: renderCalc },
    { id: 'rev', icon: ICONS.rev, label: { tr: 'Ne kadar?', en: 'How much?' }, render: renderReverse },
    { id: 'cmp', icon: ICONS.cmp, label: { tr: 'Karşılaştır', en: 'Compare' }, render: renderCompare },
    { id: 'saved', icon: ICONS.saved, label: { tr: 'Kayıtlı', en: 'Saved' }, render: renderSaved }
  ]
});
