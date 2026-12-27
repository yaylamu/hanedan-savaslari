// Vücut Kitle İndeksi — VKİ, ideal kilo, bel/boy oranı ve kilo takibi
import { startApp, app, save, h, card, numField, seg, big, rows, btn, toast, empty, fmt, ICON, rerender, confirmBox, shareBtn } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 2a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM9 8h6a2 2 0 0 1 2 2v5h-2v7h-2v-6h-2v6H9v-7H7v-5a2 2 0 0 1 2-2z"/></svg>',
  calc: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM9 8h6a2 2 0 0 1 2 2v5h-2v7h-2v-6h-2v6H9v-7H7v-5a2 2 0 0 1 2-2z"/></svg>',
  ideal: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3a9 9 0 1 0 9 9 9 9 0 0 0-9-9zm4.2 6.2-5.3 5.3L8 11.6 6.6 13l4.3 4.3 6.7-6.7z"/></svg>',
  track: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 17l6-6 4 4 7-7 1.4 1.4L13 17.8l-4-4-4.6 4.6z"/></svg>'
};
// DSÖ yetişkin sınıflandırması
const CLASSES = [
  { max: 18.5, tr: 'Zayıf', en: 'Underweight', c: '#3b82f6' },
  { max: 25, tr: 'Normal', en: 'Normal', c: '#16a34a' },
  { max: 30, tr: 'Fazla kilolu', en: 'Overweight', c: '#f59e0b' },
  { max: 35, tr: '1. derece obez', en: 'Obesity class I', c: '#f97316' },
  { max: 40, tr: '2. derece obez', en: 'Obesity class II', c: '#ef4444' },
  { max: 999, tr: '3. derece obez', en: 'Obesity class III', c: '#b91c1c' }
];
const cls = b => CLASSES.find(c => b < c.max);
const bmi = (kg, cm) => kg / Math.pow(cm / 100, 2);

function gauge(b) {
  const pos = Math.max(0, Math.min(100, (b - 15) / 25 * 100));
  return h('div', { class: 'gauge' },
    h('div', { style: { display: 'flex', height: '12px', borderRadius: '6px', overflow: 'hidden' } },
      ...[[3.5, '#3b82f6'], [6.5, '#16a34a'], [5, '#f59e0b'], [5, '#f97316'], [5, '#ef4444']].map(([w, c]) => h('i', { style: { flex: w, background: c } }))),
    h('div', { style: { position: 'relative', height: '16px' } }, h('b', { style: { position: 'absolute', left: `calc(${pos}% - 7px)`, top: '0', width: 0, height: 0, borderLeft: '7px solid transparent', borderRight: '7px solid transparent', borderBottom: '10px solid currentColor' } })),
    h('div', { class: 'muted small', style: { position: 'relative', height: '16px' } }, ...[15, 18.5, 25, 30, 35, 40].map(v => h('span', { style: { position: 'absolute', left: ((v - 15) / 25 * 100) + '%', transform: v === 15 ? 'none' : v === 40 ? 'translateX(-100%)' : 'translateX(-50%)' } }, fmt.num(v, 1)))));
}

function renderCalc(page) {
  const f = app.S.form, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.kg > 0 && f.cm > 50)) { out.append(card(null, h('p', { class: 'muted center' }, tx('Boyunuzu ve kilonuzu girin.', 'Enter your height and weight.')))); return; }
    const b = bmi(f.kg, f.cm), c = cls(b), m = f.cm / 100;
    const lo = 18.5 * m * m, hi = 24.9 * m * m;
    const diff = f.kg > hi ? f.kg - hi : f.kg < lo ? lo - f.kg : 0;
    out.append(card(null,
      h('div', { class: 'big' }, h('span', {}, tx('Vücut kitle indeksi', 'Body mass index')), h('b', { style: { color: c.c } }, fmt.num(b, 1)), h('small', {}, tx(c.tr, c.en))),
      gauge(b),
      rows([
        [tx('Sağlıklı kilo aralığı', 'Healthy weight range'), `${fmt.num(lo, 1)} – ${fmt.num(hi, 1)} kg`],
        diff > 0 ? [f.kg > hi ? tx('Normale inmek için', 'To reach normal, lose') : tx('Normale çıkmak için', 'To reach normal, gain'), fmt.num(diff, 1) + ' kg', 'hl'] : [tx('Durum', 'Status'), tx('Sağlıklı aralıktasınız', 'You are in the healthy range'), 'hl'],
        f.waist > 0 ? [tx('Bel / boy oranı', 'Waist-to-height ratio'), fmt.num(f.waist / f.cm, 2) + (f.waist / f.cm >= 0.5 ? tx(' (yüksek)', ' (high)') : tx(' (iyi)', ' (good)'))] : null
      ]),
      h('div', { class: 'row2' }, btn(tx('Takibe ekle', 'Add to log'), () => { app.S.log.unshift({ at: Date.now(), kg: f.kg, b }); app.S.log = app.S.log.slice(0, 365); save(); toast(tx('Kaydedildi', 'Saved')); }, 'ghost'),
        shareBtn(() => tx(`VKİ: ${fmt.num(b, 1)} (${c.tr})\nBoy ${f.cm} cm, kilo ${fmt.num(f.kg, 1)} kg`, `BMI: ${fmt.num(b, 1)} (${c.en})\nHeight ${f.cm} cm, weight ${fmt.num(f.kg, 1)} kg`)))));
  };
  page.append(card(null,
    h('div', { class: 'row2' },
      numField(tx('Boy', 'Height'), f.cm, v => { f.cm = v; update(); }, { suffix: 'cm' }),
      numField(tx('Kilo', 'Weight'), fmt.num(f.kg, 1), v => { f.kg = v; update(); }, { suffix: 'kg' })),
    numField(tx('Bel çevresi (isteğe bağlı)', 'Waist (optional)'), f.waist || '', v => { f.waist = v; update(); }, { suffix: 'cm' }),
    h('p', { class: 'muted small' }, tx('VKİ 18 yaş üstü yetişkinler içindir. Kas oranı yüksek kişilerde, hamilelikte ve yaşlılarda yanıltıcı olabilir.', 'BMI applies to adults over 18. It can mislead for very muscular people, during pregnancy and in older adults.'))
  ), out);
  update();
}

function renderIdeal(page) {
  const f = app.S.form, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.cm > 120)) return;
    const inch = f.cm / 2.54 - 60, male = f.sex === 'm';
    const devine = (male ? 50 : 45.5) + 2.3 * inch, robinson = (male ? 52 : 49) + (male ? 1.9 : 1.7) * inch, miller = (male ? 56.2 : 53.1) + (male ? 1.41 : 1.36) * inch;
    const m = f.cm / 100, bmi22 = 22 * m * m;
    out.append(card(null, big(tx('İdeal kilo (ortalama)', 'Ideal weight (average)'), fmt.num((devine + robinson + miller + bmi22) / 4, 1) + ' kg'),
      rows([['Devine', fmt.num(devine, 1) + ' kg'], ['Robinson', fmt.num(robinson, 1) + ' kg'], ['Miller', fmt.num(miller, 1) + ' kg'], [tx('VKİ 22 hedefi', 'BMI 22 target'), fmt.num(bmi22, 1) + ' kg']]),
      h('p', { class: 'muted small' }, tx('Formüller yaklaşık değer verir; kemik yapısı ve kas oranı kişiden kişiye değişir.', 'Formulas give estimates; frame size and muscle mass differ per person.'))));
  };
  page.append(card(null, seg([{ v: 'f', t: tx('Kadın', 'Female') }, { v: 'm', t: tx('Erkek', 'Male') }], f.sex, v => { f.sex = v; update(); }),
    numField(tx('Boy', 'Height'), f.cm, v => { f.cm = v; update(); }, { suffix: 'cm' })), out);
  update();
}

function renderTrack(page) {
  const L = app.S.log;
  if (!L.length) return page.append(empty(ICONS.track, tx('Hesapla ekranında "Takibe ekle" ile kilonuzu kaydedin, değişimi burada izleyin.', 'Use "Add to log" on the calculator to record your weight and follow it here.')));
  const pts = L.slice(0, 30).reverse(), mn = Math.min(...pts.map(p => p.kg)) - 1, mx = Math.max(...pts.map(p => p.kg)) + 1;
  const W = 320, H = 120, x = i => pts.length < 2 ? W / 2 : i / (pts.length - 1) * (W - 20) + 10, y = v => H - 10 - (v - mn) / (mx - mn) * (H - 20);
  const path = pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.kg).toFixed(1)).join(' ');
  const ch = L.length > 1 ? L[0].kg - L[L.length - 1].kg : 0;
  page.append(card(null, big(tx('Son kilo', 'Latest weight'), fmt.num(L[0].kg, 1) + ' kg', L.length > 1 ? (ch <= 0 ? '▼ ' : '▲ ') + fmt.num(Math.abs(ch), 1) + tx(' kg (ilk kayda göre)', ' kg (since first entry)') : ''),
    h('div', { html: `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto"><path d="${path}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.kg)}" r="3.5" fill="var(--accent)"/>`).join('')}</svg>` })));
  const list = h('div', { class: 'list' });
  L.forEach((p, i) => list.append(h('div', { class: 'item' }, h('div', { class: 'ic' }, fmt.num(p.b, 0)),
    h('div', { class: 'tx' }, h('b', {}, fmt.num(p.kg, 1) + ' kg'), h('small', {}, fmt.date(p.at))),
    h('button', { class: 'ib', html: ICON.trash, onclick: async () => { if (await confirmBox(tx('Kayıt silinsin mi?', 'Delete entry?'), tx('Sil', 'Delete'))) { L.splice(i, 1); save(); rerender(); } } }))));
  page.append(list);
}

startApp({
  id: 'vki', title: { tr: 'Vücut Kitle İndeksi', en: 'BMI Calculator' }, color: '#0891b2', color2: '#0e7490', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/vki/gizlilik.html',
  disclaimer: { tr: 'Bu uygulama tıbbi tavsiye vermez; sağlık kararları için doktorunuza danışın.', en: 'This app is not medical advice; consult your doctor for health decisions.' },
  defaults: { form: { cm: 170, kg: 70, waist: 0, sex: 'f' }, log: [] },
  tabs: [
    { id: 'calc', icon: ICONS.calc, label: { tr: 'VKİ', en: 'BMI' }, render: renderCalc },
    { id: 'ideal', icon: ICONS.ideal, label: { tr: 'İdeal kilo', en: 'Ideal weight' }, render: renderIdeal },
    { id: 'track', icon: ICONS.track, label: { tr: 'Takip', en: 'Log' }, render: renderTrack }
  ]
});
