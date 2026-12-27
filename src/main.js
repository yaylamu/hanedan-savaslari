// Mutfak Ölçü Çevirici — su bardağı / kaşık / gram dönüşümü (malzemeye göre), fırın sıcaklığı, tarif porsiyon ölçekleme
import { startApp, app, save, h, card, numField, selectField, rows, btn, fmt, ICON, rerender, textField, big, seg } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M4 3h2v8a2 2 0 0 0 1 1.7V21h2v-8.3A2 2 0 0 0 10 11V3h2v8a4 4 0 0 1-2 3.5V21H6v-6.5A4 4 0 0 1 4 11zm12 0c2 0 4 3 4 7 0 2.2-1 3.6-2 4.2V21h-2z"/></svg>',
  cup: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M5 3h14l-1.5 16a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2zm2.2 4 .3 3h9l.3-3z"/></svg>',
  oven: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 2h16a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 6v12h16V8zm2-4a1 1 0 1 0 1 1 1 1 0 0 0-1-1zm3 0a1 1 0 1 0 1 1 1 1 0 0 0-1-1zM6 10h12v8H6z"/></svg>',
  scale: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3a3 3 0 0 1 3 3h4l2 14H3L5 6h4a3 3 0 0 1 3-3zm0 2a1 1 0 1 0 1 1 1 1 0 0 0-1-1z"/></svg>'
};
// Hacim birimleri (ml) — Türk mutfağında yaygın kabul gören ölçüler
const VOL = [
  ['sb', 200, 'Su bardağı', 'Water glass (TR, 200 ml)'], ['cb', 100, 'Çay bardağı', 'Tea glass (100 ml)'], ['kf', 70, 'Kahve fincanı', 'Coffee cup (70 ml)'],
  ['yk', 15, 'Yemek kaşığı', 'Tablespoon'], ['tk', 10, 'Tatlı kaşığı', 'Dessert spoon'], ['ck', 5, 'Çay kaşığı', 'Teaspoon'],
  ['cup', 240, 'Cup (ABD)', 'US cup'], ['ml', 1, 'Mililitre', 'Millilitre'], ['l', 1000, 'Litre', 'Litre']
];
const MASS = [['g', 1, 'Gram', 'Gram'], ['kg', 1000, 'Kilogram', 'Kilogram'], ['oz', 28.35, 'Ons (oz)', 'Ounce'], ['lb', 453.6, 'Pound (lb)', 'Pound']];
// Yoğunluk (g/ml) — yaklaşık, gevşek doldurulmuş
const ING = [
  ['su', 1, 'Su', 'Water'], ['sut', 1.03, 'Süt', 'Milk'], ['yag', 0.92, 'Sıvı yağ / zeytinyağı', 'Oil'], ['tereyag', 0.91, 'Tereyağı (eritilmiş)', 'Butter (melted)'],
  ['un', 0.57, 'Un', 'Flour'], ['seker', 0.85, 'Toz şeker', 'Sugar'], ['pudra', 0.56, 'Pudra şekeri', 'Icing sugar'], ['kakao', 0.43, 'Kakao', 'Cocoa'],
  ['nisasta', 0.6, 'Nişasta', 'Cornstarch'], ['irmik', 0.7, 'İrmik', 'Semolina'], ['pirinc', 0.85, 'Pirinç', 'Rice'], ['bulgur', 0.72, 'Bulgur', 'Bulgur'],
  ['mercimek', 0.8, 'Mercimek', 'Lentils'], ['yulaf', 0.41, 'Yulaf ezmesi', 'Rolled oats'], ['tuz', 1.2, 'Tuz', 'Salt'], ['bal', 1.42, 'Bal', 'Honey'],
  ['yogurt', 1.03, 'Yoğurt', 'Yogurt'], ['ceviz', 0.5, 'Ceviz içi (iri)', 'Walnuts (chopped)'], ['galeta', 0.45, 'Galeta unu', 'Breadcrumbs'], ['hindistan', 0.36, 'Hindistan cevizi', 'Desiccated coconut']
];
const ingName = k => { const i = ING.find(x => x[0] === k); return tx(i[2], i[3]); };
const nice = v => v >= 100 ? fmt.num(Math.round(v)) : v >= 10 ? fmt.num(v, 1) : fmt.num(v, 2);

function renderConv(page) {
  const f = app.S.c, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.amt > 0)) return;
    const d = ING.find(x => x[0] === f.ing)[1];
    const fromV = VOL.find(x => x[0] === f.unit), fromM = MASS.find(x => x[0] === f.unit);
    const ml = fromV ? f.amt * fromV[1] : f.amt * fromM[1] / d, g = ml * d;
    out.append(card(null, big(ingName(f.ing), `${nice(g)} g`, `${nice(ml)} ml`),
      rows([...VOL.filter(v => v[0] !== 'ml' && v[0] !== 'l').map(v => [tx(v[2], v[3]), nice(ml / v[1])]), [tx('Gram', 'Grams'), nice(g) + ' g', 'hl'], ['oz', nice(g / 28.35)]])));
  };
  page.append(card(null,
    h('div', { class: 'row2' }, numField(tx('Miktar', 'Amount'), fmt.num(f.amt, 2), v => { f.amt = v; update(); }),
      selectField(tx('Birim', 'Unit'), [...VOL, ...MASS].map(u => ({ v: u[0], t: tx(u[2], u[3]) })), f.unit, v => { f.unit = v; update(); })),
    selectField(tx('Malzeme', 'Ingredient'), ING.map(i => ({ v: i[0], t: tx(i[2], i[3]) })), f.ing, v => { f.ing = v; update(); }),
    h('div', { class: 'chips' }, ...[0.5, 1, 1.5, 2, 3].map(n => h('button', { class: 'chip' + (f.amt === n ? ' on' : ''), onclick: () => { f.amt = n; rerender(); } }, fmt.num(n, 1))))), out,
    h('p', { class: 'muted small' }, tx('Gram değerleri yaklaşıktır; malzemenin sıkıştırılmasına göre değişir. Su bardağı 200 ml kabul edilmiştir.', 'Gram values are approximate and depend on packing. A Turkish water glass is taken as 200 ml.')));
  update();
}

function renderTable(page) {
  const f = app.S.c, ing = ING.find(x => x[0] === f.ing);
  page.append(card(tx('Hızlı tablo', 'Quick chart'), selectField(tx('Malzeme', 'Ingredient'), ING.map(i => ({ v: i[0], t: tx(i[2], i[3]) })), f.ing, v => { f.ing = v; save(); rerender(); }),
    h('div', { class: 'scrollx' }, h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, h('th', {}, tx('Ölçü', 'Measure')), h('th', {}, 'ml'), h('th', {}, tx('Gram', 'Grams')))),
      h('tbody', {}, ...VOL.filter(v => !['ml', 'l'].includes(v[0])).flatMap(v => [1, 0.5].map(n => h('tr', {}, h('td', {}, `${fmt.num(n, n % 1 ? 1 : 0)} ${tx(v[2], v[3]).toLowerCase()}`), h('td', {}, nice(v[1] * n)), h('td', {}, nice(v[1] * n * ing[1]) + ' g')))))))));
}

const OVEN = () => [[100, 212, '¼', tx('Çok kısık', 'Very low')], [140, 275, '1', tx('Kısık', 'Low')], [150, 300, '2', tx('Kısık', 'Low')], [160, 325, '3', tx('Orta-kısık', 'Moderately low')], [180, 350, '4', tx('Orta', 'Moderate')], [190, 375, '5', tx('Orta-yüksek', 'Moderately hot')], [200, 400, '6', tx('Yüksek', 'Hot')], [220, 425, '7', tx('Yüksek', 'Hot')], [230, 450, '8', tx('Çok yüksek', 'Very hot')], [250, 480, '9', tx('Çok yüksek', 'Very hot')]];
function renderOven(page) {
  const f = app.S.o, out = h('div');
  const update = () => { save(); out.innerHTML = ''; if (!isFinite(f.v)) return;
    const C = f.u === 'c' ? f.v : (f.v - 32) * 5 / 9, F = C * 9 / 5 + 32;
    out.append(card(null, big(f.u === 'c' ? 'Fahrenheit' : 'Celsius', f.u === 'c' ? fmt.num(F, 0) + ' °F' : fmt.num(C, 0) + ' °C'), rows([[tx('Fanlı fırında', 'Fan oven'), fmt.num(C - 20, 0) + ' °C', 'hl']]))); };
  page.append(card(null, seg([{ v: 'c', t: '°C → °F' }, { v: 'f', t: '°F → °C' }], f.u, v => { f.u = v; update(); }), numField(tx('Sıcaklık', 'Temperature'), f.v, v => { f.v = v; update(); }, { suffix: f.u === 'c' ? '°C' : '°F' })), out,
    card(tx('Fırın tablosu', 'Oven chart'), h('div', { class: 'scrollx' }, h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, h('th', {}, '°C'), h('th', {}, '°F'), h('th', {}, tx('Gaz', 'Gas')), h('th', {}, ''))), h('tbody', {}, ...OVEN().map(r => h('tr', {}, ...r.map(x => h('td', {}, x)))))))),
    h('p', { class: 'muted small' }, tx('Fanlı (turbo) fırınlarda tarifteki sıcaklığı genellikle 20 °C düşürün.', 'For fan ovens, usually lower the recipe temperature by 20 °C.')));
  update();
}

function renderScale(page) {
  const R = app.S.r, box = h('div'), out = h('div');
  const k = () => (R.to > 0 && R.from > 0) ? R.to / R.from : 1;
  const update = () => { save(); out.innerHTML = '';
    const kk = k(); out.append(card(tx(`${fmt.num(R.to)} kişilik tarif (×${fmt.num(kk, 2)})`, `Recipe for ${fmt.num(R.to)} (×${fmt.num(kk, 2)})`), rows(R.items.filter(i => i.n).map(i => [i.n, `${nice((i.a || 0) * kk)} ${i.u}`]))));
  };
  const draw = () => { box.innerHTML = '';
    R.items.forEach((it, i) => box.append(h('div', { class: 'cmph' }, h('input', { class: 'nameIn', value: it.n, placeholder: tx('Malzeme', 'Ingredient'), oninput: e => { it.n = e.target.value; update(); } }),
      numField('', it.a ?? '', v => { it.a = v; update(); }), h('input', { class: 'nameIn', value: it.u, style: { flex: '1 1 0' }, placeholder: tx('birim', 'unit'), oninput: e => { it.u = e.target.value; update(); } }),
      h('button', { class: 'ib', html: ICON.trash, onclick: () => { R.items.splice(i, 1); draw(); update(); } }))));
    box.append(btn(tx('+ Malzeme ekle', '+ Add ingredient'), () => { R.items.push({ n: '', a: 1, u: tx('su bardağı', 'cup') }); draw(); update(); }, 'ghost'));
  };
  page.append(card(null, h('div', { class: 'row2' }, numField(tx('Tarif kaç kişilik', 'Recipe serves'), R.from, v => { R.from = v; update(); }, { int: true }), numField(tx('Kaç kişilik yapacağım', 'I want to serve'), R.to, v => { R.to = v; update(); }, { int: true }))),
    card(tx('Malzemeler', 'Ingredients'), box), out);
  draw(); update();
}

startApp({
  id: 'mutfak', title: { tr: 'Mutfak Ölçü Çevirici', en: 'Kitchen Converter' }, color: '#c2410c', color2: '#9a3412', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/mutfak/gizlilik.html',
  defaults: { c: { amt: 1, unit: 'sb', ing: 'un' }, o: { u: 'c', v: 180 }, r: { from: 4, to: 6, items: [{ n: 'Un', a: 3, u: 'su bardağı' }, { n: 'Şeker', a: 1, u: 'su bardağı' }, { n: 'Yumurta', a: 3, u: 'adet' }, { n: 'Süt', a: 1, u: 'su bardağı' }, { n: 'Kabartma tozu', a: 1, u: 'paket' }] } },
  tabs: [
    { id: 'conv', icon: ICONS.cup, label: { tr: 'Çevir', en: 'Convert' }, render: renderConv },
    { id: 'table', icon: ICONS.scale, label: { tr: 'Tablo', en: 'Chart' }, render: renderTable },
    { id: 'oven', icon: ICONS.oven, label: { tr: 'Fırın', en: 'Oven' }, render: renderOven },
    { id: 'scale', icon: ICONS.cup, label: { tr: 'Porsiyon', en: 'Servings' }, render: renderScale }
  ]
});
