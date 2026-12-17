// Arayüz: üst çubuk, alt menü, paneller ve diyaloglar
import * as st from './state.js';
import { S, now, lv } from './state.js';
import {
  RES, BUILDINGS, TROOPS, TROOP_TYPES, TIER_UNLOCK, FACTIONS, HEROES, RARITY, heroXpNeed, TECH, NODE_TYPES, RIVALS, BOSS,
  prodRate, storeCap, protectCap, trainBatch, healCap, troopPower, DAILY, nodeAmount
} from './data.js';
import { tx, nm, getLang } from './i18n.js';
import { ads, iap, haptic, NATIVE } from './platform.js';
import { CONFIG } from './config.js';
import { sfx } from './audio.js';

const $ = (s, r = document) => r.querySelector(s);
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
export const ic = (k, cls = 'ic') => `<img class="${cls}" src="ic/${k}.webp" alt="">`;
export const sp = (k, cls = 'spimg') => `<img class="${cls}" src="spr/${k}.webp" alt="">`;
export function fmt(n) {
  n = Math.floor(n);
  const t1 = v => (v >= 100 ? Math.floor(v) : Math.floor(v * 10) / 10).toLocaleString(getLang() === 'tr' ? 'tr-TR' : 'en-US');
  if (n >= 1e6) return t1(n / 1e6) + 'M';
  if (n >= 1e4) return t1(n / 1e3) + (getLang() === 'tr' ? 'B' : 'K');
  return n.toLocaleString(getLang() === 'tr' ? 'tr-TR' : 'en-US');
}
export function fmtTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  const tr = getLang() === 'tr';
  if (sec < 60) return sec + (tr ? ' sn' : 's');
  const m = Math.floor(sec / 60), s = sec % 60;
  if (m < 60) return m + (tr ? ' dk ' : 'm ') + (s ? s + (tr ? ' sn' : 's') : '');
  const h = Math.floor(m / 60);
  if (h < 24) return h + (tr ? ' sa ' : 'h ') + (m % 60) + (tr ? ' dk' : 'm');
  return Math.floor(h / 24) + (tr ? ' g ' : 'd ') + (h % 24) + (tr ? ' sa' : 'h');
}
const RES_NAME = { food: { tr: 'Yiyecek', en: 'Food' }, wood: { tr: 'Odun', en: 'Wood' }, stone: { tr: 'Taş', en: 'Stone' }, gold: { tr: 'Altın', en: 'Gold' } };
function costHTML(cost) {
  return '<div class="cost">' + RES.filter(r => cost[r]).map(r => `<span class="${S.data.res[r] >= cost[r] ? 'ok' : 'no'}">${ic(r, 'ic s')}${fmt(cost[r])}</span>`).join('') + '</div>';
}

let G = null;
export function bindUI(ctrl) { G = ctrl; }

/* ---------- Bildirim ---------- */
let toastT = 0;
export function toast(msg, kind = '') {
  const t = $('#toast'); t.className = 'toast show ' + kind; t.textContent = msg;
  clearTimeout(toastT); toastT = setTimeout(() => t.className = 'toast', 2400);
}
export function fail(r) {
  if (!r || r.ok) return;
  const m = {
    res: tx('Yeterli kaynak yok', 'Not enough resources'), gems: tx('Yeterli elmas yok', 'Not enough gems'),
    builders: tx('Tüm inşaatçılar meşgul', 'All builders are busy'), busy: tx('Zaten çalışıyor', 'Already in progress'),
    max: tx('En yüksek seviyede', 'Max level reached'), tier: tx('Bu kademe henüz açılmadı', 'This tier is locked'),
    slots: tx('Tüm ordu yuvaları dolu. Gözcü Kulesi ve Kale ile artar.', 'All march slots are busy'),
    hero: tx('Bu komutan seferde', 'This commander is on a march'), empty: tx('Asker seç', 'Select troops'),
    cap: tx('Ordu kapasitesi aşıldı', 'Army capacity exceeded'), troops: tx('Yeterli asker yok', 'Not enough troops'),
    occupied: tx('Bu noktada zaten bir ordun var', 'You already have an army here'), gone: tx('Hedef artık yok', 'Target is gone'),
    nobuild: tx('Önce Akademi inşa et', 'Build the Academy first'), req: tx('Gereksinimler karşılanmadı', 'Requirements not met')
  }[r.msg];
  if (r.msg === 'req' && r.req) toast(tx('Gerekli: ', 'Required: ') + r.req.map(q => nm(BUILDINGS[q.k]) + ' ' + q.lv).join(', '), 'bad');
  else if (m) toast(m, 'bad');
  sfx('bad');
}

/* ---------- Üst çubuk ve alt menü ---------- */
export function buildHUD() {
  const hud = el('div', 'hud');
  hud.innerHTML = `
    <div class="hrow">
      <div class="pw" id="hPow">${ic('power', 'ic s')}<b>0</b></div>
      <div class="chip gem" id="hGem">${ic('gem', 'ic s')}<b>0</b><i>+</i></div>
      <button class="gearb" id="hSet" aria-label="settings"></button>
    </div>
    <div class="resrow">${RES.map(r => `<div class="res" id="h_${r}">${ic(r, 'ic s')}<b>0</b></div>`).join('')}</div>
    <div class="queues" id="hQ"></div>`;
  document.body.appendChild(hud);
  const qb = el('div', 'questbar'); qb.id = 'questbar'; document.body.appendChild(qb);
  const bar = el('div', 'bottombar');
  bar.innerHTML = `
    <button id="bView"><i class="bi" style="background-image:url(spr/kale.webp)"></i><span id="bViewT"></span></button>
    <button id="bHero"><i class="bi" style="background-image:url(ic/h_leyla.webp)"></i><span>${tx('Komutanlar', 'Commanders')}</span></button>
    <button id="bArmy" class="main"><i class="bi" style="background-image:url(ic/shield.webp)"></i><span>${tx('Ordu', 'Army')}</span><em id="bArmyB" hidden></em></button>
    <button id="bRep"><i class="bi" style="background-image:url(ic/scroll.webp)"></i><span>${tx('Raporlar', 'Reports')}</span><em id="bRepB" hidden></em></button>
    <button id="bGift"><i class="bi" style="background-image:url(ic/gem.webp)"></i><span>${tx('Ödüller', 'Rewards')}</span><em id="bGiftB" hidden>!</em></button>`;
  document.body.appendChild(bar);
  const t = el('div', 'toast'); t.id = 'toast'; document.body.appendChild(t);
  $('#bView').onclick = () => { sfx('tap'); G.toggleView(); };
  $('#bHero').onclick = () => { sfx('open'); openHeroes(); };
  $('#bArmy').onclick = () => { sfx('open'); openArmy(); };
  $('#bRep').onclick = () => { sfx('open'); openReports(); };
  $('#bGift').onclick = () => { sfx('open'); openRewards(); };
  $('#hGem').onclick = () => { sfx('open'); openRewards('shop'); };
  $('#hSet').onclick = () => { sfx('open'); openSettings(); };
  $('#hPow').onclick = () => { sfx('open'); openKingdom(); };
}
export function updateHUD() {
  const d = S.data; if (!d) return;
  RES.forEach(r => { const e = $('#h_' + r + ' b'); if (e) e.textContent = fmt(d.res[r]); });
  $('#hGem b').textContent = fmt(d.gems);
  $('#hPow b').textContent = fmt(st.power());
  $('#bViewT').textContent = G.view === 'city' ? tx('Harita', 'Map') : tx('Şehir', 'City');
  $('#bView .bi').style.backgroundImage = G.view === 'city' ? 'url(spr/m_barb.webp)' : 'url(spr/kale.webp)';
  const rb = $('#bRepB'); rb.hidden = !d.unread; rb.textContent = d.unread;
  const ab = $('#bArmyB'); ab.hidden = !d.marches.length; ab.textContent = d.marches.length + '/' + st.slots();
  $('#bGiftB').hidden = !(st.loginAvailable() || dailyClaimable() || (lv('han') && d.tavern.freeAt <= now()));
  // Kuyruklar
  const t = now();
  const qs = [];
  d.builders.forEach((q, i) => qs.push(q ? `<div class="qc busy" data-b="${i}">${sp(q.key, 'qi')}<span>${fmtTime(q.endAt - t)}</span></div>` : `<div class="qc idle" data-b="${i}"><span class="ham"></span><span>${tx('Boşta', 'Idle')}</span></div>`));
  if (d.researching) qs.push(`<div class="qc busy" data-r="1">${ic('scroll', 'qi')}<span>${fmtTime(d.researching.endAt - t)}</span></div>`);
  const hq = $('#hQ'); const html = qs.join('');
  if (hq.__h !== html) { hq.innerHTML = html; hq.__h = html;
    hq.querySelectorAll('[data-b]').forEach(e => e.onclick = () => { const q = d.builders[+e.dataset.b]; if (q) openSpeed({ kind: 'build', i: +e.dataset.b }); else G.suggestBuild(); });
    hq.querySelectorAll('[data-r]').forEach(e => e.onclick = () => openSpeed({ kind: 'research' }));
  }
  // Görev
  const q = st.currentQuest(), done = q.ok();
  const qb = $('#questbar');
  const qh = `<div class="qicon">${ic('scroll', 'ic')}</div><div class="qtxt">${nm(q.t)}</div>` + (done ? `<button class="btn small orange">${tx('Al', 'Claim')}</button>` : `<span class="go">›</span>`);
  if (qb.__h !== qh) { qb.innerHTML = qh; qb.__h = qh; qb.classList.toggle('done', done);
    qb.onclick = () => { if (q.ok()) { const r = st.claimQuest(); if (r) { sfx('level'); haptic.good(); showReward(r, tx('Görev tamamlandı!', 'Quest complete!')); } } else G.guideQuest(); };
  }
}
function dailyClaimable() { const d = S.data.daily; return st.DAILY_CHESTS.some((c, i) => d.pts >= c.pts && !d.claimed.includes(i)); }

/* ---------- Panel yardımcıları ---------- */
export function closePanels() { document.querySelectorAll('.panel,.sheet').forEach(p => p.remove()); }
export function isPanelOpen() { return !!document.querySelector('.panel,.sheet'); }
function panel(title, cls = '') {
  closePanels();
  const p = el('div', 'panel ' + cls);
  p.innerHTML = `<div class="pbox"><div class="phead"><h2>${title}</h2><button class="x">✕</button></div><div class="pbody"></div></div>`;
  p.querySelector('.x').onclick = () => { sfx('tap'); p.remove(); };
  p.addEventListener('pointerdown', e => { if (e.target === p) p.remove(); });
  document.body.appendChild(p);
  return p.querySelector('.pbody');
}
function btn(label, cls, fn) { const b = el('button', 'btn ' + cls, label); b.onclick = e => { e.stopPropagation(); haptic.tap(); fn(b); }; return b; }
export function showReward(r, title) {
  const items = [];
  RES.forEach(k => { if (r[k]) items.push([k, fmt(r[k])]); });
  if (r.gems) items.push(['gem', r.gems]);
  if (r.speed5) items.push(['hourglass', r.speed5 + '×5' + tx('dk', 'm')]);
  if (r.speed60) items.push(['hourglass', r.speed60 + '×60' + tx('dk', 'm')]);
  if (r.book) items.push(['scroll', r.book + ' ' + tx('Tecrübe Kitabı', 'XP Book')]);
  if (r.chestS) items.push(['gift', r.chestS + ' ' + tx('Gümüş Sandık', 'Silver Chest')]);
  if (r.chestG) items.push(['gift', r.chestG + ' ' + tx('Altın Sandık', 'Gold Chest')]);
  const b = panel(title || tx('Ödül', 'Reward'), 'small celebrate');
  b.innerHTML = `<div class="rewards">${items.map(([k, v]) => `<div class="rw">${k === 'gift' ? '<span class="giftic"></span>' : ic(k, 'ic l')}<b>${v}</b></div>`).join('')}</div>`;
  b.appendChild(btn(tx('Harika!', 'Great!'), 'green wide', () => closePanels()));
}

/* ---------- Bina ---------- */
const DESC = {
  hall: { tr: 'Krallığının kalbi. Yükseldikçe yeni binalar ve seviyeler açılır.', en: 'The heart of your kingdom. Unlocks new buildings and levels.' },
  prod: { tr: 'Kendiliğinden kaynak üretir. Dolunca dokunup topla.', en: 'Produces resources over time. Tap to collect.' },
  train: { tr: 'Asker eğitir. Seviyesi arttıkça daha güçlü kademeler açılır.', en: 'Trains troops. Higher levels unlock stronger tiers.' },
  store: { tr: 'Üretim binalarının depolama sınırını ve korumayı artırır.', en: 'Raises storage and protection.' },
  heal: { tr: 'Savaşta yaralanan askerleri iyileştirir.', en: 'Heals wounded troops.' },
  research: { tr: 'Krallığını güçlendiren bilgileri araştır.', en: 'Research technologies.' },
  tower: { tr: 'Haritadaki görüş alanını ve ordu yuvalarını artırır.', en: 'Extends map vision and march slots.' },
  tavern: { tr: 'Sandık açıp yeni komutanlar kazan.', en: 'Open chests to recruit commanders.' },
  wall: { tr: 'Şehrini korur ve krallık gücünü artırır.', en: 'Protects your city and adds power.' }
};
function effectLine(k, l) {
  const B = BUILDINGS[k];
  if (!l) return '';
  if (B.kind === 'prod') return `${ic(B.res, 'ic s')} ${fmt(st.prodPerHour(k))}/${tx('sa', 'h')}`;
  if (B.kind === 'train') return `${tx('Toplu eğitim', 'Batch')}: ${trainBatch(l)}`;
  if (B.kind === 'store') return `${tx('Depolama', 'Storage')}: ${fmt(storeCap(l))}`;
  if (B.kind === 'heal') return `${tx('Yaralı kapasitesi', 'Infirmary capacity')}: ${fmt(healCap(l))}`;
  if (B.kind === 'tower') return `${tx('Görüş', 'Vision')}: ${st.visibleRadius().toFixed(0)} · ${tx('Ordu yuvası', 'Slots')}: ${st.slots()}`;
  if (B.kind === 'hall') return `${tx('Ordu kapasitesi', 'Army cap')}: ${fmt(st.maxArmy())} · ${tx('Ordu yuvası', 'Slots')}: ${st.slots()}`;
  return '';
}
export function openBuilding(k) {
  const B = BUILDINGS[k], l = lv(k);
  const body = panel(nm(B) + (l ? ` · ${tx('Sv', 'Lv')} ${l}` : ''), 'bpanel');
  const head = el('div', 'bhead', `<div class="bimg">${sp(k)}</div><div class="binfo"><p>${nm(DESC[B.kind])}</p><div class="eff">${effectLine(k, l)}</div></div>`);
  body.appendChild(head);
  // Eylem düğmeleri
  const acts = el('div', 'acts');
  if (l > 0) {
    if (B.kind === 'prod') { const p = st.pending(k); acts.appendChild(btn(`${ic(B.res, 'ic s')} ${tx('Topla', 'Collect')} ${fmt(p)}`, p > 0 ? 'green' : 'gray', () => { if (st.collect(k) > 0) { sfx('coin'); G.floatRes(k, B.res, p); openBuilding(k); } })); }
    if (B.kind === 'train') acts.appendChild(btn(`${ic('shield', 'ic s')} ${tx('Eğit', 'Train')}`, 'orange', () => openTrain(k)));
    if (B.kind === 'research') acts.appendChild(btn(`${ic('scroll', 'ic s')} ${tx('Araştır', 'Research')}`, 'blue', () => openResearch()));
    if (B.kind === 'heal') acts.appendChild(btn(`${tx('İyileştir', 'Heal')} (${st.woundedTotal()})`, 'blue', () => openHeal()));
    if (B.kind === 'tavern') acts.appendChild(btn(`<span class="giftic s"></span> ${tx('Sandıklar', 'Chests')}`, 'orange', () => openTavern()));
    if (B.kind === 'hall') acts.appendChild(btn(`${ic('power', 'ic s')} ${tx('Krallık', 'Kingdom')}`, 'blue', () => openKingdom()));
  }
  if (acts.children.length) body.appendChild(acts);
  // Yükseltme
  const bi = S.data.builders.findIndex(q => q && q.key === k);
  const up = el('div', 'upbox');
  if (bi >= 0) {
    const q = S.data.builders[bi];
    up.innerHTML = `<h4>${tx('Yükseltiliyor', 'Upgrading')} → ${q.to}</h4><div class="pbar"><div style="width:${100 * (1 - (q.endAt - now()) / q.dur)}%"></div></div><div class="tleft" data-end="${q.endAt}">${fmtTime(q.endAt - now())}</div>`;
    up.appendChild(btn(`${ic('hourglass', 'ic s')} ${tx('Hızlandır', 'Speed up')}`, 'orange wide', () => openSpeed({ kind: 'build', i: bi })));
  } else {
    const inf = st.upgradeInfo(k);
    if (inf.max) up.innerHTML = `<h4>${tx('En yüksek seviye', 'Max level')}</h4>`;
    else {
      up.innerHTML = `<h4>${l ? tx('Yükselt', 'Upgrade') + ' → ' + inf.to : tx('İnşa et', 'Build')}</h4>` + costHTML(inf.cost) +
        `<div class="tline">${ic('hourglass', 'ic s')} ${fmtTime(inf.time)}</div>` +
        (inf.req.length ? `<div class="reqs">${inf.req.map(r => `<span class="no">${nm(BUILDINGS[r.k])} ${tx('Sv', 'Lv')} ${r.lv}</span>`).join('')}</div>` : '');
      const row = el('div', 'orow');
      row.appendChild(btn(l ? tx('Yükselt', 'Upgrade') : tx('İnşa et', 'Build'), 'green', () => {
        const r = st.startUpgrade(k);
        if (r.ok) { sfx('build'); haptic.good(); closePanels(); }
        else if (r.msg === 'res') { const g = st.gemCostForRes(r.need); confirmBox(tx(`Eksik kaynakları ${g} elmasla tamamla?`, `Complete missing resources for ${g} gems?`), () => { const r2 = st.startUpgrade(k, true); if (r2.ok) { sfx('build'); closePanels(); } else fail(r2); }); }
        else if (r.msg === 'req') { fail(r); const need = r.req[0]; if (need) setTimeout(() => G.focusBuilding(need.k), 300); }
        else fail(r);
      }));
      up.appendChild(row);
    }
  }
  body.appendChild(up);
}
export function confirmBox(text, onYes) {
  const p = el('div', 'panel confirm');
  p.innerHTML = `<div class="pbox"><div class="pbody"><p>${text}</p><div class="orow"></div></div></div>`;
  const row = p.querySelector('.orow');
  row.appendChild(btn(tx('Vazgeç', 'Cancel'), 'gray', () => p.remove()));
  row.appendChild(btn(tx('Tamam', 'OK'), 'green', () => { p.remove(); onYes(); }));
  document.body.appendChild(p);
}

/* ---------- Hızlandırma ---------- */
export function openSpeed(tg) {
  const q = st.timerOf(tg); if (!q) return;
  const body = panel(tx('Hızlandır', 'Speed up'), 'small');
  const left = el('div', 'bigtime', fmtTime(q.endAt - now())); left.dataset.end = q.endAt; left.classList.add('tleft');
  body.appendChild(left);
  const list = el('div', 'speedlist');
  const d = S.data;
  const add = (label, cls, fn, dis) => { const b = btn(label, cls + (dis ? ' off' : ''), () => { if (!dis) fn(); }); list.appendChild(b); };
  add(`${ic('hourglass', 'ic s')} 5 ${tx('dk', 'm')} (${d.items.speed5})`, 'blue', () => { st.useSpeedItem(tg, 'speed5'); sfx('coin'); refreshSpeed(tg); }, !d.items.speed5);
  add(`${ic('hourglass', 'ic s')} 60 ${tx('dk', 'm')} (${d.items.speed60})`, 'blue', () => { st.useSpeedItem(tg, 'speed60'); sfx('coin'); refreshSpeed(tg); }, !d.items.speed60);
  add(`▶ ${tx('Reklam izle: -15 dk', 'Watch ad: -15m')}`, 'orange', async () => {
    if (!st.adAllowed()) { toast(tx('Bugünlük reklam hakkın doldu', 'Daily ad limit reached'), 'bad'); return; }
    const ok = await ads.rewarded(); if (ok) { st.adUsed(); st.speedUp(tg, 900); sfx('coin'); refreshSpeed(tg); }
  }, false);
  const g = st.gemsForTime(q.endAt - now());
  add(`${ic('gem', 'ic s')} ${tx('Hemen bitir', 'Finish now')} ${g}`, 'green', () => { const r = st.finishWithGems(tg); if (r.ok) { sfx('level'); closePanels(); } else fail(r); }, false);
  body.appendChild(list);
}
function refreshSpeed(tg) { if (st.timerOf(tg)) openSpeed(tg); else closePanels(); }

/* ---------- Eğitim ---------- */
let trainTier = 0, trainN = 0;
export function openTrain(bk) {
  const B = BUILDINGS[bk], type = B.troop, T = TROOPS[type];
  const body = panel(`${nm(B)} · ${nm(T)}`, 'tpanel');
  const cur = S.data.training[bk];
  if (cur) {
    const box = el('div', 'upbox', `<h4>${tx('Eğitiliyor', 'Training')}: ${cur.n} ${nm(T)} ${['I', 'II', 'III'][cur.tier]}</h4><div class="pbar"><div style="width:${100 * (1 - (cur.endAt - now()) / cur.dur)}%"></div></div><div class="tleft" data-end="${cur.endAt}">${fmtTime(cur.endAt - now())}</div>`);
    box.appendChild(btn(`${ic('hourglass', 'ic s')} ${tx('Hızlandır', 'Speed up')}`, 'orange wide', () => openSpeed({ kind: 'train', k: bk })));
    body.appendChild(box);
    return;
  }
  const tabs = el('div', 'tabs');
  [0, 1, 2].forEach(i => { const inf = st.trainInfo(bk, i); const b = el('button', 'tab' + (i === trainTier ? ' on' : '') + (inf.unlocked ? '' : ' locked'), `${ic(T.icon[i], 'ic s')} ${['I', 'II', 'III'][i]}`); b.onclick = () => { trainTier = i; openTrain(bk); }; tabs.appendChild(b); });
  body.appendChild(tabs);
  const inf = st.trainInfo(bk, trainTier);
  const t = inf.t;
  const card = el('div', 'ucard', `<div class="uimg">${ic(T.icon[trainTier], 'ic xl')}</div><div class="ustats">
    <div><span>${tx('Saldırı', 'Attack')}</span><b>${t.atk}</b></div><div><span>${tx('Savunma', 'Defense')}</span><b>${t.def}</b></div>
    <div><span>${tx('Can', 'Health')}</span><b>${t.hp}</b></div><div><span>${tx('Taşıma', 'Load')}</span><b>${t.load}</b></div>
    <div><span>${tx('Elde', 'Owned')}</span><b>${fmt(S.data.troops[type][trainTier])}</b></div></div>`);
  body.appendChild(card);
  if (!inf.unlocked) { body.appendChild(el('p', 'muted', tx(`${nm(B)} ${TIER_UNLOCK[trainTier]}. seviyede açılır`, `Unlocks at ${nm(B)} level ${TIER_UNLOCK[trainTier]}`))); return; }
  const maxAff = Math.max(1, Math.min(inf.batch, ...RES.filter(r => t.cost[r]).map(r => Math.floor(S.data.res[r] / t.cost[r]))));
  if (!trainN || trainN > inf.batch) trainN = Math.min(inf.batch, maxAff);
  const sl = el('div', 'slider', `<input type="range" min="1" max="${inf.batch}" value="${trainN}"><div class="snum"><b>${trainN}</b> / ${inf.batch}</div>`);
  const costBox = el('div', '');
  const upd = () => { const c = {}; RES.forEach(r => { if (t.cost[r]) c[r] = t.cost[r] * trainN; }); costBox.innerHTML = costHTML(c) + `<div class="tline">${ic('hourglass', 'ic s')} ${fmtTime(Math.max(5, inf.time * trainN))}</div>`; sl.querySelector('b').textContent = trainN; };
  sl.querySelector('input').oninput = e => { trainN = +e.target.value; upd(); };
  body.appendChild(sl); body.appendChild(costBox); upd();
  const row = el('div', 'orow');
  row.appendChild(btn(tx('En fazla', 'Max'), 'gray', () => { trainN = maxAff; sl.querySelector('input').value = trainN; upd(); }));
  row.appendChild(btn(`${ic('shield', 'ic s')} ${tx('Eğit', 'Train')}`, 'green', () => { const r = st.startTrain(bk, trainTier, trainN); if (r.ok) { sfx('build'); haptic.good(); closePanels(); toast(tx('Eğitim başladı', 'Training started'), 'good'); } else fail(r); }));
  body.appendChild(row);
}

/* ---------- Şifa ---------- */
export function openHeal() {
  const body = panel(tx('Şifahane', 'Infirmary'), 'small');
  const d = S.data;
  if (d.healing) {
    const box = el('div', 'upbox', `<h4>${tx('İyileştiriliyor', 'Healing')}</h4><div class="tleft" data-end="${d.healing.endAt}">${fmtTime(d.healing.endAt - now())}</div>`);
    box.appendChild(btn(`${ic('hourglass', 'ic s')} ${tx('Hızlandır', 'Speed up')}`, 'orange wide', () => openSpeed({ kind: 'heal' })));
    body.appendChild(box); return;
  }
  const n = st.woundedTotal();
  body.appendChild(el('p', '', `${tx('Yaralı asker', 'Wounded troops')}: <b>${fmt(n)}</b> / ${fmt(healCap(lv('sifahane')))}`));
  if (!n) { body.appendChild(el('p', 'muted', tx('Yaralı asker yok', 'No wounded troops'))); return; }
  body.insertAdjacentHTML('beforeend', costHTML(st.healCost()));
  body.appendChild(btn(tx('İyileştir', 'Heal'), 'green wide', () => { const r = st.startHeal(); if (r.ok) { sfx('build'); closePanels(); } else fail(r); }));
}

/* ---------- Araştırma ---------- */
export function openResearch() {
  const body = panel(tx('Akademi', 'Academy'), 'wide');
  const d = S.data;
  if (d.researching) {
    const q = d.researching;
    const box = el('div', 'upbox', `<h4>${nm(TECH[q.key])} → ${q.to}</h4><div class="pbar"><div style="width:${100 * (1 - (q.endAt - now()) / q.dur)}%"></div></div><div class="tleft" data-end="${q.endAt}">${fmtTime(q.endAt - now())}</div>`);
    box.appendChild(btn(`${ic('hourglass', 'ic s')} ${tx('Hızlandır', 'Speed up')}`, 'orange wide', () => openSpeed({ kind: 'research' })));
    body.appendChild(box);
  }
  const grid = el('div', 'techs');
  for (const k of Object.keys(TECH)) {
    const T = TECH[k], inf = st.techInfo(k);
    const c = el('div', 'tech' + (inf.locked ? ' locked' : '') + (inf.max ? ' max' : ''));
    const effTxt = '+' + Math.round(T.per * 100 * Math.max(1, inf.cur)) + '%';
    c.innerHTML = `<div class="ti">${ic(T.icon, 'ic l')}</div><div class="tn">${nm(T)}</div><div class="tl">${inf.cur}/${T.max}</div><div class="te">${inf.cur ? effTxt : ''}</div>` +
      (inf.locked ? `<div class="tr">${tx('Akademi', 'Academy')} ${T.req}</div>` : inf.max ? '' : costHTML(inf.cost) + `<div class="tt">${fmtTime(inf.time)}</div>`);
    c.onclick = () => {
      if (inf.locked || inf.max) return;
      const r = st.startResearch(k);
      if (r.ok) { sfx('build'); haptic.good(); openResearch(); } else fail(r);
    };
    grid.appendChild(c);
  }
  body.appendChild(grid);
}

/* ---------- Komutanlar ---------- */
export function heroCard(k, h) {
  const H = HEROES[k], R = RARITY[H.rarity];
  return `<div class="hcard${h ? '' : ' locked'}" data-h="${k}" style="--rc:${R.color}">${ic(H.portrait, 'hp')}<div class="hn">${nm(H)}</div>` +
    (h ? `<div class="hl">${tx('Sv', 'Lv')} ${h.level} <span class="stars">${'★'.repeat(h.stars)}</span></div>` : `<div class="hl">${tx('Kilitli', 'Locked')}</div>`) + '</div>';
}
export function openHeroes() {
  const body = panel(tx('Komutanlar', 'Commanders'), 'wide');
  const grid = el('div', 'heroes');
  const keys = Object.keys(HEROES).sort((a, b) => (!!S.data.heroes[b]) - (!!S.data.heroes[a]) || HEROES[b].rarity - HEROES[a].rarity);
  grid.innerHTML = keys.map(k => heroCard(k, S.data.heroes[k])).join('');
  grid.querySelectorAll('.hcard').forEach(c => c.onclick = () => openHero(c.dataset.h));
  body.appendChild(grid);
  if (lv('han')) body.appendChild(btn(`<span class="giftic s"></span> ${tx('Han: Komutan bul', 'Tavern: Recruit')}`, 'orange wide', () => openTavern()));
  else body.appendChild(el('p', 'muted', tx('Han inşa edince yeni komutanlar bulabilirsin (Kale 5).', 'Build the Tavern to recruit more commanders (Castle 5).')));
}
export function openHero(k) {
  const H = HEROES[k], h = S.data.heroes[k], R = RARITY[H.rarity];
  const body = panel(nm(H), 'small');
  body.innerHTML = `<div class="hdetail" style="--rc:${R.color}">${ic(H.portrait, 'hpl')}<div><div class="rar">${nm(R)}</div>` +
    (h ? `<div>${tx('Seviye', 'Level')} <b>${h.level}</b> <span class="stars">${'★'.repeat(h.stars)}</span></div><div class="xpbar2"><div style="width:${Math.min(100, 100 * h.xp / heroXpNeed(h.level))}%"></div></div><div class="small">${tx('Parça', 'Shards')}: ${h.shards}${h.stars < 5 ? '/' + st.STAR_SHARDS[h.stars - 1] : ''}</div>` : `<div class="muted">${tx('Handaki sandıklardan çıkar', 'Found in Tavern chests')}</div>`) +
    `</div></div><div class="skill"><b>${tx('Yetenek', 'Skill')}:</b> ${nm(H.sk)}<br><span class="small">${Object.entries(H.skill).map(([kk, v]) => `+${Math.round(v * 100 * (h ? (1 + (h.level - 1) * 0.02 + (h.stars - 1) * 0.08) : 1))}% ${statName(kk)}`).join(' · ')}</span></div>`;
  if (h) body.appendChild(btn(`${ic('scroll', 'ic s')} ${tx('Tecrübe Kitabı kullan', 'Use XP Book')} (${S.data.items.book})`, S.data.items.book ? 'blue wide' : 'gray wide', () => { if (st.useBook(k)) { sfx('level'); openHero(k); } else toast(tx('Kitabın yok', 'No books'), 'bad'); }));
}
function statName(k) {
  const map = { atk: tx('saldırı', 'attack'), def: tx('savunma', 'defense') };
  if (k === 'hp') return tx('can', 'health'); if (k === 'march') return tx('yürüyüş hızı', 'march speed'); if (k === 'gather') return tx('toplama', 'gathering'); if (k === 'load') return tx('taşıma', 'load');
  const [a, b] = k.split('_'); const who = a === 'all' ? tx('tüm birlik', 'all troops') : nm(TROOPS[a]); return who + ' ' + map[b];
}

/* ---------- Han ---------- */
export function openTavern() {
  const body = panel(tx('Han', 'Tavern'), 'small');
  const d = S.data, t = now();
  const free = d.tavern.freeAt <= t;
  const box = el('div', 'chests');
  const s = el('div', 'chest silver', `<span class="giftic l"></span><b>${tx('Gümüş Sandık', 'Silver Chest')}</b><small>${tx('Nadir komutan parçaları', 'Rare commander shards')}</small>`);
  s.appendChild(btn(free ? tx('Bedava aç', 'Open free') : d.items.chestS ? `${tx('Aç', 'Open')} (${d.items.chestS})` : `${ic('gem', 'ic s')} 60`, free ? 'green' : 'blue', () => {
    if (free) d.tavern.freeAt = t + 22 * 3600; else if (d.items.chestS) d.items.chestS--; else if (d.gems >= 60) d.gems -= 60; else return fail({ msg: 'gems' });
    revealChest(st.openChest('S'));
  }));
  if (!free) s.appendChild(el('small', 'tleft', fmtTime(d.tavern.freeAt - t))).dataset.end = d.tavern.freeAt;
  const g = el('div', 'chest gold', `<span class="giftic l gold"></span><b>${tx('Altın Sandık', 'Gold Chest')}</b><small>${tx('Efsanevi komutan şansı', 'Chance of Legendary')} · ${10 - d.tavern.goldPity} ${tx('sandıkta garanti', 'to guaranteed')}</small>`);
  g.appendChild(btn(d.items.chestG ? `${tx('Aç', 'Open')} (${d.items.chestG})` : `${ic('gem', 'ic s')} 280`, 'orange', () => {
    if (d.items.chestG) d.items.chestG--; else if (d.gems >= 280) d.gems -= 280; else return fail({ msg: 'gems' });
    revealChest(st.openChest('G'));
  }));
  box.appendChild(s); box.appendChild(g); body.appendChild(box);
}
function revealChest(r) {
  sfx('level'); haptic.good();
  const H = HEROES[r.hero];
  const body = panel(r.isNew ? tx('Yeni komutan!', 'New commander!') : tx('Komutan parçası', 'Commander shards'), 'small celebrate');
  body.innerHTML = `<div class="reveal" style="--rc:${RARITY[H.rarity].color}">${ic(H.portrait, 'hpl')}<h3>${nm(H)}</h3><div>${nm(RARITY[H.rarity])}</div>` +
    (r.isNew ? '' : `<div>+${r.shards} ${tx('parça', 'shards')}${r.starUp ? ' · ★' + r.starUp : ''}</div>`) +
    (r.items.book ? `<div>${ic('scroll', 'ic s')} +1 ${tx('Tecrübe Kitabı', 'XP Book')}</div>` : '') + (r.items.speed60 ? `<div>${ic('hourglass', 'ic s')} +60 ${tx('dk', 'm')}</div>` : '') + '</div>';
  body.appendChild(btn(tx('Tamam', 'OK'), 'green wide', () => openTavern()));
}

/* ---------- Ordu ---------- */
export function openArmy() {
  const body = panel(tx('Ordu', 'Army'), 'wide');
  const d = S.data, t = now();
  if (d.marches.length) {
    body.appendChild(el('h4', '', `${tx('Seferler', 'Marches')} (${d.marches.length}/${st.slots()})`));
    for (const m of d.marches) {
      const o = st.objById(m.target);
      const ph = { go: tx('Yolda', 'Marching'), gather: tx('Topluyor', 'Gathering'), back: tx('Dönüyor', 'Returning') }[m.phase];
      const end = m.phase === 'go' ? m.arriveAt : m.phase === 'gather' ? m.gEnd : m.backAt;
      const row = el('div', 'mrow', `${ic(HEROES[m.hero].portrait, 'ic l')}<div><b>${nm(HEROES[m.hero])}</b><div class="small">${ph} · ${targetName(o, m)} · <span class="tleft" data-end="${end}">${fmtTime(end - t)}</span></div></div>`);
      if (m.phase !== 'back') row.appendChild(btn(tx('Geri çağır', 'Recall'), 'gray small', () => { st.recallMarch(m.id); openArmy(); }));
      else row.appendChild(btn(tx('Göster', 'Show'), 'blue small', () => { closePanels(); G.showOnMap(m.tx, m.ty); }));
      body.appendChild(row);
    }
  }
  body.appendChild(el('h4', '', `${tx('Şehirdeki birlikler', 'Troops in city')} · ${fmt(st.homeTotal())}`));
  const tbl = el('div', 'troops');
  for (const tp of TROOP_TYPES) for (let i = 0; i < 3; i++) {
    const n = d.troops[tp][i], w = d.wounded[tp][i]; if (!n && !w) continue;
    tbl.insertAdjacentHTML('beforeend', `<div class="tro">${ic(TROOPS[tp].icon[i], 'ic l')}<b>${fmt(n)}</b><small>${nm(TROOPS[tp])} ${['I', 'II', 'III'][i]}</small>${w ? `<small class="wnd">+${fmt(w)} ${tx('yaralı', 'wounded')}</small>` : ''}</div>`);
  }
  if (!tbl.children.length) tbl.innerHTML = `<p class="muted">${tx('Askerin yok. Kışladan eğit.', 'No troops. Train at the Barracks.')}</p>`;
  body.appendChild(tbl);
  body.appendChild(el('p', 'small muted', `${tx('Ordu kapasitesi', 'Army capacity')}: ${fmt(st.maxArmy())} · ${tx('Karşı birlik', 'Counters')}: ${nm(TROOPS.piyade)} › ${nm(TROOPS.suvari)} › ${nm(TROOPS.okcu)} › ${nm(TROOPS.piyade)}`));
}
function targetName(o, m) {
  if (!o) return '?';
  if (o.kind === 'node') return `${nm(NODE_TYPES[o.type])} ${o.lv}`;
  if (o.kind === 'barb') return `${tx('Barbar', 'Barbarian')} ${o.lv}`;
  if (o.kind === 'city') return nm(RIVALS[o.ri].name);
  if (o.kind === 'fort') return `${tx('Barbar Kalesi', 'Barbarian Fort')} ${o.lv}`;
  if (o.kind === 'boss') return nm(BOSS.name);
  return '?';
}

/* ---------- Harita nesnesi ---------- */
export function openTarget(o) {
  const vis = st.isVisible(o.x, o.y);
  const body = panel(targetName(o), 'small');
  if (!vis) { body.appendChild(el('p', 'muted', tx('Bu bölge sisle kaplı. Gözcü Kulesi ve Kale seviyesi görüşünü genişletir.', 'This area is in fog. Upgrade the Watchtower and Castle to see further.'))); return; }
  const dist = st.dist(st.HOME, [o.x, o.y]);
  const info = el('div', 'tinfo');
  if (o.kind === 'node') {
    const res = NODE_TYPES[o.type].res;
    info.innerHTML = `${sp(NODE_TYPES[o.type].sprite, 'spmini')}<div><div>${ic(res, 'ic s')} ${fmt(o.amount)} / ${fmt(nodeAmount(o.type, o.lv))}</div><div class="small">${tx('Uzaklık', 'Distance')}: ${dist.toFixed(1)}</div></div>`;
    body.appendChild(info);
    const busy = S.data.marches.find(m => m.target === o.id);
    if (busy) { body.appendChild(btn(tx('Geri çağır', 'Recall'), 'gray wide', () => { st.recallMarch(busy.id); closePanels(); })); return; }
    body.appendChild(btn(`${tx('Topla', 'Gather')}`, 'green wide', () => openMarch(o)));
    return;
  }
  const ep = st.enemyPreview(o);
  const beaten = o.kind === 'city' && o.beatenAt && now() - o.beatenAt < 1800;
  info.innerHTML = `${sp(o.kind === 'city' ? RIVALS[o.ri].sprite : o.kind === 'fort' ? 'sur' : o.kind === 'boss' ? 'm_boss' : 'm_barb', 'spmini')}<div><div>${ic('power', 'ic s')} ${tx('Güç', 'Power')}: <b>${fmt(ep.power)}</b></div><div>${ic('shield', 'ic s')} ${tx('Asker', 'Troops')}: ${fmt(ep.count)}</div>${ep.wall ? `<div class="small">${tx('Sur', 'Wall')}: ${ep.wall}</div>` : ''}<div class="small">${tx('Uzaklık', 'Distance')}: ${dist.toFixed(1)}</div></div>`;
  body.appendChild(info);
  const hint = { barb: tx('Yenince kaynak, eşya ve komutan tecrübesi kazanırsın.', 'Defeat for resources, items and commander XP.'), city: tx('Rakip şehri yağmala. Kuşatma birlikleri surlara karşı güçlüdür.', 'Raid the rival city. Siege units are strong against walls.'), fort: tx('Güçlü bir kale. Büyük elmas ödülü verir.', 'A strong fort. Big gem reward.'), boss: tx('Krallığın en büyük tehdidi. Yenen efsanevi komutan kazanır.', 'The greatest threat. Defeat it to earn a legendary commander.') }[o.kind];
  body.appendChild(el('p', 'small muted', hint));
  if (beaten) body.appendChild(el('p', 'small', tx('Bu şehir yakın zamanda yenildi, ordusu toparlanıyor.', 'Recently defeated; its army is recovering.')));
  body.appendChild(btn(`${ic('shield', 'ic s')} ${tx('Saldır', 'Attack')}`, 'orange wide', () => openMarch(o)));
}

let marchSel = null;
export function openMarch(o) {
  const d = S.data;
  const free = Object.keys(d.heroes).filter(k => !st.busyHeroes().has(k));
  if (d.marches.length >= st.slots()) return fail({ msg: 'slots' });
  if (!free.length) return fail({ msg: 'hero' });
  if (!st.homeTotal()) return toast(tx('Şehirde asker yok', 'No troops in city'), 'bad');
  const body = panel(tx('Sefer hazırla', 'Prepare march'), 'wide');
  let hero = marchSel && free.includes(marchSel) ? marchSel : free.sort((a, b) => (d.heroes[b].level + HEROES[b].rarity * 3) - (d.heroes[a].level + HEROES[a].rarity * 3))[0];
  const army = {}; for (const t of TROOP_TYPES) army[t] = [0, 0, 0];
  const cap = st.maxArmy();
  const gather = o.kind === 'node';
  function autoFill() {
    for (const t of TROOP_TYPES) army[t] = [0, 0, 0];
    let room = cap;
    // Toplamada taşıma kapasitesi yüksek birlikler, savaşta güçlü kademeler önce
    const order = [];
    for (const t of TROOP_TYPES) for (let i = 2; i >= 0; i--) order.push([t, i]);
    order.sort((a, b) => gather ? TROOPS[b[0]].tiers[b[1]].load - TROOPS[a[0]].tiers[a[1]].load : troopPower(b[0], b[1]) - troopPower(a[0], a[1]));
    if (gather) {
      const need = o.amount; let load = 0;
      for (const [t, i] of order) { const per = TROOPS[t].tiers[i].load; const n = Math.min(d.troops[t][i], room, Math.ceil((need - load) / per)); if (n > 0) { army[t][i] = n; room -= n; load += n * per; } if (load >= need) break; }
    } else {
      // dengeli dağıt
      const total = Math.min(cap, st.homeTotal());
      for (const [t, i] of order) { const n = Math.min(d.troops[t][i], room); army[t][i] = n; room -= n; if (room <= 0) break; }
      void total;
    }
  }
  autoFill();
  const heroRow = el('div', 'herosel');
  const rows = el('div', 'msliders');
  const sum = el('div', 'msum');
  function render() {
    heroRow.innerHTML = Object.keys(d.heroes).map(k => `<div class="hs${k === hero ? ' on' : ''}${st.busyHeroes().has(k) ? ' busy' : ''}" data-h="${k}">${ic(HEROES[k].portrait, 'ic l')}<small>${tx('Sv', 'Lv')} ${d.heroes[k].level}</small></div>`).join('');
    heroRow.querySelectorAll('.hs').forEach(e => e.onclick = () => { if (e.classList.contains('busy')) return; hero = e.dataset.h; marchSel = hero; render(); });
    rows.innerHTML = '';
    for (const t of TROOP_TYPES) for (let i = 0; i < 3; i++) {
      const have = d.troops[t][i]; if (!have) continue;
      const r = el('div', 'mrowsl', `${ic(TROOPS[t].icon[i], 'ic l')}<div class="msl"><small>${nm(TROOPS[t])} ${['I', 'II', 'III'][i]}</small><input type="range" min="0" max="${have}" value="${army[t][i]}"></div><b>${army[t][i]}</b>`);
      r.querySelector('input').oninput = e => { army[t][i] = +e.target.value; r.querySelector('b').textContent = army[t][i]; updSum(); };
      rows.appendChild(r);
    }
    updSum();
  }
  function updSum() {
    const n = st.armyCount(army); let p = 0; for (const t of TROOP_TYPES) army[t].forEach((c, i) => p += c * troopPower(t, i));
    const tt = st.travelTime([o.x, o.y], hero);
    let extra = '';
    if (gather) { const load = st.armyLoad(army, hero); extra = `${ic(NODE_TYPES[o.type].res, 'ic s')} ${fmt(Math.min(load, o.amount))}`; }
    else { const ep = st.enemyPreview(o); const ratio = p / Math.max(1, ep.power); extra = `<span class="${ratio > 1.3 ? 'ok' : ratio > 0.9 ? 'warn' : 'no'}">${ic('power', 'ic s')} ${fmt(p)} vs ${fmt(ep.power)}</span>`; }
    sum.innerHTML = `<div>${tx('Asker', 'Troops')}: <b class="${n > cap ? 'no' : ''}">${fmt(n)}</b>/${fmt(cap)}</div><div>${extra}</div><div>${ic('hourglass', 'ic s')} ${fmtTime(tt)}</div>`;
  }
  body.appendChild(el('h4', '', tx('Komutan', 'Commander'))); body.appendChild(heroRow);
  body.appendChild(el('h4', '', tx('Birlikler', 'Troops'))); body.appendChild(rows); body.appendChild(sum);
  const row = el('div', 'orow');
  row.appendChild(btn(tx('Otomatik', 'Auto'), 'gray', () => { autoFill(); render(); }));
  row.appendChild(btn(`${ic('shield', 'ic s')} ${gather ? tx('Topla', 'Gather') : tx('Saldır', 'Attack')}`, 'orange', () => {
    const r = st.sendMarch(o.id, hero, army);
    if (r.ok) { sfx('build'); haptic.good(); closePanels(); toast(tx('Ordu yola çıktı', 'Army has marched'), 'good'); } else fail(r);
  }));
  body.appendChild(row);
  render();
}

/* ---------- Raporlar ---------- */
export function openReports() {
  S.data.unread = 0;
  const body = panel(tx('Raporlar', 'Reports'), 'wide');
  if (!S.data.reports.length) { body.appendChild(el('p', 'muted', tx('Henüz rapor yok', 'No reports yet'))); return; }
  for (const r of S.data.reports) {
    const title = r.kind === 'gather' ? tx('Toplama', 'Gathering') : (r.win ? tx('Zafer', 'Victory') : tx('Yenilgi', 'Defeat'));
    const target = r.kind === 'gather' ? `${ic(r.res, 'ic s')} ${fmt(r.amount)}` : r.kind === 'city' ? nm(r.name) : r.kind === 'barb' ? `${tx('Barbar', 'Barbarian')} ${r.lv}` : r.kind === 'fort' ? `${tx('Barbar Kalesi', 'Fort')} ${r.lv}` : nm(BOSS.name);
    const row = el('div', 'rep ' + (r.kind === 'gather' ? 'g' : r.win ? 'w' : 'l'), `${ic(HEROES[r.hero].portrait, 'ic l')}<div><b>${title}</b> · ${target}<div class="small">${new Date(r.at * 1000).toLocaleString(getLang() === 'tr' ? 'tr-TR' : 'en-US', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}</div></div>`);
    row.onclick = () => openReport(r);
    body.appendChild(row);
  }
}
export function openReport(r) {
  const body = panel(r.kind === 'gather' ? tx('Toplama raporu', 'Gathering report') : r.win ? tx('Zafer!', 'Victory!') : tx('Yenilgi', 'Defeat'), 'small ' + (r.win ? 'celebrate' : ''));
  if (r.kind === 'gather') { body.innerHTML = `<div class="rewards"><div class="rw">${ic(r.res, 'ic l')}<b>${fmt(r.amount)}</b></div></div><p class="muted small">${tx('Kaynaklar ordu dönünce eklenir.', 'Resources arrive when the army returns.')}</p>`; return; }
  const loot = RES.filter(k => r.loot && r.loot[k]).map(k => `<div class="rw">${ic(k, 'ic l')}<b>${fmt(r.loot[k])}</b></div>`).join('') + (r.gems ? `<div class="rw">${ic('gem', 'ic l')}<b>${r.gems}</b></div>` : '');
  body.innerHTML = `<div class="vs">${ic(HEROES[r.hero].portrait, 'hp')}<span>VS</span>${sp(r.kind === 'barb' ? 'm_barb' : r.kind === 'fort' ? 'sur' : r.kind === 'boss' ? 'm_boss' : 'c_red', 'spmini')}</div>
    <div class="losses"><div><b>${tx('Senin kayıpların', 'Your losses')}</b><br>${tx('Ölü', 'Dead')}: ${fmt(r.att.dead || 0)} · ${tx('Yaralı', 'Wounded')}: ${fmt(r.att.wounded || 0)}</div>
    <div><b>${tx('Düşman kaybı', 'Enemy losses')}</b><br>${fmt(r.def.dead)} / ${fmt(r.def.start)}</div></div>
    <div class="small">${tx('Komutan tecrübesi', 'Commander XP')}: +${r.xp}</div>` + (r.win ? `<h4>${tx('Ganimet', 'Loot')}</h4><div class="rewards">${loot}</div>` : `<p class="muted small">${tx('Daha güçlü bir orduyla ya da karşı birliklerle tekrar dene.', 'Try again with a stronger army or counter units.')}</p>`);
}

/* ---------- Krallık ---------- */
export function openKingdom() {
  const d = S.data, F = FACTIONS[d.faction];
  const body = panel(tx('Krallığım', 'My Kingdom'), 'small');
  body.innerHTML = `<div class="kbanner" style="--fc:${F.color}"><b>${nm(F)}</b><small>${nm(F.desc)}</small></div>
    <div class="kstats"><div>${ic('power', 'ic s')} ${tx('Güç', 'Power')}<b>${fmt(st.power())}</b></div><div>${sp('kale', 'ic s')} ${tx('Kale', 'Castle')}<b>${lv('kale')}</b></div>
    <div>${ic('shield', 'ic s')} ${tx('Barbar zaferi', 'Barbarian wins')}<b>${d.stats.barb}</b></div><div>${ic('shield', 'ic s')} ${tx('Şehir zaferi', 'City wins')}<b>${d.stats.cityWins}</b></div>
    <div>${ic('wood', 'ic s')} ${tx('Toplanan', 'Gathered')}<b>${fmt(d.stats.gathered)}</b></div><div>${ic('shield', 'ic s')} ${tx('Eğitilen', 'Trained')}<b>${fmt(d.stats.trained)}</b></div></div>`;
}

/* ---------- Ödüller ve mağaza ---------- */
export function openRewards(tab = 'daily') {
  const body = panel(tx('Ödüller', 'Rewards'), 'wide');
  const tabs = el('div', 'tabs');
  [['daily', tx('Giriş', 'Login')], ['tasks', tx('Günlük görev', 'Daily tasks')], ['shop', tx('Mağaza', 'Shop')]].forEach(([k, lbl]) => { const b = el('button', 'tab' + (k === tab ? ' on' : ''), lbl); b.onclick = () => openRewards(k); tabs.appendChild(b); });
  body.appendChild(tabs);
  const d = S.data;
  if (tab === 'daily') {
    const avail = st.loginAvailable();
    const nextDay = avail ? (d.login.last === st.dayKey(Date.now() - 86400000) ? (d.login.streak % 7) + 1 : 1) : d.login.streak;
    const g = el('div', 'days');
    DAILY.forEach((r, i) => {
      const parts = [];
      if (r.gems) parts.push(`${ic('gem', 'ic s')}${r.gems}`); RES.forEach(k => r[k] && parts.push(`${ic(k, 'ic s')}${fmt(r[k])}`)); if (r.speed) parts.push(`${ic('hourglass', 'ic s')}${r.speed}`); if (r.chest) parts.push('<span class="giftic s gold"></span>');
      g.insertAdjacentHTML('beforeend', `<div class="day${i + 1 < nextDay || (!avail && i + 1 === nextDay) ? ' got' : ''}${avail && i + 1 === nextDay ? ' now' : ''}"><small>${tx('Gün', 'Day')} ${i + 1}</small>${parts.join('')}</div>`);
    });
    body.appendChild(g);
    body.appendChild(btn(avail ? tx('Ödülü al', 'Claim') : tx('Yarın gel', 'Come back tomorrow'), avail ? 'green wide' : 'gray wide', () => { const r = st.claimLogin(); if (r) { sfx('level'); showReward({ ...r.r, speed5: r.r.speed || 0, chestG: r.r.chest || 0 }, tx('Günlük ödül', 'Daily reward')); } }));
  } else if (tab === 'tasks') {
    const dd = d.daily.day === st.dayKey() ? d.daily : { pts: 0, claimed: [], prog: {}, done: [] };
    const pts = el('div', 'dpts', `<b>${dd.pts}</b> ${tx('puan', 'points')}<div class="pbar"><div style="width:${Math.min(100, dd.pts)}%"></div></div>`);
    body.appendChild(pts);
    const chests = el('div', 'dchests');
    st.DAILY_CHESTS.forEach((c, i) => { const can = dd.pts >= c.pts && !dd.claimed.includes(i); const b = btn(`<span class="giftic s${i === 2 ? ' gold' : ''}"></span> ${c.pts}`, can ? 'orange small' : dd.claimed.includes(i) ? 'gray small off' : 'gray small', () => { const r = st.claimDailyChest(i); if (r) { sfx('level'); showReward(r); } }); chests.appendChild(b); });
    body.appendChild(chests);
    for (const tk of st.DAILY_TASKS) {
      const p = Math.min(tk.n, dd.prog[tk.k] || 0);
      body.insertAdjacentHTML('beforeend', `<div class="dtask${p >= tk.n ? ' done' : ''}"><div>${nm(tk.t)}<div class="pbar"><div style="width:${100 * p / tk.n}%"></div></div></div><b>+${tk.pts}</b></div>`);
    }
  } else {
    const g = el('div', 'gemgrid');
    CONFIG.IAP.gems.forEach(pk => {
      const c = el('div', 'gemcard' + (pk.tag ? ' ' + pk.tag : ''), `${ic('gem', 'ic l')}<b>${fmt(pk.gems)}</b><span>${iap.prices[pk.id] || pk.fallback}</span>`);
      c.onclick = async () => { const r = await iap.buy(pk.id); if (r === 'ok') { sfx('level'); toast(tx('Teşekkürler!', 'Thank you!'), 'good'); updateHUD(); openRewards('shop'); } else if (r === 'unavailable' || r === 'failed') toast(tx('Mağazaya şu an ulaşılamıyor', 'Store unavailable right now'), 'bad'); };
      g.appendChild(c);
    });
    body.appendChild(g);
    if (!d.noAds) { const na = el('div', 'noads', `<b>${tx('Reklamları kaldır', 'Remove ads')}</b><span>${iap.prices[CONFIG.IAP.removeAds] || '₺49,99'}</span>`); na.onclick = async () => { const r = await iap.buy(CONFIG.IAP.removeAds); if (r === 'ok') { toast(tx('Reklamlar kaldırıldı', 'Ads removed'), 'good'); openRewards('shop'); } }; body.appendChild(na); }
    const free = el('div', 'freegems');
    free.appendChild(btn(`▶ ${tx('Reklam izle', 'Watch ad')}: ${ic('gem', 'ic s')} 15`, 'orange wide', async () => { if (!st.adAllowed()) return toast(tx('Bugünlük reklam hakkın doldu', 'Daily ad limit reached'), 'bad'); if (await ads.rewarded()) { st.adUsed(); d.gems += 15; st.save(); sfx('coin'); updateHUD(); } }));
    body.appendChild(free);
    body.appendChild(el('h4', '', tx('Elmasla al', 'Buy with gems')));
    const packs = [
      { k: 'food', n: 20000, g: 90 }, { k: 'wood', n: 20000, g: 90 }, { k: 'stone', n: 15000, g: 110 }, { k: 'gold', n: 5000, g: 130 },
      { k: 'speed60', n: 1, g: 70, ic: 'hourglass' }, { k: 'chestG', n: 1, g: 280, ic: 'gift' }, { k: 'book', n: 1, g: 60, ic: 'scroll' }
    ];
    const pg = el('div', 'packs');
    packs.forEach(p => { const c = el('div', 'pack', `${p.ic === 'gift' ? '<span class="giftic l gold"></span>' : ic(p.ic || p.k, 'ic l')}<b>${p.k === 'speed60' ? '60 ' + tx('dk', 'm') : fmt(p.n)}</b><span>${ic('gem', 'ic s')}${p.g}</span>`); c.onclick = () => confirmBox(tx(`${p.g} elmas harcansın mı?`, `Spend ${p.g} gems?`), () => { if (d.gems < p.g) return fail({ msg: 'gems' }); d.gems -= p.g; st.grant({ [p.k]: p.n }); st.save(); sfx('coin'); updateHUD(); toast(tx('Satın alındı', 'Purchased'), 'good'); }); pg.appendChild(c); });
    body.appendChild(pg);
  }
}

/* ---------- Ayarlar ---------- */
export function openSettings() {
  const d = S.data;
  const body = panel(tx('Ayarlar', 'Settings'), 'small');
  const tog = (k, lbl) => { const r = el('label', 'toggle', `<span>${lbl}</span><input type="checkbox" ${d[k] ? 'checked' : ''}><i></i>`); r.querySelector('input').onchange = e => { d[k] = e.target.checked; st.save(); G.applySettings(); }; body.appendChild(r); };
  tog('sound', tx('Ses efektleri', 'Sound effects')); tog('music', tx('Müzik', 'Music')); tog('vibra', tx('Titreşim', 'Vibration'));
  const links = el('div', 'links');
  links.appendChild(btn(tx('Gizlilik politikası', 'Privacy policy'), 'gray wide', () => window.open(CONFIG.PRIVACY_URL, '_blank')));
  if (ads.privacyRequired) links.appendChild(btn(tx('Reklam tercihleri', 'Ad preferences'), 'gray wide', () => ads.privacyOptions()));
  if (NATIVE) links.appendChild(btn(tx('Satın alımları geri yükle', 'Restore purchases'), 'gray wide', async () => { const ok = await iap.restoreNoAds(false); toast(ok ? tx('Geri yüklendi', 'Restored') : tx('Satın alım bulunamadı', 'No purchases found')); }));
  body.appendChild(links);
  body.appendChild(el('p', 'small muted', `${tx('Destek', 'Support')}: ${CONFIG.SUPPORT_EMAIL}`));
}

/* ---------- Hanedan seçimi ---------- */
export function chooseFaction() {
  return new Promise(res => {
    const p = el('div', 'panel faction');
    p.innerHTML = `<div class="pbox"><div class="phead"><h2>${tx('Hanedanını seç', 'Choose your dynasty')}</h2></div><div class="pbody"><div class="facs"></div></div></div>`;
    const box = p.querySelector('.facs');
    for (const [k, F] of Object.entries(FACTIONS)) {
      const H = HEROES[F.hero];
      const c = el('div', 'fac', `<div class="fband" style="background:${F.color}"></div>${ic(H.portrait, 'hp')}<div><b>${nm(F)}</b><small>${nm(F.desc)}</small><small class="hero">${tx('Komutan', 'Commander')}: ${nm(H)}</small></div>`);
      c.onclick = () => { sfx('level'); p.remove(); res(k); };
      box.appendChild(c);
    }
    document.body.appendChild(p);
  });
}

/* ---------- Zamanlayıcılar ---------- */
export function tickTimers() {
  const t = now();
  document.querySelectorAll('.tleft[data-end]').forEach(e => { const r = +e.dataset.end - t; e.textContent = fmtTime(r); if (r <= 0 && e.closest('.panel')) { /* panel kendini yeniler */ } });
}
