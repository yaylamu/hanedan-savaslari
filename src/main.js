// Odak Zamanlayıcı — Pomodoro: çalışma/mola döngüsü, bildirimle bitiş uyarısı, görev etiketi, günlük istatistik
import { startApp, app, save, h, card, numField, seg, btn, fmt, rerender, toast, textField, rows, big } from './ui.js';
import { tx } from './i18n.js';
import { haptic, notify } from './platform.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 4a9 9 0 1 0 9 9 9 9 0 0 0-9-9zm1 4v5.4l3.5 2.1-1 1.7-4.5-2.7V8zM9 1h6v2H9z"/></svg>',
  timer: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 4a9 9 0 1 0 9 9 9 9 0 0 0-9-9zm1 4v5.4l3.5 2.1-1 1.7-4.5-2.7V8zM9 1h6v2H9z"/></svg>',
  stats: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 20V10h4v10zm6 0V4h4v16zm6 0v-7h4v7z"/></svg>',
  set: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 5h12v2H3zm16 0h2v2h-2zM3 11h4v2H3zm8 0h10v2H11zM3 17h10v2H3zm14 0h4v2h-4zM15 3h2v6h-2zm-8 6h2v6H7zm6 6h2v6h-2z"/></svg>'
};
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const NID = 500;
let tick = null;

const P = () => app.S.st; // çalışan zamanlayıcı durumu (kalıcı: uygulama kapansa da bitiş zamanı bilinir)
const phaseLen = ph => (ph === 'work' ? app.S.cfg.work : ph === 'short' ? app.S.cfg.short : app.S.cfg.long) * 60;
const phaseName = ph => ph === 'work' ? tx('Odak', 'Focus') : ph === 'short' ? tx('Kısa mola', 'Short break') : tx('Uzun mola', 'Long break');
const left = () => { const s = P(); return s.run ? Math.max(0, (s.end - Date.now()) / 1000) : s.rest; };

async function start() {
  const s = P(); s.run = true; s.end = Date.now() + s.rest * 1000; save();
  if (await notify.ask()) notify.schedule([{ id: NID, title: phaseName(s.ph) + tx(' bitti', ' finished'), body: s.ph === 'work' ? tx('Harika! Şimdi kısa bir mola ver.', 'Great! Take a short break now.') : tx('Mola bitti, tekrar odaklanma zamanı.', 'Break\'s over, time to focus.'), at: new Date(s.end) }]);
  loop(); rerender();
}
function pause() { const s = P(); s.rest = left(); s.run = false; save(); notify.cancel([NID]); rerender(); }
function reset(ph) { const s = P(); s.ph = ph || s.ph; s.run = false; s.rest = phaseLen(s.ph); save(); notify.cancel([NID]); rerender(); }
function finish() {
  const s = P(), S = app.S;
  if (s.ph === 'work') { const k = dayKey(); S.days[k] = S.days[k] || { n: 0, min: 0, tags: {} }; S.days[k].n++; S.days[k].min += S.cfg.work; if (S.tag) S.days[k].tags[S.tag] = (S.days[k].tags[S.tag] || 0) + S.cfg.work; s.count = (s.count || 0) + 1; }
  haptic.good(); try { navigator.vibrate?.([300, 150, 300]); } catch (e) { /* yok */ }
  const nextPh = s.ph === 'work' ? (s.count % S.cfg.every === 0 ? 'long' : 'short') : 'work';
  toast(phaseName(s.ph) + tx(' tamamlandı! ', ' complete! ') + phaseName(nextPh) + tx(' başlıyor.', ' starting.'), 3000);
  s.ph = nextPh; s.rest = phaseLen(nextPh); s.run = false; save();
  if (S.cfg.auto) start(); else rerender();
}
function loop() {
  clearInterval(tick);
  tick = setInterval(() => { const s = P(); if (!s.run) return clearInterval(tick); const l = left(); const el = document.querySelector('.clock'); if (el) el.textContent = mmss(l); const r = document.querySelector('#prog'); if (r) r.setAttribute('stroke-dashoffset', 2 * Math.PI * 100 * (l / phaseLen(s.ph))); if (l <= 0) { clearInterval(tick); finish(); } }, 250);
}
const mmss = sec => { sec = Math.ceil(sec); return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`; };

function renderTimer(page) {
  const s = P(), S = app.S, l = left(), c = 2 * Math.PI * 100;
  if (s.run && l <= 0) { setTimeout(finish, 50); }
  page.append(card(null,
    seg([{ v: 'work', t: tx('Odak', 'Focus') }, { v: 'short', t: tx('Kısa mola', 'Short') }, { v: 'long', t: tx('Uzun mola', 'Long') }], s.ph, v => reset(v)),
    h('div', { style: { position: 'relative' } }, h('div', { html: `<svg class="ring" viewBox="0 0 240 240"><circle cx="120" cy="120" r="100" fill="none" stroke="var(--line,#e5e7eb)" stroke-width="14"/><circle id="prog" cx="120" cy="120" r="100" fill="none" stroke="var(--accent)" stroke-width="14" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (l / phaseLen(s.ph))}" transform="rotate(-90 120 120)"/></svg>` }),
      h('div', { class: 'clock', style: { position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: 0 } }, mmss(l))),
    h('p', { class: 'muted center' }, phaseName(s.ph) + ' · ' + tx(`Bugün ${(S.days[dayKey()]?.n) || 0} seans`, `${(S.days[dayKey()]?.n) || 0} sessions today`)),
    h('div', { class: 'row2' }, s.run ? btn(tx('Duraklat', 'Pause'), pause) : btn(l < phaseLen(s.ph) ? tx('Devam et', 'Resume') : tx('Başlat', 'Start'), start), btn(tx('Sıfırla', 'Reset'), () => reset(), 'ghost'))),
    card(tx('Ne üzerinde çalışıyorsun?', 'What are you working on?'), textField('', S.tag, v => { S.tag = v.trim(); save(); }, { ph: tx('Matematik, rapor, kitap…', 'Maths, report, book…') }),
      S.tags.length ? h('div', { class: 'chips' }, ...S.tags.slice(0, 6).map(t => h('button', { class: 'chip' + (S.tag === t ? ' on' : ''), onclick: () => { S.tag = t; save(); rerender(); } }, t))) : null));
  if (S.tag && !S.tags.includes(S.tag)) { S.tags.unshift(S.tag); S.tags = S.tags.slice(0, 10); save(); }
  if (s.run) loop();
}

function renderStats(page) {
  const S = app.S, k = dayKey(), td = S.days[k] || { n: 0, min: 0, tags: {} };
  let week = 0, wn = 0; for (let i = 0; i < 7; i++) { const d = new Date(); d.setDate(d.getDate() - i); const x = S.days[dayKey(d)]; if (x) { week += x.min; wn += x.n; } }
  let streak = 0; for (let i = 0; i < 365; i++) { const d = new Date(); d.setDate(d.getDate() - i); if (S.days[dayKey(d)]?.n) streak++; else if (i > 0) break; }
  const tagTot = {}; Object.values(S.days).forEach(d => Object.entries(d.tags || {}).forEach(([t, m]) => tagTot[t] = (tagTot[t] || 0) + m));
  page.append(card(null, big(tx('Bugün odaklandın', 'Focused today'), tx(`${td.min} dk`, `${td.min} min`), tx(`${td.n} seans`, `${td.n} sessions`)),
    rows([[tx('Son 7 gün', 'Last 7 days'), tx(`${Math.floor(week / 60)} sa ${week % 60} dk · ${wn} seans`, `${Math.floor(week / 60)}h ${week % 60}m · ${wn} sessions`)], [tx('Seri', 'Streak'), tx(`${streak} gün`, `${streak} days`), 'hl']])),
    ...(Object.keys(tagTot).length ? [card(tx('Konulara göre', 'By topic'), rows(Object.entries(tagTot).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t, m]) => [t, tx(`${Math.floor(m / 60)} sa ${m % 60} dk`, `${Math.floor(m / 60)}h ${m % 60}m`)])))] : []));
}

function renderSet(page) {
  const c = app.S.cfg, upd = () => { save(); if (!P().run) { P().rest = phaseLen(P().ph); save(); } };
  page.append(card(tx('Süreler (dakika)', 'Durations (minutes)'),
    h('div', { class: 'row3' }, numField(tx('Odak', 'Focus'), c.work, v => { c.work = Math.max(1, Math.round(v || 25)); upd(); }, { int: true }), numField(tx('Kısa mola', 'Short'), c.short, v => { c.short = Math.max(1, Math.round(v || 5)); upd(); }, { int: true }), numField(tx('Uzun mola', 'Long'), c.long, v => { c.long = Math.max(1, Math.round(v || 15)); upd(); }, { int: true })),
    numField(tx('Kaç seansta bir uzun mola', 'Long break every'), c.every, v => { c.every = Math.max(2, Math.round(v || 4)); save(); }, { int: true, suffix: tx('seans', 'sessions') }),
    h('span', { class: 'fl' }, tx('Sonraki aşama otomatik başlasın', 'Auto-start next phase')),
    seg([{ v: false, t: tx('Hayır', 'No') }, { v: true, t: tx('Evet', 'Yes') }], c.auto, v => { c.auto = v; save(); }),
    h('div', { class: 'chips' }, ...[[25, 5, 15], [50, 10, 20], [90, 15, 30]].map(([w, s2, l2]) => h('button', { class: 'chip', onclick: () => { Object.assign(c, { work: w, short: s2, long: l2 }); upd(); rerender(); } }, `${w}/${s2}`)))));
}

startApp({
  id: 'odak', title: { tr: 'Odak Zamanlayıcı', en: 'Focus Timer' }, color: '#e11d48', color2: '#be123c', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/odak/gizlilik.html',
  defaults: { cfg: { work: 25, short: 5, long: 15, every: 4, auto: false }, st: { ph: 'work', run: false, rest: 1500, end: 0, count: 0 }, days: {}, tag: '', tags: [] },
  tabs: [
    { id: 'timer', icon: ICONS.timer, label: { tr: 'Zamanlayıcı', en: 'Timer' }, render: renderTimer },
    { id: 'stats', icon: ICONS.stats, label: { tr: 'İstatistik', en: 'Stats' }, render: renderStats },
    { id: 'set', icon: ICONS.set, label: { tr: 'Ayarlar', en: 'Settings' }, render: renderSet }
  ]
});
