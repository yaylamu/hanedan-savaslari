// Not Ortalaması — üniversite GANO (AKTS/kredi), lise ağırlıklı ortalama, ders notu (vize/final) ve hedef
import { startApp, app, save, h, card, numField, seg, big, rows, btn, fmt, ICON, rerender, selectField, shareBtn, confirmBox } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 3 1 9l11 6 9-4.9V17h2V9zM5 13.2v4L12 21l7-3.8v-4L12 17z"/></svg>',
  uni: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3 1 9l11 6 9-4.9V17h2V9zM5 13.2v4L12 21l7-3.8v-4L12 17z"/></svg>',
  school: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 4h16v2H4zm1 4h14v12H5zm3 3v2h8v-2zm0 4v2h5v-2z"/></svg>',
  exam: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 2h9l5 5v15H6zm8 1.5V8h4.5zM8 12v2h8v-2zm0 4v2h6v-2z"/></svg>'
};
// 4'lük sistem harf notları (YÖK'te yaygın tablo)
const LETTERS = [['AA', 4], ['BA', 3.5], ['BB', 3], ['CB', 2.5], ['CC', 2], ['DC', 1.5], ['DD', 1], ['FD', 0.5], ['FF', 0]];
const hundredTo4 = n => n >= 90 ? 4 : n >= 85 ? 3.5 : n >= 80 ? 3 : n >= 75 ? 2.5 : n >= 70 ? 2 : n >= 65 ? 1.5 : n >= 60 ? 1 : n >= 50 ? 0.5 : 0;
const letterOf = g => (LETTERS.find(l => g >= l[1]) || LETTERS[8])[0];

function renderUni(page) {
  const S = app.S.uni, out = h('div'), list = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    const valid = S.courses.filter(c => c.cr > 0);
    const cr = valid.reduce((s, c) => s + c.cr, 0), pts = valid.reduce((s, c) => s + c.cr * c.g, 0);
    const sem = cr ? pts / cr : NaN;
    const totCr = cr + (S.prevCr || 0), gano = totCr ? (pts + (S.prevGpa || 0) * (S.prevCr || 0)) / totCr : NaN;
    out.append(card(null, big(tx('Dönem ortalaması', 'Semester GPA'), isFinite(sem) ? fmt.num(sem, 2) : '—', tx(`${fmt.num(cr)} kredi`, `${fmt.num(cr)} credits`)),
      S.prevCr > 0 ? rows([[tx('Genel ortalama (GANO)', 'Cumulative GPA'), fmt.num(gano, 2), 'hl'], [tx('Toplam kredi', 'Total credits'), fmt.num(totCr)]]) : null,
      isFinite(sem) ? h('p', { class: 'muted small' }, sem >= 3.5 ? tx('Yüksek onur öğrencisi seviyesi.', 'High honours level.') : sem >= 3 ? tx('Onur öğrencisi seviyesi.', 'Honours level.') : sem < 2 ? tx('2,00 altı ortalama genellikle şartlı/sınamalı duruma düşürür.', 'Below 2.00 usually means academic probation.') : '') : null,
      shareBtn(() => tx(`Dönem ortalamam: ${fmt.num(sem, 2)}`, `My semester GPA: ${fmt.num(sem, 2)}`) + (S.prevCr > 0 ? tx(`\nGANO: ${fmt.num(gano, 2)}`, `\nCGPA: ${fmt.num(gano, 2)}`) : ''))));
  };
  const draw = () => {
    list.innerHTML = '';
    S.courses.forEach((c, i) => list.append(h('div', { class: 'cmph' },
      h('input', { class: 'nameIn', value: c.n, placeholder: tx('Ders', 'Course'), style: { flex: 2 }, oninput: e => { c.n = e.target.value; save(); } }),
      numField(tx('Kredi', 'Cr.'), c.cr, v => { c.cr = v || 0; update(); }),
      selectField(tx('Not', 'Grade'), LETTERS.map(([l, g]) => ({ v: g, t: l })), c.g, v => { c.g = +v; update(); }),
      h('button', { class: 'ib', html: ICON.trash, onclick: () => { S.courses.splice(i, 1); draw(); update(); } }))));
    list.append(btn(tx('+ Ders ekle', '+ Add course'), () => { S.courses.push({ n: '', cr: 5, g: 3 }); draw(); update(); }, 'ghost'));
  };
  page.append(card(tx('Bu dönemin dersleri', 'This semester'), list),
    h('details', { class: 'adv card' }, h('summary', {}, tx('Önceki dönemler (GANO için)', 'Previous terms (for CGPA)')),
      h('div', { class: 'row2' }, numField(tx('Önceki GANO', 'Previous CGPA'), S.prevGpa || '', v => { S.prevGpa = v || 0; update(); }), numField(tx('Tamamlanan kredi', 'Credits done'), S.prevCr || '', v => { S.prevCr = v || 0; update(); }))),
    out);
  draw(); update();
}

function renderLise(page) {
  const S = app.S.lise, out = h('div'), list = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    const v = S.les.filter(l => l.h > 0 && l.n >= 0);
    const hrs = v.reduce((s, l) => s + l.h, 0), avg = hrs ? v.reduce((s, l) => s + l.h * l.n, 0) / hrs : NaN;
    const belge = avg >= 85 ? tx('Takdir belgesi', 'Certificate of high honour') : avg >= 70 ? tx('Teşekkür belgesi', 'Certificate of honour') : null;
    out.append(card(null, big(tx('Ağırlıklı ortalama', 'Weighted average'), isFinite(avg) ? fmt.num(avg, 2) : '—', tx(`${hrs} ders saati`, `${hrs} weekly hours`)),
      belge ? rows([[tx('Belge', 'Award'), belge, 'hl']]) : null,
      h('p', { class: 'muted small' }, tx('Takdir için 85, teşekkür için 70 ortalama gerekir; ayrıca davranış notu ve başarısız ders olmaması şartı aranır.', 'High honour needs 85 and honour 70, plus good conduct and no failed courses.'))));
  };
  const draw = () => {
    list.innerHTML = '';
    S.les.forEach((l, i) => list.append(h('div', { class: 'cmph' },
      h('input', { class: 'nameIn', value: l.d, placeholder: tx('Ders', 'Subject'), style: { flex: 2 }, oninput: e => { l.d = e.target.value; save(); } }),
      numField(tx('Saat', 'Hours'), l.h, v => { l.h = v || 0; update(); }, { int: true }),
      numField(tx('Not', 'Grade'), l.n, v => { l.n = v; update(); }),
      h('button', { class: 'ib', html: ICON.trash, onclick: () => { S.les.splice(i, 1); draw(); update(); } }))));
    list.append(btn(tx('+ Ders ekle', '+ Add subject'), () => { S.les.push({ d: '', h: 2, n: 70 }); draw(); update(); }, 'ghost'));
  };
  page.append(card(tx('Dersler (haftalık saat ve dönem puanı)', 'Subjects (weekly hours and grade)'), list), out);
  draw(); update();
}

function renderExam(page) {
  const E = app.S.exam, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    const wv = E.wv / 100, wf = 1 - wv;
    if (E.fin !== '' && E.fin != null && isFinite(E.fin)) {
      const n = E.vize * wv + E.fin * wf, g = hundredTo4(n);
      out.append(card(null, big(tx('Ders notu', 'Course grade'), fmt.num(n, 2), `${letterOf(g)} · ${fmt.num(g, 1)} / 4`),
        E.fin < E.minFin ? h('p', { class: 'muted small' }, tx(`Dikkat: final notu ${E.minFin} altında olduğu için birçok üniversitede ortalamadan bağımsız kalınır.`, `Note: many universities fail you if the final is below ${E.minFin}, whatever the average.`)) : null));
    }
    const need = (E.pass - E.vize * wv) / wf, needFin = Math.max(need, E.minFin);
    out.append(card(tx('Geçmek için', 'To pass'), rows([[tx(`Finalden gereken (geçme ${E.pass})`, `Final needed (pass ${E.pass})`), needFin > 100 ? tx('Mümkün değil', 'Not possible') : fmt.num(Math.max(0, needFin), 1), 'hl'],
      ...[['AA', 90], ['BA', 85], ['BB', 80], ['CC', 70]].map(([l, t]) => { const nf = (t - E.vize * wv) / wf; return [tx(`${l} için final`, `Final for ${l}`), nf > 100 ? '—' : fmt.num(Math.max(nf, E.minFin, 0), 1)]; })])));
  };
  page.append(card(null,
    h('div', { class: 'row2' }, numField(tx('Vize notu', 'Midterm'), E.vize, v => { E.vize = v || 0; update(); }), numField(tx('Final notu (boş bırakılabilir)', 'Final (optional)'), E.fin ?? '', (v, raw) => { E.fin = raw.trim() === '' ? '' : v; update(); })),
    h('div', { class: 'row3' }, numField(tx('Vize etkisi', 'Midterm weight'), E.wv, v => { E.wv = v || 0; update(); }, { prefix: '%' }), numField(tx('Geçme notu', 'Pass mark'), E.pass, v => { E.pass = v || 0; update(); }), numField(tx('Final alt sınırı', 'Final min.'), E.minFin, v => { E.minFin = v || 0; update(); }))
  ), out);
  update();
}

startApp({
  id: 'ortalama', title: { tr: 'Not Ortalaması', en: 'GPA Calculator' }, color: '#4f46e5', color2: '#4338ca', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/ortalama/gizlilik.html',
  disclaimer: { tr: 'Not sistemleri okuldan okula değişir; kesin sonuç için kendi okulunuzun yönetmeliğine bakın.', en: 'Grading rules vary by school; check your own school\'s regulations.' },
  defaults: {
    uni: { courses: [{ n: 'Matematik', cr: 6, g: 3.5 }, { n: 'Fizik', cr: 5, g: 3 }, { n: 'Türk Dili', cr: 2, g: 4 }], prevGpa: 0, prevCr: 0 },
    lise: { les: [{ d: 'Türk Dili ve Edebiyatı', h: 5, n: 80 }, { d: 'Matematik', h: 6, n: 75 }, { d: 'Fizik', h: 2, n: 70 }, { d: 'İngilizce', h: 4, n: 85 }] },
    exam: { vize: 60, fin: '', wv: 40, pass: 60, minFin: 50 }
  },
  tabs: [
    { id: 'uni', icon: ICONS.uni, label: { tr: 'Üniversite', en: 'University' }, render: renderUni },
    { id: 'lise', icon: ICONS.school, label: { tr: 'Lise', en: 'High school' }, render: renderLise },
    { id: 'exam', icon: ICONS.exam, label: { tr: 'Vize / Final', en: 'Exams' }, render: renderExam }
  ]
});
