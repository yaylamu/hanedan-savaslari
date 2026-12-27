// Kura Çekme — isim listesinden kura, takım oluşturma, rastgele sayı, yazı-tura ve zar
import { startApp, app, save, h, card, numField, seg, big, btn, fmt, rerender, shareBtn, toast, textField } from './ui.js';
import { tx } from './i18n.js';
import { haptic } from './platform.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2.5 3A1.5 1.5 0 1 0 9 7.5 1.5 1.5 0 0 0 7.5 6zm9 0A1.5 1.5 0 1 0 18 7.5 1.5 1.5 0 0 0 16.5 6zM12 10.5a1.5 1.5 0 1 0 1.5 1.5 1.5 1.5 0 0 0-1.5-1.5zM7.5 15A1.5 1.5 0 1 0 9 16.5 1.5 1.5 0 0 0 7.5 15zm9 0a1.5 1.5 0 1 0 1.5 1.5 1.5 1.5 0 0 0-1.5-1.5z"/></svg>',
  draw: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 4h16v4H4zm1 6h14v10H5zm4 2v2h6v-2z"/></svg>',
  team: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M9 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm7 0a3 3 0 1 0-3-3 3 3 0 0 0 3 3zM9 13c-3 0-7 1.5-7 4v3h14v-3c0-2.5-4-4-7-4zm7 0h-1a4.6 4.6 0 0 1 3 4v3h4v-3c0-2.2-3.5-4-6-4z"/></svg>',
  num: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M10 3 9 8H5v2h3.6l-.8 4H4v2h3.4l-1 5h2l1-5h4l-1 5h2l1-5H19v-2h-3.2l.8-4H20V8h-3l1-5h-2l-1 5h-4l1-5zm.6 7h4l-.8 4h-4z"/></svg>',
  dice: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2.5 3A1.5 1.5 0 1 0 9 7.5 1.5 1.5 0 0 0 7.5 6zm9 9a1.5 1.5 0 1 0 1.5 1.5 1.5 1.5 0 0 0-1.5-1.5zM12 10.5a1.5 1.5 0 1 0 1.5 1.5 1.5 1.5 0 0 0-1.5-1.5z"/></svg>'
};
// Kriptografik rastgelelik
const rnd = n => { const a = new Uint32Array(1); const lim = Math.floor(0x100000000 / n) * n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const names = s => s.split(/[\n,]+/).map(x => x.trim()).filter(Boolean);
// Kısa "çekiliyor" animasyonu
function spin(el, pool, final, ms = 1200) {
  return new Promise(res => { const t0 = performance.now(); const tick = () => { const p = (performance.now() - t0) / ms; if (p >= 1) { el.textContent = final; haptic.good(); return res(); } el.textContent = pool[rnd(pool.length)]; haptic.tap(); setTimeout(tick, 40 + p * 160); }; tick(); });
}

function renderDraw(page) {
  const f = app.S.draw, out = h('div');

  page.append(card(null, textField(tx('Katılımcılar (her satıra bir isim)', 'Participants (one per line)'), f.text, v => { f.text = v; save(); }, { area: true, rows: 6, ph: 'Ali\nAyşe\nMehmet' }),
    h('div', { class: 'row2' }, numField(tx('Kazanan sayısı', 'Winners'), f.k, v => { f.k = Math.max(1, Math.round(v || 1)); save(); }, { int: true }),
      seg([{ v: false, t: tx('Tekrar yok', 'No repeats') }, { v: true, t: tx('Tekrar olabilir', 'Allow repeats') }], f.rep, v => { f.rep = v; save(); })),
    btn(tx('Kurayı çek', 'Draw'), async () => {
      const L = names(f.text); if (!L.length) return toast(tx('İsim girin', 'Enter names'));
      const k = f.rep ? f.k : Math.min(f.k, L.length), win = f.rep ? Array.from({ length: k }, () => L[rnd(L.length)]) : shuffle(L).slice(0, k);
      out.innerHTML = ''; const b = h('b', { class: 'drawn' }, '…'); out.append(card(null, h('div', { class: 'big' }, h('span', {}, tx('Kazanan', 'Winner')), b)));
      await spin(b, L, win[0]);
      if (k > 1) out.firstChild.append(h('ol', {}, ...win.map(w => h('li', {}, w))));
      app.S.hist.unshift({ at: Date.now(), win }); app.S.hist = app.S.hist.slice(0, 30); save();
      out.firstChild.append(shareBtn(() => tx('Kura sonucu:\n', 'Draw result:\n') + win.map((w, i) => `${i + 1}. ${w}`).join('\n')));
    })), out);
  if (app.S.hist.length) page.append(card(tx('Son kuralar', 'Recent draws'), ...app.S.hist.slice(0, 5).map(x => h('p', {}, h('small', { class: 'muted' }, fmt.date(x.at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' · '), x.win.join(', ')))));
}

function renderTeam(page) {
  const f = app.S.team, out = h('div');
  page.append(card(null, textField(tx('Oyuncular (her satıra bir isim)', 'Players (one per line)'), f.text, v => { f.text = v; save(); }, { area: true, rows: 6 }),
    seg([{ v: 'n', t: tx('Takım sayısı', 'No. of teams') }, { v: 's', t: tx('Takım başı kişi', 'Per team') }], f.mode, v => { f.mode = v; save(); rerender(); }),
    numField(f.mode === 'n' ? tx('Takım sayısı', 'Teams') : tx('Kişi sayısı', 'Players per team'), f.n, v => { f.n = Math.max(1, Math.round(v || 2)); save(); }, { int: true }),
    btn(tx('Takımları oluştur', 'Make teams'), () => {
      const L = shuffle(names(f.text)); if (L.length < 2) return toast(tx('En az 2 isim girin', 'Enter at least 2 names'));
      const n = f.mode === 'n' ? Math.min(f.n, L.length) : Math.ceil(L.length / f.n), T = Array.from({ length: n }, () => []);
      L.forEach((p, i) => T[i % n].push(p));
      out.innerHTML = '';
      out.append(...T.map((t, i) => card(tx(`${i + 1}. Takım`, `Team ${i + 1}`), h('p', {}, t.join(' · ')))), shareBtn(() => T.map((t, i) => tx(`${i + 1}. Takım: `, `Team ${i + 1}: `) + t.join(', ')).join('\n')));
      haptic.good();
    })), out);
}

function renderNum(page) {
  const f = app.S.num, out = h('div');
  page.append(card(null, h('div', { class: 'row3' }, numField(tx('En az', 'Min'), f.a, v => { f.a = Math.round(v); save(); }, { int: true }), numField(tx('En çok', 'Max'), f.b, v => { f.b = Math.round(v); save(); }, { int: true }), numField(tx('Adet', 'Count'), f.c, v => { f.c = Math.max(1, Math.round(v || 1)); save(); }, { int: true })),
    btn(tx('Sayı üret', 'Generate'), async () => {
      const a = Math.min(f.a, f.b), b = Math.max(f.a, f.b), span = b - a + 1; if (!(span > 0)) return;
      const c = Math.min(f.c, span), set = new Set(); while (set.size < c) set.add(a + rnd(span));
      const res = [...set].sort((x, y) => x - y);
      out.innerHTML = ''; const el = h('b', {}, '…'); out.append(card(null, h('div', { class: 'big' }, h('span', {}, tx('Sonuç', 'Result')), el)));
      await spin(el, Array.from({ length: 20 }, () => String(a + rnd(span))), res.join(' · '), 900);
    })), out);
}

function renderFun(page) {
  const out = h('div');
  const coin = h('b', {}, '🪙'), dice = h('b', {}, '🎲');
  page.append(card(tx('Yazı tura', 'Coin flip'), h('div', { class: 'big' }, coin),
    btn(tx('At', 'Flip'), () => spin(coin, [tx('Yazı', 'Tails'), tx('Tura', 'Heads')], rnd(2) ? tx('Yazı', 'Tails') : tx('Tura', 'Heads'), 900))),
    card(tx('Zar', 'Dice'), seg([1, 2, 3].map(v => ({ v, t: tx(`${v} zar`, `${v} dice`) })), app.S.dice, v => { app.S.dice = v; save(); }), h('div', { class: 'big' }, dice),
      btn(tx('Zar at', 'Roll'), () => { const F = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅']; const r = Array.from({ length: app.S.dice }, () => rnd(6)); spin(dice, F, r.map(x => F[x]).join(' ') + (r.length > 1 ? `  = ${r.reduce((s, x) => s + x + 1, 0)}` : ''), 800); })), out);
}

startApp({
  id: 'kura', title: { tr: 'Kura Çekme', en: 'Random Picker' }, color: '#d97706', color2: '#b45309', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/kura/gizlilik.html',
  defaults: { draw: { text: '', k: 1, rep: false }, team: { text: '', mode: 'n', n: 2 }, num: { a: 1, b: 100, c: 1 }, dice: 2, hist: [] },
  tabs: [
    { id: 'draw', icon: ICONS.draw, label: { tr: 'Kura', en: 'Draw' }, render: renderDraw },
    { id: 'team', icon: ICONS.team, label: { tr: 'Takım', en: 'Teams' }, render: renderTeam },
    { id: 'num', icon: ICONS.num, label: { tr: 'Sayı', en: 'Number' }, render: renderNum },
    { id: 'fun', icon: ICONS.dice, label: { tr: 'Zar / Para', en: 'Dice / Coin' }, render: renderFun }
  ]
});
