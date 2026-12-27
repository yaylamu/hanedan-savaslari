// Birim Çevirici — 10 kategori + mutfak ölçüleri
import { startApp, app, save, h, card, numField, seg, big, rows, btn, shareBtn, fmt, rerender, selectField } from './ui.js';
import { tx, getLang } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M7 3 3 7l4 4V8h11V6H7zm10 10v3H6v2h11v3l4-4z"/></svg>',
  conv: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 3 3 7l4 4V8h11V6H7zm10 10v3H6v2h11v3l4-4z"/></svg>',
  cook: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M5 3h2v8a2 2 0 0 0 2 2v8h2v-8a2 2 0 0 0 2-2V3h-2v6h-1V3H9v6H8V3zm12 0c-2 0-3 3-3 6v5h2v7h2V3z"/></svg>',
  swap: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 4 3 8l4 4V9h10V7H7zm10 8v3H7v2h10v3l4-4z"/></svg>'
};
// Her birim: [kod, tr, en, temel birime çarpan]
const CATS = {
  len: { tr: 'Uzunluk', en: 'Length', u: [['mm', 'Milimetre', 'Millimetre', 0.001], ['cm', 'Santimetre', 'Centimetre', 0.01], ['m', 'Metre', 'Metre', 1], ['km', 'Kilometre', 'Kilometre', 1000], ['in', 'İnç', 'Inch', 0.0254], ['ft', 'Feet (ayak)', 'Foot', 0.3048], ['yd', 'Yarda', 'Yard', 0.9144], ['mi', 'Mil', 'Mile', 1609.344], ['nmi', 'Deniz mili', 'Nautical mile', 1852]] },
  mass: { tr: 'Ağırlık', en: 'Weight', u: [['mg', 'Miligram', 'Milligram', 1e-6], ['g', 'Gram', 'Gram', 0.001], ['kg', 'Kilogram', 'Kilogram', 1], ['t', 'Ton', 'Tonne', 1000], ['oz', 'Ons', 'Ounce', 0.028349523125], ['lb', 'Libre (pound)', 'Pound', 0.45359237], ['st', 'Stone', 'Stone', 6.35029318], ['ct', 'Karat', 'Carat', 0.0002]] },
  temp: { tr: 'Sıcaklık', en: 'Temperature', u: [['C', 'Santigrat (°C)', 'Celsius (°C)'], ['F', 'Fahrenhayt (°F)', 'Fahrenheit (°F)'], ['K', 'Kelvin (K)', 'Kelvin (K)']] },
  area: { tr: 'Alan', en: 'Area', u: [['cm2', 'Santimetrekare', 'Square centimetre', 1e-4], ['m2', 'Metrekare', 'Square metre', 1], ['donum', 'Dönüm', 'Dunam (1,000 m²)', 1000], ['ha', 'Hektar', 'Hectare', 10000], ['km2', 'Kilometrekare', 'Square kilometre', 1e6], ['ft2', 'Fitkare', 'Square foot', 0.09290304], ['ac', 'Akre', 'Acre', 4046.8564224], ['mi2', 'Milkare', 'Square mile', 2589988.110336]] },
  vol: { tr: 'Hacim', en: 'Volume', u: [['ml', 'Mililitre', 'Millilitre', 0.001], ['l', 'Litre', 'Litre', 1], ['m3', 'Metreküp', 'Cubic metre', 1000], ['tsp', 'Çay kaşığı (ABD)', 'Teaspoon (US)', 0.00492892159375], ['tbsp', 'Yemek kaşığı (ABD)', 'Tablespoon (US)', 0.01478676478125], ['cup', 'Cup (ABD)', 'Cup (US)', 0.2365882365], ['floz', 'Sıvı ons (ABD)', 'Fluid ounce (US)', 0.0295735295625], ['gal', 'Galon (ABD)', 'Gallon (US)', 3.785411784], ['galuk', 'Galon (İngiliz)', 'Gallon (UK)', 4.54609]] },
  speed: { tr: 'Hız', en: 'Speed', u: [['kmh', 'km/saat', 'km/h', 1 / 3.6], ['ms', 'm/saniye', 'm/s', 1], ['mph', 'mil/saat', 'mph', 0.44704], ['kn', 'Knot', 'Knot', 1852 / 3600]] },
  data: { tr: 'Veri', en: 'Data', u: [['B', 'Bayt', 'Byte', 1], ['KB', 'Kilobayt', 'Kilobyte', 1e3], ['MB', 'Megabayt', 'Megabyte', 1e6], ['GB', 'Gigabayt', 'Gigabyte', 1e9], ['TB', 'Terabayt', 'Terabyte', 1e12], ['KiB', 'Kibibayt', 'Kibibyte', 1024], ['MiB', 'Mebibayt', 'Mebibyte', 1048576], ['GiB', 'Gibibayt', 'Gibibyte', 1073741824], ['bit', 'Bit', 'Bit', 0.125]] },
  time: { tr: 'Zaman', en: 'Time', u: [['s', 'Saniye', 'Second', 1], ['min', 'Dakika', 'Minute', 60], ['h', 'Saat', 'Hour', 3600], ['d', 'Gün', 'Day', 86400], ['wk', 'Hafta', 'Week', 604800], ['mo', 'Ay (ortalama)', 'Month (average)', 2629746], ['yr', 'Yıl (365 gün)', 'Year (365 days)', 31536000]] },
  press: { tr: 'Basınç', en: 'Pressure', u: [['pa', 'Paskal', 'Pascal', 1], ['kpa', 'Kilopaskal', 'Kilopascal', 1000], ['bar', 'Bar', 'Bar', 1e5], ['psi', 'PSI', 'PSI', 6894.757293168], ['atm', 'Atmosfer', 'Atmosphere', 101325], ['mmhg', 'mmHg', 'mmHg', 133.322387415]] },
  energy: { tr: 'Enerji ve güç', en: 'Energy & power', u: [['j', 'Joule', 'Joule', 1], ['kj', 'Kilojoule', 'Kilojoule', 1000], ['cal', 'Kalori', 'Calorie', 4.184], ['kcal', 'Kilokalori', 'Kilocalorie', 4184], ['wh', 'Watt-saat', 'Watt-hour', 3600], ['kwh', 'Kilowatt-saat', 'Kilowatt-hour', 3.6e6]] }
};
const lang = () => getLang();
const uName = u => (lang() === 'en' ? u[2] : u[1]);
const toC = { C: v => v, F: v => (v - 32) * 5 / 9, K: v => v - 273.15 }, fromC = { C: v => v, F: v => v * 9 / 5 + 32, K: v => v + 273.15 };
export function convert(cat, from, to, v) {
  if (cat === 'temp') return fromC[to](toC[from](v));
  const U = CATS[cat].u, a = U.find(x => x[0] === from), b = U.find(x => x[0] === to);
  return v * a[3] / b[3];
}
const nf = v => { if (!isFinite(v)) return '—'; const a = Math.abs(v); if (a !== 0 && (a < 1e-6 || a >= 1e15)) return v.toExponential(4).replace('.', lang() === 'tr' ? ',' : '.'); return fmt.num(v, a < 1 ? 8 : a < 1000 ? 6 : 3); };

function renderConv(page) {
  const f = app.S.c, out = h('div');
  const C = CATS[f.cat];
  if (!C.u.find(u => u[0] === f.from)) f.from = C.u[0][0];
  if (!C.u.find(u => u[0] === f.to)) f.to = C.u[1][0];
  const upd = () => {
    save(); out.innerHTML = '';
    if (!isFinite(f.v)) return;
    const r = convert(f.cat, f.from, f.to, f.v);
    const fu = C.u.find(u => u[0] === f.from), tu = C.u.find(u => u[0] === f.to);
    out.append(card(null, big(`${nf(f.v)} ${uName(fu)} =`, nf(r), uName(tu)),
      shareBtn(() => `${nf(f.v)} ${uName(fu)} = ${nf(r)} ${uName(tu)}`)),
      card(tx('Tüm birimler', 'All units'), rows(C.u.filter(u => u[0] !== f.from).map(u => [uName(u), nf(convert(f.cat, f.from, u[0], f.v)), u[0] === f.to ? 'hl' : '']))));
  };
  const opts = C.u.map(u => ({ v: u[0], t: uName(u) }));
  page.append(
    card(null,
      h('div', { class: 'chips scrollx' }, ...Object.entries(CATS).map(([k, c]) => h('button', { class: 'chip' + (k === f.cat ? ' on' : ''), onclick: () => { f.cat = k; f.from = CATS[k].u[0][0]; f.to = CATS[k].u[1][0]; rerender(); } }, c[lang()]))),
      numField(tx('Değer', 'Value'), fmt.num(f.v, 8), v => { f.v = v; upd(); }),
      h('div', { class: 'row2' }, selectField(tx('Kaynak', 'From'), opts, f.from, v => { f.from = v; upd(); }), selectField(tx('Hedef', 'To'), opts, f.to, v => { f.to = v; upd(); })),
      btn(tx('⇅ Birimleri değiştir', '⇅ Swap units'), () => { [f.from, f.to] = [f.to, f.from]; rerender(); }, 'ghost')),
    out);
  upd();
}

// Türk mutfağı ölçüleri (ml)
const KITCHEN = [['sb', 'Su bardağı', 'Water glass (TR)', 200], ['cb', 'Çay bardağı', 'Tea glass (TR)', 100], ['kf', 'Kahve fincanı', 'Coffee cup (TR)', 75], ['yk', 'Yemek kaşığı', 'Tablespoon', 15], ['tk', 'Tatlı kaşığı', 'Dessert spoon', 10], ['ck', 'Çay kaşığı', 'Teaspoon', 5], ['cup', 'Cup (ABD)', 'Cup (US)', 236.59], ['ml', 'Mililitre', 'Millilitre', 1]];
// Yaklaşık yoğunluk (g/ml)
const INGR = [['su', 'Su / süt', 'Water / milk', 1], ['un', 'Un', 'Flour', 0.55], ['seker', 'Toz şeker', 'Sugar', 0.85], ['pudra', 'Pudra şekeri', 'Icing sugar', 0.5], ['pirinc', 'Pirinç', 'Rice', 0.85], ['yag', 'Sıvı yağ', 'Oil', 0.92], ['tereyag', 'Tereyağı (eritilmiş)', 'Butter (melted)', 0.91], ['kakao', 'Kakao', 'Cocoa powder', 0.45], ['bal', 'Bal', 'Honey', 1.42], ['tuz', 'Tuz', 'Salt', 1.2]];
function renderKitchen(page) {
  const f = app.S.k, out = h('div');
  const upd = () => {
    save(); out.innerHTML = '';
    if (!(f.v > 0)) return;
    const u = KITCHEN.find(x => x[0] === f.u), ml = f.v * u[3], ing = INGR.find(x => x[0] === f.ing);
    const g = ml * ing[3];
    out.append(card(null, big(`${nf(f.v)} ${uName(u)} ${uName(ing).toLowerCase()}`, f.ing === 'su' ? `${nf(ml)} ml` : `≈ ${fmt.num(g, 0)} g`, f.ing === 'su' ? `≈ ${fmt.num(g, 0)} g` : `${nf(ml)} ml`),
      rows(KITCHEN.filter(x => x[0] !== f.u).map(x => [uName(x), nf(ml / x[3])])),
      h('p', { class: 'muted small' }, tx('Gram değerleri yaklaşıktır; malzemenin nasıl doldurulduğuna göre değişir. Su bardağı 200 ml, çay bardağı 100 ml kabul edilmiştir.', 'Gram values are approximate and depend on how the ingredient is packed. A Turkish water glass is taken as 200 ml and a tea glass as 100 ml.'))));
  };
  page.append(card(null,
    numField(tx('Miktar', 'Amount'), fmt.num(f.v), v => { f.v = v; upd(); }),
    h('div', { class: 'row2' }, selectField(tx('Ölçü', 'Measure'), KITCHEN.map(x => ({ v: x[0], t: uName(x) })), f.u, v => { f.u = v; upd(); }),
      selectField(tx('Malzeme', 'Ingredient'), INGR.map(x => ({ v: x[0], t: uName(x) })), f.ing, v => { f.ing = v; upd(); }))), out);
  upd();
}

startApp({
  id: 'birim', title: { tr: 'Birim Çevirici', en: 'Unit Converter' }, color: '#0891b2', color2: '#0d9488', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/birim/gizlilik.html',
  defaults: { c: { cat: 'len', from: 'in', to: 'cm', v: 1 }, k: { v: 1, u: 'sb', ing: 'un' } },
  tabs: [
    { id: 'c', icon: ICONS.conv, label: { tr: 'Çevir', en: 'Convert' }, render: renderConv },
    { id: 'k', icon: ICONS.cook, label: { tr: 'Mutfak', en: 'Kitchen' }, render: renderKitchen }
  ]
});
