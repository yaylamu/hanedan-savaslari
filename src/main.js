// Kira Artış Hesaplama — TÜFE 12 aylık ortalamasına göre yasal üst sınır, yeni kira, sözleşme takibi ve yıllık plan
import { startApp, app, save, h, card, numField, rows, btn, fmt, ICON, rerender, big, shareBtn, empty, toast, textField, confirmBox } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 3 2 12h3v8h6v-6h2v6h6v-8h3zm4 5V4h2v5.6z"/></svg>',
  calc: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3 2 12h3v8h6v-6h2v6h6v-8h3z"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 2h2v2h6V2h2v2h3v18H4V4h3zm-1 8v10h12V10z"/></svg>',
  info: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-6h2zm0-8h-2V7h2z"/></svg>'
};
// Son açıklanan oran: TÜİK, 3 Aralık 2026 (Aralık 2026'da yenilenen sözleşmeler için)
const LATEST = { rate: 31.13, label: { tr: 'Aralık 2026', en: 'December 2026' } };

function renderCalc(page) {
  const f = app.S.f, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.rent > 0 && f.rate >= 0)) return;
    const inc = f.rent * f.rate / 100, nw = f.rent + inc;
    out.append(card(null, big(tx('Yeni kira (en fazla)', 'New rent (maximum)'), fmt.money(nw), tx(`%${fmt.num(f.rate, 2)} artış`, `${fmt.num(f.rate, 2)}% increase`)),
      rows([[tx('Mevcut kira', 'Current rent'), fmt.money(f.rent)], [tx('Artış tutarı', 'Increase'), fmt.money(inc), 'hl'], [tx('Yıllık toplam (yeni)', 'Yearly total (new)'), fmt.money(nw * 12)], [tx('Aylık fark', 'Monthly difference'), fmt.money(inc)]]),
      shareBtn(() => tx(`Mevcut kira: ${fmt.money(f.rent)}\nYasal artış: %${fmt.num(f.rate, 2)} (${fmt.money(inc)})\nYeni kira: ${fmt.money(nw)}`, `Current rent: ${fmt.money(f.rent)}\nIncrease: ${fmt.num(f.rate, 2)}% (${fmt.money(inc)})\nNew rent: ${fmt.money(nw)}`))));
  };
  page.append(card(null,
    numField(tx('Mevcut aylık kira', 'Current monthly rent'), fmt.num(f.rent), v => { f.rent = v; update(); }, { suffix: '₺', money: true }),
    numField(tx('Artış oranı (TÜFE 12 aylık ortalama)', 'Increase rate (12-month CPI average)'), fmt.num(f.rate, 2), v => { f.rate = v; update(); }, { prefix: '%', hint: tx(`${tx(LATEST.label.tr, LATEST.label.en)} için açıklanan yasal üst sınır %${fmt.num(LATEST.rate, 2)}`, `Legal cap for ${LATEST.label.en}: ${fmt.num(LATEST.rate, 2)}%`) }),
    btn(tx(`Güncel oranı kullan (%${fmt.num(LATEST.rate, 2)})`, `Use latest rate (${fmt.num(LATEST.rate, 2)}%)`), () => { f.rate = LATEST.rate; rerender(); }, 'ghost'),
    h('p', { class: 'muted small' }, tx('Oran her ay TÜİK enflasyon verisiyle güncellenir. Sözleşmenizin yenilendiği aya ait oranı kullanın.', 'The rate is updated monthly with official inflation data. Use the rate for your renewal month.'))), out);
  update();
}

function renderContracts(page) {
  const C = app.S.c, e = { name: '', rent: NaN, date: new Date().toISOString().slice(0, 10) };
  page.append(card(tx('Kira sözleşmesi ekle', 'Add a lease'),
    textField(tx('Ad (ev, dükkan, kiracı adı…)', 'Name (home, shop, tenant…)'), '', v => e.name = v),
    h('div', { class: 'row2' }, numField(tx('Aylık kira', 'Monthly rent'), '', v => e.rent = v, { suffix: '₺' }), textField(tx('Sözleşme başlangıcı', 'Lease start'), e.date, v => e.date = v, { type: 'date' })),
    btn(tx('Kaydet', 'Save'), () => { if (!(e.rent > 0) || !e.date) return toast(tx('Kira ve tarihi girin', 'Enter rent and date')); C.push({ id: Date.now(), name: e.name || tx('Kira', 'Lease'), rent: e.rent, date: e.date }); save(); rerender(); })));
  if (!C.length) return page.append(empty(ICONS.list, tx('Kiracıysanız ya da ev sahibiyseniz sözleşmelerinizi ekleyin; bir sonraki artış tarihini ve yeni kirayı görün.', 'Add your leases to see the next increase date and the new rent.')));
  const T = new Date(); T.setHours(0, 0, 0, 0);
  const list = h('div', { class: 'list' });
  C.forEach(c => { const s = new Date(c.date); const n = new Date(s); n.setFullYear(T.getFullYear()); if (n < T) n.setFullYear(n.getFullYear() + 1);
    const days = Math.round((n - T) / 864e5), years = n.getFullYear() - s.getFullYear(), nw = c.rent * (1 + app.S.f.rate / 100);
    list.append(h('div', { class: 'item' }, h('div', { class: 'ic', html: ICONS.calc }),
      h('div', { class: 'tx' }, h('b', {}, c.name), h('small', {}, tx(`Artış: ${fmt.date(n)} (${days} gün) · ${years}. yıl`, `Increase: ${fmt.date(n)} (${days} days) · year ${years}`)), years >= 5 ? h('small', { class: 'muted' }, tx('5 yılı doldu: kira tespit davası açılabilir.', '5 years passed: rent can be reassessed by court.')) : null),
      h('div', { class: 'rt' }, h('div', {}, fmt.money(c.rent)), h('small', { class: 'muted' }, '→ ' + fmt.money(nw))),
      h('button', { class: 'ib', html: ICON.trash, onclick: async () => { if (await confirmBox(tx('Silinsin mi?', 'Delete?'), tx('Sil', 'Delete'))) { app.S.c = C.filter(x => x.id !== c.id); save(); rerender(); } } }))); });
  page.append(list, h('p', { class: 'muted small' }, tx(`Yeni kira, Hesapla sekmesindeki %${fmt.num(app.S.f.rate, 2)} oranıyla gösterilir.`, `New rent uses the ${fmt.num(app.S.f.rate, 2)}% rate from the Calculate tab.`)));
}

function renderInfo(page) {
  const P = (t, e) => h('p', {}, tx(t, e));
  page.append(card(tx('Yasal kurallar', 'Legal rules'),
    P('Türk Borçlar Kanunu 344. maddeye göre konut ve çatılı iş yeri kiralarında yıllık artış, bir önceki kira yılındaki TÜFE\'nin 12 aylık ortalamasını geçemez.', 'Under Turkish Code of Obligations art. 344, yearly increases on residential and covered commercial leases cannot exceed the 12-month average CPI.'),
    P('Konut kiralarına uygulanan %25 geçici sınır 1 Temmuz 2024 itibarıyla sona erdi; artık doğrudan 12 aylık TÜFE ortalaması uygulanır.', 'The temporary 25% cap on residential rents ended on 1 July 2024; the 12-month CPI average applies directly.'),
    P('Sözleşmede daha düşük bir oran yazıyorsa o oran geçerlidir; üst sınırdan fazlası istenemez.', 'If the lease states a lower rate, that rate applies; more than the cap cannot be charged.'),
    P('5 yılı dolduran kira ilişkilerinde, emsal kira bedelleri dikkate alınarak hâkim tarafından yeni kira belirlenebilir (kira tespit davası).', 'After 5 years, a court can set a new rent based on comparable rents.'),
    P('Bu uygulama hukuki danışmanlık vermez; anlaşmazlıklarda bir avukata danışın.', 'This app is not legal advice; consult a lawyer in disputes.')));
}

startApp({
  id: 'kira', title: { tr: 'Kira Artış Hesaplama', en: 'Rent Increase Calculator' }, color: '#0369a1', color2: '#075985', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/kira/gizlilik.html',
  defaults: { f: { rent: 20000, rate: LATEST.rate }, c: [] },
  tabs: [
    { id: 'calc', icon: ICONS.calc, label: { tr: 'Hesapla', en: 'Calculate' }, render: renderCalc },
    { id: 'list', icon: ICONS.list, label: { tr: 'Sözleşmeler', en: 'Leases' }, render: renderContracts },
    { id: 'info', icon: ICONS.info, label: { tr: 'Kurallar', en: 'Rules' }, render: renderInfo }
  ]
});
