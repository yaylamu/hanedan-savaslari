// Mevduat Faizi Hesaplama — vadeli getiri (stopaj sonrası), bileşik/yenilemeli büyüme, hedef birikim, banka karşılaştırma
import { startApp, app, save, h, card, numField, big, rows, btn, fmt, ICON, rerender, shareBtn, sheet } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 2 2 7v2h20V7zM4 11v7h3v-7zm6.5 0v7h3v-7zM17 11v7h3v-7zM2 20v2h20v-2z"/></svg>',
  dep: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2 2 7v2h20V7zM4 11v7h3v-7zm6.5 0v7h3v-7zM17 11v7h3v-7zM2 20v2h20v-2z"/></svg>',
  grow: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 17l6-6 4 4 7-7v4h2V4h-8v2h4l-5 5-4-4-8 8z"/></svg>',
  goal: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 4a6 6 0 1 1-6 6 6 6 0 0 1 6-6zm0 3a3 3 0 1 0 3 3 3 3 0 0 0-3-3z"/></svg>',
  cmp: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 20V10h4v10zm6 0V4h4v16zm6 0v-7h4v7z"/></svg>'
};
// Basit faiz: anapara × yıllık oran × gün / 365, stopaj kesilir
// 2026 sonu TL mevduat stopajı: 6 aya kadar %17,5, 1 yıla kadar %15, daha uzun %10
const stopFor = d => d <= 182 ? 17.5 : d <= 365 ? 15 : 10;
const termCalc = (P, rate, days, stop) => { const g = P * rate / 100 * days / 365, s = g * stop / 100; return { gross: g, tax: s, net: g - s, total: P + g - s }; };

function renderDep(page) {
  const f = app.S.dep, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.P > 0 && f.rate > 0 && f.days > 0)) { out.append(card(null, h('p', { class: 'muted center' }, tx('Tutar, faiz oranı ve vadeyi girin.', 'Enter amount, rate and term.')))); return; }
    const r = termCalc(f.P, f.rate, f.days, f.stop);
    const netAnnual = r.net / f.P * 365 / f.days * 100, daily = r.net / f.days;
    out.append(card(null, big(tx('Net kazanç', 'Net interest'), fmt.money(r.net), tx(`${f.days} gün sonunda ${fmt.money(r.total)}`, `${fmt.money(r.total)} after ${f.days} days`)),
      rows([[tx('Brüt faiz', 'Gross interest'), fmt.money(r.gross)], [tx(`Stopaj (%${fmt.num(f.stop)})`, `Withholding tax (${fmt.num(f.stop)}%)`), '−' + fmt.money(r.tax)], [tx('Vade sonu toplam', 'Total at maturity'), fmt.money(r.total), 'hl'],
        [tx('Günlük net getiri', 'Net per day'), fmt.money(daily)], [tx('Net yıllık getiri', 'Net annual yield'), fmt.pct(netAnnual)]]),
      shareBtn(() => tx(`${fmt.money(f.P)}, %${fmt.num(f.rate)} faiz, ${f.days} gün\nNet kazanç: ${fmt.money(r.net)}\nVade sonu: ${fmt.money(r.total)}`, `${fmt.money(f.P)}, ${fmt.num(f.rate)}% rate, ${f.days} days\nNet interest: ${fmt.money(r.net)}\nAt maturity: ${fmt.money(r.total)}`))));
  };
  page.append(card(null,
    numField(tx('Anapara', 'Principal'), fmt.num(f.P), v => { f.P = v; update(); }, { suffix: '₺', money: true }),
    h('div', { class: 'row2' }, numField(tx('Yıllık faiz', 'Annual rate'), fmt.num(f.rate), v => { f.rate = v; update(); }, { prefix: '%' }), numField(tx('Vade', 'Term'), f.days, v => { f.days = Math.round(v || 0); if (f.autoStop) f.stop = stopFor(f.days); update(); }, { suffix: tx('gün', 'days'), int: true })),
    h('div', { class: 'chips' }, ...[1, 7, 32, 46, 92, 181, 365].map(d => h('button', { class: 'chip' + (f.days === d ? ' on' : ''), onclick: () => { f.days = d; if (f.autoStop) f.stop = stopFor(d); rerender(); } }, d + tx(' gün', 'd')))),
    h('details', { class: 'adv' }, h('summary', {}, tx('Stopaj oranı', 'Withholding tax')),
      numField(tx('Stopaj', 'Withholding'), fmt.num(f.stop), v => { f.stop = v || 0; f.autoStop = false; update(); }, { prefix: '%' }),
      h('p', { class: 'muted small' }, tx('Oran vadeye göre otomatik seçilir (6 aya kadar %17,5, 1 yıla kadar %15, daha uzun %10). Mevzuat değişirse bankanızdaki güncel oranı girin.', 'The rate is picked by term (up to 6 months 17.5%, up to 1 year 15%, longer 10%). If the law changes, enter your bank\'s current rate.')))
  ), out);
  update();
}

function renderGrow(page) {
  const f = app.S.grow, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.P >= 0 && f.rate > 0 && f.months > 0 && f.days > 0)) return;
    const per = Math.max(1, Math.round(f.months * 30.4 / f.days));
    let bal = f.P, inv = f.P; const tl = [];
    for (let i = 1; i <= per; i++) { const r = termCalc(bal, f.rate, f.days, f.stop); bal = r.total; if (f.add > 0 && i < per) { bal += f.add * f.days / 30.4; inv += f.add * f.days / 30.4; } tl.push({ i, bal }); }
    const gain = bal - inv;
    out.append(card(null, big(tx('Dönem sonu birikim', 'Final balance'), fmt.money(bal), tx(`${per} kez yenileme · ${f.months} ay`, `${per} renewals · ${f.months} months`)),
      rows([[tx('Yatırılan toplam', 'Total invested'), fmt.money(inv)], [tx('Net faiz kazancı', 'Net interest earned'), fmt.money(gain), 'hl'], [tx('Toplam getiri', 'Total return'), fmt.pct(gain / inv * 100)]]),
      btn(tx('Dönem dönem göster', 'Show each period'), () => sheet(tx('Yenileme tablosu', 'Renewal table'), b => b.append(h('div', { class: 'scrollx' }, h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, tx('Bakiye', 'Balance')))), h('tbody', {}, ...tl.map(t => h('tr', {}, h('td', {}, t.i), h('td', {}, fmt.money(t.bal))))))))), 'ghost')));
  };
  page.append(card(tx('Vade sonunda faiziyle birlikte yeniden yatırma', 'Rolling over with interest'),
    numField(tx('Başlangıç tutarı', 'Starting amount'), fmt.num(f.P), v => { f.P = v || 0; update(); }, { suffix: '₺', money: true }),
    numField(tx('Her ay eklenecek (isteğe bağlı)', 'Monthly addition (optional)'), f.add ? fmt.num(f.add) : '', v => { f.add = v || 0; update(); }, { suffix: '₺' }),
    h('div', { class: 'row3' }, numField(tx('Yıllık faiz', 'Rate'), fmt.num(f.rate), v => { f.rate = v; update(); }, { prefix: '%' }), numField(tx('Vade', 'Term'), f.days, v => { f.days = v; update(); }, { suffix: tx('gün', 'd') }), numField(tx('Toplam süre', 'Duration'), f.months, v => { f.months = v; update(); }, { suffix: tx('ay', 'mo') })),
    numField(tx('Stopaj', 'Withholding'), fmt.num(f.stop), v => { f.stop = v || 0; update(); }, { prefix: '%' })), out);
  update();
}

function renderGoal(page) {
  const f = app.S.goal, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.target > 0 && f.months > 0)) return;
    const mr = f.rate / 100 / 12 * (1 - f.stop / 100), n = f.months;
    const fvStart = (f.have || 0) * Math.pow(1 + mr, n), need = Math.max(0, f.target - fvStart);
    const pm = mr > 0 ? need * mr / (Math.pow(1 + mr, n) - 1) : need / n;
    out.append(card(null, big(tx('Aylık biriktirmeniz gereken', 'Save each month'), fmt.money(pm), tx(`${n} ayda ${fmt.money(f.target)}`, `${fmt.money(f.target)} in ${n} months`)),
      rows([[tx('Toplam yatıracağınız', 'You put in'), fmt.money(pm * n + (f.have || 0))], [tx('Faizden gelecek', 'From interest'), fmt.money(f.target - pm * n - (f.have || 0)), 'hl']])));
  };
  page.append(card(null,
    numField(tx('Hedef tutar', 'Target amount'), fmt.num(f.target), v => { f.target = v; update(); }, { suffix: '₺', money: true }),
    numField(tx('Şu anki birikim', 'Current savings'), f.have ? fmt.num(f.have) : '', v => { f.have = v || 0; update(); }, { suffix: '₺' }),
    h('div', { class: 'row3' }, numField(tx('Süre', 'Months'), f.months, v => { f.months = Math.round(v || 0); update(); }, { suffix: tx('ay', 'mo'), int: true }), numField(tx('Yıllık faiz', 'Rate'), fmt.num(f.rate), v => { f.rate = v || 0; update(); }, { prefix: '%' }), numField(tx('Stopaj', 'Tax'), fmt.num(f.stop), v => { f.stop = v || 0; update(); }, { prefix: '%' }))), out);
  update();
}

function renderCmp(page) {
  const c = app.S.cmp, out = h('div'), box = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    const res = c.offers.map(o => ({ o, r: termCalc(c.P, o.rate, o.days, c.auto ? stopFor(o.days) : c.stop) })).filter(x => x.o.rate > 0 && x.o.days > 0);
    if (!res.length) return;
    const yld = x => x.r.net / x.o.days;
    const best = res.reduce((a, b) => yld(a) >= yld(b) ? a : b);
    out.append(card(tx('Günlük net getiriye göre', 'By net return per day'), ...res.map(x => h('div', { class: 'cmpres' + (x === best ? ' best' : '') }, h('div', { class: 'cmph' }, h('b', {}, x.o.name || tx('Teklif', 'Offer')), x === best ? h('span', { class: 'chip on' }, tx('En iyi', 'Best')) : null),
      rows([[tx('Net kazanç', 'Net interest'), fmt.money(x.r.net)], [tx('Günlük', 'Per day'), fmt.money(yld(x)), 'hl']])))));
  };
  const draw = () => { box.innerHTML = '';
    c.offers.forEach((o, i) => box.append(card(null, h('div', { class: 'cmph' }, h('input', { class: 'nameIn', value: o.name, placeholder: tx('Banka adı', 'Bank name'), oninput: e => { o.name = e.target.value; update(); } }), c.offers.length > 1 ? h('button', { class: 'ib', html: ICON.trash, onclick: () => { c.offers.splice(i, 1); draw(); update(); } }) : null),
      h('div', { class: 'row2' }, numField(tx('Yıllık faiz', 'Rate'), fmt.num(o.rate), v => { o.rate = v; update(); }, { prefix: '%' }), numField(tx('Vade', 'Term'), o.days, v => { o.days = v; update(); }, { suffix: tx('gün', 'd') })))));
    if (c.offers.length < 4) box.append(btn(tx('+ Teklif ekle', '+ Add offer'), () => { c.offers.push({ name: '', rate: 40, days: 32 }); draw(); update(); }, 'ghost'));
  };
  page.append(card(null, h('div', { class: 'row2' }, numField(tx('Tutar', 'Amount'), fmt.num(c.P), v => { c.P = v; update(); }, { suffix: '₺', money: true }), numField(tx('Stopaj', 'Tax'), c.auto ? tx('vadeye göre', 'by term') : fmt.num(c.stop), v => { c.stop = v || 0; c.auto = !isFinite(v); update(); }, { prefix: '%' }))), box, out);
  draw(); update();
}

startApp({
  id: 'mevduat', title: { tr: 'Mevduat Faizi Hesaplama', en: 'Deposit Interest Calculator' }, color: '#0d9488', color2: '#0f766e', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/mevduat/gizlilik.html',
  disclaimer: { tr: 'Hesaplamalar bilgilendirme amaçlıdır; bankanızın sunduğu faiz ve stopaj oranları esastır. Yatırım tavsiyesi değildir.', en: 'For information only; your bank\'s rates and taxes apply. Not investment advice.' },
  defaults: { dep: { P: 100000, rate: 40, days: 32, stop: 17.5, autoStop: true }, grow: { P: 100000, add: 0, rate: 40, days: 32, months: 12, stop: 17.5 }, goal: { target: 500000, have: 50000, months: 24, rate: 40, stop: 17.5 }, cmp: { P: 100000, stop: 17.5, auto: true, offers: [{ name: 'A', rate: 42, days: 32 }, { name: 'B', rate: 45, days: 92 }] } },
  tabs: [
    { id: 'dep', icon: ICONS.dep, label: { tr: 'Getiri', en: 'Return' }, render: renderDep },
    { id: 'grow', icon: ICONS.grow, label: { tr: 'Bileşik', en: 'Compound' }, render: renderGrow },
    { id: 'goal', icon: ICONS.goal, label: { tr: 'Hedef', en: 'Goal' }, render: renderGoal },
    { id: 'cmp', icon: ICONS.cmp, label: { tr: 'Karşılaştır', en: 'Compare' }, render: renderCmp }
  ]
});
