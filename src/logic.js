// Üçlü Çarşı — oyun mantığı (katmanlı karolar, 7 yuvalı tezgâh)
export const TRAY = 7;
export const NTYPES = 16;

export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// Bölüm ayarları
export function levelSpec(n) {
  const groups = Math.min(33, 5 + Math.floor(n * 0.8));          // üçlü sayısı
  const types = Math.min(14, 4 + Math.floor((n - 1) / 3));    // farklı eşya
  const layers = n < 3 ? 1 : n < 8 ? 2 : n < 20 ? 3 : n < 45 ? 4 : 5;
  return { groups, types, layers };
}

// Karo: {id, x, y, z, t} — x,y yarım birim; karo 2x2 yarım birim kaplar
export const COLS = 7, ROWS = 8; // tam birim olarak alan
export function overlaps(a, b) { return Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2; }
export function isFree(tiles, a) {
  for (const b of tiles) if (b !== a && !b.gone && b.z > a.z && overlaps(a, b)) return false;
  return true;
}

function layout(n, spec, R) {
  const need = spec.groups * 3, W = COLS * 2;
  const wts = Array.from({ length: spec.layers }, (_, z) => Math.pow(0.8, z));
  const sw = wts.reduce((a, b) => a + b, 0);
  for (let attempt = 0; attempt < 40; attempt++) {
    const quota = wts.map(w => Math.round(need * w / sw));
    const sel = [], chosen = new Set();
    const key = p => p.x + ',' + p.y + ',' + p.z;
    const supported = p => p.z === 0 || sel.some(q => q.z === p.z - 1 && overlaps(p, q));
    const area = Math.ceil(quota[0] / 0.66);
    let rc = Math.min(COLS, Math.max(3, Math.ceil(Math.sqrt(area)))); if (rc % 2 === 0) rc = Math.min(COLS, rc + 1);
    const rr = Math.min(ROWS, Math.max(3, Math.ceil(area / rc)));
    const ci = (COLS - rc) / 2, cj = Math.floor((ROWS - rr) / 2);
    const cand = z => {
      const off = z % 2, sh = Math.floor(z / 2);
      const L = [];
      for (let j = cj + sh; j < cj + rr - off - sh; j++) for (let i = ci + sh; i < ci + rc - off - sh; i++) { const x = 2 * i + off; if (x <= W / 2 - 1) L.push({ x, y: 2 * j + off, z }); }
      return L.sort(() => R() - .5);
    };
    const fullCand = z => { const off = z % 2, L = []; for (let j = 0; j < ROWS - off; j++) for (let i = 0; i < COLS - off; i++) L.push({ x: 2 * i + off, y: 2 * j + off, z }); return L.sort(() => R() - .5); };
    const add = p => { if (!chosen.has(key(p))) { sel.push(p); chosen.add(key(p)); } };
    for (let z = 0; z < spec.layers; z++) {
      let got = 0;
      for (const p of cand(z)) {
        if (got >= quota[z]) break;
        if (!supported(p)) continue;
        const mx = W - 2 - p.x;
        if (mx === p.x) { add(p); got++; }
        else if (got + 2 <= quota[z] + 1) { add(p); add({ x: mx, y: p.y, z }); got += 2; }
      }
    }
    // eşitle
    while (sel.length > need) { const top = sel.filter(p => !sel.some(q => q.z > p.z && overlaps(p, q))); const r = top.sort((a, b) => b.z - a.z)[0]; sel.splice(sel.indexOf(r), 1); chosen.delete(key(r)); }
    if (sel.length < need) for (let z = 0; z < spec.layers + 2 && sel.length < need; z++) for (const p of fullCand(z)) { if (sel.length >= need) break; if (!chosen.has(key(p)) && supported(p)) add(p); }
    if (sel.length === need) return sel.map((p, id) => ({ id, x: p.x, y: p.y, z: p.z, t: -1 }));
  }
  return null;
}

// Çözülebilirlik garantisi: rastgele bir çözüm sırası üret, türleri üçerli ata
export function makeLevel(n, variant = 0) {
  const spec = levelSpec(n);
  const R = rng(n * 7919 + 13 + variant * 104729);
  let tiles = layout(n, spec, R);
  if (!tiles) tiles = layout(n, { ...spec, layers: spec.layers + 1 }, R);
  const live = tiles.map(t => ({ ...t }));
  const order = [];
  while (order.length < live.length) {
    const free = live.filter(t => !t.gone && isFree(live, t));
    const p = free[Math.floor(R() * free.length)];
    p.gone = true; order.push(p.id);
  }
  const typeSeq = [];
  const pick = Array.from({ length: spec.types }, (_, i) => i).sort(() => R() - .5);
  for (let g = 0; g < spec.groups; g++) typeSeq.push(pick[g % spec.types]);
  typeSeq.sort(() => R() - .5);
  // Hafif karıştırma: komşu iki grubun sırasını iç içe geçir (tezgâhta en fazla 6 karo)
  const seqTypes = [];
  for (let g = 0; g < spec.groups; g++) seqTypes.push(typeSeq[g], typeSeq[g], typeSeq[g]);
  for (let i = 0; i + 5 < seqTypes.length; i += 6) if (R() < 0.5) { const a = seqTypes.slice(i, i + 6); const b = [a[0], a[3], a[1], a[4], a[2], a[5]]; seqTypes.splice(i, 6, ...b); }
  order.forEach((id, k) => { tiles[id].t = seqTypes[k]; });
  // pikseller için sınırlar
  return { n, tiles, spec };
}

// Tezgâha ekle: sıralı ekle, üçlüyü sil. Dönen: {cleared:type|null, full:boolean}
export function addToTray(tray, t) {
  let idx = tray.length;
  for (let i = tray.length - 1; i >= 0; i--) if (tray[i].t === t.t) { idx = i + 1; break; }
  tray.splice(idx, 0, t);
  const same = tray.filter(x => x.t === t.t);
  let cleared = null;
  if (same.length >= 3) {
    let c = 0;
    for (let i = tray.length - 1; i >= 0 && c < 3; i--) if (tray[i].t === t.t) { tray.splice(i, 1); c++; }
    cleared = t.t;
  }
  return { cleared, full: tray.length >= TRAY };
}

// Basit oyuncu benzetimi (denge testi için)
export function simulate(level, smart = 1) {
  const tiles = level.tiles.map(t => ({ ...t }));
  const tray = [];
  let steps = 0;
  while (tiles.some(t => !t.gone)) {
    const free = tiles.filter(t => !t.gone && isFree(tiles, t));
    const cnt = {}; tray.forEach(x => cnt[x.t] = (cnt[x.t] || 0) + 1);
    const fc = {}; free.forEach(x => fc[x.t] = (fc[x.t] || 0) + 1);
    let best = null, bs = -1e9;
    for (const f of free) {
      let s = (cnt[f.t] || 0) * 10 + (fc[f.t] || 0) * 3 * smart;
      if ((cnt[f.t] || 0) + (fc[f.t] || 0) >= 3) s += 20 * smart;
      s += Math.random() * 2;
      if (s > bs) { bs = s; best = f; }
    }
    best.gone = true; steps++;
    const r = addToTray(tray, best);
    if (r.full) return { win: false, steps, left: tiles.filter(t => !t.gone).length };
  }
  return { win: true, steps };
}
