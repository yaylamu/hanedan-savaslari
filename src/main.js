// Beden Numarası Çevirici — ayakkabı (EU/US/UK/cm), giyim (kadın/erkek), çocuk, yüzük ölçüleri
import { startApp, app, save, h, card, numField, seg, rows, fmt, rerender, selectField } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M2 15c4 0 6-2 8-6l2 1c1 1 3 2 6 2a4 4 0 0 1 4 4v2H2z"/></svg>',
  shoe: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M2 15c4 0 6-2 8-6l2 1c1 1 3 2 6 2a4 4 0 0 1 4 4v2H2z"/></svg>',
  shirt: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M8 3 3 6l2 4 2-1v12h10V9l2 1 2-4-5-3a4 4 0 0 1-8 0z"/></svg>',
  kid: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a3 3 0 1 1-3 3 3 3 0 0 1 3-3zm-4 7h8l2 6h-3v7h-2v-5h-2v5H9v-7H6z"/></svg>',
  ring: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 7a7 7 0 1 0 7 7 7 7 0 0 0-7-7zm0 2a5 5 0 1 1-5 5 5 5 0 0 1 5-5zM9 2h6l-1.5 3h-3z"/></svg>'
};
// Ayakkabı: ayak uzunluğu (cm) → EU = (cm + 1.5) × 1.5 (Paris noktası, ~2/3 cm). US/UK yaygın tablolar
const SHOE_W = [[35, 22.5, 5, 2.5], [35.5, 22.8, 5.5, 3], [36, 23, 6, 3.5], [37, 23.5, 6.5, 4], [37.5, 24, 7, 4.5], [38, 24.5, 7.5, 5], [38.5, 24.8, 8, 5.5], [39, 25, 8.5, 6], [40, 25.5, 9, 6.5], [40.5, 26, 9.5, 7], [41, 26.5, 10, 7.5], [42, 27, 10.5, 8]];
const SHOE_M = [[39, 24.5, 6.5, 6], [40, 25, 7, 6.5], [40.5, 25.5, 7.5, 7], [41, 26, 8, 7.5], [42, 26.5, 8.5, 8], [42.5, 27, 9, 8.5], [43, 27.5, 9.5, 9], [44, 28, 10, 9.5], [44.5, 28.5, 10.5, 10], [45, 29, 11, 10.5], [46, 29.5, 11.5, 11], [47, 30, 12, 11.5], [48, 31, 13, 12.5]];
// Giyim: TR/EU, harf, US, UK, göğüs cm
const CL_W = [['34', 'XS', '2', '6', '80–83'], ['36', 'S', '4', '8', '84–87'], ['38', 'M', '6', '10', '88–91'], ['40', 'L', '8', '12', '92–95'], ['42', 'XL', '10', '14', '96–99'], ['44', 'XXL', '12', '16', '100–104'], ['46', '3XL', '14', '18', '105–110']];
const CL_M = [['44', 'XS', '34', '34', '86–89'], ['46', 'S', '36', '36', '90–93'], ['48', 'M', '38', '38', '94–97'], ['50', 'L', '40', '40', '98–101'], ['52', 'XL', '42', '42', '102–105'], ['54', 'XXL', '44', '44', '106–109'], ['56', '3XL', '46', '46', '110–113']];
const JEANS = [['24', '34', 'XS'], ['26', '36', 'S'], ['28', '38', 'M'], ['29', '40', 'M'], ['30', '42', 'L'], ['31', '44', 'L'], ['32', '46', 'XL'], ['34', '48', 'XL'], ['36', '50', 'XXL'], ['38', '52', '3XL']];
// Çocuk: yaş, boy cm, beden
const KIDS = [['0–3 ay', '0–3 mo', '56–62', '62'], ['3–6 ay', '3–6 mo', '62–68', '68'], ['6–9 ay', '6–9 mo', '68–74', '74'], ['9–12 ay', '9–12 mo', '74–80', '80'], ['1–1,5 yaş', '12–18 mo', '80–86', '86'], ['1,5–2 yaş', '18–24 mo', '86–92', '92'], ['2–3 yaş', '2–3 y', '92–98', '98'], ['3–4 yaş', '3–4 y', '98–104', '104'], ['4–5 yaş', '4–5 y', '104–110', '110'], ['5–6 yaş', '5–6 y', '110–116', '116'], ['6–7 yaş', '6–7 y', '116–122', '122'], ['7–8 yaş', '7–8 y', '122–128', '128'], ['9–10 yaş', '9–10 y', '134–140', '140'], ['11–12 yaş', '11–12 y', '146–152', '152'], ['13–14 yaş', '13–14 y', '158–164', '164']];
const KSHOE = [[18, 11], [19, 11.7], [20, 12.3], [21, 13], [22, 13.7], [23, 14.3], [24, 15], [25, 15.7], [26, 16.3], [27, 17], [28, 17.7], [29, 18.3], [30, 19], [31, 19.7], [32, 20.3], [33, 21], [34, 21.7]];
// Yüzük: TR numarası ≈ iç çevre (mm) − 40; çap = çevre/π. US ≈ (çap − 11.63)/0.8128
const RINGS = Array.from({ length: 21 }, (_, i) => { const tr = 8 + i, circ = tr + 40, d = circ / Math.PI, us = (d - 11.63) / 0.8128; return [tr, circ, d, us]; });

const tbl = (head, data) => h('div', { class: 'scrollx' }, h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ...head.map(x => h('th', {}, x)))), h('tbody', {}, ...data.map(r => h('tr', {}, ...r.map(x => h('td', {}, x)))))));

function renderShoe(page) {
  const f = app.S.shoe, out = h('div'), T = f.g === 'w' ? SHOE_W : SHOE_M;
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.cm > 10)) return;
    const row = T.reduce((a, b) => Math.abs(b[1] - f.cm) < Math.abs(a[1] - f.cm) ? b : a);
    out.append(card(tx('Önerilen numaranız', 'Your suggested size'), rows([['EU / TR', String(fmt.num(row[0], 1)), 'hl'], ['US', fmt.num(row[2], 1)], ['UK', fmt.num(row[3], 1)], [tx('Ayak uzunluğu', 'Foot length'), fmt.num(row[1], 1) + ' cm']]),
      h('p', { class: 'muted small' }, tx('Ayağınızı akşam ölçün; iki ayak arasında fark varsa büyük olana göre seçin. Markalar arasında yarım numara fark olabilir.', 'Measure in the evening and use the longer foot. Brands may differ by half a size.'))));
  };
  page.append(card(null, seg([{ v: 'w', t: tx('Kadın', 'Women') }, { v: 'm', t: tx('Erkek', 'Men') }], f.g, v => { f.g = v; rerender(); }),
    numField(tx('Ayak uzunluğu (topuktan en uzun parmağa)', 'Foot length (heel to longest toe)'), fmt.num(f.cm, 1), v => { f.cm = v; update(); }, { suffix: 'cm' })), out,
    card(tx('Tablo', 'Chart'), tbl(['EU/TR', 'cm', 'US', 'UK'], T.map(r => [fmt.num(r[0], 1), fmt.num(r[1], 1), fmt.num(r[2], 1), fmt.num(r[3], 1)]))));
  update();
}

function renderCloth(page) {
  const f = app.S.cl;
  page.append(card(null, seg([{ v: 'w', t: tx('Kadın', 'Women') }, { v: 'm', t: tx('Erkek', 'Men') }, { v: 'j', t: tx('Pantolon / jean', 'Jeans') }], f.g, v => { f.g = v; save(); rerender(); })));
  if (f.g === 'j') page.append(card(tx('Pantolon bel ölçüsü', 'Jeans waist'), tbl([tx('Bel (inç)', 'Waist (in)'), 'TR/EU', tx('Harf', 'Letter')], JEANS)), h('p', { class: 'muted small' }, tx('Bel ölçüsü (inç) × 2,54 = cm. Örneğin 30 inç ≈ 76 cm.', 'Waist (in) × 2.54 = cm. E.g. 30 in ≈ 76 cm.')));
  else page.append(card(f.g === 'w' ? tx('Kadın giyim', 'Women\'s clothing') : tx('Erkek giyim', 'Men\'s clothing'), tbl(['TR/EU', tx('Harf', 'Letter'), 'US', 'UK', tx('Göğüs (cm)', 'Chest (cm)')], f.g === 'w' ? CL_W : CL_M)),
    h('p', { class: 'muted small' }, tx('Ölçüler yaklaşıktır; markaların kendi beden tablosunu da kontrol edin.', 'Sizes are approximate; check each brand\'s own chart.')));
}

function renderKid(page) {
  page.append(card(tx('Çocuk giyim', 'Kids\' clothing'), tbl([tx('Yaş', 'Age'), tx('Boy (cm)', 'Height (cm)'), tx('Beden', 'Size')], KIDS.map(k => [tx(k[0], k[1]), k[2], k[3]]))),
    card(tx('Çocuk ayakkabı', 'Kids\' shoes'), tbl(['EU/TR', tx('Ayak (cm)', 'Foot (cm)')], KSHOE.map(k => [k[0], fmt.num(k[1], 1)]))),
    h('p', { class: 'muted small' }, tx('Çocuk ayakkabısında ayağın 1–1,5 cm önünde boşluk bırakın.', 'Leave 1–1.5 cm of room in front of the toes for kids\' shoes.')));
}

function renderRing(page) {
  const f = app.S.ring, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    const circ = f.mode === 'c' ? f.v : f.v * Math.PI; if (!(circ > 30)) return;
    const tr = Math.round(circ - 40), d = circ / Math.PI, us = (d - 11.63) / 0.8128;
    out.append(card(tx('Yüzük numaranız', 'Your ring size'), rows([['TR', String(tr), 'hl'], ['US', fmt.num(Math.round(us * 2) / 2, 1)], [tx('İç çevre', 'Inner circumference'), fmt.num(circ, 1) + ' mm'], [tx('İç çap', 'Inner diameter'), fmt.num(d, 1) + ' mm']])));
  };
  page.append(card(null, seg([{ v: 'c', t: tx('Parmak çevresi', 'Finger circumference') }, { v: 'd', t: tx('Yüzük iç çapı', 'Ring inner diameter') }], f.mode, v => { f.mode = v; rerender(); }),
    numField(f.mode === 'c' ? tx('Çevre', 'Circumference') : tx('Çap', 'Diameter'), fmt.num(f.v, 1), v => { f.v = v; update(); }, { suffix: 'mm' }),
    h('p', { class: 'muted small' }, tx('Parmağınıza ince bir kâğıt şerit sarın, birleşim yerini işaretleyip cetvelle ölçün.', 'Wrap a thin paper strip around your finger, mark the overlap and measure it with a ruler.'))), out,
    card(tx('Tablo', 'Chart'), tbl(['TR', tx('Çevre (mm)', 'Circ. (mm)'), tx('Çap (mm)', 'Dia. (mm)'), 'US'], RINGS.map(r => [r[0], fmt.num(r[1], 0), fmt.num(r[2], 1), fmt.num(Math.round(r[3] * 2) / 2, 1)]))));
  update();
}

startApp({
  id: 'beden', title: { tr: 'Beden Numarası Çevirici', en: 'Size Converter' }, color: '#9333ea', color2: '#7e22ce', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/beden/gizlilik.html',
  disclaimer: { tr: 'Beden tabloları yaklaşıktır; markadan markaya değişebilir.', en: 'Size charts are approximate and vary by brand.' },
  defaults: { shoe: { g: 'w', cm: 24 }, cl: { g: 'w' }, ring: { mode: 'c', v: 55 } },
  tabs: [
    { id: 'shoe', icon: ICONS.shoe, label: { tr: 'Ayakkabı', en: 'Shoes' }, render: renderShoe },
    { id: 'cl', icon: ICONS.shirt, label: { tr: 'Giyim', en: 'Clothing' }, render: renderCloth },
    { id: 'kid', icon: ICONS.kid, label: { tr: 'Çocuk', en: 'Kids' }, render: renderKid },
    { id: 'ring', icon: ICONS.ring, label: { tr: 'Yüzük', en: 'Ring' }, render: renderRing }
  ]
});
