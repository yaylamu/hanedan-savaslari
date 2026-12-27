// Seyahat Listesi — yolculuk türüne göre hazır bavul listeleri, kendi maddeleriniz, birden çok seyahat ve geri sayım
import { startApp, app, save, selectTab, h, card, btn, fmt, ICON, rerender, shareBtn, toast, empty, confirmBox, textField, seg, big } from './ui.js';
import { tx } from './i18n.js';
import { haptic } from './platform.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M9 2h6v3h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-1v1h-2v-1H9v1H7v-1H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3zm2 2v1h2V4zM8 9v8h2V9zm6 0v8h2V9z"/></svg>',
  bag: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M9 2h6v3h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-1v1h-2v-1H9v1H7v-1H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3zm2 2v1h2V4zM8 9v8h2V9zm6 0v8h2V9z"/></svg>',
  trips: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>'
};
const G = (tr, en, items) => ({ tr, en, items });
// Hazır şablonlar: [Türkçe, İngilizce, gruplar]
const BASE = [
  G('Belgeler', 'Documents', [['Kimlik / pasaport', 'ID / passport'], ['Bilet / biniş kartı', 'Tickets / boarding pass'], ['Otel rezervasyonu', 'Hotel booking'], ['Ehliyet', 'Driving licence'], ['Kredi kartı ve nakit', 'Cards and cash'], ['Seyahat sigortası', 'Travel insurance']]),
  G('Elektronik', 'Electronics', [['Telefon şarj aleti', 'Phone charger'], ['Powerbank', 'Power bank'], ['Kulaklık', 'Headphones'], ['Priz adaptörü', 'Plug adapter']]),
  G('Kişisel bakım', 'Toiletries', [['Diş fırçası ve macun', 'Toothbrush and paste'], ['Deodorant', 'Deodorant'], ['Şampuan / duş jeli', 'Shampoo / shower gel'], ['Tarak', 'Comb'], ['İlaçlar', 'Medicines'], ['Islak mendil', 'Wet wipes']]),
  G('Giyim', 'Clothing', [['İç çamaşırı', 'Underwear'], ['Çorap', 'Socks'], ['Tişört', 'T-shirts'], ['Pantolon', 'Trousers'], ['Pijama', 'Pyjamas'], ['Rahat ayakkabı', 'Comfortable shoes']])
];
const EXTRA = {
  beach: G('Deniz / tatil', 'Beach', [['Mayo / bikini', 'Swimsuit'], ['Güneş kremi', 'Sunscreen'], ['Güneş gözlüğü', 'Sunglasses'], ['Şapka', 'Hat'], ['Plaj havlusu', 'Beach towel'], ['Terlik', 'Flip-flops']]),
  winter: G('Kış / kayak', 'Winter / ski', [['Mont', 'Coat'], ['Bere ve eldiven', 'Hat and gloves'], ['Atkı', 'Scarf'], ['Termal içlik', 'Thermals'], ['Bot', 'Boots'], ['Dudak kremi', 'Lip balm']]),
  business: G('İş seyahati', 'Business', [['Takım elbise / ceket', 'Suit / blazer'], ['Kartvizit', 'Business cards'], ['Dizüstü bilgisayar ve şarjı', 'Laptop and charger'], ['Sunum dosyaları', 'Presentation files'], ['Gömlek', 'Shirts']]),
  camp: G('Kamp / doğa', 'Camping', [['Çadır', 'Tent'], ['Uyku tulumu', 'Sleeping bag'], ['Fener', 'Torch'], ['Çakı', 'Pocket knife'], ['Sinek kovucu', 'Insect repellent'], ['İlk yardım çantası', 'First-aid kit'], ['Su matarası', 'Water bottle']]),
  baby: G('Bebek', 'Baby', [['Bez', 'Nappies'], ['Mama ve biberon', 'Formula and bottles'], ['Yedek kıyafet', 'Spare clothes'], ['Puset', 'Stroller'], ['Pişik kremi', 'Nappy cream'], ['Oyuncak', 'Toys']]),
  abroad: G('Yurt dışı', 'Abroad', [['Vize belgeleri', 'Visa documents'], ['Döviz', 'Foreign currency'], ['Yurt dışı internet paketi', 'Roaming data plan'], ['Pasaport fotokopisi', 'Passport copy']])
};
const TYPES = [['beach', '🏖️', 'Deniz', 'Beach'], ['winter', '⛷️', 'Kış', 'Winter'], ['business', '💼', 'İş', 'Business'], ['camp', '⛺', 'Kamp', 'Camping'], ['baby', '👶', 'Bebekli', 'With baby'], ['abroad', '🌍', 'Yurt dışı', 'Abroad']];
const cur = () => app.S.trips.find(t => t.id === app.S.active);

function buildItems(types) {
  const groups = [...BASE, ...types.map(t => EXTRA[t])];
  return groups.flatMap(g => g.items.map(([a, b]) => ({ id: Math.random().toString(36).slice(2), n: tx(a, b), g: tx(g.tr, g.en), done: false })));
}

function renderTrip(page) {
  const T = cur();
  if (!T) return page.append(empty(ICONS.bag, tx('Seyahatlerim sekmesinden yeni bir seyahat oluşturun; yolculuk türüne göre hazır bir bavul listesi gelsin.', 'Create a trip in My trips to get a ready-made packing list for your trip type.')), btn(tx('Yeni seyahat oluştur', 'Create a trip'), () => selectTab(1)));
  const done = T.items.filter(i => i.done).length, pct = T.items.length ? done / T.items.length * 100 : 0;
  const days = T.date ? Math.ceil((new Date(T.date) - new Date(new Date().toDateString())) / 864e5) : null;
  page.append(card(null, big(T.name, `${done} / ${T.items.length}`, days != null ? (days > 0 ? tx(`Yolculuğa ${days} gün kaldı`, `${days} days to go`) : days === 0 ? tx('Yolculuk bugün!', 'Trip is today!') : tx('Seyahat başladı', 'Trip started')) : tx('hazırlandı', 'packed')),
    h('div', { style: { height: '10px', borderRadius: '5px', background: 'var(--line,#e5e7eb)', overflow: 'hidden' } }, h('i', { style: { display: 'block', height: '100%', width: pct + '%', background: 'var(--accent)', transition: 'width .3s' } }))));
  const inp = h('input', { class: 'nameIn', placeholder: tx('Madde ekle', 'Add item') });
  const add = () => { const v = inp.value.trim(); if (!v) return; T.items.push({ id: Math.random().toString(36).slice(2), n: v, g: tx('Benim eklediklerim', 'My items'), done: false }); save(); rerender(); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
  page.append(card(null, h('div', { class: 'cmph' }, inp, btn('+', add))));
  const box = h('div', { class: 'card', style: { padding: 0 } });
  [...new Set(T.items.map(i => i.g))].forEach(g => { const its = T.items.filter(i => i.g === g);
    box.append(h('div', { class: 'grp' }, `${g} · ${its.filter(i => i.done).length}/${its.length}`), ...its.map(it => {
      const cb = h('input', { type: 'checkbox', checked: it.done, onchange: () => { it.done = cb.checked; haptic.tap(); save(); rerender(); if (T.items.every(i => i.done)) toast(tx('Bavul hazır, iyi yolculuklar!', 'All packed, have a great trip!')); } });
      return h('div', { class: 'chk' + (it.done ? ' done' : '') }, cb, h('div', { class: 'tx' }, h('b', {}, it.n)), h('button', { class: 'ib', html: ICON.trash, onclick: () => { T.items = T.items.filter(x => x.id !== it.id); save(); rerender(); } }));
    })); });
  page.append(box, h('div', { class: 'row2' }, shareBtn(() => `${T.name}\n` + T.items.filter(i => !i.done).map(i => '☐ ' + i.n).join('\n')),
    btn(tx('İşaretleri sıfırla', 'Uncheck all'), () => { T.items.forEach(i => i.done = false); save(); rerender(); }, 'ghost')));
}

function renderTrips(page) {
  const S = app.S, e = { name: '', date: '', types: [] };
  const typeBox = h('div', { class: 'chips' }, ...TYPES.map(([k, emo, a, b]) => { const c = h('button', { class: 'chip' }, `${emo} ${tx(a, b)}`); c.onclick = () => { const i = e.types.indexOf(k); i >= 0 ? e.types.splice(i, 1) : e.types.push(k); c.classList.toggle('on'); }; return c; }));
  page.append(card(tx('Yeni seyahat', 'New trip'), textField(tx('Nereye?', 'Where to?'), '', v => e.name = v, { ph: tx('Antalya, Uludağ, Roma…', 'Antalya, Rome…') }),
    textField(tx('Gidiş tarihi (isteğe bağlı)', 'Departure date (optional)'), '', v => e.date = v, { type: 'date' }),
    h('span', { class: 'fl' }, tx('Yolculuk türü (birden çok seçilebilir)', 'Trip type (choose any)')), typeBox,
    btn(tx('Listeyi oluştur', 'Create list'), () => { const id = Date.now(); S.trips.unshift({ id, name: e.name.trim() || tx('Seyahat', 'Trip'), date: e.date, items: buildItems(e.types) }); S.active = id; save(); selectTab(0); })));
  if (!S.trips.length) return;
  const list = h('div', { class: 'list' });
  S.trips.forEach(t => list.append(h('div', { class: 'item' + (t.id === S.active ? ' on' : ''), onclick: () => { S.active = t.id; save(); selectTab(0); } }, h('div', { class: 'ic', html: ICONS.trips }),
    h('div', { class: 'tx' }, h('b', {}, t.name), h('small', {}, (t.date ? fmt.date(t.date) + ' · ' : '') + tx(`${t.items.filter(i => i.done).length}/${t.items.length} hazır`, `${t.items.filter(i => i.done).length}/${t.items.length} packed`))),
    h('button', { class: 'ib', html: ICON.trash, onclick: async ev => { ev.stopPropagation(); if (await confirmBox(tx(`"${t.name}" silinsin mi?`, `Delete "${t.name}"?`), tx('Sil', 'Delete'))) { S.trips = S.trips.filter(x => x.id !== t.id); if (S.active === t.id) S.active = S.trips[0]?.id; save(); rerender(); } } }))));
  page.append(list);
}

startApp({
  id: 'bavul', title: { tr: 'Seyahat Listesi', en: 'Packing List' }, color: '#0284c7', color2: '#0369a1', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/bavul/gizlilik.html',
  defaults: { trips: [], active: null },
  tabs: [
    { id: 'trip', icon: ICONS.bag, label: { tr: 'Bavulum', en: 'My bag' }, render: renderTrip },
    { id: 'trips', icon: ICONS.trips, label: { tr: 'Seyahatlerim', en: 'My trips' }, render: renderTrips }
  ]
});
