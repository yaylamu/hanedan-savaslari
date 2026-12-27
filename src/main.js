// Kalori Hesaplama — bazal metabolizma, günlük kalori ihtiyacı, hedef ve makrolar, su ihtiyacı, egzersiz
import { startApp, app, save, h, card, numField, seg, big, rows, selectField, fmt, rerender, shareBtn } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M13.5 1s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73S7.3 7.86 7.3 5.8l.03-.36C5.31 7.84 4 11.13 4 14.5A8 8 0 0 0 20 14.5c0-5.4-2.59-10.21-6.5-13.5z"/></svg>',
  flame: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M13.5 1s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73S7.3 7.86 7.3 5.8l.03-.36C5.31 7.84 4 11.13 4 14.5A8 8 0 0 0 20 14.5c0-5.4-2.59-10.21-6.5-13.5z"/></svg>',
  drop: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2s7 7.6 7 12.5A7 7 0 0 1 5 14.5C5 9.6 12 2 12 2z"/></svg>',
  run: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M13.5 5.5a2 2 0 1 0-2-2 2 2 0 0 0 2 2zM9.8 8.9 7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3A7.3 7.3 0 0 0 19 13v-2a5.1 5.1 0 0 1-4.4-2.4l-1-1.6a2 2 0 0 0-1.7-1 1.7 1.7 0 0 0-.7.1L6 8.3V13h2V9.6z"/></svg>'
};
const ACT = [
  { v: 1.2, tr: 'Hareketsiz (masa başı)', en: 'Sedentary (desk job)' },
  { v: 1.375, tr: 'Az hareketli (haftada 1–3 gün spor)', en: 'Lightly active (1–3 days/week)' },
  { v: 1.55, tr: 'Orta hareketli (haftada 3–5 gün)', en: 'Moderately active (3–5 days/week)' },
  { v: 1.725, tr: 'Çok hareketli (haftada 6–7 gün)', en: 'Very active (6–7 days/week)' },
  { v: 1.9, tr: 'Aşırı hareketli (ağır iş / günde 2 antrenman)', en: 'Extra active (physical job / twice a day)' }
];
// Mifflin-St Jeor
const bmr = f => 10 * f.kg + 6.25 * f.cm - 5 * f.age + (f.sex === 'm' ? 5 : -161);

function renderCalc(page) {
  const f = app.S.form, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.kg > 0 && f.cm > 0 && f.age >= 15)) { out.append(card(null, h('p', { class: 'muted center' }, tx('Yaş (15+), boy ve kilonuzu girin.', 'Enter age (15+), height and weight.')))); return; }
    const B = bmr(f), tdee = B * f.act;
    const adj = { lose: -500, slow: -250, keep: 0, gain: 300 }[f.goal];
    let target = tdee + adj; const floor = f.sex === 'm' ? 1500 : 1200;
    const capped = target < floor; if (capped) target = floor;
    const P = f.kg * (f.goal === 'gain' ? 1.8 : 1.6), Fg = target * 0.28 / 9, C = Math.max(0, (target - P * 4 - Fg * 9) / 4);
    out.append(card(null,
      big(tx('Günlük hedef', 'Daily target'), fmt.num(target, 0) + ' kcal', { lose: tx('Haftada ~0,5 kg vermek için', 'To lose ~0.5 kg a week'), slow: tx('Haftada ~0,25 kg vermek için', 'To lose ~0.25 kg a week'), keep: tx('Kilonuzu korumak için', 'To maintain your weight'), gain: tx('Yavaş kilo almak için', 'For a lean gain') }[f.goal]),
      rows([[tx('Bazal metabolizma (BMR)', 'Basal metabolic rate'), fmt.num(B, 0) + ' kcal'], [tx('Günlük harcama (TDEE)', 'Daily expenditure (TDEE)'), fmt.num(tdee, 0) + ' kcal', 'hl']]),
      capped ? h('p', { class: 'muted small' }, tx(`Hedef, güvenli alt sınır olan ${floor} kcal'ye yükseltildi.`, `Target raised to the safe minimum of ${floor} kcal.`)) : null),
      card(tx('Makro dağılımı', 'Macros'),
        h('div', { class: 'pie', style: { background: `conic-gradient(#ef4444 0 ${P * 4 / target * 360}deg, #f59e0b 0 ${(P * 4 + Fg * 9) / target * 360}deg, #22c55e 0)` } }),
        h('div', { class: 'legend' }, h('span', {}, h('i', { style: { background: '#ef4444' } }), tx('Protein', 'Protein')), h('span', {}, h('i', { style: { background: '#f59e0b' } }), tx('Yağ', 'Fat')), h('span', {}, h('i', { style: { background: '#22c55e' } }), tx('Karbonhidrat', 'Carbs'))),
        rows([[tx('Protein', 'Protein'), fmt.num(P, 0) + ' g'], [tx('Yağ', 'Fat'), fmt.num(Fg, 0) + ' g'], [tx('Karbonhidrat', 'Carbs'), fmt.num(C, 0) + ' g']]),
        shareBtn(() => tx(`Günlük kalori hedefim: ${fmt.num(target, 0)} kcal\nProtein ${fmt.num(P, 0)} g · Yağ ${fmt.num(Fg, 0)} g · Karbonhidrat ${fmt.num(C, 0)} g`, `My daily calorie target: ${fmt.num(target, 0)} kcal\nProtein ${fmt.num(P, 0)} g · Fat ${fmt.num(Fg, 0)} g · Carbs ${fmt.num(C, 0)} g`))));
  };
  page.append(card(null,
    seg([{ v: 'f', t: tx('Kadın', 'Female') }, { v: 'm', t: tx('Erkek', 'Male') }], f.sex, v => { f.sex = v; update(); }),
    h('div', { class: 'row3' },
      numField(tx('Yaş', 'Age'), f.age, v => { f.age = v; update(); }, { int: true }),
      numField(tx('Boy', 'Height'), f.cm, v => { f.cm = v; update(); }, { suffix: 'cm' }),
      numField(tx('Kilo', 'Weight'), fmt.num(f.kg, 1), v => { f.kg = v; update(); }, { suffix: 'kg' })),
    selectField(tx('Hareket düzeyi', 'Activity level'), ACT.map(a => ({ v: a.v, t: tx(a.tr, a.en) })), f.act, v => { f.act = +v; update(); }),
    h('span', { class: 'fl' }, tx('Hedef', 'Goal')),
    seg([{ v: 'lose', t: tx('Ver', 'Lose') }, { v: 'slow', t: tx('Yavaş ver', 'Slow') }, { v: 'keep', t: tx('Koru', 'Keep') }, { v: 'gain', t: tx('Al', 'Gain') }], f.goal, v => { f.goal = v; update(); })
  ), out);
  update();
}

function renderWater(page) {
  const f = app.S.form, w = app.S.water, out = h('div');
  const today = new Date().toDateString();
  if (w.day !== today) { w.day = today; w.ml = 0; save(); }
  const need = Math.round(f.kg * 33 / 50) * 50 + (f.act >= 1.55 ? 500 : 0);
  const pct = Math.min(100, w.ml / need * 100);
  page.append(card(null,
    big(tx('Bugün içilen', 'Drunk today'), fmt.num(w.ml / 1000, 2) + ' L', tx(`Günlük ihtiyaç ~${fmt.num(need / 1000, 1)} L`, `Daily need ~${fmt.num(need / 1000, 1)} L`)),
    h('div', { style: { height: '14px', borderRadius: '7px', background: 'var(--line, #e5e7eb)', overflow: 'hidden' } }, h('i', { style: { display: 'block', height: '100%', width: pct + '%', background: 'var(--accent)' } })),
    h('div', { class: 'chips' }, ...[200, 330, 500].map(ml => h('button', { class: 'chip', onclick: () => { w.ml += ml; save(); rerender(); } }, '+' + ml + ' ml')),
      h('button', { class: 'chip', onclick: () => { w.ml = Math.max(0, w.ml - 200); save(); rerender(); } }, '−200 ml')),
    h('p', { class: 'muted small' }, tx('İhtiyaç kilo başına ~33 ml olarak hesaplanır; sıcak havada ve sporda artar.', 'Need is estimated at ~33 ml per kg; it rises in hot weather and with exercise.'))), out);
}

const EX = [
  { met: 3.5, tr: 'Tempolu yürüyüş', en: 'Brisk walking' }, { met: 8, tr: 'Koşu (8 km/s)', en: 'Running (8 km/h)' }, { met: 10, tr: 'Koşu (10 km/s)', en: 'Running (10 km/h)' },
  { met: 7.5, tr: 'Bisiklet (orta)', en: 'Cycling (moderate)' }, { met: 6, tr: 'Yüzme (yavaş)', en: 'Swimming (easy)' }, { met: 5, tr: 'Ağırlık antrenmanı', en: 'Weight training' },
  { met: 3, tr: 'Yoga / pilates', en: 'Yoga / pilates' }, { met: 7, tr: 'Futbol (amatör)', en: 'Football (casual)' }, { met: 4, tr: 'Merdiven çıkma', en: 'Stair climbing' }, { met: 5, tr: 'Dans', en: 'Dancing' }
];
function renderEx(page) {
  const f = app.S.form, e = app.S.ex, out = h('div');
  const update = () => { save(); out.innerHTML = ''; const kcal = EX[e.i].met * 3.5 * f.kg / 200 * e.min; out.append(card(null, big(tx('Yakılan kalori', 'Calories burned'), fmt.num(kcal, 0) + ' kcal', tx(`${e.min} dakika · ${fmt.num(f.kg, 0)} kg`, `${e.min} minutes · ${fmt.num(f.kg, 0)} kg`)))); };
  page.append(card(null, selectField(tx('Aktivite', 'Activity'), EX.map((x, i) => ({ v: i, t: tx(x.tr, x.en) })), e.i, v => { e.i = +v; update(); }),
    numField(tx('Süre', 'Duration'), e.min, v => { e.min = v || 0; update(); }, { suffix: tx('dk', 'min'), int: true })), out);
  update();
}

startApp({
  id: 'kalori', title: { tr: 'Kalori Hesaplama', en: 'Calorie Calculator' }, color: '#ea580c', color2: '#c2410c', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/kalori/gizlilik.html',
  disclaimer: { tr: 'Değerler tahminidir ve tıbbi tavsiye değildir. Hamilelik, emzirme veya sağlık sorunlarında doktorunuza danışın.', en: 'Values are estimates, not medical advice. Consult your doctor if pregnant, breastfeeding or with health conditions.' },
  defaults: { form: { sex: 'f', age: 30, cm: 165, kg: 65, act: 1.375, goal: 'keep' }, water: { day: '', ml: 0 }, ex: { i: 0, min: 30 } },
  tabs: [
    { id: 'calc', icon: ICONS.flame, label: { tr: 'Kalori', en: 'Calories' }, render: renderCalc },
    { id: 'water', icon: ICONS.drop, label: { tr: 'Su', en: 'Water' }, render: renderWater },
    { id: 'ex', icon: ICONS.run, label: { tr: 'Egzersiz', en: 'Exercise' }, render: renderEx }
  ]
});
