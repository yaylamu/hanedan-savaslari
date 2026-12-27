// İndirim Hesaplama — indirimli fiyat, çoklu indirim, ters hesap ve sepet
import { startApp, app, save, h, card, numField, seg, big, rows, btn, shareBtn, toast, empty, fmt, ICON, rerender, confirmBox } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M21.4 11.6 12.4 2.6A2 2 0 0 0 11 2H4a2 2 0 0 0-2 2v7c0 .55.22 1.05.59 1.42l9 9a2 2 0 0 0 2.82 0l7-7a2 2 0 0 0 0-2.82zM6.5 8A1.5 1.5 0 1 1 8 6.5 1.5 1.5 0 0 1 6.5 8z"/></svg>',
  tag: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M21.4 11.6 12.4 2.6A2 2 0 0 0 11 2H4a2 2 0 0 0-2 2v7c0 .55.22 1.05.59 1.42l9 9a2 2 0 0 0 2.82 0l7-7a2 2 0 0 0 0-2.82zM6.5 8A1.5 1.5 0 1 1 8 6.5 1.5 1.5 0 0 1 6.5 8z"/></svg>',
  multi: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 4h10v2H7zm-2 4h14v2H5zm-2 4h18v8H3z"/></svg>',
  rev: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 4V1L8 5l4 4V6a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/></svg>',
  cart: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 18a2 2 0 1 0 2 2 2 2 0 0 0-2-2zm10 0a2 2 0 1 0 2 2 2 2 0 0 0-2-2zM5.2 4H2V2h4.5l.9 2H21l-3.6 8H8.1l-1 2H19v2H4l2.2-4.3z"/></svg>'
};
const chips = (vals, cur, on, suf = '%') => h('div', { class: 'chips' }, ...vals.map(v => h('button', { class: 'chip' + (cur === v ? ' on' : ''), onclick: () => on(v) }, (suf === '%' ? '%' + v : v + suf))));

/* ---------- Basit indirim ---------- */
function renderSimple(page) {
  const f = app.S.simple, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.price > 0)) { out.append(card(null, h('p', { class: 'muted center' }, tx('Ürünün etiket fiyatını girin.', 'Enter the original price.')))); return; }
    const disc = f.mode === 'pct' ? f.price * (f.pct || 0) / 100 : Math.min(f.price, f.amt || 0);
    const final = f.price - disc, pct = disc / f.price * 100;
    out.append(card(null,
      big(tx('İndirimli fiyat', 'Sale price'), fmt.money(final), tx(`%${fmt.num(pct, 1)} indirim`, `${fmt.num(pct, 1)}% off`)),
      rows([[tx('Etiket fiyatı', 'Original price'), fmt.money(f.price)], [tx('Kazancınız', 'You save'), fmt.money(disc), 'hl'], [tx('Ödeyeceğiniz', 'You pay'), fmt.money(final)]]),
      shareBtn(() => tx(`Etiket: ${fmt.money(f.price)}\nİndirim: %${fmt.num(pct, 1)} (${fmt.money(disc)})\nYeni fiyat: ${fmt.money(final)}`, `Original: ${fmt.money(f.price)}\nDiscount: ${fmt.num(pct, 1)}% (${fmt.money(disc)})\nSale price: ${fmt.money(final)}`))));
  };
  page.append(card(null,
    numField(tx('Etiket fiyatı', 'Original price'), fmt.num(f.price), v => { f.price = v; update(); }, { suffix: '₺', money: true }),
    seg([{ v: 'pct', t: tx('Yüzde', 'Percent') }, { v: 'amt', t: tx('Tutar', 'Amount') }], f.mode, v => { f.mode = v; rerender(); }),
    f.mode === 'pct'
      ? [numField(tx('İndirim oranı', 'Discount'), fmt.num(f.pct), v => { f.pct = v; update(); }, { prefix: '%' }), chips([10, 15, 20, 25, 30, 40, 50, 70], f.pct, v => { f.pct = v; rerender(); })]
      : numField(tx('İndirim tutarı', 'Discount amount'), fmt.num(f.amt), v => { f.amt = v; update(); }, { suffix: '₺', money: true })
  ), out);
  update();
}

/* ---------- Çoklu indirim (ard arda) ---------- */
function renderMulti(page) {
  const f = app.S.multi, out = h('div'), list = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.price > 0)) return;
    let p = f.price; const steps = [];
    f.d.forEach((d, i) => { const before = p; p = p * (1 - (d || 0) / 100); steps.push([tx(`${i + 1}. indirim %${fmt.num(d)}`, `Discount ${i + 1}: ${fmt.num(d)}%`), fmt.money(p)]); });
    const tot = (1 - p / f.price) * 100;
    const naive = f.d.reduce((s, d) => s + (d || 0), 0);
    out.append(card(null, big(tx('Son fiyat', 'Final price'), fmt.money(p), tx(`Toplam indirim %${fmt.num(tot, 2)}`, `Total discount ${fmt.num(tot, 2)}%`)),
      rows([...steps, [tx('Toplam kazanç', 'Total savings'), fmt.money(f.price - p), 'hl']]),
      f.d.length > 1 ? h('p', { class: 'muted small' }, tx(`Ard arda indirimler toplanmaz: %${fmt.num(naive)} değil, toplam %${fmt.num(tot, 2)} indirim yapılır.`, `Stacked discounts don't add up: it's ${fmt.num(tot, 2)}% in total, not ${fmt.num(naive)}%.`)) : null));
  };
  const draw = () => {
    list.innerHTML = '';
    f.d.forEach((d, i) => list.append(h('div', { class: 'cmph' }, numField(tx(`${i + 1}. indirim`, `Discount ${i + 1}`), fmt.num(d), v => { f.d[i] = v; update(); }, { prefix: '%' }),
      f.d.length > 1 ? h('button', { class: 'ib', html: ICON.trash, onclick: () => { f.d.splice(i, 1); draw(); update(); } }) : null)));
    if (f.d.length < 5) list.append(btn(tx('+ İndirim ekle', '+ Add discount'), () => { f.d.push(10); draw(); update(); }, 'ghost'));
  };
  page.append(card(null, numField(tx('Etiket fiyatı', 'Original price'), fmt.num(f.price), v => { f.price = v; update(); }, { suffix: '₺', money: true }), list), out);
  draw(); update();
}

/* ---------- Ters hesap: indirim oranı / eski fiyat ---------- */
function renderReverse(page) {
  const f = app.S.rev, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (f.mode === 'rate') {
      if (!(f.old > 0) || !(f.now >= 0)) return;
      const pct = (1 - f.now / f.old) * 100;
      out.append(card(null, big(pct >= 0 ? tx('İndirim oranı', 'Discount rate') : tx('Zam oranı', 'Price increase'), '%' + fmt.num(Math.abs(pct), 2), fmt.money(Math.abs(f.old - f.now)) + (pct >= 0 ? tx(' daha ucuz', ' cheaper') : tx(' daha pahalı', ' more expensive')))));
    } else {
      if (!(f.now > 0) || !(f.pct > 0 && f.pct < 100)) return;
      const old = f.now / (1 - f.pct / 100);
      out.append(card(null, big(tx('İndirimsiz fiyat', 'Original price'), fmt.money(old), tx(`%${fmt.num(f.pct)} indirimle ${fmt.money(f.now)}`, `${fmt.money(f.now)} after ${fmt.num(f.pct)}% off`))));
    }
  };
  page.append(card(null,
    seg([{ v: 'rate', t: tx('Oranı bul', 'Find rate') }, { v: 'old', t: tx('Eski fiyatı bul', 'Find original') }], f.mode, v => { f.mode = v; rerender(); }),
    f.mode === 'rate'
      ? h('div', { class: 'row2' }, numField(tx('Eski fiyat', 'Old price'), fmt.num(f.old), v => { f.old = v; update(); }, { suffix: '₺', money: true }), numField(tx('Yeni fiyat', 'New price'), fmt.num(f.now), v => { f.now = v; update(); }, { suffix: '₺', money: true }))
      : h('div', { class: 'row2' }, numField(tx('İndirimli fiyat', 'Sale price'), fmt.num(f.now), v => { f.now = v; update(); }, { suffix: '₺', money: true }), numField(tx('İndirim', 'Discount'), fmt.num(f.pct), v => { f.pct = v; update(); }, { prefix: '%' }))
  ), out);
  update();
}

/* ---------- Sepet ---------- */
function renderCart(page) {
  const S = app.S;
  const tot = S.cart.reduce((a, it) => { const fp = it.price * (1 - (it.pct || 0) / 100) * (it.qty || 1); a.o += it.price * (it.qty || 1); a.f += fp; return a; }, { o: 0, f: 0 });
  const form = { name: '', price: NaN, pct: 20, qty: 1 };
  page.append(card(tx('Ürün ekle', 'Add item'),
    h('input', { class: 'nameIn', placeholder: tx('Ürün adı (isteğe bağlı)', 'Item name (optional)'), oninput: e => form.name = e.target.value }),
    h('div', { class: 'row3' },
      numField(tx('Fiyat', 'Price'), '', v => form.price = v, { suffix: '₺' }),
      numField(tx('İndirim', 'Discount'), '20', v => form.pct = v, { prefix: '%' }),
      numField(tx('Adet', 'Qty'), '1', v => form.qty = v, { int: true })),
    btn(tx('Sepete ekle', 'Add to cart'), () => {
      if (!(form.price > 0)) return toast(tx('Fiyat girin', 'Enter a price'));
      S.cart.push({ id: Date.now(), name: form.name || tx('Ürün', 'Item') + ' ' + (S.cart.length + 1), price: form.price, pct: form.pct || 0, qty: Math.max(1, Math.round(form.qty || 1)) });
      save(); rerender();
    })));
  if (!S.cart.length) return page.append(empty(ICONS.cart, tx('Alışverişte ürünleri ekleyin, toplam indirimli tutarı görün.', 'Add items while shopping to see your discounted total.')));
  const list = h('div', { class: 'list' });
  S.cart.forEach((it, i) => list.append(h('div', { class: 'item' },
    h('div', { class: 'ic' }, '%'),
    h('div', { class: 'tx' }, h('b', {}, it.name), h('small', {}, `${it.qty} × ${fmt.money(it.price)} · %${fmt.num(it.pct)}`)),
    h('div', { class: 'rt' }, fmt.money(it.price * (1 - it.pct / 100) * it.qty)),
    h('button', { class: 'ib', html: ICON.trash, onclick: () => { S.cart.splice(i, 1); save(); rerender(); } }))));
  page.append(card(null, big(tx('Sepet toplamı', 'Cart total'), fmt.money(tot.f), tx(`${fmt.money(tot.o - tot.f)} kazanç`, `${fmt.money(tot.o - tot.f)} saved`)),
    rows([[tx('İndirimsiz toplam', 'Before discounts'), fmt.money(tot.o)], [tx('Ortalama indirim', 'Average discount'), '%' + fmt.num((1 - tot.f / tot.o) * 100, 1)]])), list,
    btn(tx('Sepeti temizle', 'Clear cart'), async () => { if (await confirmBox(tx('Sepet temizlensin mi?', 'Clear the cart?'), tx('Temizle', 'Clear'))) { S.cart = []; save(); rerender(); } }, 'ghost'));
}

startApp({
  id: 'indirim', title: { tr: 'İndirim Hesaplama', en: 'Discount Calculator' }, color: '#e11d48', color2: '#be123c', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/indirim/gizlilik.html',
  defaults: { simple: { price: 1000, mode: 'pct', pct: 20, amt: 100 }, multi: { price: 1000, d: [30, 20] }, rev: { mode: 'rate', old: 1200, now: 900, pct: 25 }, cart: [] },
  tabs: [
    { id: 'simple', icon: ICONS.tag, label: { tr: 'İndirim', en: 'Discount' }, render: renderSimple },
    { id: 'multi', icon: ICONS.multi, label: { tr: 'Çoklu', en: 'Stacked' }, render: renderMulti },
    { id: 'rev', icon: ICONS.rev, label: { tr: 'Ters hesap', en: 'Reverse' }, render: renderReverse },
    { id: 'cart', icon: ICONS.cart, label: { tr: 'Sepet', en: 'Cart' }, render: renderCart }
  ]
});
