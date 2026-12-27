// Yakıt Hesaplama — yol masrafı, ortalama tüketim, depo kayıtları, benzin/dizel/LPG karşılaştırma
import { startApp, app, save, h, card, numField, seg, big, rows, btn, fmt, ICON, rerender, shareBtn, toast, empty, confirmBox } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M4 3h9a1 1 0 0 1 1 1v8h1a2 2 0 0 1 2 2v3a1 1 0 0 0 2 0V9.4l-2-2L18.4 6l2.6 2.6V17a3 3 0 0 1-6 0v-3h-1v7H3V4a1 1 0 0 1 1-1zm1 2v5h7V5z"/></svg>',
  trip: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5.3 7 13 7 13s7-7.7 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 14.5 9 2.5 2.5 0 0 1 12 11.5z"/></svg>',
  pump: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 3h9a1 1 0 0 1 1 1v8h1a2 2 0 0 1 2 2v3a1 1 0 0 0 2 0V9.4l-2-2L18.4 6l2.6 2.6V17a3 3 0 0 1-6 0v-3h-1v7H3V4a1 1 0 0 1 1-1zm1 2v5h7V5z"/></svg>',
  log: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 4h16v2H4zm0 5h16v2H4zm0 5h10v2H4zm0 5h10v2H4z"/></svg>',
  cmp: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 20V10h4v10zm6 0V4h4v16zm6 0v-7h4v7z"/></svg>'
};

function renderTrip(page) {
  const f = app.S.trip, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.km > 0 && f.cons > 0 && f.price > 0)) { out.append(card(null, h('p', { class: 'muted center' }, tx('Mesafe, tüketim ve litre fiyatını girin.', 'Enter distance, consumption and price per litre.')))); return; }
    const km = f.round ? f.km * 2 : f.km, L = km * f.cons / 100, cost = L * f.price + (f.toll || 0), per = cost / Math.max(1, f.people);
    out.append(card(null, big(tx('Yol masrafı', 'Trip cost'), fmt.money(cost), tx(`${fmt.num(km)} km${f.round ? ' (gidiş-dönüş)' : ''}`, `${fmt.num(km)} km${f.round ? ' (round trip)' : ''}`)),
      rows([[tx('Gereken yakıt', 'Fuel needed'), fmt.num(L, 1) + ' L'], [tx('Yakıt tutarı', 'Fuel cost'), fmt.money(L * f.price)], f.toll ? [tx('Otoyol / köprü', 'Tolls'), fmt.money(f.toll)] : null,
        [tx('Km başı maliyet', 'Cost per km'), fmt.money(cost / km)], f.people > 1 ? [tx(`Kişi başı (${f.people} kişi)`, `Per person (${f.people})`), fmt.money(per), 'hl'] : null]),
      shareBtn(() => tx(`Yol: ${fmt.num(km)} km\nYakıt: ${fmt.num(L, 1)} L\nToplam: ${fmt.money(cost)}` + (f.people > 1 ? `\nKişi başı: ${fmt.money(per)}` : ''), `Trip: ${fmt.num(km)} km\nFuel: ${fmt.num(L, 1)} L\nTotal: ${fmt.money(cost)}` + (f.people > 1 ? `\nPer person: ${fmt.money(per)}` : '')))));
  };
  page.append(card(null,
    numField(tx('Mesafe', 'Distance'), fmt.num(f.km), v => { f.km = v; update(); }, { suffix: 'km' }),
    seg([{ v: false, t: tx('Tek yön', 'One way') }, { v: true, t: tx('Gidiş-dönüş', 'Round trip') }], f.round, v => { f.round = v; update(); }),
    h('div', { class: 'row2' },
      numField(tx('Ortalama tüketim', 'Consumption'), fmt.num(f.cons, 1), v => { f.cons = v; update(); }, { suffix: 'L/100km' }),
      numField(tx('Litre fiyatı', 'Price per litre'), fmt.num(f.price), v => { f.price = v; update(); }, { suffix: '₺' })),
    h('div', { class: 'row2' },
      numField(tx('Otoyol / köprü', 'Tolls'), f.toll ? fmt.num(f.toll) : '', v => { f.toll = v || 0; update(); }, { suffix: '₺' }),
      numField(tx('Kişi sayısı', 'People'), f.people, v => { f.people = Math.max(1, Math.round(v || 1)); update(); }, { int: true }))
  ), out);
  update();
}

function renderCons(page) {
  const f = app.S.cons, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.km > 0 && f.L > 0)) return;
    const c = f.L / f.km * 100;
    out.append(card(null, big(tx('Ortalama tüketim', 'Average consumption'), fmt.num(c, 2) + ' L/100km', fmt.num(f.km / f.L, 2) + tx(' km/L', ' km/L')),
      f.price > 0 ? rows([[tx('Km başı maliyet', 'Cost per km'), fmt.money(f.L * f.price / f.km)], [tx('100 km maliyeti', 'Cost per 100 km'), fmt.money(c * f.price)]]) : null,
      btn(tx('Bu değeri yol masrafında kullan', 'Use for trip cost'), () => { app.S.trip.cons = +c.toFixed(1); save(); toast(tx('Aktarıldı', 'Applied')); }, 'ghost')));
  };
  page.append(card(tx('Depoyu fulleyip km sayacını sıfırlayın; bir sonraki fullemede girin.', 'Fill up, reset the trip meter, then enter at the next fill-up.'),
    h('div', { class: 'row2' }, numField(tx('Gidilen yol', 'Distance driven'), fmt.num(f.km), v => { f.km = v; update(); }, { suffix: 'km' }), numField(tx('Alınan yakıt', 'Fuel added'), fmt.num(f.L, 2), v => { f.L = v; update(); }, { suffix: 'L' })),
    numField(tx('Litre fiyatı (isteğe bağlı)', 'Price per litre (optional)'), f.price ? fmt.num(f.price) : '', v => { f.price = v || 0; update(); }, { suffix: '₺' })), out);
  update();
}

function renderLog(page) {
  const L = app.S.log, n = { odo: NaN, L: NaN, tl: NaN, full: true };
  page.append(card(tx('Yakıt alımı ekle', 'Add fill-up'),
    h('div', { class: 'row3' }, numField(tx('Kilometre', 'Odometer'), '', v => n.odo = v, { int: true }), numField(tx('Litre', 'Litres'), '', v => n.L = v), numField(tx('Tutar', 'Amount'), '', v => n.tl = v, { suffix: '₺' })),
    btn(tx('Kaydet', 'Save'), () => {
      if (!(n.odo > 0 && n.L > 0)) return toast(tx('Kilometre ve litre girin', 'Enter odometer and litres'));
      if (L.length && n.odo <= L[0].odo) return toast(tx('Kilometre son kayıttan büyük olmalı', 'Odometer must exceed the last entry'));
      L.unshift({ at: Date.now(), odo: n.odo, L: n.L, tl: n.tl || 0 }); save(); rerender();
    })));
  if (!L.length) return page.append(empty(ICONS.log, tx('Her fullemede kilometreyi ve litreyi kaydedin; gerçek tüketiminizi ve aylık yakıt giderinizi görün.', 'Log each full tank to see your real consumption and monthly fuel spend.')));
  if (L.length > 1) {
    const km = L[0].odo - L[L.length - 1].odo, lit = L.slice(0, -1).reduce((s, x) => s + x.L, 0), tl = L.slice(0, -1).reduce((s, x) => s + x.tl, 0);
    const month = new Date(); const mt = L.filter(x => new Date(x.at).getMonth() === month.getMonth() && new Date(x.at).getFullYear() === month.getFullYear()).reduce((s, x) => s + x.tl, 0);
    page.append(card(null, big(tx('Gerçek ortalama', 'Real average'), fmt.num(lit / km * 100, 2) + ' L/100km', tx(`${fmt.num(km)} km üzerinden`, `over ${fmt.num(km)} km`)),
      rows([[tx('Km başı maliyet', 'Cost per km'), tl ? fmt.money(tl / km) : '—'], [tx('Bu ay yakıt gideri', 'Fuel spent this month'), fmt.money(mt), 'hl']])));
  }
  const list = h('div', { class: 'list' });
  L.forEach((x, i) => { const prev = L[i + 1]; const c = prev ? x.L / (x.odo - prev.odo) * 100 : null;
    list.append(h('div', { class: 'item' }, h('div', { class: 'ic', html: ICONS.pump }), h('div', { class: 'tx' }, h('b', {}, `${fmt.num(x.odo)} km · ${fmt.num(x.L, 2)} L`), h('small', {}, fmt.date(x.at) + (c ? ` · ${fmt.num(c, 1)} L/100km` : ''))),
      h('div', { class: 'rt' }, x.tl ? fmt.money(x.tl) : ''), h('button', { class: 'ib', html: ICON.trash, onclick: async () => { if (await confirmBox(tx('Kayıt silinsin mi?', 'Delete entry?'), tx('Sil', 'Delete'))) { L.splice(i, 1); save(); rerender(); } } }))); });
  page.append(list);
}

function renderCmp(page) {
  const f = app.S.cmp, out = h('div');
  const F = [['b', tx('Benzin', 'Petrol')], ['d', tx('Dizel', 'Diesel')], ['l', 'LPG']];
  const update = () => {
    save(); out.innerHTML = '';
    const res = F.map(([k, n]) => ({ k, n, c: f[k + 'c'] > 0 && f[k + 'p'] > 0 ? f[k + 'c'] * f[k + 'p'] / 100 * f.km : NaN })).filter(r => isFinite(r.c));
    if (!res.length) return;
    const best = res.reduce((a, b) => a.c <= b.c ? a : b);
    out.append(card(tx(`Yılda ${fmt.num(f.km)} km için yakıt gideri`, `Annual fuel cost for ${fmt.num(f.km)} km`), rows(res.map(r => [r.n + (r === best ? ' ✓' : ''), fmt.money(r.c, '₺', 0), r === best ? 'hl' : ''])),
      res.length > 1 ? h('p', { class: 'muted small' }, tx(`${best.n} yılda ${fmt.money(Math.max(...res.map(r => r.c)) - best.c, '₺', 0)} daha ucuz.`, `${best.n} saves ${fmt.money(Math.max(...res.map(r => r.c)) - best.c, '₺', 0)} a year.`)) : null));
  };
  page.append(card(null, numField(tx('Yıllık yol', 'Yearly distance'), fmt.num(f.km), v => { f.km = v; update(); }, { suffix: 'km' }),
    ...F.map(([k, n]) => h('div', { class: 'row2' }, numField(n + tx(' tüketim', ' consumption'), fmt.num(f[k + 'c'], 1), v => { f[k + 'c'] = v; update(); }, { suffix: 'L/100' }), numField(n + tx(' fiyatı', ' price'), fmt.num(f[k + 'p']), v => { f[k + 'p'] = v; update(); }, { suffix: '₺' })))), out);
  update();
}

startApp({
  id: 'yakit', title: { tr: 'Yakıt Hesaplama', en: 'Fuel Cost Calculator' }, color: '#dc2626', color2: '#b91c1c', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/yakit/gizlilik.html',
  disclaimer: { tr: 'Yakıt fiyatlarını güncel pompa fiyatına göre girin; sonuçlar tahminidir.', en: 'Enter the current pump price; results are estimates.' },
  defaults: { trip: { km: 450, round: false, cons: 6.5, price: 45, toll: 0, people: 1 }, cons: { km: 600, L: 40, price: 0 }, log: [], cmp: { km: 15000, bc: 7, bp: 45, dc: 5.5, dp: 46, lc: 9, lp: 23 } },
  tabs: [
    { id: 'trip', icon: ICONS.trip, label: { tr: 'Yol masrafı', en: 'Trip' }, render: renderTrip },
    { id: 'cons', icon: ICONS.pump, label: { tr: 'Tüketim', en: 'Consumption' }, render: renderCons },
    { id: 'log', icon: ICONS.log, label: { tr: 'Kayıtlar', en: 'Log' }, render: renderLog },
    { id: 'cmp', icon: ICONS.cmp, label: { tr: 'Karşılaştır', en: 'Compare' }, render: renderCmp }
  ]
});
