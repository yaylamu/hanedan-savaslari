// Borç Defteri — kişi bazında alacak/verecek kaydı, kısmi ödeme, vade hatırlatması, hatırlatma mesajı paylaşma
import { startApp, app, save, h, card, numField, btn, fmt, rerender, toast, textField, empty, sheet, closeSheet, confirmBox, big, rows, seg, shareBtn } from './ui.js';
import { tx } from './i18n.js';
import { notify, share } from './platform.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M6 2h11a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm2 5v2h8V7zm0 4v2h8v-2zm0 4v2h5v-2z"/></svg>',
  people: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M9 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm7 0a3 3 0 1 0-3-3 3 3 0 0 0 3 3zM9 13c-3 0-7 1.5-7 4v3h14v-3c0-2.5-4-4-7-4zm7 0h-1a4.6 4.6 0 0 1 3 4v3h4v-3c0-2.2-3.5-4-6-4z"/></svg>',
  hist: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 4h16v2H4zm0 5h16v2H4zm0 5h10v2H4zm0 5h10v2H4z"/></svg>'
};
// Her kayıt: {id, who, amt, dir: 'in' (bana borçlu) | 'out' (ben borçluyum), note, at, due, paid: [{amt, at}]}
const rest = r => r.amt - (r.paid || []).reduce((a, p) => a + p.amt, 0);
const people = () => { const m = {}; app.S.recs.forEach(r => { const k = r.who.trim(); m[k] = m[k] || { who: k, bal: 0, open: 0 }; const v = rest(r); m[k].bal += r.dir === 'in' ? v : -v; if (v > 0.005) m[k].open++; }); return Object.values(m); };

async function applyNotifs() {
  await notify.cancel(Array.from({ length: 150 }, (_, i) => 3000 + i));
  const items = []; app.S.recs.forEach((r, i) => { if (!r.due || rest(r) <= 0) return; const d = new Date(r.due + 'T10:00:00'); if (d > new Date()) items.push({ id: 3000 + i, title: r.dir === 'in' ? tx('Alacak vadesi bugün', 'Money due to you today') : tx('Borç vadesi bugün', 'Debt due today'), body: `${r.who} · ${fmt.money(rest(r))}${r.note ? ' · ' + r.note : ''}`, at: d }); });
  if (items.length && await notify.ask()) await notify.schedule(items.slice(0, 150));
}

function editRec(r, presetWho) {
  const isNew = !r; r = r ? JSON.parse(JSON.stringify(r)) : { id: Date.now(), who: presetWho || '', amt: NaN, dir: 'in', note: '', at: Date.now(), due: '', paid: [] };
  sheet(isNew ? tx('Yeni kayıt', 'New entry') : tx('Kayıt', 'Entry'), b => {
    const known = [...new Set(app.S.recs.map(x => x.who))].slice(0, 8);
    b.append(seg([{ v: 'in', t: tx('Bana borçlu', 'Owes me') }, { v: 'out', t: tx('Ben borçluyum', 'I owe') }], r.dir, v => r.dir = v),
      textField(tx('Kişi', 'Person'), r.who, v => r.who = v), isNew && known.length ? h('div', { class: 'chips' }, ...known.map(n => h('button', { class: 'chip', onclick: () => { r.who = n; b.querySelectorAll('input')[0].value = n; } }, n))) : null,
      numField(tx('Tutar', 'Amount'), isFinite(r.amt) ? fmt.num(r.amt) : '', v => r.amt = v, { suffix: '₺' }),
      textField(tx('Açıklama', 'Note'), r.note, v => r.note = v, { ph: tx('Market, kira payı, ödünç…', 'Groceries, rent share, loan…') }),
      textField(tx('Vade (isteğe bağlı)', 'Due date (optional)'), r.due, v => r.due = v, { type: 'date' }),
      !isNew && rest(r) > 0 ? card(tx(`Kalan: ${fmt.money(rest(r))}`, `Remaining: ${fmt.money(rest(r))}`), (() => { const pay = { v: NaN }; return h('div', {}, h('div', { class: 'cmph' }, numField(tx('Ödenen', 'Paid'), '', v => pay.v = v, { suffix: '₺' }), btn(tx('Ödeme ekle', 'Add payment'), () => { if (!(pay.v > 0)) return; r.paid.push({ amt: Math.min(pay.v, rest(r)), at: Date.now() }); commit(); })), btn(tx('Tamamı ödendi', 'Fully paid'), () => { r.paid.push({ amt: rest(r), at: Date.now() }); commit(); }, 'ghost')); })()) : null,
      (r.paid || []).length ? rows(r.paid.map(p => [fmt.date(p.at), fmt.money(p.amt)])) : null,
      btn(tx('Kaydet', 'Save'), () => commit()),
      !isNew ? btn(tx('Sil', 'Delete'), async () => { closeSheet(); if (await confirmBox(tx('Kayıt silinsin mi?', 'Delete entry?'), tx('Sil', 'Delete'))) { app.S.recs = app.S.recs.filter(x => x.id !== r.id); save(); await applyNotifs(); rerender(); } }, 'ghost') : null);
    async function commit() { if (!r.who.trim() || !(r.amt > 0)) return toast(tx('Kişi ve tutar girin', 'Enter person and amount')); r.who = r.who.trim(); const L = app.S.recs, i = L.findIndex(x => x.id === r.id); if (i >= 0) L[i] = r; else L.unshift(r); save(); closeSheet(); await applyNotifs(); rerender(); }
  });
}

function personSheet(who) {
  const R = app.S.recs.filter(r => r.who === who), bal = R.reduce((a, r) => a + (r.dir === 'in' ? rest(r) : -rest(r)), 0);
  sheet(who, b => {
    b.append(big(bal >= 0 ? tx('Size borcu', 'Owes you') : tx('Sizin borcunuz', 'You owe'), fmt.money(Math.abs(bal))),
      h('div', { class: 'list' }, ...R.map(r => h('div', { class: 'item', onclick: () => { closeSheet(); editRec(r); } }, h('div', { class: 'ic' }, r.dir === 'in' ? '↓' : '↑'),
        h('div', { class: 'tx' }, h('b', {}, r.note || (r.dir === 'in' ? tx('Alacak', 'Owed to me') : tx('Borç', 'I owe'))), h('small', {}, fmt.date(r.at) + (r.due ? tx(` · vade ${fmt.date(r.due)}`, ` · due ${fmt.date(r.due)}`) : ''))),
        h('div', { class: 'rt' }, rest(r) > 0 ? fmt.money(rest(r)) : tx('Ödendi', 'Paid'))))),
      btn(tx('+ Bu kişiye kayıt ekle', '+ Add entry for this person'), () => { closeSheet(); editRec(null, who); }, 'ghost'),
      bal > 0 ? btn(tx('Nazik hatırlatma gönder', 'Send a friendly reminder'), () => share(tx('Borç hatırlatma', 'Reminder'), tx(`Merhaba ${who}, aramızdaki ${fmt.money(bal)} tutarı hatırlatmak istedim. Uygun olduğunda gönderirsen sevinirim 🙂`, `Hi ${who}, just a reminder about the ${fmt.money(bal)} between us. Whenever suits you 🙂`))) : null);
  });
}

function renderPeople(page) {
  const P = people(), inn = P.filter(p => p.bal > 0).reduce((a, p) => a + p.bal, 0), out = P.filter(p => p.bal < 0).reduce((a, p) => a - p.bal, 0);
  page.append(card(null, rows([[tx('Alacaklarım', 'Owed to me'), fmt.money(inn), 'hl'], [tx('Borçlarım', 'I owe'), fmt.money(out)], [tx('Net', 'Net'), (inn - out >= 0 ? '+' : '−') + fmt.money(Math.abs(inn - out))]]), btn(tx('+ Yeni kayıt', '+ New entry'), () => editRec())));
  if (!P.length) return page.append(empty(ICONS.people, tx('Kime ne kadar borç verdiğinizi, kime borçlu olduğunuzu kaydedin; unutmayın, kimseyi de kırmayın.', 'Record who owes you and whom you owe, so nothing is forgotten.')));
  const list = h('div', { class: 'list' });
  P.sort((a, b) => Math.abs(b.bal) - Math.abs(a.bal)).forEach(p => list.append(h('div', { class: 'item', onclick: () => personSheet(p.who) }, h('div', { class: 'ic' }, p.who.slice(0, 1).toUpperCase()),
    h('div', { class: 'tx' }, h('b', {}, p.who), h('small', {}, Math.abs(p.bal) < 0.005 ? tx('Ödeşildi', 'Settled') : p.bal > 0 ? tx('size borçlu', 'owes you') : tx('siz borçlusunuz', 'you owe'))),
    h('div', { class: 'rt', style: { color: p.bal > 0 ? '#16a34a' : p.bal < 0 ? '#dc2626' : 'inherit', fontWeight: 700 } }, Math.abs(p.bal) < 0.005 ? '✓' : fmt.money(Math.abs(p.bal))))));
  page.append(list);
}

function renderHist(page) {
  const R = app.S.recs; if (!R.length) return page.append(empty(ICONS.hist, tx('Tüm kayıtlarınız tarih sırasıyla burada.', 'All entries appear here by date.')));
  const list = h('div', { class: 'list' });
  R.slice(0, 200).forEach(r => list.append(h('div', { class: 'item', onclick: () => editRec(r) }, h('div', { class: 'ic' }, r.dir === 'in' ? '↓' : '↑'),
    h('div', { class: 'tx' }, h('b', {}, `${r.who}${r.note ? ' · ' + r.note : ''}`), h('small', {}, fmt.date(r.at))),
    h('div', { class: 'rt' }, h('div', {}, fmt.money(r.amt)), h('small', { class: 'muted' }, rest(r) > 0 ? tx(`kalan ${fmt.money(rest(r))}`, `${fmt.money(rest(r))} left`) : tx('ödendi', 'paid'))))));
  page.append(list, shareBtn(() => people().filter(p => Math.abs(p.bal) > 0.005).map(p => `${p.who}: ${p.bal > 0 ? '+' : '−'}${fmt.money(Math.abs(p.bal))}`).join('\n')));
}

startApp({
  id: 'borc', title: { tr: 'Borç Defteri', en: 'Debt Book' }, color: '#16a34a', color2: '#15803d', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/borc/gizlilik.html',
  defaults: { recs: [] },
  tabs: [
    { id: 'people', icon: ICONS.people, label: { tr: 'Kişiler', en: 'People' }, render: renderPeople },
    { id: 'hist', icon: ICONS.hist, label: { tr: 'Kayıtlar', en: 'Entries' }, render: renderHist }
  ]
});
