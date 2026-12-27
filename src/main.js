// İlaç Hatırlatıcı — ilaç ve saatler, günlük bildirim, aldım/atladım takibi, kalan hap sayısı
import { startApp, app, save, h, card, numField, btn, fmt, ICON, rerender, toast, textField, empty, sheet, closeSheet, confirmBox, big, rows, seg } from './ui.js';
import { tx } from './i18n.js';
import { haptic, notify } from './platform.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M4.2 13.4a5 5 0 0 1 0-7.1l2.1-2.1a5 5 0 0 1 7.1 7.1l-4.2 4.2-2.8-2.8zm9.2 0 4.2 4.2a3 3 0 0 1-4.2 4.2l-4.2-4.2z"/></svg>',
  today: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 5v5.4l4 2.4-1 1.7-5-3V7z"/></svg>',
  pills: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4.2 13.4a5 5 0 0 1 0-7.1l2.1-2.1a5 5 0 0 1 7.1 7.1l-4.2 4.2-2.8-2.8zm9.2 0 4.2 4.2a3 3 0 0 1-4.2 4.2l-4.2-4.2z"/></svg>',
  hist: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 2h2v2h6V2h2v2h3v18H4V4h3zm-1 8v10h12V10z"/></svg>'
};
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const COLORS = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899'];

async function applyNotifs() {
  const S = app.S;
  await notify.cancel(Array.from({ length: 200 }, (_, i) => 1000 + i));
  const items = []; let i = 0;
  for (const m of S.meds) if (m.on !== false) for (const t of m.times) { const [hh, mm] = t.split(':').map(Number); items.push({ id: 1000 + (i++), title: tx('İlaç zamanı', 'Time for your medicine'), body: `${m.name}${m.dose ? ' · ' + m.dose : ''}`, on: { hour: hh, minute: mm } }); }
  if (items.length && !(await notify.ask())) return toast(tx('Bildirim izni verilmedi; hatırlatmalar çalışmayacak', 'Notifications denied; reminders won\'t work'), 3000);
  await notify.schedule(items.slice(0, 200));
}

function editMed(m) {
  const isNew = !m; m = m ? JSON.parse(JSON.stringify(m)) : { id: Date.now(), name: '', dose: '', times: ['09:00'], stock: 0, color: COLORS[app.S.meds.length % COLORS.length], on: true, note: '' };
  sheet(isNew ? tx('İlaç ekle', 'Add medicine') : tx('Düzenle', 'Edit'), b => {
    const timesBox = h('div');
    const drawTimes = () => { timesBox.innerHTML = ''; m.times.forEach((t, i) => timesBox.append(h('div', { class: 'cmph' }, textField('', t, v => m.times[i] = v, { type: 'time' }), m.times.length > 1 ? h('button', { class: 'ib', html: ICON.trash, onclick: () => { m.times.splice(i, 1); drawTimes(); } }) : null)));
      if (m.times.length < 6) timesBox.append(btn(tx('+ Saat ekle', '+ Add time'), () => { m.times.push('21:00'); drawTimes(); }, 'ghost')); };
    drawTimes();
    b.append(textField(tx('İlaç adı', 'Medicine name'), m.name, v => m.name = v), textField(tx('Doz (isteğe bağlı)', 'Dose (optional)'), m.dose, v => m.dose = v, { ph: tx('1 tablet, 5 ml…', '1 tablet, 5 ml…') }),
      h('span', { class: 'fl' }, tx('Saatler', 'Times')), timesBox,
      numField(tx('Kalan adet (isteğe bağlı)', 'Pills left (optional)'), m.stock || '', v => m.stock = Math.max(0, Math.round(v || 0)), { int: true }),
      textField(tx('Not (aç/tok karnına vb.)', 'Note (with food etc.)'), m.note, v => m.note = v),
      btn(tx('Kaydet', 'Save'), async () => { if (!m.name.trim()) return toast(tx('İlaç adını yazın', 'Enter a name')); m.times.sort(); const L = app.S.meds, i = L.findIndex(x => x.id === m.id); if (i >= 0) L[i] = m; else L.push(m); save(); closeSheet(); await applyNotifs(); rerender(); }),
      !isNew ? btn(tx('Sil', 'Delete'), async () => { closeSheet(); if (await confirmBox(tx(`${m.name} silinsin mi?`, `Delete ${m.name}?`), tx('Sil', 'Delete'))) { app.S.meds = app.S.meds.filter(x => x.id !== m.id); save(); await applyNotifs(); rerender(); } }, 'ghost') : null);
  });
}

function renderToday(page) {
  const S = app.S, k = dayKey(), L = S.taken[k] || (S.taken[k] = {});
  const doses = S.meds.filter(m => m.on !== false).flatMap(m => m.times.map(t => ({ m, t, key: m.id + '@' + t }))).sort((a, b) => a.t.localeCompare(b.t));
  if (!doses.length) return page.append(empty(ICONS.pills, tx('İlaçlarınızı ve saatlerini ekleyin; zamanı gelince telefonunuz hatırlatsın.', 'Add your medicines and times; your phone will remind you.')), btn(tx('+ İlaç ekle', '+ Add medicine'), () => editMed()));
  const done = doses.filter(d => L[d.key] === 'ok').length;
  const now = new Date(), nowS = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const next = doses.find(d => !L[d.key] && d.t >= nowS);
  page.append(card(null, big(tx('Bugün', 'Today'), `${done} / ${doses.length}`, next ? tx(`Sıradaki: ${next.t} · ${next.m.name}`, `Next: ${next.t} · ${next.m.name}`) : tx('Bugünkü dozlar tamam', 'All doses done today'))));
  const box = h('div', { class: 'card', style: { padding: 0 } });
  doses.forEach(d => { const st = L[d.key], late = !st && d.t < nowS;
    box.append(h('div', { class: 'chk' + (st ? ' done' : '') },
      h('div', { style: { width: '10px', height: '36px', borderRadius: '5px', background: d.m.color, flex: '0 0 auto' } }),
      h('div', { class: 'tx' }, h('b', {}, `${d.t} · ${d.m.name}`), h('small', { class: 'muted' }, [d.m.dose, d.m.note, st === 'ok' ? tx('Alındı ✓', 'Taken ✓') : st === 'skip' ? tx('Atlandı', 'Skipped') : late ? tx('Gecikti', 'Late') : ''].filter(Boolean).join(' · '))),
      st ? h('button', { class: 'btn sm ghost', onclick: () => { if (st === 'ok' && d.m.stock != null) d.m.stock++; delete L[d.key]; save(); rerender(); } }, tx('Geri al', 'Undo'))
        : h('div', { class: 'cmph' }, h('button', { class: 'btn sm', onclick: () => { L[d.key] = 'ok'; if (d.m.stock > 0) { d.m.stock--; if (d.m.stock === 5) toast(tx(`${d.m.name}: 5 adet kaldı, yenisini alın`, `${d.m.name}: 5 left, refill soon`), 3000); } haptic.good(); save(); rerender(); } }, tx('Aldım', 'Taken')), h('button', { class: 'btn sm ghost', onclick: () => { L[d.key] = 'skip'; save(); rerender(); } }, tx('Atla', 'Skip'))))); });
  page.append(box);
}

function renderMeds(page) {
  const S = app.S;
  page.append(btn(tx('+ İlaç ekle', '+ Add medicine'), () => editMed()));
  if (!S.meds.length) return;
  const list = h('div', { class: 'list' });
  S.meds.forEach(m => list.append(h('div', { class: 'item', onclick: () => editMed(m) }, h('div', { class: 'ic', style: { background: m.color, color: '#fff' } }, m.name.slice(0, 1).toUpperCase()),
    h('div', { class: 'tx' }, h('b', {}, m.name + (m.dose ? ` · ${m.dose}` : '')), h('small', {}, m.times.join(', ') + (m.stock ? tx(` · ${m.stock} adet kaldı`, ` · ${m.stock} left`) : ''))),
    m.stock && m.stock <= 5 ? h('span', { class: 'chip on' }, tx('Az kaldı', 'Low')) : null)));
  page.append(list);
}

function renderHist(page) {
  const S = app.S, rowsArr = [];
  for (let i = 0; i < 14; i++) { const d = new Date(); d.setDate(d.getDate() - i); const L = S.taken[dayKey(d)] || {}; const ok = Object.values(L).filter(v => v === 'ok').length, sk = Object.values(L).filter(v => v === 'skip').length; if (ok || sk) rowsArr.push([fmt.date(d, { weekday: 'short', day: 'numeric', month: 'short' }), tx(`${ok} alındı${sk ? ', ' + sk + ' atlandı' : ''}`, `${ok} taken${sk ? ', ' + sk + ' skipped' : ''}`)]); }
  if (!rowsArr.length) return page.append(empty(ICONS.hist, tx('İlaç aldıkça son 14 günün kaydı burada görünür.', 'Your last 14 days appear here as you log doses.')));
  page.append(card(tx('Son 14 gün', 'Last 14 days'), rows(rowsArr)));
}

startApp({
  id: 'ilac', title: { tr: 'İlaç Hatırlatıcı', en: 'Pill Reminder' }, color: '#14b8a6', color2: '#0d9488', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/ilac/gizlilik.html',
  disclaimer: { tr: 'Bu uygulama yalnızca hatırlatma yapar, tıbbi tavsiye vermez. İlaçlarınızı doktorunuzun ve eczacınızın önerdiği şekilde kullanın.', en: 'This app only sends reminders and is not medical advice. Take medicines as your doctor or pharmacist advises.' },
  defaults: { meds: [], taken: {} },
  tabs: [
    { id: 'today', icon: ICONS.today, label: { tr: 'Bugün', en: 'Today' }, render: renderToday },
    { id: 'meds', icon: ICONS.pills, label: { tr: 'İlaçlarım', en: 'My meds' }, render: renderMeds },
    { id: 'hist', icon: ICONS.hist, label: { tr: 'Geçmiş', en: 'History' }, render: renderHist }
  ]
});
