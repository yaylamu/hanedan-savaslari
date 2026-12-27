// Su İçme Hatırlatıcı — kişiye göre günlük hedef, tek dokunuşla kayıt, hatırlatma bildirimleri, haftalık geçmiş
import { startApp, app, save, h, card, numField, seg, big, rows, btn, fmt, rerender, toast, textField } from './ui.js';
import { tx, getLang } from './i18n.js';
import { haptic, notify } from './platform.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 2s7 7.6 7 12.5A7 7 0 0 1 5 14.5C5 9.6 12 2 12 2z"/></svg>',
  drop: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2s7 7.6 7 12.5A7 7 0 0 1 5 14.5C5 9.6 12 2 12 2z"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6v-5c0-3.1-1.6-5.6-4.5-6.3V4a1.5 1.5 0 0 0-3 0v.7C7.6 5.4 6 7.9 6 11v5l-2 2v1h16v-1z"/></svg>',
  chart: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 20V10h4v10zm6 0V4h4v16zm6 0v-7h4v7z"/></svg>'
};
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const goalOf = p => Math.round((p.kg * 33 + (p.active ? 500 : 0) + (p.hot ? 400 : 0)) / 50) * 50;

function today() { const S = app.S, k = dayKey(); if (!S.log[k]) S.log[k] = []; return S.log[k]; }
function drink(ml) {
  const T = today(); T.push({ t: Date.now(), ml }); haptic.good(); save();
  const tot = T.reduce((s, x) => s + x.ml, 0), g = goalOf(app.S.p);
  if (tot >= g && tot - ml < g) toast(tx('Tebrikler, bugünkü hedefe ulaştın! 💧', 'Goal reached for today! 💧'), 2500);
  rerender();
}

function ring(pct) {
  const r = 100, c = 2 * Math.PI * r, off = c * (1 - Math.min(1, pct));
  return h('div', { html: `<svg class="ring" viewBox="0 0 240 240"><circle cx="120" cy="120" r="${r}" fill="none" stroke="var(--line,#e5e7eb)" stroke-width="18"/><circle cx="120" cy="120" r="${r}" fill="none" stroke="var(--accent)" stroke-width="18" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 120 120)" style="transition:stroke-dashoffset .5s"/><text x="120" y="118" text-anchor="middle" font-size="44" font-weight="800" fill="currentColor">${Math.round(pct * 100)}%</text><text x="120" y="150" text-anchor="middle" font-size="16" fill="currentColor" opacity=".6">${tx('hedefin', 'of goal')}</text></svg>` });
}

function renderToday(page) {
  const S = app.S, T = today(), tot = T.reduce((s, x) => s + x.ml, 0), g = goalOf(S.p);
  page.append(card(null, ring(tot / g), big(tx('Bugün', 'Today'), `${fmt.num(tot / 1000, 2)} / ${fmt.num(g / 1000, 1)} L`, tot >= g ? tx('Hedef tamam!', 'Goal done!') : tx(`${fmt.num(Math.ceil((g - tot) / S.cup))} ${S.cup} ml bardak daha`, `${fmt.num(Math.ceil((g - tot) / S.cup))} more ${S.cup} ml glasses`))));
  page.append(card(null, h('div', { class: 'chips', style: { justifyContent: 'center' } }, ...[[150, '☕'], [200, '🥛'], [330, '🥤'], [500, '🍶'], [750, '🧴']].map(([ml, e]) => h('button', { class: 'chip' + (S.cup === ml ? ' on' : ''), onclick: () => { S.cup = ml; save(); rerender(); } }, `${e} ${ml} ml`))),
    btn(tx(`+ ${S.cup} ml içtim`, `+ I drank ${S.cup} ml`), () => drink(S.cup))));
  if (T.length) {
    page.append(card(tx('Bugünkü kayıtlar', 'Today\'s log'), ...[...T].reverse().slice(0, 12).map((x, i) => h('div', { class: 'cmph' }, h('span', { style: { flex: 1 } }, `💧 ${x.ml} ml`), h('small', { class: 'muted' }, new Date(x.t).toLocaleTimeString(getLang() === 'en' ? 'en-GB' : 'tr-TR', { hour: '2-digit', minute: '2-digit' }))))
      , btn(tx('Son kaydı geri al', 'Undo last'), () => { T.pop(); save(); rerender(); }, 'ghost')));
  }
}

function buildTimes(r) {
  const out = [], [sh, sm] = r.start.split(':').map(Number), [eh, em] = r.end.split(':').map(Number);
  for (let m = sh * 60 + sm; m <= eh * 60 + em; m += r.every) out.push({ hour: Math.floor(m / 60), minute: m % 60 });
  return out.slice(0, 24);
}
async function applyReminders() {
  const r = app.S.rem; await notify.cancel(Array.from({ length: 30 }, (_, i) => 100 + i));
  if (!r.on) return;
  const ok = await notify.ask(); if (!ok) { r.on = false; save(); toast(tx('Bildirim izni verilmedi', 'Notification permission denied')); rerender(); return; }
  const msgs = [tx('Bir bardak su içme zamanı 💧', 'Time for a glass of water 💧'), tx('Su içmeyi unutma!', 'Don\'t forget to drink water!'), tx('Vücudun suya ihtiyaç duyuyor 💧', 'Your body needs water 💧')];
  await notify.schedule(buildTimes(r).map((on, i) => ({ id: 100 + i, title: tx('Su İçme Hatırlatıcı', 'Water Reminder'), body: msgs[i % msgs.length], on })));
}

function renderRemind(page) {
  const S = app.S, r = S.rem;
  page.append(card(tx('Hatırlatmalar', 'Reminders'),
    seg([{ v: true, t: tx('Açık', 'On') }, { v: false, t: tx('Kapalı', 'Off') }], r.on, async v => { r.on = v; save(); await applyReminders(); rerender(); }),
    h('div', { class: 'row2' }, textField(tx('Başlangıç', 'From'), r.start, v => { r.start = v; save(); }, { type: 'time' }), textField(tx('Bitiş', 'To'), r.end, v => { r.end = v; save(); }, { type: 'time' })),
    h('span', { class: 'fl' }, tx('Sıklık', 'Every')),
    seg([60, 90, 120, 180].map(m => ({ v: m, t: m < 120 ? tx(`${m} dk`, `${m} min`) : tx(`${m / 60} saat`, `${m / 60} h`) })), r.every, v => { r.every = v; save(); }),
    btn(tx('Kaydet', 'Save'), async () => { await applyReminders(); toast(r.on ? tx(`Günde ${buildTimes(r).length} hatırlatma ayarlandı`, `${buildTimes(r).length} reminders a day set`) : tx('Kaydedildi', 'Saved')); })),
    card(tx('Hedefim', 'My goal'),
      numField(tx('Kilo', 'Weight'), fmt.num(S.p.kg, 0), v => { S.p.kg = v || 70; save(); }, { suffix: 'kg' }),
      seg([{ v: false, t: tx('Normal gün', 'Normal day') }, { v: true, t: tx('Spor yapıyorum', 'I exercise') }], S.p.active, v => { S.p.active = v; save(); rerender(); }),
      seg([{ v: false, t: tx('Normal hava', 'Normal weather') }, { v: true, t: tx('Sıcak hava', 'Hot weather') }], S.p.hot, v => { S.p.hot = v; save(); rerender(); }),
      rows([[tx('Günlük hedef', 'Daily goal'), fmt.num(goalOf(S.p) / 1000, 2) + ' L', 'hl']]),
      h('p', { class: 'muted small' }, tx('Hedef kilo başına ~33 ml olarak hesaplanır. Böbrek ya da kalp hastalığınız varsa doktorunuzun önerdiği miktara uyun.', 'Goal ≈ 33 ml per kg. With kidney or heart conditions, follow your doctor\'s advice.'))));
}

function renderHistory(page) {
  const S = app.S, g = goalOf(S.p), days = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const tot = (S.log[dayKey(d)] || []).reduce((s, x) => s + x.ml, 0); days.push({ d, tot }); }
  const max = Math.max(g, ...days.map(x => x.tot));
  const W = 320, H = 160;
  const bars = days.map((x, i) => { const bh = x.tot / max * (H - 30), bx = 14 + i * 44; return `<rect x="${bx}" y="${H - 20 - bh}" width="28" height="${bh}" rx="6" fill="${x.tot >= g ? 'var(--accent)' : 'var(--accent)'}" opacity="${x.tot >= g ? 1 : 0.45}"/><text x="${bx + 14}" y="${H - 4}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".6">${x.d.toLocaleDateString(getLang() === 'en' ? 'en-GB' : 'tr-TR', { weekday: 'short' })}</text>`; }).join('');
  const gy = H - 20 - g / max * (H - 30);
  const avg = days.reduce((s, x) => s + x.tot, 0) / 7, hit = days.filter(x => x.tot >= g).length;
  let streak = 0; for (let i = 0; i < 365; i++) { const d = new Date(); d.setDate(d.getDate() - i); const tot = (S.log[dayKey(d)] || []).reduce((s, x) => s + x.ml, 0); if (tot >= g) streak++; else if (i > 0) break; }
  page.append(card(tx('Son 7 gün', 'Last 7 days'), h('div', { html: `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">${bars}<line x1="8" x2="${W - 8}" y1="${gy}" y2="${gy}" stroke="currentColor" stroke-dasharray="4 4" opacity=".35"/></svg>` }),
    rows([[tx('Günlük ortalama', 'Daily average'), fmt.num(avg / 1000, 2) + ' L'], [tx('Hedefe ulaşılan gün', 'Days on goal'), `${hit} / 7`], [tx('Seri', 'Streak'), tx(`${streak} gün`, `${streak} days`), 'hl']])));
}

startApp({
  id: 'su', title: { tr: 'Su İçme Hatırlatıcı', en: 'Water Reminder' }, color: '#0ea5e9', color2: '#0284c7', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/su/gizlilik.html',
  defaults: { p: { kg: 70, active: false, hot: false }, cup: 200, log: {}, rem: { on: false, start: '09:00', end: '22:00', every: 90 } },
  tabs: [
    { id: 'today', icon: ICONS.drop, label: { tr: 'Bugün', en: 'Today' }, render: renderToday },
    { id: 'rem', icon: ICONS.bell, label: { tr: 'Hatırlatma', en: 'Reminders' }, render: renderRemind },
    { id: 'hist', icon: ICONS.chart, label: { tr: 'Geçmiş', en: 'History' }, render: renderHistory }
  ]
});
