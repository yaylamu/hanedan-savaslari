// Kıdem Tazminatı — kıdem, ihbar ve kullanılmayan izin ücreti
import { startApp, app, save, h, card, numField, seg, big, rows, shareBtn, fmt, rerender, textField, toggle } from './ui.js';
import { tx } from './i18n.js';

const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M9 3h6a2 2 0 0 1 2 2v2h4v13H3V7h4V5a2 2 0 0 1 2-2zm0 2v2h6V5zm2 6v2H9v2h2v2h2v-2h2v-2h-2v-2z"/></svg>',
  calc: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M9 3h6a2 2 0 0 1 2 2v2h4v13H3V7h4V5a2 2 0 0 1 2-2zm0 2v2h6V5z"/></svg>',
  info: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1 8v7h2v-7zm0-3v2h2V7z"/></svg>'
};
// Kıdem tazminatı tavanları (fesih tarihine göre)
const CEIL = [
  ['2025-01-01', 46655.43], ['2025-07-01', 53919.68],
  ['2026-01-01', 64948.77], ['2026-07-01', 73729.87]
];
const LAST_KNOWN_END = '2026-12-31';
const DV = 0.00759;
const parse = s => { const [y, m, d] = String(s || '').split('-').map(Number); return y ? new Date(y, m - 1, d) : null; };
export function ceilingFor(dateStr) { let c = CEIL[0][1]; for (const [d, v] of CEIL) if (dateStr >= d) c = v; return c; }
// İş Kanunu'na göre hizmet süresi: yıl, ay, gün (başlangıç ve bitiş günü dahil)
export function service(a, b) {
  const e = new Date(b); e.setDate(e.getDate() + 1);
  let y = e.getFullYear() - a.getFullYear(), m = e.getMonth() - a.getMonth(), d = e.getDate() - a.getDate();
  if (d < 0) { m--; d += new Date(e.getFullYear(), e.getMonth(), 0).getDate(); }
  if (m < 0) { y--; m += 12; }
  const days = Math.round((Date.UTC(e.getFullYear(), e.getMonth(), e.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
  return { y, m, d, days };
}
export function noticeWeeks(days) { return days < 182 ? 2 : days < 547 ? 4 : days < 1095 ? 6 : 8; }
export function compute(f) {
  const a = parse(f.start), b = parse(f.end);
  if (!a || !b || b < a || !(f.gross > 0)) return null;
  const s = service(a, b);
  const wage = f.gross + (f.extras > 0 ? f.extras : 0);
  const legalCeil = ceilingFor(f.end);
  const ceil = f.ceilOverride && f.ceilCustom > 0 ? f.ceilCustom : legalCeil;
  const base = Math.min(wage, ceil);
  const years = s.y + s.m / 12 + s.d / 365;
  const kGross = s.y >= 1 ? base * years : 0;
  const kDv = kGross * DV;
  const weeks = noticeWeeks(s.days), daily = wage / 30;
  const iGross = f.notice ? daily * weeks * 7 : 0;
  const iGv = iGross * f.taxRate / 100, iDv = iGross * DV;
  const lGross = f.leave > 0 ? daily * f.leave : 0;
  const lSgk = lGross * 0.15, lGv = (lGross - lSgk) * f.taxRate / 100, lDv = lGross * DV;
  return { s, wage, ceil, capped: wage > ceil, base, years, kGross, kDv, kNet: kGross - kDv, weeks, iGross, iGv, iDv, iNet: iGross - iGv - iDv, lGross, lSgk, lGv, lDv, lNet: lGross - lSgk - lGv - lDv };
}
const dateField = (label, val, on) => textField(label, val, on, { type: 'date' });

function renderCalc(page) {
  const f = app.S.k, out = h('div');
  const upd = () => {
    save(); out.innerHTML = '';
    const r = compute(f); if (!r) return;
    const st = tx(`${r.s.y} yıl ${r.s.m} ay ${r.s.d} gün`, `${r.s.y} years ${r.s.m} months ${r.s.d} days`);
    const total = r.kNet + r.iNet + r.lNet;
    out.append(card(null, big(tx('Ele geçecek toplam (tahmini)', 'Estimated total, net'), fmt.money(total), tx(`Hizmet süresi: ${st}`, `Length of service: ${st}`)),
      r.s.y < 1 ? h('p', { class: 'warn' }, tx('Kıdem tazminatı için aynı işverende en az 1 yıl çalışmış olmak gerekir.', 'At least 1 year with the same employer is required for severance pay.')) : null,
      h('h3', {}, tx('Kıdem tazminatı', 'Severance pay')),
      rows([
        [tx('Giydirilmiş brüt ücret', 'Gross wage incl. benefits'), fmt.money(r.wage)],
        [tx('Kıdem tavanı', 'Severance ceiling'), fmt.money(r.ceil)],
        r.capped ? [tx('Hesaba esas ücret (tavan)', 'Wage used (capped)'), fmt.money(r.base)] : null,
        [tx('Brüt kıdem tazminatı', 'Gross severance pay'), fmt.money(r.kGross)],
        [tx('Damga vergisi (binde 7,59)', 'Stamp tax (0.759%)'), '−' + fmt.money(r.kDv), 'neg'],
        [tx('Net kıdem tazminatı', 'Net severance pay'), fmt.money(r.kNet), 'hl']]),
      f.notice ? h('h3', {}, tx(`İhbar tazminatı (${r.weeks} hafta)`, `Notice pay (${r.weeks} weeks)`)) : null,
      f.notice ? rows([[tx('Brüt ihbar tazminatı', 'Gross notice pay'), fmt.money(r.iGross)], [tx(`Gelir vergisi (%${f.taxRate})`, `Income tax (${f.taxRate}%)`), '−' + fmt.money(r.iGv), 'neg'], [tx('Damga vergisi', 'Stamp tax'), '−' + fmt.money(r.iDv), 'neg'], [tx('Net ihbar tazminatı', 'Net notice pay'), fmt.money(r.iNet), 'hl']]) : null,
      f.leave > 0 ? h('h3', {}, tx(`Kullanılmayan izin (${f.leave} gün)`, `Unused leave (${f.leave} days)`)) : null,
      f.leave > 0 ? rows([[tx('Brüt izin ücreti', 'Gross leave pay'), fmt.money(r.lGross)], [tx('SGK + işsizlik (%15)', 'Social security (15%)'), '−' + fmt.money(r.lSgk), 'neg'], [tx(`Gelir vergisi (%${f.taxRate})`, `Income tax (${f.taxRate}%)`), '−' + fmt.money(r.lGv), 'neg'], [tx('Damga vergisi', 'Stamp tax'), '−' + fmt.money(r.lDv), 'neg'], [tx('Net izin ücreti', 'Net leave pay'), fmt.money(r.lNet), 'hl']]) : null,
      f.end > LAST_KNOWN_END && !f.ceilOverride ? h('p', { class: 'muted small' }, tx('Ocak 2027 kıdem tavanı henüz açıklanmadı; açıklanana kadar son tavan (73.729,87 TL) kullanılır. İsterseniz aşağıdan tavanı elle girebilirsiniz.', 'The January 2027 ceiling has not been announced yet; the last known ceiling (₺73,729.87) is used. You can enter a ceiling manually below.')) : null,
      shareBtn(() => tx(`Hizmet: ${st}. Net kıdem ${fmt.money(r.kNet)}` + (f.notice ? `, net ihbar ${fmt.money(r.iNet)}` : '') + (f.leave > 0 ? `, net izin ${fmt.money(r.lNet)}` : '') + `. Toplam ${fmt.money(total)}`, `Service: ${st}. Net severance ${fmt.money(r.kNet)}` + (f.notice ? `, net notice ${fmt.money(r.iNet)}` : '') + (f.leave > 0 ? `, net leave ${fmt.money(r.lNet)}` : '') + `. Total ${fmt.money(total)}`))));
  };
  page.append(
    card(tx('Çalışma süresi', 'Employment'), h('div', { class: 'row2' }, dateField(tx('İşe giriş', 'Start date'), f.start, v => { f.start = v; upd(); }), dateField(tx('İşten çıkış', 'End date'), f.end, v => { f.end = v; upd(); }))),
    card(tx('Ücret', 'Pay'),
      numField(tx('Son aylık brüt ücret', 'Last monthly gross wage'), fmt.num(f.gross), v => { f.gross = v; upd(); }, { suffix: '₺', money: true }),
      numField(tx('Düzenli yan haklar (aylık brüt)', 'Regular benefits (monthly gross)'), fmt.num(f.extras), v => { f.extras = v; upd(); }, { suffix: '₺', money: true, hint: tx('Yemek, yol, düzenli prim, ikramiyenin aylık payı gibi', 'Meals, transport, regular bonuses, monthly share of annual bonus') })),
    card(tx('Diğer haklar', 'Other entitlements'),
      toggle(tx('İhbar tazminatı da hesapla', 'Also calculate notice pay'), f.notice, v => { f.notice = v; upd(); }),
      numField(tx('Kullanılmayan yıllık izin (gün)', 'Unused annual leave (days)'), fmt.num(f.leave), v => { f.leave = v; upd(); }, { int: true }),
      h('span', { class: 'fl' }, tx('Gelir vergisi dilimi (ihbar ve izin için)', 'Income tax bracket (notice and leave)')),
      seg([15, 20, 27, 35, 40].map(r => ({ v: r, t: '%' + r })), f.taxRate, v => { f.taxRate = v; upd(); }),
      toggle(tx('Kıdem tavanını elle gir', 'Enter ceiling manually'), f.ceilOverride, v => { f.ceilOverride = v; rerender(); }),
      f.ceilOverride ? numField(tx('Kıdem tavanı', 'Severance ceiling'), fmt.num(f.ceilCustom), v => { f.ceilCustom = v; upd(); }, { suffix: '₺', money: true }) : null),
    out);
  upd();
}

function renderInfo(page) {
  page.append(
    card(tx('Kıdem tazminatı tavanları', 'Severance pay ceilings'), rows([
      [tx('1 Ocak – 30 Haziran 2025', 'Jan 1 – Jun 30, 2025'), fmt.money(46655.43)],
      [tx('1 Temmuz – 31 Aralık 2025', 'Jul 1 – Dec 31, 2025'), fmt.money(53919.68)],
      [tx('1 Ocak – 30 Haziran 2026', 'Jan 1 – Jun 30, 2026'), fmt.money(64948.77)],
      [tx('1 Temmuz – 31 Aralık 2026', 'Jul 1 – Dec 31, 2026'), fmt.money(73729.87), 'hl'],
      [tx('1 Ocak 2027 –', 'From Jan 1, 2027'), tx('açıklanacak', 'to be announced')]]),
      h('p', { class: 'muted small' }, tx('Tavan, ödeme tarihine değil işten çıkış (fesih) tarihine göre uygulanır.', 'The ceiling applies by the termination date, not the payment date.'))),
    card(tx('Kimler kıdem tazminatı alır?', 'Who gets severance pay?'),
      h('p', { class: 'muted small' }, tx('Aynı işverende en az 1 yıl çalışmış olmak ve iş sözleşmesinin; işveren tarafından haklı neden olmadan feshedilmesi, işçinin haklı nedenle feshetmesi, askerlik, emeklilik (yaş dışındaki şartları tamamlama dahil), evlendikten sonraki 1 yıl içinde kadın işçinin ayrılması veya ölüm gibi nedenlerle sona ermesi gerekir. İstifa eden işçi genellikle kıdem tazminatı alamaz.', 'You need at least 1 year with the same employer, and the contract must end through dismissal without just cause, resignation for just cause, military service, retirement, a woman leaving within a year of marriage, or death. Ordinary resignation usually does not qualify.'))),
    card(tx('İhbar süreleri', 'Notice periods'), rows([
      [tx('6 aydan az', 'Under 6 months'), tx('2 hafta', '2 weeks')],
      [tx('6 ay – 1,5 yıl', '6 months – 1.5 years'), tx('4 hafta', '4 weeks')],
      [tx('1,5 – 3 yıl', '1.5 – 3 years'), tx('6 hafta', '6 weeks')],
      [tx('3 yıldan fazla', 'Over 3 years'), tx('8 hafta', '8 weeks')]]),
      h('p', { class: 'muted small' }, tx('İhbar tazminatı, bildirim süresine uyulmadan sözleşmeyi fesheden tarafça ödenir. Kıdem tazminatından yalnızca damga vergisi kesilir; ihbar tazminatı ve izin ücreti gelir vergisine tabidir.', 'Notice pay is owed by the party who ends the contract without giving notice. Only stamp tax is deducted from severance pay; notice pay and leave pay are subject to income tax.'))));
}

startApp({
  id: 'kidem', title: { tr: 'Kıdem Tazminatı', en: 'Severance Pay' }, color: '#1e3a8a', color2: '#2563eb', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/kidem/gizlilik.html',
  disclaimer: { tr: 'Hesaplamalar bilgilendirme amaçlıdır ve hukuki görüş değildir. Uyuşmazlıklarda avukatınıza veya bölge çalışma müdürlüğüne danışın.', en: 'Calculations are for information only and are not legal advice. In a dispute, consult a lawyer or the labour office.' },
  defaults: { k: { start: '2020-03-02', end: '2026-12-31', gross: 60000, extras: 0, notice: true, leave: 0, taxRate: 15, ceilOverride: false, ceilCustom: 79000 } },
  tabs: [
    { id: 'k', icon: ICONS.calc, label: { tr: 'Hesapla', en: 'Calculate' }, render: renderCalc },
    { id: 'info', icon: ICONS.info, label: { tr: 'Bilgi', en: 'Info' }, render: renderInfo }
  ]
});
