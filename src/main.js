import './style.css';
import './game.css';
import * as st from './state.js';
import { S, now, lv } from './state.js';
import { BUILDINGS, PLOTS, CITY_W, WORLD_W, BUILD_ORDER, HEROES } from './data.js';
import { cam, toScreen, toGridF, screenToWorld, worldToScreen, drawCity, drawWorld, cityHit, worldHit, centerOn, topOf, SIZE } from './render.js';
import * as ui from './ui.js';
import { tx, nm, setLang, detectLang } from './i18n.js';
import { loadSave, writeSave, nativeSetup, ads, iap, haptic, onBack, onPause, exitApp, NATIVE } from './platform.js';
import { askBirthYear } from './agegate.js';
import { sfx, setMusic, audio, unlockAudio } from './audio.js';
import { loadSprites } from './sprites.js';
import { CONFIG } from './config.js';

const cv = document.getElementById('map');
const ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1;
const G = { view: 'city', selected: null, highlight: null };
const camState = { city: { x: 0, y: 0, z: 1 }, world: { x: 0, y: 0, z: 1 } };
const floaters = [];

function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + 'px'; cv.style.height = H + 'px';
  clampCam();
}
window.addEventListener('resize', resize);

function clampCam() {
  const city = G.view === 'city';
  cam.z = Math.max(city ? 0.55 : 0.4, Math.min(2, cam.z));
  const w = city ? CITY_W : WORLD_W, h = w;
  let g = toGridF(cam.x, cam.y);
  const gx = Math.max(-1, Math.min(w + 1, g.x)), gy = Math.max(-1, Math.min(h + 1, g.y));
  const s = toScreen(gx, gy); cam.x = s.x; cam.y = s.y;
}
function setView(v) {
  camState[G.view] = { x: cam.x, y: cam.y, z: cam.z };
  G.view = v; G.selected = null;
  Object.assign(cam, camState[v]);
  clampCam(); ui.closePanels(); ui.updateHUD();
}
G.toggleView = () => setView(G.view === 'city' ? 'world' : 'city');
G.floatRes = (k, res, n) => { const [x, y] = PLOTS[k], s = SIZE(k); const m = toScreen(x + s / 2, y + s / 2); floaters.push({ x: m.x, y: (topOf(k) ?? m.y - 50) - 10, icon: res, text: '+' + ui.fmt(n), age: 0, life: 1.4 }); };
G.focusBuilding = k => { if (G.view !== 'city') setView('city'); const [x, y] = PLOTS[k], s = SIZE(k); centerOn(x + s / 2, y + s / 2); G.highlight = k; setTimeout(() => { if (G.highlight === k) G.highlight = null; }, 3500); };
G.showOnMap = (x, y) => { if (G.view !== 'world') setView('world'); centerOn(x + 0.5, y + 0.5); };
G.suggestBuild = () => {
  // Boştaki inşaatçı için en mantıklı bina
  const cand = BUILD_ORDER.filter(k => !st.isBuilding(k)).map(k => ({ k, inf: st.upgradeInfo(k) })).filter(o => !o.inf.max && !o.inf.req.length).sort((a, b) => (st.hasRes(b.inf.cost) - st.hasRes(a.inf.cost)) || (lv(a.k) - lv(b.k)));
  if (cand[0]) { G.focusBuilding(cand[0].k); setTimeout(() => ui.openBuilding(cand[0].k), 350); }
};
G.guideQuest = () => {
  const q = st.currentQuest(); const txt = q.t.tr;
  const m = BUILD_ORDER.find(k => txt.includes(BUILDINGS[k].tr));
  if (m) { G.focusBuilding(m); setTimeout(() => ui.openBuilding(m), 350); return; }
  if (/barbar|rakip|kale'yi|Kara Kale|toplama/i.test(txt)) {
    setView('world');
    const want = /rakip/i.test(txt) ? 'city' : /barbar kalesi/i.test(txt) ? 'fort' : /Kara Kale/.test(txt) ? 'boss' : /toplama/i.test(txt) ? 'node' : 'barb';
    const near = S.data.world.objs.filter(o => o.kind === want && st.isVisible(o.x, o.y)).sort((a, b) => (a.lv - b.lv) || (st.dist(st.HOME, [a.x, a.y]) - st.dist(st.HOME, [b.x, b.y])))[0];
    if (near) { centerOn(near.x + 0.5, near.y + 0.5); G.selected = near.id; setTimeout(() => ui.openTarget(near), 300); }
    else ui.toast(tx('Görüş alanını genişlet: Gözcü Kulesi ve Kale', 'Extend vision: Watchtower and Castle'));
    return;
  }
  if (/eğit/i.test(txt)) { G.focusBuilding('kisla'); setTimeout(() => ui.openBuilding('kisla'), 350); return; }
  if (/araştırma/i.test(txt)) { G.focusBuilding('akademi'); return; }
  G.focusBuilding('kale');
};
G.applySettings = () => { const d = S.data; audio.sound = d.sound; setMusic(d.music); haptic.on = d.vibra; window.__noAds = d.noAds; };

/* ---------- Dokunma ---------- */
const ptrs = new Map(); let gest = null;
cv.addEventListener('pointerdown', e => {
  unlockAudio();
  cv.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 1) gest = { type: 'tap', sx: e.clientX, sy: e.clientY, cx: cam.x, cy: cam.y, moved: 0, t: performance.now() };
  else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; gest = { type: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), z0: cam.z }; }
});
cv.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!gest) return;
  if (gest.type === 'pinch' && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; cam.z = gest.z0 * Math.hypot(a.x - b.x, a.y - b.y) / gest.d0; clampCam(); return; }
  if (gest.type === 'tap' || gest.type === 'pan') {
    const dx = e.clientX - gest.sx, dy = e.clientY - gest.sy;
    gest.moved = Math.max(gest.moved, Math.hypot(dx, dy));
    if (gest.moved > 8) { gest.type = 'pan'; cam.x = gest.cx - dx / cam.z; cam.y = gest.cy - dy / cam.z; clampCam(); }
  }
});
function endPtr(e) {
  ptrs.delete(e.pointerId);
  if (gest && gest.type === 'tap' && ptrs.size === 0) onTap(e.clientX, e.clientY);
  if (ptrs.size === 0) gest = null;
}
cv.addEventListener('pointerup', endPtr);
cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); gest = null; });
cv.addEventListener('wheel', e => { e.preventDefault(); cam.z *= e.deltaY < 0 ? 1.1 : 0.9; clampCam(); }, { passive: false });

function onTap(sx, sy) {
  const w = screenToWorld(sx, sy, W, H);
  if (G.view === 'city') {
    // Önce balonlara ve bina görsellerine yakınlık
    let k = null;
    for (const key of Object.keys(PLOTS)) {
      const [x, y] = PLOTS[key], s = SIZE(key); const m = toScreen(x + s / 2, y + s / 2); const top = topOf(key) ?? m.y - 50;
      if (Math.abs(w.x - m.x) < s * 30 && w.y > top - 30 && w.y < m.y + s * 14) { if (!k || (x + y) > (PLOTS[k][0] + PLOTS[k][1])) k = key; }
    }
    if (!k) { const g = toGridF(w.x, w.y); k = cityHit(Math.floor(g.x), Math.floor(g.y)); }
    if (!k) return;
    sfx('tap'); haptic.tap();
    const B = BUILDINGS[k];
    if (B.kind === 'prod' && lv(k) && !st.isBuilding(k)) { const p = st.pending(k); if (p >= Math.max(30, st.prodPerHour(k) * 0.08)) { st.collect(k); sfx('coin'); G.floatRes(k, B.res, p); return; } }
    ui.openBuilding(k);
    return;
  }
  const hit = worldHit(w.x, w.y);
  if (!hit) { G.selected = null; return; }
  sfx('tap'); haptic.tap();
  if (hit.kind === 'home') { setView('city'); return; }
  if (hit.kind === 'march') { ui.openArmy(); return; }
  G.selected = hit.id; ui.openTarget(hit);
}

/* ---------- Döngü ---------- */
let last = performance.now(), hudT = 0, tickT = 0, interCount = 0;
function loop() {
  const t = performance.now(), dt = Math.min(0.1, (t - last) / 1000); last = t;
  tickT += dt; hudT += dt;
  if (tickT > 0.25) { tickT = 0; st.tick(); }
  for (const f of floaters) f.age += dt;
  while (floaters.length && floaters[0].age > floaters[0].life) floaters.shift();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = G.view === 'city' ? '#3d5a2a' : '#2f4a26'; ctx.fillRect(0, 0, W, H);
  if (G.view === 'city') drawCity(ctx, W, H, { floaters, highlight: G.highlight });
  else drawWorld(ctx, W, H, { selected: G.selected });
  if (hudT > 0.5) { hudT = 0; ui.updateHUD(); ui.tickTimers(); }
  requestAnimationFrame(loop);
}

/* ---------- Açılış ---------- */
async function boot() {
  setLang(detectLang());
  await loadSprites();
  resize();
  let d = st.sanitize(await loadSave());
  st.setSaver(writeSave);
  ui.bindUI(G);
  await nativeSetup();
  document.getElementById('splash')?.remove();
  if (!d) {
    const by = await askBirthYear();
    const f = await ui.chooseFaction();
    d = st.newGame(f); d.birthYear = by; st.saveNow();
  }
  S.data = d;
  if (!d.birthYear) { d.birthYear = await askBirthYear(); st.saveNow(); }
  st.tick();
  ui.buildHUD();
  G.applySettings();
  const k = PLOTS.kale; centerOn(k[0] + 1.5, k[1] + 3); cam.z = Math.min(1.1, Math.max(0.65, W / 500));
  camState.world = { ...(() => { const s = toScreen(st.HOME[0] + 0.5, st.HOME[1] + 0.5); return { x: s.x, y: s.y, z: Math.min(1.1, Math.max(0.65, W / 480)) }; })() };
  ui.updateHUD();
  st.on('built', q => { sfx('level'); ui.toast(`${nm(BUILDINGS[q.key])} ${q.to}!`, 'good'); });
  st.on('report', r => { if (r.kind !== 'gather') { sfx(r.win ? 'level' : 'bad'); ui.toast(r.win ? tx('Zafer! Rapor geldi', 'Victory! Report received') : tx('Yenilgi. Rapora bak', 'Defeat. Check the report'), r.win ? 'good' : 'bad'); } });
  st.on('home', () => { interCount++; ads.maybeInter(interCount); });
  st.on('trained', () => sfx('coin'));
  st.on('herolevel', hk => ui.toast(nm(HEROES[hk]) + tx(' seviye atladı!', ' leveled up!'), 'good'));
  st.on('dailytask', tk => ui.toast(tx('Günlük görev tamam: ', 'Daily task done: ') + nm(tk.t), 'good'));
  iap.onGrant = id => {
    if (id === CONFIG.IAP.removeAds) { S.data.noAds = true; window.__noAds = true; }
    const pk = CONFIG.IAP.gems.find(g => g.id === id); if (pk) S.data.gems += pk.gems;
    st.saveNow(); ui.updateHUD();
  };
  setTimeout(() => { ads.init(d.birthYear); iap.init(); }, 500);
  if (st.loginAvailable()) setTimeout(() => ui.openRewards('daily'), 900);
  onBack(() => { if (ui.isPanelOpen()) ui.closePanels(); else if (G.view === 'world') setView('city'); else exitApp(); });
  onPause(() => st.saveNow());
  window.__hs = { S, st, cam, G, ui, setView };
  requestAnimationFrame(loop);
}
boot();
