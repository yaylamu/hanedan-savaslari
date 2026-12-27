// Alışveriş Listesi — reyonlara göre otomatik gruplanan listeler, miktar ve fiyat, birden çok liste, sık alınanlar
import { startApp, app, save, selectTab, h, card, btn, fmt, ICON, rerender, shareBtn, toast, empty, confirmBox, sheet, closeSheet, textField, numField, big, rows } from './ui.js';
import { tx } from './i18n.js';
import { haptic } from './platform.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M7 18a2 2 0 1 0 2 2 2 2 0 0 0-2-2zm10 0a2 2 0 1 0 2 2 2 2 0 0 0-2-2zM5.2 4H2V2h4.5l.9 2H21l-3.6 8H8.1l-1 2H19v2H4l2.2-4.3z"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 5h2v2H3zm4 0h14v2H7zM3 11h2v2H3zm4 0h14v2H7zm-4 6h2v2H3zm4 0h14v2H7z"/></svg>',
  lists: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 4h12v2H4zm0 4h12v2H4zm0 4h8v2H4zm14-2v4h4v2h-4v4h-2v-4h-4v-2h4v-4z"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="m12 2 3 6.6 7 .7-5.3 4.8 1.6 7L12 17.5 5.7 21l1.6-7L2 9.3l7-.7z"/></svg>'
};
// Reyonlar ve anahtar kelimeler (ürün adına göre otomatik gruplama)
const AISLES = [
  ['meyve', '🍎', 'Meyve & Sebze', 'Fruit & Veg', 'elma armut muz portakal mandalina limon üzüm çilek karpuz kavun domates salatalık biber patlıcan kabak soğan sarımsak patates havuç marul maydanoz dereotu nane roka ıspanak lahana brokoli karnabahar mantar avokado kivi nar ayva erik şeftali kiraz vişne fasulye bezelye pırasa turp'],
  ['et', '🥩', 'Et & Tavuk & Balık', 'Meat & Fish', 'et kıyma tavuk göğüs but kanat pirzola biftek kuşbaşı sucuk sosis salam pastırma hindi balık somon hamsi levrek çipura ton köfte ciğer'],
  ['sut', '🥛', 'Süt & Kahvaltılık', 'Dairy & Breakfast', 'süt yoğurt ayran peynir kaşar beyaz lor tereyağı kaymak yumurta zeytin bal reçel tahin pekmez krema labne çökelek kefir nutella'],
  ['firin', '🍞', 'Fırın', 'Bakery', 'ekmek simit poğaça lavaş yufka bazlama pide tost kek kruvasan galeta'],
  ['kuru', '🍝', 'Bakliyat & Temel Gıda', 'Pantry', 'makarna pirinç bulgur mercimek nohut un şeker tuz yağ zeytinyağı salça sirke irmik nişasta maya baharat karabiber pul kimyon çay kahve konserve sos ketçap mayonez hardal mısır gevreği yulaf'],
  ['atistirma', '🍫', 'Atıştırmalık & İçecek', 'Snacks & Drinks', 'çikolata bisküvi gofret cips kraker kuruyemiş fındık ceviz badem fıstık lokum su soda kola gazoz meyve suyu şalgam enerji dondurma'],
  ['temizlik', '🧽', 'Temizlik', 'Cleaning', 'deterjan bulaşık çamaşır yumuşatıcı çamaşır suyu sabun sünger çöp poşeti peçete kağıt havlu tuvalet kağıdı cam temizleyici yüzey temizleyici kireç'],
  ['kisisel', '🧴', 'Kişisel Bakım', 'Personal Care', 'şampuan duş jeli diş macunu diş fırçası deodorant tıraş jilet krem ped bez ıslak mendil pamuk losyon parfüm saç'],
  ['diger', '🛒', 'Diğer', 'Other', '']
];
const norm = s => s.toLocaleLowerCase('tr').trim();
const aisleOf = name => { const n = norm(name); for (const a of AISLES) if (a[4] && a[4].split(' ').some(k => n.includes(k))) return a[0]; return 'diger'; };
const cur = () => app.S.lists.find(l => l.id === app.S.active) || app.S.lists[0];

function addItem(name, qty = '', price = 0) {
  const L = cur(); name = name.trim(); if (!name) return;
  const ex = L.items.find(i => norm(i.n) === norm(name) && !i.done);
  if (ex) { toast(tx('Listede zaten var', 'Already on the list')); return; }
  L.items.push({ id: Date.now() + Math.random(), n: name, q: qty, p: price, a: aisleOf(name), done: false });
  const f = app.S.freq; f[norm(name)] = { n: name, c: (f[norm(name)]?.c || 0) + 1 };
  save();
}

function editItem(it) {
  sheet(tx('Ürün', 'Item'), b => {
    const e = { ...it };
    b.append(textField(tx('Ad', 'Name'), e.n, v => e.n = v), h('div', { class: 'row2' }, textField(tx('Miktar', 'Qty'), e.q, v => e.q = v, { ph: tx('2 kg, 1 paket…', '2 kg, 1 pack…') }), numField(tx('Fiyat', 'Price'), e.p ? fmt.num(e.p) : '', v => e.p = v || 0, { suffix: '₺' })),
      btn(tx('Kaydet', 'Save'), () => { Object.assign(it, e, { a: aisleOf(e.n) }); save(); closeSheet(); rerender(); }),
      btn(tx('Sil', 'Delete'), () => { const L = cur(); L.items = L.items.filter(x => x.id !== it.id); save(); closeSheet(); rerender(); }, 'ghost'));
  });
}

function renderList(page) {
  const L = cur();
  const inp = h('input', { class: 'nameIn', placeholder: tx('Ürün ekle (örn. süt, 2 ekmek)', 'Add item (e.g. milk)'), enterkeyhint: 'done' });
  const go = () => { const v = inp.value; if (!v.trim()) return; const m = v.match(/^(\d+[.,]?\d*\s*(kg|g|gr|lt|l|adet|paket|kutu)?)\s+(.+)$/i); m ? addItem(m[3], m[1]) : addItem(v); inp.value = ''; rerender(); setTimeout(() => document.querySelector('.nameIn')?.focus(), 30); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  page.append(card(null, h('div', { class: 'big' }, h('span', {}, L.name)), h('div', { class: 'cmph' }, inp, btn('+', go))));
  const sugg = Object.values(app.S.freq).sort((a, b) => b.c - a.c).filter(f => !L.items.some(i => norm(i.n) === norm(f.n) && !i.done)).slice(0, 8);
  if (sugg.length) page.append(h('div', { class: 'chips' }, ...sugg.map(f => h('button', { class: 'chip', onclick: () => { addItem(f.n); rerender(); } }, '+ ' + f.n))));
  if (!L.items.length) return page.append(empty(ICONS.list, tx('Ürünleri yazın; uygulama onları reyonlara göre otomatik gruplar. Markette aldıkça işaretleyin.', 'Type items and they are grouped by aisle automatically. Tick them off as you shop.')));
  const open = L.items.filter(i => !i.done), done = L.items.filter(i => i.done);
  const box = h('div', { class: 'card', style: { padding: 0 } });
  AISLES.forEach(a => { const its = open.filter(i => i.a === a[0]); if (!its.length) return;
    box.append(h('div', { class: 'grp' }, `${a[1]} ${tx(a[2], a[3])}`), ...its.map(it => row(it))); });
  if (done.length) box.append(h('div', { class: 'grp' }, tx(`✓ Alınanlar (${done.length})`, `✓ Done (${done.length})`)), ...done.map(it => row(it)));
  page.append(box);
  const total = L.items.reduce((s, i) => s + (i.p || 0), 0), spent = done.reduce((s, i) => s + (i.p || 0), 0);
  if (total > 0) page.append(card(null, rows([[tx('Tahmini toplam', 'Estimated total'), fmt.money(total)], [tx('Sepetteki', 'In cart'), fmt.money(spent), 'hl']])));
  page.append(h('div', { class: 'row2' },
    shareBtn(() => `${L.name}\n` + open.map(i => `• ${i.n}${i.q ? ' (' + i.q + ')' : ''}`).join('\n')),
    done.length ? btn(tx('Alınanları temizle', 'Clear done'), () => { L.items = open; save(); rerender(); }, 'ghost') : h('span')));
}
function row(it) {
  const cb = h('input', { type: 'checkbox', checked: it.done, onchange: () => { it.done = cb.checked; haptic.tap(); save(); rerender(); } });
  return h('div', { class: 'chk' + (it.done ? ' done' : '') }, cb, h('div', { class: 'tx', onclick: () => editItem(it) }, h('b', {}, it.n), it.q || it.p ? h('small', { class: 'muted' }, [it.q, it.p ? fmt.money(it.p) : ''].filter(Boolean).join(' · ')) : null));
}

function renderLists(page) {
  const S = app.S, nameIn = h('input', { class: 'nameIn', placeholder: tx('Yeni liste adı (Market, Pazar, Bayram…)', 'New list name') });
  page.append(card(null, h('div', { class: 'cmph' }, nameIn, btn(tx('Oluştur', 'Create'), () => { const n = nameIn.value.trim(); if (!n) return; const id = Date.now(); S.lists.push({ id, name: n, items: [] }); S.active = id; save(); selectTab(0); }))));
  const list = h('div', { class: 'list' });
  S.lists.forEach(l => { const open = l.items.filter(i => !i.done).length;
    list.append(h('div', { class: 'item' + (l.id === S.active ? ' on' : ''), onclick: () => { S.active = l.id; save(); selectTab(0); } },
      h('div', { class: 'ic', html: ICONS.list }), h('div', { class: 'tx' }, h('b', {}, l.name), h('small', {}, tx(`${open} ürün kaldı · ${l.items.length} toplam`, `${open} left · ${l.items.length} total`))),
      S.lists.length > 1 ? h('button', { class: 'ib', html: ICON.trash, onclick: async e => { e.stopPropagation(); if (await confirmBox(tx(`"${l.name}" silinsin mi?`, `Delete "${l.name}"?`), tx('Sil', 'Delete'))) { S.lists = S.lists.filter(x => x.id !== l.id); if (S.active === l.id) S.active = S.lists[0].id; save(); rerender(); } } }) : null)); });
  page.append(list);
}

function renderFreq(page) {
  const F = Object.values(app.S.freq).sort((a, b) => b.c - a.c);
  if (!F.length) return page.append(empty(ICONS.star, tx('Sık aldığınız ürünler burada birikir; tek dokunuşla listeye ekleyin.', 'Items you buy often collect here; add them back in one tap.')));
  page.append(card(tx('Sık alınanlar', 'Frequently bought'), h('div', { class: 'chips' }, ...F.map(f => h('button', { class: 'chip', onclick: () => { addItem(f.n); toast(tx(`${f.n} eklendi`, `${f.n} added`)); } }, `${f.n} · ${f.c}`)))),
    btn(tx('Geçmişi temizle', 'Clear history'), async () => { if (await confirmBox(tx('Sık alınanlar silinsin mi?', 'Clear history?'), tx('Temizle', 'Clear'))) { app.S.freq = {}; save(); rerender(); } }, 'ghost'));
}

startApp({
  id: 'alisveris', title: { tr: 'Alışveriş Listesi', en: 'Shopping List' }, color: '#059669', color2: '#047857', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/alisveris/gizlilik.html',
  defaults: { lists: [{ id: 1, name: 'Market', items: [] }], active: 1, freq: {} },
  tabs: [
    { id: 'list', icon: ICONS.list, label: { tr: 'Liste', en: 'List' }, render: renderList },
    { id: 'lists', icon: ICONS.lists, label: { tr: 'Listelerim', en: 'My lists' }, render: renderLists },
    { id: 'freq', icon: ICONS.star, label: { tr: 'Sık alınan', en: 'Frequent' }, render: renderFreq }
  ]
});
