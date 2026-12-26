// Maaş Hesaplama — brütten nete, netten brüte, 12 aylık bordro (2026 / 2027)
import { startApp, app, save, h, card, numField, seg, big, rows, btn, shareBtn, sheet, fmt, T, rerender, selectField, toggle } from './ui.js';
import { tx } from './i18n.js';

// Yıl parametreleri
const YEARS = {
  2026: { asg: 33030, brackets: [190000, 400000, 1500000, 5300000], official: true },
  2027: { asg: 42966, brackets: [240000, 500000, 1900000, 6700000], official: false }
};
const RATES = [0.15, 0.20, 0.27, 0.35, 0.40];
const DV = 0.00759, SGK_W = 0.14, ISS_W = 0.01, SGK_E = 0.2175, SGK_E_DISC = 0.1675, ISS_E = 0.02;
const MONTHS = { tr: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'], en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] };
const ICONS = {
  logo: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M3 6h18v12H3zm2 2v8h14V8zm7 1.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM6 9h2v2H6zm10 4h2v2h-2z"/></svg>',
  b2n: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 11h12.2l-4.6-4.6L13 5l7 7-7 7-1.4-1.4 4.6-4.6H4z"/></svg>',
  n2b: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M20 11H7.8l4.6-4.6L11 5l-7 7 7 7 1.4-1.4L7.8 13H20z"/></svg>',
  year: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 2h2v2h6V2h2v2h3v18H4V4h3zm-1 8v10h12V10zm2 2h3v3H8z"/></svg>',
  info: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1 8v7h2v-7zm0-3v2h2V7z"/></svg>'
};

function taxOf(m, br) {
  let t = 0, prev = 0;
  for (let i = 0; i < br.length; i++) { const top = br[i]; if (m > top) { t += (top - prev) * RATES[i]; prev = top; } else { return t + (m - prev) * RATES[i]; } }
  return t + (m - prev) * RATES[4];
}
// 12 aylık bordro. gross: aylık brüt (dizi ya da sayı). startCum: yıl içi önceki kümülatif matrah
export function payroll(year, gross, opts = {}) {
  const Y = YEARS[year], br = Y.brackets, ceil = Y.asg * 9;
  const asgM = Y.asg * (1 - SGK_W - ISS_W);
  let cum = opts.cum || 0, cumA = 0;
  const out = [];
  for (let m = 0; m < 12; m++) {
    const g = Array.isArray(gross) ? gross[m] : gross;
    const base = Math.min(g, ceil);
    const sgk = base * SGK_W, iss = base * ISS_W;
    const matrah = g - sgk - iss;
    const gvCalc = taxOf(cum + matrah, br) - taxOf(cum, br);
    const ex = taxOf(cumA + asgM, br) - taxOf(cumA, br);
    const gv = Math.max(0, gvCalc - ex);
    const dvCalc = g * DV, dvEx = Y.asg * DV, dv = Math.max(0, dvCalc - dvEx);
    const net = g - sgk - iss - gv - dv;
    const eRate = opts.disc ? SGK_E_DISC : SGK_E;
    const cost = g + base * eRate + base * ISS_E;
    cum += matrah; cumA += asgM;
    const rate = cum > br[3] ? 40 : cum > br[2] ? 35 : cum > br[1] ? 27 : cum > br[0] ? 20 : 15;
    out.push({ m, g, sgk, iss, matrah, gvCalc, ex: Math.min(ex, gvCalc), gv, dv, dvEx: Math.min(dvEx, dvCalc), net, cost, cum, rate });
  }
  return out;
}
// Netten brüte: her ay için aynı neti verecek brüt
function net2gross(year, net, opts) {
  const res = []; let cum = 0;
  const Y = YEARS[year];
  for (let m = 0; m < 12; m++) {
    let lo = net, hi = net * 2.2 + 1000;
    for (let k = 0; k < 60; k++) {
      const mid = (lo + hi) / 2;
      const p = payrollMonth(year, mid, cum, m);
      if (p.net < net) lo = mid; else hi = mid;
    }
    const g = (lo + hi) / 2; const p = payrollMonth(year, g, cum, m);
    res.push(g); cum += p.matrah;
  }
  return res;
}
function payrollMonth(year, g, cum, m) {
  const Y = YEARS[year], br = Y.brackets, base = Math.min(g, Y.asg * 9);
  const asgM = Y.asg * 0.85, cumA = asgM * m;
  const sgk = base * SGK_W, iss = base * ISS_W, matrah = g - sgk - iss;
  const gv = Math.max(0, taxOf(cum + matrah, br) - taxOf(cum, br) - (taxOf(cumA + asgM, br) - taxOf(cumA, br)));
  const dv = Math.max(0, g * DV - Y.asg * DV);
  return { net: g - sgk - iss - gv - dv, matrah };
}

const yearSeg = (val, on) => seg(Object.keys(YEARS).map(y => ({ v: +y, t: y + (YEARS[y].official ? '' : '*') })), val, on);
const monthName = m => MONTHS[app.S.settings.lang === 'en' || (document.documentElement.lang === 'en') ? 'en' : 'tr'][m];
const mN = m => tx(MONTHS.tr[m], MONTHS.en[m]);
const note = y => YEARS[y].official ? null : h('p', { class: 'muted small' }, tx('* 2027 vergi dilimleri yeniden değerleme oranına (%27,83) göre tahminidir; Resmî Gazete\'de yayımlanınca güncellenecektir. Asgari ücret (42.966 TL brüt) kesindir.', '* 2027 tax brackets are estimated from the revaluation rate (27.83%) and will be updated once officially published. The minimum wage (₺42,966 gross) is final.'));

/* ---------------- Brütten nete ---------------- */
function renderB2N(page) {
  const f = app.S.b2n, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.gross > 0)) return;
    const pr = payroll(f.year, f.gross, { disc: f.disc }), p = pr[f.month];
    const avg = pr.reduce((s, x) => s + x.net, 0) / 12;
    out.append(card(null,
      big(tx(`${mN(f.month)} ayı net maaş`, `Net pay for ${mN(f.month)}`), fmt.money(p.net), tx(`Yıllık ortalama ${fmt.money(avg)}`, `Yearly average ${fmt.money(avg)}`)),
      h('div', { class: 'months' }, ...pr.map((x, i) => h('button', { class: 'mchip' + (i === f.month ? ' on' : ''), onclick: () => { f.month = i; update(); } }, h('small', {}, mN(i).slice(0, 3)), h('b', {}, fmt.num(x.net / 1000, 1) + 'K')))),
      rows([
        [tx('Brüt maaş', 'Gross salary'), fmt.money(p.g)],
        [tx('SGK işçi payı (%14)', 'Social security (14%)'), '−' + fmt.money(p.sgk), 'neg'],
        [tx('İşsizlik sigortası (%1)', 'Unemployment ins. (1%)'), '−' + fmt.money(p.iss), 'neg'],
        [tx('Gelir vergisi matrahı', 'Income tax base'), fmt.money(p.matrah)],
        [tx(`Gelir vergisi (dilim %${p.rate})`, `Income tax (bracket ${p.rate}%)`), '−' + fmt.money(p.gv), 'neg'],
        [tx('Damga vergisi', 'Stamp tax'), '−' + fmt.money(p.dv), 'neg'],
        [tx('Asgari ücret vergi istisnası', 'Minimum wage tax exemption'), fmt.money(p.ex + p.dvEx)],
        [tx('Net maaş', 'Net salary'), fmt.money(p.net), 'hl'],
        [tx('İşverene maliyet', 'Cost to employer'), fmt.money(p.cost)]
      ]),
      h('div', { class: 'row2' }, btn(tx('12 aylık tablo', '12-month table'), () => tableSheet(f.year, pr), 'ghost'), shareBtn(() => tx(`${f.year} brüt ${fmt.money(p.g)} → ${mN(f.month)} net ${fmt.money(p.net)} (yıllık ortalama ${fmt.money(avg)})`, `${f.year} gross ${fmt.money(p.g)} → ${mN(f.month)} net ${fmt.money(p.net)} (yearly average ${fmt.money(avg)})`))),
      note(f.year)));
  };
  page.append(card(tx('Yıl', 'Year'), yearSeg(f.year, v => { f.year = v; update(); })),
    card(null,
      numField(tx('Aylık brüt maaş', 'Monthly gross salary'), fmt.num(f.gross), v => { f.gross = v; update(); }, { suffix: '₺', money: true }),
      h('div', { class: 'chips' }, h('button', { class: 'chip', onclick: () => { f.gross = YEARS[f.year].asg; rerender(); } }, tx('Asgari ücret', 'Minimum wage')), h('button', { class: 'chip', onclick: () => { f.gross = YEARS[f.year].asg * 2; rerender(); } }, tx('2 asgari', '2× minimum'))),
      toggle(tx('İşveren SGK teşviki (5 puan)', 'Employer SSI incentive (5 pts)'), f.disc, v => { f.disc = v; update(); })),
    out);
  update();
}

/* ---------------- Netten brüte ---------------- */
function renderN2B(page) {
  const f = app.S.n2b, out = h('div');
  const update = () => {
    save(); out.innerHTML = '';
    if (!(f.net > 0)) return;
    const asgNet = YEARS[f.year].asg * 0.85;
    if (f.net < asgNet - 0.5) { out.append(card(null, h('p', { class: 'muted center' }, tx(`Net tutar ${f.year} net asgari ücretten (${fmt.money(asgNet)}) düşük olamaz.`, `Net pay can't be below the ${f.year} net minimum wage (${fmt.money(asgNet)}).`)))); return; }
    const gs = net2gross(f.year, f.net, f);
    const pr = payroll(f.year, gs, { disc: f.disc });
    const p = pr[f.month];
    out.append(card(null,
      big(tx(`${mN(f.month)} ayı gereken brüt`, `Gross needed in ${mN(f.month)}`), fmt.money(gs[f.month]), tx('Vergi dilimi ilerledikçe brüt artar', 'Gross rises as the tax bracket climbs')),
      h('div', { class: 'months' }, ...gs.map((g, i) => h('button', { class: 'mchip' + (i === f.month ? ' on' : ''), onclick: () => { f.month = i; update(); } }, h('small', {}, mN(i).slice(0, 3)), h('b', {}, fmt.num(g / 1000, 1) + 'K')))),
      rows([[tx('Net maaş', 'Net salary'), fmt.money(p.net)], [tx('Gelir vergisi', 'Income tax'), fmt.money(p.gv)], [tx('Damga vergisi', 'Stamp tax'), fmt.money(p.dv)], [tx('SGK + işsizlik', 'Social security'), fmt.money(p.sgk + p.iss)], [tx('Yıllık toplam brüt', 'Total yearly gross'), fmt.money(gs.reduce((a, b) => a + b, 0)), 'hl'], [tx('İşverene yıllık maliyet', 'Yearly employer cost'), fmt.money(pr.reduce((a, b) => a + b.cost, 0))]]),
      btn(tx('12 aylık tablo', '12-month table'), () => tableSheet(f.year, pr), 'ghost'), note(f.year)));
  };
  page.append(card(tx('Yıl', 'Year'), yearSeg(f.year, v => { f.year = v; update(); })),
    card(null, numField(tx('Elinize geçmesini istediğiniz net', 'Desired net pay'), fmt.num(f.net), v => { f.net = v; update(); }, { suffix: '₺', money: true }),
      toggle(tx('İşveren SGK teşviki (5 puan)', 'Employer SSI incentive (5 pts)'), f.disc, v => { f.disc = v; update(); })),
    out);
  update();
}

function tableSheet(year, pr) {
  sheet(tx(`${year} bordro tablosu`, `${year} payroll table`), b => {
    const tot = k => pr.reduce((s, x) => s + x[k], 0);
    b.append(h('div', { class: 'scrollx' }, h('table', { class: 'tbl' },
      h('thead', {}, h('tr', {}, h('th', {}, tx('Ay', 'Month')), h('th', {}, tx('Brüt', 'Gross')), h('th', {}, 'SGK'), h('th', {}, tx('G.V.', 'Tax')), h('th', {}, tx('D.V.', 'Stamp')), h('th', {}, 'Net'), h('th', {}, '%'))),
      h('tbody', {}, ...pr.map(x => h('tr', {}, h('td', {}, mN(x.m).slice(0, 3)), h('td', {}, fmt.num(x.g, 0)), h('td', {}, fmt.num(x.sgk + x.iss, 0)), h('td', {}, fmt.num(x.gv, 0)), h('td', {}, fmt.num(x.dv, 0)), h('td', {}, fmt.num(x.net, 0)), h('td', {}, x.rate))),
        h('tr', { class: 'tot' }, h('td', {}, tx('Top.', 'Tot.')), h('td', {}, fmt.num(tot('g'), 0)), h('td', {}, fmt.num(tot('sgk') + tot('iss'), 0)), h('td', {}, fmt.num(tot('gv'), 0)), h('td', {}, fmt.num(tot('dv'), 0)), h('td', {}, fmt.num(tot('net'), 0)), h('td', {}, ''))))));
  });
}

/* ---------------- Bilgi ---------------- */
function renderInfo(page) {
  const y = app.S.infoYear;
  const Y = YEARS[y], b = Y.brackets;
  page.append(card(tx('Yıl', 'Year'), yearSeg(y, v => { app.S.infoYear = v; save(); rerender(); })),
    card(tx('Asgari ücret', 'Minimum wage'), rows([[tx('Brüt', 'Gross'), fmt.money(Y.asg)], [tx('SGK + işsizlik (%15)', 'Social security (15%)'), fmt.money(Y.asg * 0.15)], [tx('Net', 'Net'), fmt.money(Y.asg * 0.85), 'hl'], [tx('SGK tavanı', 'SSI ceiling'), fmt.money(Y.asg * 9)]])),
    card(tx('Ücret gelirleri vergi dilimleri', 'Wage income tax brackets') + (Y.official ? '' : ' *'), rows([
      [tx(`${fmt.num(b[0], 0)} ₺'ye kadar`, `Up to ₺${fmt.num(b[0], 0)}`), '%15'],
      [`${fmt.num(b[0], 0)} – ${fmt.num(b[1], 0)} ₺`, '%20'],
      [`${fmt.num(b[1], 0)} – ${fmt.num(b[2], 0)} ₺`, '%27'],
      [`${fmt.num(b[2], 0)} – ${fmt.num(b[3], 0)} ₺`, '%35'],
      [tx(`${fmt.num(b[3], 0)} ₺ üzeri`, `Over ₺${fmt.num(b[3], 0)}`), '%40']]), note(y)),
    card(tx('Kesinti oranları', 'Deduction rates'), rows([[tx('SGK işçi payı', 'Employee SSI'), '%14'], [tx('İşsizlik sigortası işçi payı', 'Employee unemployment ins.'), '%1'], [tx('Damga vergisi', 'Stamp tax'), tx('binde 7,59', '0.759%')], [tx('SGK işveren payı', 'Employer SSI'), '%21,75 (' + tx('teşvikle', 'with incentive') + ' %16,75)'], [tx('İşsizlik işveren payı', 'Employer unemployment ins.'), '%2']]),
      h('p', { class: 'muted small' }, tx('Asgari ücrete isabet eden gelir vergisi ve damga vergisi tüm çalışanların ücretinden istisna edilir. Gelir vergisi yıl içinde kümülatif matraha göre hesaplandığı için ilerleyen aylarda net maaş düşebilir.', 'Income and stamp tax on the minimum-wage portion is exempt for all employees. Because income tax is computed on the cumulative yearly base, net pay may drop in later months.'))));
}

startApp({
  id: 'maas', title: { tr: 'Maaş Hesaplama', en: 'Salary Calculator' }, color: '#2563eb', color2: '#4338ca', icon: ICONS.logo,
  privacy: 'https://yaylamu.github.io/hanedan-savaslari/maas/gizlilik.html',
  disclaimer: { tr: 'Hesaplamalar bilgilendirme amaçlıdır; özel durumlar (engellilik indirimi, BES, teşvikler) bordronuzu değiştirebilir.', en: 'Calculations are for information only; special cases (disability allowance, pension plans, incentives) can change your payroll.' },
  defaults: {
    b2n: { year: new Date().getFullYear() >= 2027 ? 2027 : 2026, gross: 60000, month: 0, disc: false },
    n2b: { year: new Date().getFullYear() >= 2027 ? 2027 : 2026, net: 50000, month: 0, disc: false },
    infoYear: new Date().getFullYear() >= 2027 ? 2027 : 2026
  },
  tabs: [
    { id: 'b2n', icon: ICONS.b2n, label: { tr: 'Brütten nete', en: 'Gross → Net' }, render: renderB2N },
    { id: 'n2b', icon: ICONS.n2b, label: { tr: 'Netten brüte', en: 'Net → Gross' }, render: renderN2B },
    { id: 'info', icon: ICONS.info, label: { tr: 'Oranlar', en: 'Rates' }, render: renderInfo }
  ]
});
