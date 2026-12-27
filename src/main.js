// Gebelik Haftası — tahmini doğum tarihi, haftalık gelişim, ultrason/takvim, önemli tarihler
import { startApp, app, save, h, card, seg, big, rows, fmt, rerender, shareBtn, textField, numField } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.7 3 5 6.5 5 8.6 5 10 6.1 12 8c2-1.9 3.4-3 5.5-3C21 5 22.8 8.7 21.5 11.8 19.5 16.4 12 21 12 21z"/></svg>',
  week: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.7 3 5 6.5 5 8.6 5 10 6.1 12 8c2-1.9 3.4-3 5.5-3C21 5 22.8 8.7 21.5 11.8 19.5 16.4 12 21 12 21z"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 2h2v2h6V2h2v2h3v18H4V4h3zm-1 8v10h12V10z"/></svg>',
  grow: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3a5 5 0 0 1 5 5c0 2-1 3-2 4l1 9H8l1-9c-1-1-2-2-2-4a5 5 0 0 1 5-5z"/></svg>'
};
const DAY = 864e5;
// Haftaya göre bebek boyu (cm) ve kilo (g) — ortalama değerler, karşılaştırma meyve
const SIZE = { 4: [0.1, 0, 'haşhaş tohumu', 'poppy seed'], 6: [0.6, 0, 'mercimek', 'lentil'], 8: [1.6, 1, 'ahududu', 'raspberry'], 10: [3.1, 4, 'çilek', 'strawberry'], 12: [5.4, 14, 'erik', 'plum'], 14: [8.7, 43, 'limon', 'lemon'], 16: [11.6, 100, 'avokado', 'avocado'], 18: [14.2, 190, 'biber', 'bell pepper'], 20: [25.6, 300, 'muz', 'banana'], 22: [27.8, 430, 'mısır koçanı', 'corn cob'], 24: [30, 600, 'kavun', 'cantaloupe'], 26: [35.6, 760, 'marul', 'lettuce'], 28: [37.6, 1000, 'patlıcan', 'eggplant'], 30: [39.9, 1300, 'lahana', 'cabbage'], 32: [42.4, 1700, 'ananas', 'pineapple'], 34: [45, 2100, 'balkabağı', 'squash'], 36: [47.4, 2600, 'küçük karpuz', 'small watermelon'], 38: [49.8, 3100, 'pırasa demeti', 'bunch of leeks'], 40: [51.2, 3400, 'karpuz', 'watermelon'] };
const NOTE = [
  [4, 'Embriyo rahme yerleşir; gebelik testi pozitifleşebilir.', 'The embryo implants; a pregnancy test may turn positive.'],
  [6, 'Kalp atışı ultrasonda görülmeye başlar.', 'A heartbeat can start to show on ultrasound.'],
  [8, 'Kollar, bacaklar ve parmaklar belirginleşir.', 'Arms, legs and fingers take shape.'],
  [11, 'İkili tarama (11–14. hafta) dönemi.', 'First-trimester screening window (weeks 11–14).'],
  [14, 'İkinci trimester başlar; bulantılar çoğunlukla azalır.', 'Second trimester begins; nausea often eases.'],
  [18, 'Hareketler hissedilmeye başlayabilir.', 'You may start to feel movements.'],
  [20, 'Detaylı ultrason (18–22. hafta) dönemi.', 'Anomaly scan window (weeks 18–22).'],
  [24, 'Şeker yükleme testi (24–28. hafta) dönemi.', 'Glucose test window (weeks 24–28).'],
  [28, 'Üçüncü trimester başlar.', 'Third trimester begins.'],
  [32, 'Bebek baş aşağı pozisyona dönmeye başlayabilir.', 'Baby may start turning head-down.'],
  [37, 'Bebek miadında kabul edilir.', 'Baby is considered early term.'],
  [40, 'Tahmini doğum haftası.', 'Estimated due week.']
];
function lmpFrom(f) {
  if (f.mode === 'lmp') return new Date(f.lmp).getTime() + ((f.cycle || 28) - 28) * DAY;
  if (f.mode === 'due') return new Date(f.due).getTime() - 280 * DAY;
  if (f.mode === 'ivf') return new Date(f.ivf).getTime() - (14 + (f.embryo || 5)) * DAY;
  return NaN;
}
const toISO = t => new Date(t).toISOString().slice(0, 10);
const dateIn = (label, v, on) => textField(label, v, on, { type: 'date' });

function renderWeek(page) {
  const f = app.S.f, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    const L = lmpFrom(f); if (!isFinite(L)) return;
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const days = Math.floor((now - L) / DAY), w = Math.floor(days / 7), d = days % 7, due = L + 280 * DAY, left = Math.ceil((due - now) / DAY);
    if (days < 0 || days > 300) { out.append(card(null, h('p', { class: 'muted center' }, tx('Girilen tarih geçerli bir gebelik aralığında değil.', 'The date is outside a valid pregnancy range.')))); return; }
    const tri = w < 14 ? 1 : w < 28 ? 2 : 3;
    const k = Object.keys(SIZE).map(Number).filter(x => x <= Math.max(4, w)).pop(), s = SIZE[k];
    const pct = Math.min(100, days / 280 * 100);
    out.append(card(null, big(tx('Gebelik haftası', 'Pregnancy week'), tx(`${w} hafta ${d} gün`, `${w} weeks ${d} days`), tx(`${tri}. trimester`, `Trimester ${tri}`)),
      h('div', { style: { height: '12px', borderRadius: '6px', background: 'var(--line,#e5e7eb)', overflow: 'hidden', margin: '8px 0' } }, h('i', { style: { display: 'block', height: '100%', width: pct + '%', background: 'var(--accent)' } })),
      rows([[tx('Tahmini doğum tarihi', 'Estimated due date'), fmt.date(due), 'hl'], [tx('Kalan', 'Remaining'), left > 0 ? tx(`${left} gün`, `${left} days`) : tx('Doğum zamanı geldi', 'Due date reached')],
        [tx('Bebeğin büyüklüğü', 'Baby size'), tx(`~${s[2]} kadar`, `about a ${s[3]}`)], s[1] ? [tx('Ortalama boy / kilo', 'Avg. length / weight'), `${fmt.num(s[0], 1)} cm · ${fmt.num(s[1])} g`] : null]),
      shareBtn(() => tx(`${w} hafta ${d} günlük hamileyim.\nTahmini doğum: ${fmt.date(due)}`, `I'm ${w} weeks ${d} days pregnant.\nDue date: ${fmt.date(due)}`))));
    const nx = NOTE.filter(n => n[0] >= w - 1).slice(0, 3);
    out.append(card(tx('Bu dönemde', 'Around now'), ...nx.map(n => h('p', {}, h('b', {}, tx(`${n[0]}. hafta: `, `Week ${n[0]}: `)), tx(n[1], n[2])))));
  };
  page.append(card(null,
    seg([{ v: 'lmp', t: tx('Son adet', 'Last period') }, { v: 'due', t: tx('Doğum tarihi', 'Due date') }, { v: 'ivf', t: tx('Tüp bebek', 'IVF') }], f.mode, v => { f.mode = v; rerender(); }),
    f.mode === 'lmp' ? [dateIn(tx('Son adetin ilk günü', 'First day of last period'), f.lmp, v => { f.lmp = v; update(); }), numField(tx('Ortalama döngü', 'Average cycle'), f.cycle, v => { f.cycle = v || 28; update(); }, { suffix: tx('gün', 'days'), int: true })]
      : f.mode === 'due' ? dateIn(tx('Doktorun verdiği doğum tarihi', 'Due date from your doctor'), f.due, v => { f.due = v; update(); })
        : [dateIn(tx('Embriyo transfer tarihi', 'Embryo transfer date'), f.ivf, v => { f.ivf = v; update(); }), seg([{ v: 3, t: tx('3. gün embriyo', 'Day-3 embryo') }, { v: 5, t: tx('5. gün embriyo', 'Day-5 embryo') }], f.embryo, v => { f.embryo = v; update(); })]
  ), out);
  update();
}

function renderCal(page) {
  const f = app.S.f, L = lmpFrom(f);
  if (!isFinite(L)) return;
  const at = w => L + w * 7 * DAY;
  const list = [
    [tx('İlk ultrason / kalp atışı', 'First scan / heartbeat'), 6, 8], [tx('İkili tarama', 'First-trimester screening'), 11, 14], [tx('Üçlü / dörtlü tarama', 'Triple / quad screen'), 15, 20],
    [tx('Detaylı ultrason', 'Anomaly scan'), 18, 22], [tx('Şeker yükleme testi', 'Glucose test'), 24, 28], [tx('Üçüncü trimester', 'Third trimester'), 28, 28],
    [tx('Miad (erken)', 'Early term'), 37, 37], [tx('Tahmini doğum', 'Due date'), 40, 40], [tx('Doğum için son sınır (42. hafta)', 'Post-term limit (42 weeks)'), 42, 42]
  ];
  page.append(card(tx('Önemli tarihler', 'Key dates'), rows(list.map(([n, a, b]) => [n, a === b ? fmt.date(at(a)) : `${fmt.date(at(a), { day: 'numeric', month: 'short' })} – ${fmt.date(at(b), { day: 'numeric', month: 'short', year: 'numeric' })}`]))),
    h('p', { class: 'muted small' }, tx('Test ve kontrol zamanlarını doktorunuz belirler; liste genel bilgi içindir.', 'Your doctor decides test timings; this list is general information.')));
}

function renderGrowth(page) {
  page.append(card(tx('Haftalara göre gelişim', 'Growth by week'), h('div', { class: 'scrollx' }, h('table', { class: 'tbl' },
    h('thead', {}, h('tr', {}, h('th', {}, tx('Hafta', 'Week')), h('th', {}, tx('Boy', 'Length')), h('th', {}, tx('Kilo', 'Weight')), h('th', {}, tx('Büyüklük', 'Size')))),
    h('tbody', {}, ...Object.entries(SIZE).map(([w, s]) => h('tr', {}, h('td', {}, w), h('td', {}, fmt.num(s[0], 1) + ' cm'), h('td', {}, s[1] ? fmt.num(s[1]) + ' g' : '—'), h('td', {}, tx(s[2], s[3])))))))),
    h('p', { class: 'muted small' }, tx('Değerler ortalamadır; her bebeğin gelişimi farklıdır.', 'Values are averages; every baby grows differently.')));
}

const today = new Date(); const def = toISO(today.getTime() - 70 * DAY);
startApp({
  id: 'gebelik', title: { tr: 'Gebelik Haftası', en: 'Pregnancy Week' }, color: '#db2777', color2: '#be185d', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/gebelik/gizlilik.html',
  disclaimer: { tr: 'Bu uygulama tıbbi tavsiye vermez; gebelik takibinizi doktorunuzla yapın.', en: 'This app is not medical advice; follow your pregnancy with your doctor.' },
  defaults: { f: { mode: 'lmp', lmp: def, cycle: 28, due: toISO(today.getTime() + 210 * DAY), ivf: toISO(today.getTime() - 56 * DAY), embryo: 5 } },
  tabs: [
    { id: 'week', icon: ICONS.week, label: { tr: 'Haftam', en: 'My week' }, render: renderWeek },
    { id: 'cal', icon: ICONS.cal, label: { tr: 'Takvim', en: 'Calendar' }, render: renderCal },
    { id: 'grow', icon: ICONS.grow, label: { tr: 'Gelişim', en: 'Growth' }, render: renderGrowth }
  ]
});
