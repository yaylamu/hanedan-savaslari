// Elektrik Tüketimi — cihaz bazında kWh ve aylık maliyet, evin toplam tüketimi, sayaç okumasından fatura tahmini
import { startApp, app, save, h, card, numField, selectField, rows, btn, fmt, ICON, rerender, big, shareBtn, empty, toast } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3 2 12h3v8h6v-6h2v6h6v-8h3z"/></svg>',
  plug: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M16 7V3h-2v4h-4V3H8v4H6v6l4 4v4h4v-4l4-4V7z"/></svg>',
  meter: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 4a9 9 0 0 0-9 9 9 9 0 0 0 2.6 6.4L7 18a7 7 0 1 1 10 0l1.4 1.4A9 9 0 0 0 12 4zm4.2 4.4-5 4.6a1.5 1.5 0 1 0 2 2z"/></svg>'
};
// Tipik güç değerleri (W) ve günlük kullanım (saat) — ortalama
const PRESETS = [
  ['Buzdolabı (A++)', 'Fridge (A++)', 150, 8, 1], ['Çamaşır makinesi', 'Washing machine', 2000, 1, 1], ['Bulaşık makinesi', 'Dishwasher', 1800, 1, 1], ['Kurutma makinesi', 'Tumble dryer', 2500, 0.5, 1],
  ['Klima (12.000 BTU)', 'Air conditioner (12k BTU)', 1100, 6, 1], ['Elektrikli ısıtıcı', 'Electric heater', 2000, 4, 1], ['Termosifon', 'Water heater', 2000, 2, 1], ['Elektrikli fırın', 'Electric oven', 2400, 0.7, 1],
  ['Kettle', 'Kettle', 2000, 0.25, 1], ['Mikrodalga', 'Microwave', 1000, 0.2, 1], ['Ütü', 'Iron', 2200, 0.3, 1], ['Elektrikli süpürge', 'Vacuum cleaner', 1400, 0.3, 1],
  ['Televizyon (LED)', 'TV (LED)', 100, 5, 1], ['Bilgisayar (masaüstü)', 'Desktop PC', 250, 5, 1], ['Dizüstü bilgisayar', 'Laptop', 60, 6, 1], ['Modem', 'Router', 10, 24, 1],
  ['LED ampul', 'LED bulb', 9, 5, 8], ['Telefon şarjı', 'Phone charging', 15, 2, 2], ['Saç kurutma makinesi', 'Hair dryer', 1800, 0.2, 1], ['Çay makinesi', 'Tea maker', 1700, 1, 1]
];
const kwhMonth = d => d.w * d.hrs * (d.n || 1) * 30 / 1000;

function renderHome(page) {
  const S = app.S, price = S.price;
  const pick = { i: 0 };
  page.append(card(null, numField(tx('kWh birim fiyatı (vergiler dahil)', 'Price per kWh (incl. taxes)'), fmt.num(price, 2), v => { S.price = v || 0; save(); }, { suffix: '₺', hint: tx('Faturanızdaki "toplam tutar ÷ tüketim (kWh)" değerini girin', 'Enter your bill total ÷ kWh used') }),
    h('div', { class: 'cmph' }, selectField(tx('Cihaz ekle', 'Add appliance'), PRESETS.map((p, i) => ({ v: i, t: tx(p[0], p[1]) })), 0, v => pick.i = +v),
      btn('+', () => { const p = PRESETS[pick.i]; S.dev.push({ id: Date.now(), n: tx(p[0], p[1]), w: p[2], hrs: p[3], cnt: p[4] }); save(); rerender(); }))));
  if (!S.dev.length) return page.append(empty(ICONS.home, tx('Evinizdeki cihazları ekleyin; hangisinin ne kadar elektrik harcadığını ve aylık maliyetini görün.', 'Add your appliances to see how much each one uses and costs per month.')));
  const tot = S.dev.reduce((s, d) => s + d.w * d.hrs * (d.cnt || 1) * 30 / 1000, 0);
  page.append(card(null, big(tx('Tahmini aylık tüketim', 'Estimated monthly use'), fmt.num(tot, 0) + ' kWh', price > 0 ? tx(`≈ ${fmt.money(tot * price)} / ay`, `≈ ${fmt.money(tot * price)} / month`) : ''),
    shareBtn(() => tx(`Aylık tahmini elektrik: ${fmt.num(tot, 0)} kWh${price > 0 ? ', ' + fmt.money(tot * price) : ''}`, `Estimated electricity: ${fmt.num(tot, 0)} kWh/month${price > 0 ? ', ' + fmt.money(tot * price) : ''}`))));
  const list = h('div', { class: 'card', style: { padding: 0 } });
  [...S.dev].sort((a, b) => b.w * b.hrs * (b.cnt || 1) - a.w * a.hrs * (a.cnt || 1)).forEach(d => { const k = d.w * d.hrs * (d.cnt || 1) * 30 / 1000, pct = k / tot * 100;
    list.append(h('div', { style: { padding: '12px 14px', borderBottom: '1px solid var(--line,#e5e7eb)' } },
      h('div', { class: 'cmph' }, h('input', { class: 'nameIn', value: d.n, oninput: e => { d.n = e.target.value; save(); } }), h('b', {}, price > 0 ? fmt.money(k * price) : fmt.num(k, 1) + ' kWh'),
        h('button', { class: 'ib', html: ICON.trash, onclick: () => { S.dev = S.dev.filter(x => x.id !== d.id); save(); rerender(); } })),
      h('div', { class: 'row3' }, numField(tx('Güç', 'Power'), d.w, v => { d.w = v || 0; save(); }, { suffix: 'W' }), numField(tx('Saat/gün', 'h/day'), fmt.num(d.hrs, 2), v => { d.hrs = v || 0; save(); }), numField(tx('Adet', 'Qty'), d.cnt || 1, v => { d.cnt = Math.max(1, Math.round(v || 1)); save(); }, { int: true })),
      h('div', { style: { height: '6px', borderRadius: '3px', background: 'var(--line,#e5e7eb)', overflow: 'hidden', marginTop: '6px' } }, h('i', { style: { display: 'block', height: '100%', width: pct + '%', background: 'var(--accent)' } })),
      h('small', { class: 'muted' }, tx(`${fmt.num(k, 1)} kWh/ay · toplamın %${fmt.num(pct, 0)}'i`, `${fmt.num(k, 1)} kWh/mo · ${fmt.num(pct, 0)}% of total`)))); });
  page.append(list, btn(tx('Değişiklikleri hesapla', 'Update totals'), () => rerender(), 'ghost'),
    h('p', { class: 'muted small' }, tx('Buzdolabı ve klima gibi cihazlar sürekli tam güçte çalışmaz; saat değerini "tam güçte çalıştığı süre" olarak düşünün.', 'Fridges and ACs cycle on and off; treat hours as time running at full power.')));
}

function renderOne(page) {
  const f = app.S.one, out = h('div');
  const update = () => { save(); out.innerHTML = ''; if (!(f.w > 0 && f.hrs > 0)) return;
    const day = f.w * f.hrs / 1000, p = app.S.price;
    out.append(card(null, big(tx('Aylık tüketim', 'Monthly use'), fmt.num(day * 30, 1) + ' kWh', p > 0 ? fmt.money(day * 30 * p) : ''),
      rows([[tx('Günlük', 'Daily'), `${fmt.num(day, 2)} kWh${p > 0 ? ' · ' + fmt.money(day * p) : ''}`], [tx('Yıllık', 'Yearly'), `${fmt.num(day * 365, 0)} kWh${p > 0 ? ' · ' + fmt.money(day * 365 * p) : ''}`, 'hl'], [tx('1 saat çalışması', 'One hour'), p > 0 ? fmt.money(f.w / 1000 * p) : fmt.num(f.w / 1000, 2) + ' kWh']]))); };
  page.append(card(null, h('div', { class: 'row2' }, numField(tx('Cihaz gücü', 'Power'), f.w, v => { f.w = v; update(); }, { suffix: 'W', hint: tx('Cihazın etiketinde yazar', 'See the rating label') }), numField(tx('Günlük kullanım', 'Use per day'), fmt.num(f.hrs, 2), v => { f.hrs = v; update(); }, { suffix: tx('saat', 'h') })),
    numField(tx('kWh birim fiyatı', 'Price per kWh'), fmt.num(app.S.price, 2), v => { app.S.price = v || 0; update(); }, { suffix: '₺' })), out);
  update();
}

function renderMeter(page) {
  const M = app.S.meter, e = { v: NaN };
  page.append(card(tx('Sayaç okuması ekle', 'Add meter reading'), h('div', { class: 'cmph' }, numField(tx('Sayaç (kWh)', 'Meter (kWh)'), '', v => e.v = v, { int: true }),
    btn(tx('Kaydet', 'Save'), () => { if (!(e.v > 0)) return toast(tx('Değer girin', 'Enter a value')); if (M.length && e.v < M[0].v) return toast(tx('Son okumadan küçük olamaz', 'Must exceed last reading')); M.unshift({ at: Date.now(), v: e.v }); save(); rerender(); }))));
  if (M.length < 2) return page.append(empty(ICONS.meter, tx('Sayacınızdaki değeri ara ara kaydedin; günlük ortalamanızı ve ay sonu fatura tahmininizi görün.', 'Log your meter reading now and then to see your daily average and a bill estimate.')));
  const days = (M[0].at - M[M.length - 1].at) / 864e5, used = M[0].v - M[M.length - 1].v, perDay = used / Math.max(days, 1 / 24), p = app.S.price;
  page.append(card(null, big(tx('Günlük ortalama', 'Daily average'), fmt.num(perDay, 1) + ' kWh', tx(`${fmt.num(days, 1)} günde ${fmt.num(used)} kWh`, `${fmt.num(used)} kWh in ${fmt.num(days, 1)} days`)),
    rows([[tx('30 günlük tahmin', '30-day estimate'), fmt.num(perDay * 30, 0) + ' kWh'], p > 0 ? [tx('Tahmini fatura', 'Estimated bill'), fmt.money(perDay * 30 * p), 'hl'] : null])));
  const list = h('div', { class: 'list' });
  M.forEach((r, i) => list.append(h('div', { class: 'item' }, h('div', { class: 'ic', html: ICONS.meter }), h('div', { class: 'tx' }, h('b', {}, fmt.num(r.v) + ' kWh'), h('small', {}, fmt.date(r.at))),
    h('button', { class: 'ib', html: ICON.trash, onclick: () => { M.splice(i, 1); save(); rerender(); } }))));
  page.append(list);
}

startApp({
  id: 'elektrik', title: { tr: 'Elektrik Tüketimi Hesaplama', en: 'Electricity Cost Calculator' }, color: '#ca8a04', color2: '#a16207', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/elektrik/gizlilik.html',
  disclaimer: { tr: 'Değerler tahminidir; gerçek tüketim cihazın verimliliğine ve kullanımına göre değişir.', en: 'Values are estimates; real use depends on the appliance and how you use it.' },
  defaults: { price: 3.2, dev: [], one: { w: 2000, hrs: 1 }, meter: [] },
  tabs: [
    { id: 'home', icon: ICONS.home, label: { tr: 'Evim', en: 'My home' }, render: renderHome },
    { id: 'one', icon: ICONS.plug, label: { tr: 'Cihaz', en: 'Appliance' }, render: renderOne },
    { id: 'meter', icon: ICONS.meter, label: { tr: 'Sayaç', en: 'Meter' }, render: renderMeter }
  ]
});
