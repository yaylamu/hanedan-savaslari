// Hesap Bölüşme — adisyonu böl, bahşiş ekle, kişi bazlı sipariş ve grup masrafı (kim kime borçlu)
import { startApp, app, save, h, card, numField, big, rows, btn, fmt, ICON, rerender, shareBtn, toast, empty, confirmBox } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M5 2h14v20l-2.5-1.5L14 22l-2-1.5L10 22l-2.5-1.5L5 22zm3 5v2h8V7zm0 4v2h8v-2zm0 4v2h5v-2z"/></svg>',
  split: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M5 2h14v20l-2.5-1.5L14 22l-2-1.5L10 22l-2.5-1.5L5 22zm3 5v2h8V7zm0 4v2h8v-2zm0 4v2h5v-2z"/></svg>',
  people: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M9 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm7 0a3 3 0 1 0-3-3 3 3 0 0 0 3 3zM9 13c-3 0-7 1.5-7 4v3h14v-3c0-2.5-4-4-7-4zm7 0c-.3 0-.7 0-1 .1A4.6 4.6 0 0 1 18 17v3h4v-3c0-2.2-3.5-4-6-4z"/></svg>',
  group: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 6h18v12H3zm2 2v8h14V8zm7 1a3 3 0 1 1-3 3 3 3 0 0 1 3-3z"/></svg>'
};
const chips = (vals, cur, on, fmtv) => h('div', { class: 'chips' }, ...vals.map(v => h('button', { class: 'chip' + (cur === v ? ' on' : ''), onclick: () => on(v) }, fmtv(v))));
const roundUp = (v, step) => step ? Math.ceil(v / step - 1e-9) * step : v;

function renderSplit(page) {
  const f = app.S.split, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.total > 0) || !(f.n >= 1)) return;
    const tip = f.total * f.tip / 100, all = f.total + tip, per = all / f.n, perR = roundUp(per, f.round);
    out.append(card(null, big(tx('Kişi başı', 'Per person'), fmt.money(f.round ? perR : per, '₺', f.round ? 0 : 2), tx(`${f.n} kişi`, `${f.n} people`)),
      rows([[tx('Hesap', 'Bill'), fmt.money(f.total)], [tx(`Bahşiş (%${fmt.num(f.tip)})`, `Tip (${fmt.num(f.tip)}%)`), fmt.money(tip)], [tx('Toplam', 'Total'), fmt.money(all), 'hl'],
        f.round ? [tx('Yuvarlamayla toplanan', 'Collected after rounding'), fmt.money(perR * f.n) + ' (+' + fmt.num(perR * f.n - all) + ')'] : null]),
      shareBtn(() => tx(`Hesap: ${fmt.money(all)} (bahşiş dahil)\n${f.n} kişi, kişi başı ${fmt.money(f.round ? perR : per)}`, `Bill: ${fmt.money(all)} (tip included)\n${f.n} people, ${fmt.money(f.round ? perR : per)} each`))));
  };
  page.append(card(null,
    numField(tx('Hesap tutarı', 'Bill amount'), fmt.num(f.total), v => { f.total = v; update(); }, { suffix: '₺', money: true }),
    h('div', { class: 'cmph' }, btn('−', () => { f.n = Math.max(1, f.n - 1); rerender(); }, 'ghost'), h('div', { class: 'big', style: { flex: 2 } }, h('span', {}, tx('Kişi sayısı', 'People')), h('b', {}, f.n)), btn('+', () => { f.n = Math.min(50, f.n + 1); rerender(); }, 'ghost')),
    h('span', { class: 'fl' }, tx('Bahşiş', 'Tip')),
    chips([0, 5, 10, 15, 20], f.tip, v => { f.tip = v; rerender(); }, v => '%' + v),
    numField(tx('Özel bahşiş', 'Custom tip'), f.tip, v => { f.tip = v || 0; update(); }, { prefix: '%' }),
    h('span', { class: 'fl' }, tx('Yukarı yuvarla', 'Round up')),
    chips([0, 1, 5, 10, 50], f.round, v => { f.round = v; rerender(); }, v => v ? v + ' ₺' : tx('Yok', 'None'))), out);
  update();
}

/* Kişi bazlı: herkes kendi yediğini öder, ortak kalemler bölünür */
function renderItems(page) {
  const S = app.S.items, out = h('div'), box = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    const shared = S.shared || 0, n = S.people.length || 1;
    const sub = S.people.reduce((s, p) => s + (p.amt || 0), 0) + shared;
    if (!(sub > 0)) return;
    const k = 1 + (S.tip || 0) / 100;
    out.append(card(tx('Kim ne ödeyecek', 'Who pays what'), rows([...S.people.map(p => [p.name || '—', fmt.money(((p.amt || 0) + shared / n) * k)]), [tx('Toplam', 'Total'), fmt.money(sub * k), 'hl']]),
      shareBtn(() => S.people.map(p => `${p.name}: ${fmt.money(((p.amt || 0) + shared / n) * k)}`).join('\n') + tx(`\nToplam: ${fmt.money(sub * k)}`, `\nTotal: ${fmt.money(sub * k)}`))));
  };
  const draw = () => {
    box.innerHTML = '';
    S.people.forEach((p, i) => box.append(h('div', { class: 'cmph' },
      h('input', { class: 'nameIn', value: p.name, placeholder: tx('İsim', 'Name'), style: { flex: 2 }, oninput: e => { p.name = e.target.value; update(); } }),
      numField(tx('Sipariş', 'Order'), p.amt ? fmt.num(p.amt) : '', v => { p.amt = v || 0; update(); }, { suffix: '₺' }),
      S.people.length > 2 ? h('button', { class: 'ib', html: ICON.trash, onclick: () => { S.people.splice(i, 1); draw(); update(); } }) : null)));
    box.append(btn(tx('+ Kişi ekle', '+ Add person'), () => { S.people.push({ name: tx('Kişi ', 'Person ') + (S.people.length + 1), amt: 0 }); draw(); update(); }, 'ghost'));
  };
  page.append(card(tx('Kişiler', 'People'), box),
    card(null, h('div', { class: 'row2' }, numField(tx('Ortak kalemler', 'Shared items'), S.shared ? fmt.num(S.shared) : '', v => { S.shared = v || 0; update(); }, { suffix: '₺', hint: tx('Herkese eşit bölünür', 'Split equally') }),
      numField(tx('Bahşiş', 'Tip'), S.tip, v => { S.tip = v || 0; update(); }, { prefix: '%' }))), out);
  draw(); update();
}

/* Grup masrafı: tatil / ev arkadaşı — kim ne ödedi, kim kime borçlu */
function settle(people, exps) {
  const bal = Object.fromEntries(people.map(p => [p, 0]));
  exps.forEach(e => { const share = e.amt / e.for.length; bal[e.by] = (bal[e.by] || 0) + e.amt; e.for.forEach(p => bal[p] = (bal[p] || 0) - share); });
  const deb = [], cre = [];
  Object.entries(bal).forEach(([p, v]) => { if (v < -0.005) deb.push([p, -v]); else if (v > 0.005) cre.push([p, v]); });
  const tr = []; let i = 0, j = 0;
  while (i < deb.length && j < cre.length) { const m = Math.min(deb[i][1], cre[j][1]); tr.push([deb[i][0], cre[j][0], m]); deb[i][1] -= m; cre[j][1] -= m; if (deb[i][1] < 0.005) i++; if (cre[j][1] < 0.005) j++; }
  return { bal, tr };
}
function renderGroup(page) {
  const G = app.S.group;
  const pIn = h('input', { class: 'nameIn', placeholder: tx('Yeni kişi adı', 'New person name') });
  page.append(card(tx('Grup', 'Group'),
    h('div', { class: 'chips' }, ...G.people.map((p, i) => h('button', { class: 'chip on', onclick: async () => { if (G.exps.some(e => e.by === p || e.for.includes(p))) return toast(tx('Bu kişinin harcaması var', 'This person has expenses')); G.people.splice(i, 1); save(); rerender(); } }, p + ' ×'))),
    h('div', { class: 'cmph' }, pIn, btn(tx('Ekle', 'Add'), () => { const v = pIn.value.trim(); if (!v || G.people.includes(v)) return; G.people.push(v); save(); rerender(); }))));
  if (G.people.length < 2) return page.append(empty(ICONS.group, tx('En az iki kişi ekleyin.', 'Add at least two people.')));
  const e = { desc: '', amt: NaN, by: G.people[0], for: [...G.people] };
  const forBox = h('div', { class: 'chips' }, ...G.people.map(p => { const b = h('button', { class: 'chip on' }, p); b.onclick = () => { const k = e.for.indexOf(p); if (k >= 0) e.for.splice(k, 1); else e.for.push(p); b.classList.toggle('on'); }; return b; }));
  const bySel = h('select', { onchange: ev => e.by = ev.target.value }, ...G.people.map(p => h('option', { value: p }, p)));
  page.append(card(tx('Harcama ekle', 'Add expense'),
    h('input', { class: 'nameIn', placeholder: tx('Açıklama (market, benzin...)', 'Description (groceries, fuel...)'), oninput: ev => e.desc = ev.target.value }),
    numField(tx('Tutar', 'Amount'), '', v => e.amt = v, { suffix: '₺' }),
    h('label', { class: 'field' }, h('span', { class: 'fl' }, tx('Ödeyen', 'Paid by')), h('div', { class: 'fi' }, bySel)),
    h('span', { class: 'fl' }, tx('Kimler için', 'For whom')), forBox,
    btn(tx('Kaydet', 'Save'), () => { if (!(e.amt > 0) || !e.for.length) return toast(tx('Tutar ve kişileri seçin', 'Enter amount and people')); G.exps.unshift({ id: Date.now(), desc: e.desc || tx('Harcama', 'Expense'), amt: e.amt, by: e.by, for: [...e.for] }); save(); rerender(); })));
  if (!G.exps.length) return;
  const { tr } = settle(G.people, G.exps), total = G.exps.reduce((s, x) => s + x.amt, 0);
  page.append(card(tx('Hesaplaşma', 'Settle up'), big(tx('Toplam harcama', 'Total spent'), fmt.money(total)),
    tr.length ? rows(tr.map(([a, b, m]) => [`${a} → ${b}`, fmt.money(m), 'hl'])) : h('p', { class: 'muted center' }, tx('Herkes ödeşmiş durumda.', 'Everyone is settled.')),
    shareBtn(() => tx('Hesaplaşma:\n', 'Settle up:\n') + tr.map(([a, b, m]) => `${a} → ${b}: ${fmt.money(m)}`).join('\n'))));
  const list = h('div', { class: 'list' });
  G.exps.forEach((x, i) => list.append(h('div', { class: 'item' }, h('div', { class: 'ic' }, x.by.slice(0, 1).toUpperCase()),
    h('div', { class: 'tx' }, h('b', {}, x.desc), h('small', {}, tx(`${x.by} ödedi · ${x.for.length} kişi`, `${x.by} paid · ${x.for.length} people`))),
    h('div', { class: 'rt' }, fmt.money(x.amt)),
    h('button', { class: 'ib', html: ICON.trash, onclick: () => { G.exps.splice(i, 1); save(); rerender(); } }))));
  page.append(list, btn(tx('Grubu sıfırla', 'Reset group'), async () => { if (await confirmBox(tx('Tüm harcamalar silinsin mi?', 'Delete all expenses?'), tx('Sil', 'Delete'))) { G.exps = []; save(); rerender(); } }, 'ghost'));
}

startApp({
  id: 'hesapbol', title: { tr: 'Hesap Bölüşme', en: 'Bill Splitter' }, color: '#16a34a', color2: '#15803d', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/hesapbol/gizlilik.html',
  defaults: { split: { total: 1500, n: 4, tip: 10, round: 0 }, items: { people: [{ name: 'Ali', amt: 450 }, { name: 'Ayşe', amt: 380 }, { name: 'Mehmet', amt: 520 }], shared: 300, tip: 10 }, group: { people: [], exps: [] } },
  tabs: [
    { id: 'split', icon: ICONS.split, label: { tr: 'Böl', en: 'Split' }, render: renderSplit },
    { id: 'items', icon: ICONS.people, label: { tr: 'Kişi bazlı', en: 'By person' }, render: renderItems },
    { id: 'group', icon: ICONS.group, label: { tr: 'Grup', en: 'Group' }, render: renderGroup }
  ]
});
