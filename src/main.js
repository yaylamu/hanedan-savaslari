// Fazla Mesai Hesaplama — İş Kanunu'na göre fazla mesai, tatil ve gece çalışması ücreti; aylık mesai takibi
import { startApp, app, save, h, card, numField, seg, big, rows, btn, fmt, ICON, rerender, shareBtn, toast, empty, confirmBox, textField } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 5v5.4l4 2.4-1 1.7-5-3V7z"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 5v5.4l4 2.4-1 1.7-5-3V7z"/></svg>',
  log: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 2h2v2h6V2h2v2h3v18H4V4h3zm-1 8v10h12V10z"/></svg>',
  info: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-6h2zm0-8h-2V7h2z"/></svg>'
};
// Türleri ve katsayıları (saat ücretine göre)
const TYPES = {
  fm: { k: 1.5, tr: 'Fazla mesai (45 saat üstü)', en: 'Overtime (over 45 h/week)' },
  fs: { k: 1.25, tr: 'Fazla sürelerle çalışma (haftalık süre 45 saatten azsa)', en: 'Extra hours (contract under 45 h)' },
  ht: { k: 1.5, tr: 'Hafta tatili çalışması', en: 'Weekly rest day work' },
  ub: { k: 2, tr: 'Resmi / bayram tatili çalışması', en: 'Public holiday work' }
};
const hourly = f => f.mode === 'h' ? f.hour : f.mode === 'd' ? f.daily / 7.5 : f.monthly / 225;

function renderCalc(page) {
  const f = app.S.f, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    const hr = hourly(f); if (!(hr > 0)) return;
    const lines = Object.entries(TYPES).map(([k, t]) => ({ k, t, h: f.h[k] || 0, amt: (f.h[k] || 0) * hr * t.k })).filter(x => x.h > 0);
    const gross = lines.reduce((s, x) => s + x.amt, 0);
    const sgk = gross * 0.15, gv = (gross - sgk) * f.tax / 100, dv = gross * 0.00759, net = gross - sgk - gv - dv;
    out.append(card(null, big(tx('Fazla mesai (brüt)', 'Overtime pay (gross)'), fmt.money(gross), tx(`Saatlik ücret ${fmt.money(hr)}`, `Hourly rate ${fmt.money(hr)}`)),
      rows([...lines.map(x => [tx(`${x.t.tr.split(' (')[0]} · ${fmt.num(x.h)} sa × ${x.t.k}`, `${x.t.en.split(' (')[0]} · ${fmt.num(x.h)} h × ${x.t.k}`), fmt.money(x.amt)]),
        gross > 0 ? [tx('Tahmini net', 'Estimated net'), fmt.money(net), 'hl'] : null]),
      gross > 0 ? h('p', { class: 'muted small' }, tx(`Net tahmini: %14 SGK + %1 işsizlik primi, %${f.tax} gelir vergisi dilimi ve damga vergisi düşülerek bulunur. Asgari ücret istisnası ve kümülatif matrah nedeniyle bordronuz farklı olabilir.`, `Net estimate deducts 14% social security + 1% unemployment, your ${f.tax}% income tax bracket and stamp duty. Your payslip may differ.`)) : null,
      gross > 0 ? shareBtn(() => tx(`Fazla mesai: ${fmt.money(gross)} brüt, ~${fmt.money(net)} net\nSaatlik ücret: ${fmt.money(hr)}`, `Overtime: ${fmt.money(gross)} gross, ~${fmt.money(net)} net\nHourly rate: ${fmt.money(hr)}`)) : null));
  };
  page.append(card(tx('Ücretiniz', 'Your pay'),
    seg([{ v: 'm', t: tx('Aylık brüt', 'Monthly gross') }, { v: 'd', t: tx('Günlük', 'Daily') }, { v: 'h', t: tx('Saatlik', 'Hourly') }], f.mode, v => { f.mode = v; rerender(); }),
    f.mode === 'm' ? numField(tx('Aylık brüt ücret', 'Monthly gross salary'), fmt.num(f.monthly), v => { f.monthly = v; update(); }, { suffix: '₺', money: true, hint: tx('Saat ücreti = aylık brüt ÷ 225', 'Hourly = monthly ÷ 225') })
      : f.mode === 'd' ? numField(tx('Günlük brüt ücret', 'Daily gross'), fmt.num(f.daily), v => { f.daily = v; update(); }, { suffix: '₺', hint: tx('Saat ücreti = günlük ÷ 7,5', 'Hourly = daily ÷ 7.5') })
        : numField(tx('Saatlik brüt ücret', 'Hourly gross'), fmt.num(f.hour), v => { f.hour = v; update(); }, { suffix: '₺' })),
    card(tx('Çalışılan saatler', 'Hours worked'), ...Object.entries(TYPES).map(([k, t]) => numField(tx(t.tr, t.en) + ` (×${t.k})`, f.h[k] || '', v => { f.h[k] = v || 0; update(); }, { suffix: tx('saat', 'h') })),
      h('span', { class: 'fl' }, tx('Gelir vergisi dilimi', 'Income tax bracket')),
      seg([15, 20, 27, 35].map(v => ({ v, t: '%' + v })), f.tax, v => { f.tax = v; update(); })), out);
  update();
}

function renderLog(page) {
  const L = app.S.log, f = app.S.f, hr = hourly(f), e = { date: new Date().toISOString().slice(0, 10), h: NaN, type: 'fm', note: '' };
  page.append(card(tx('Mesai kaydı ekle', 'Log overtime'),
    h('div', { class: 'row2' }, textField(tx('Tarih', 'Date'), e.date, v => e.date = v, { type: 'date' }), numField(tx('Saat', 'Hours'), '', v => e.h = v, { suffix: tx('sa', 'h') })),
    seg(Object.entries(TYPES).map(([k, t]) => ({ v: k, t: tx(t.tr.split(' (')[0].replace(' çalışması', ''), t.en.split(' (')[0]) })), e.type, v => e.type = v),
    btn(tx('Kaydet', 'Save'), () => { if (!(e.h > 0)) return toast(tx('Saat girin', 'Enter hours')); L.unshift({ id: Date.now(), ...e }); L.sort((a, b) => b.date.localeCompare(a.date)); save(); rerender(); })));
  if (!L.length) return page.append(empty(ICONS.log, tx('Her gün yaptığınız fazla mesaiyi kaydedin; ay sonunda bordronuzla karşılaştırın.', 'Log your overtime each day and compare with your payslip at month end.')));
  const ym = new Date().toISOString().slice(0, 7), month = L.filter(x => x.date.startsWith(ym));
  const mh = month.reduce((s, x) => s + x.h, 0), mAmt = month.reduce((s, x) => s + x.h * hr * TYPES[x.type].k, 0);
  const yh = L.filter(x => x.date.startsWith(ym.slice(0, 4))).reduce((s, x) => s + x.h, 0);
  page.append(card(null, big(tx('Bu ay', 'This month'), tx(`${fmt.num(mh)} saat`, `${fmt.num(mh)} hours`), hr > 0 ? tx(`~${fmt.money(mAmt)} brüt`, `~${fmt.money(mAmt)} gross`) : ''),
    rows([[tx('Bu yıl toplam', 'This year'), tx(`${fmt.num(yh)} / 270 saat`, `${fmt.num(yh)} / 270 h`), yh > 270 ? 'neg' : '']]),
    yh > 270 ? h('p', { class: 'muted small' }, tx('Yasal üst sınır yılda 270 saattir.', 'The legal limit is 270 hours a year.')) : null));
  const list = h('div', { class: 'list' });
  L.slice(0, 100).forEach(x => list.append(h('div', { class: 'item' }, h('div', { class: 'ic' }, fmt.num(x.h)),
    h('div', { class: 'tx' }, h('b', {}, tx(TYPES[x.type].tr.split(' (')[0], TYPES[x.type].en.split(' (')[0])), h('small', {}, fmt.date(x.date))),
    hr > 0 ? h('div', { class: 'rt' }, fmt.money(x.h * hr * TYPES[x.type].k)) : null,
    h('button', { class: 'ib', html: ICON.trash, onclick: async () => { if (await confirmBox(tx('Kayıt silinsin mi?', 'Delete entry?'), tx('Sil', 'Delete'))) { app.S.log = L.filter(y => y.id !== x.id); save(); rerender(); } } }))));
  page.append(list);
}

function renderInfo(page) {
  const P = (t, e) => h('p', {}, tx(t, e));
  page.append(card(tx('Yasal kurallar (4857 sayılı İş Kanunu)', 'Legal rules (Turkish Labour Law 4857)'),
    P('Haftalık çalışma süresi en fazla 45 saattir. Bunu aşan her saat fazla mesaidir ve saat ücretinin %50 fazlasıyla (1,5 katı) ödenir.', 'The weekly limit is 45 hours. Each hour beyond is overtime, paid at 1.5× the hourly rate.'),
    P('Sözleşmeyle haftalık süre 45 saatten az belirlenmişse, bu süreyi aşıp 45 saate kadar olan çalışmalar "fazla sürelerle çalışma"dır ve %25 fazlasıyla (1,25 katı) ödenir.', 'If the contract sets under 45 hours, the hours up to 45 are "extra hours", paid at 1.25×.'),
    P('Yılda en fazla 270 saat fazla mesai yapılabilir ve işçinin yazılı onayı gerekir. İşçi isterse ücret yerine her saat için 1,5 saat serbest zaman kullanabilir.', 'Overtime is capped at 270 hours a year and needs written consent. Workers may take 1.5 hours of time off per hour instead of pay.'),
    P('Resmi ve bayram tatilinde çalışılırsa, o günün ücretine ek olarak bir günlük ücret daha ödenir (2 kat).', 'Work on public holidays earns an extra day\'s pay on top of that day\'s wage (2×).'),
    P('Saat ücreti, aylık brüt ücretin 225\'e bölünmesiyle bulunur.', 'Hourly rate = monthly gross ÷ 225.')));
}

startApp({
  id: 'mesai', title: { tr: 'Fazla Mesai Hesaplama', en: 'Overtime Calculator' }, color: '#b45309', color2: '#92400e', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/mesai/gizlilik.html',
  disclaimer: { tr: 'Hesaplamalar bilgilendirme amaçlıdır; kesin tutar için bordronuza ve iş sözleşmenize bakın.', en: 'For information only; check your payslip and contract for exact amounts.' },
  defaults: { f: { mode: 'm', monthly: 40000, daily: 1333, hour: 178, h: { fm: 10 }, tax: 15 }, log: [] },
  tabs: [
    { id: 'calc', icon: ICONS.clock, label: { tr: 'Hesapla', en: 'Calculate' }, render: renderCalc },
    { id: 'log', icon: ICONS.log, label: { tr: 'Takip', en: 'Log' }, render: renderLog },
    { id: 'info', icon: ICONS.info, label: { tr: 'Kurallar', en: 'Rules' }, render: renderInfo }
  ]
});
