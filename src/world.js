// Mahalle haritası: yollar, kaldırımlar, binalar, dükkânlar, parklar ve çarpışma kutuları.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeCar } from './models.js';

export const N = 5;          // blok sayısı (her yön)
export const B = 46;         // blok genişliği
export const R = 14;         // yol genişliği
export const SIZE = N * B + (N + 1) * R;
export const HALF = SIZE / 2;

// Blok merkezinin dünya koordinatı
export const blockCenter = i => -HALF + R + B / 2 + i * (B + R);
// Yol merkez çizgisi (0..N)
export const roadLine = i => -HALF + R / 2 + i * (B + R);

function shade(hex, k) { const c = new THREE.Color(hex); c.offsetHSL(0, 0, k * 0.5); return '#' + c.getHexString(); }
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// Dükkân türleri (tabela metni + iş verenler)
export const SHOP_TYPES = {
  bakkal: { tr: 'BAKKAL', en: 'GROCERY', color: '#c0392b' },
  market: { tr: 'MARKET', en: 'MARKET', color: '#2980b9' },
  berber: { tr: 'BERBER', en: 'BARBER', color: '#8e44ad' },
  cay: { tr: 'ÇAY OCAĞI', en: 'TEA STALL', color: '#d35400' },
  kahve: { tr: 'KAHVEHANE', en: 'COFFEEHOUSE', color: '#6d4c41' },
  firin: { tr: 'FIRIN', en: 'BAKERY', color: '#e67e22' },
  eczane: { tr: 'ECZANE', en: 'PHARMACY', color: '#c62828' },
  kasap: { tr: 'KASAP', en: 'BUTCHER', color: '#b71c1c' },
  tamirci: { tr: 'MOTOR TAMİR', en: 'BIKE SHOP', color: '#f39c12' },
  tefeci: { tr: 'KUYUMCU', en: 'JEWELLER', color: '#b8860b' },
  galeri: { tr: 'MOTOR GALERİ', en: 'BIKE DEALER', color: '#16a085' },
  emlak: { tr: 'EMLAK', en: 'REAL ESTATE', color: '#27ae60' }
};

// Sabit yerleşim: önemli mekânların blok ve yönleri
// side: 0 = kuzey (−z), 1 = doğu (+x), 2 = güney (+z), 3 = batı (−x)
const FIXED = [
  { type: 'tamirci', bx: 2, bz: 1, side: 2, slot: 1 },
  { type: 'galeri', bx: 2, bz: 1, side: 2, slot: 3 },
  { type: 'tefeci', bx: 1, bz: 2, side: 1, slot: 2 },
  { type: 'bakkal', bx: 1, bz: 1, side: 1, slot: 1 },
  { type: 'market', bx: 3, bz: 2, side: 3, slot: 3 },
  { type: 'berber', bx: 1, bz: 3, side: 0, slot: 2 },
  { type: 'cay', bx: 3, bz: 1, side: 3, slot: 1 },
  { type: 'kahve', bx: 2, bz: 3, side: 0, slot: 1 },
  { type: 'firin', bx: 3, bz: 3, side: 3, slot: 2 },
  { type: 'eczane', bx: 0, bz: 2, side: 1, slot: 2 },
  { type: 'kasap', bx: 4, bz: 2, side: 3, slot: 1 },
  { type: 'emlak', bx: 2, bz: 3, side: 0, slot: 3 },
  { type: 'bakkal', bx: 3, bz: 4, side: 0, slot: 2 },
  { type: 'cay', bx: 0, bz: 4, side: 1, slot: 1 },
  { type: 'market', bx: 4, bz: 0, side: 2, slot: 2 },
  { type: 'kahve', bx: 0, bz: 0, side: 2, slot: 1 }
];
// Özel bloklar
export const SPECIAL = {
  square: { bx: 2, bz: 2 },   // meydan: çeşme, banklar, taksi durağı, çay bahçesi
  park: { bx: 4, bz: 4 },     // park: ağaçlar, güvercinlik
  fuel: { bx: 0, bz: 3 },     // benzinlik
  plots: { bx: 4, bz: 1 }     // satılık arsalar / evler
};

// Çete bölgeleri (blok aralıkları)
export const GANGS = [
  { id: 'karga', tr: 'Kargalar', en: 'The Crows', color: '#222', zone: { x0: 0, x1: 1, z0: 0, z1: 1 } },
  { id: 'takla', tr: 'Taklacılar', en: 'The Tumblers', color: '#e5e5e5', zone: { x0: 3, x1: 4, z0: 3, z1: 4 } }
];

export class World {
  constructor(scene, tex, quality) {
    this.scene = scene; this.tex = tex; this.q = quality;
    this.boxes = [];          // {minX,maxX,minZ,maxZ,h}
    this.grid = new Map();    // mekânsal karma
    this.shops = [];          // {type, x, z, door:{x,z}, face, name}
    this.benches = []; this.fountains = []; this.stands = []; this.plots = [];
    this.lamps = []; this.lampLights = [];
    this.fuelPumps = []; this.coop = null; this.homeSpots = [];
    this.root = new THREE.Group(); scene.add(this.root);
    this.build();
  }

  addBox(minX, maxX, minZ, maxZ, h = 10, tag = null) {
    const b = { minX, maxX, minZ, maxZ, h, tag };
    this.boxes.push(b);
    const c0 = Math.floor((minX + HALF) / 20), c1 = Math.floor((maxX + HALF) / 20);
    const r0 = Math.floor((minZ + HALF) / 20), r1 = Math.floor((maxZ + HALF) / 20);
    for (let i = c0; i <= c1; i++) for (let j = r0; j <= r1; j++) {
      const k = i * 1000 + j; if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(b);
    }
    return b;
  }
  near(x, z) {
    const k = Math.floor((x + HALF) / 20) * 1000 + Math.floor((z + HALF) / 20);
    return this.grid.get(k) || [];
  }
  // Daire–kutu çarpışması: itme vektörü döndürür
  collide(x, z, r) {
    let px = 0, pz = 0, hit = null;
    const seen = new Set();
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      for (const b of this.near(x + dx * 10, z + dz * 10)) {
        if (seen.has(b)) continue; seen.add(b);
        const cx = Math.max(b.minX, Math.min(x + px, b.maxX)), cz = Math.max(b.minZ, Math.min(z + pz, b.maxZ));
        const ex = x + px - cx, ez = z + pz - cz, d2 = ex * ex + ez * ez;
        if (d2 < r * r) {
          const d = Math.sqrt(d2) || 0.0001;
          if (d2 === 0) { // merkez içeride
            const l = x - b.minX, rr = b.maxX - x, t = z - b.minZ, bt = b.maxZ - z;
            const m = Math.min(l, rr, t, bt);
            if (m === l) px -= l + r; else if (m === rr) px += rr + r; else if (m === t) pz -= t + r; else pz += bt + r;
          } else { px += ex / d * (r - d); pz += ez / d * (r - d); }
          hit = b;
        }
      }
    }
    // Harita sınırı
    const lim = HALF - 2;
    if (x + px > lim) { px = lim - x; hit = hit || 'edge'; } if (x + px < -lim) { px = -lim - x; hit = hit || 'edge'; }
    if (z + pz > lim) { pz = lim - z; hit = hit || 'edge'; } if (z + pz < -lim) { pz = -lim - z; hit = hit || 'edge'; }
    return { px, pz, hit };
  }
  // Görüş hattı (zabıta takibi için kaba kontrol)
  lineClear(x0, z0, x1, z1) {
    const steps = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 3);
    for (let i = 1; i < steps; i++) {
      const t = i / steps, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      for (const b of this.near(x, z)) if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && b.h > 2) return false;
    }
    return true;
  }
  isRoad(x, z) {
    const f = v => { const u = (v + HALF) % (B + R); return u < R; };
    return f(x) || f(z);
  }
  blockOf(x, z) {
    const u = v => Math.floor((v + HALF - R) / (B + R));
    return { bx: u(x), bz: u(z) };
  }
  gangAt(x, z) {
    const { bx, bz } = this.blockOf(x, z);
    return GANGS.find(g => bx >= g.zone.x0 && bx <= g.zone.x1 && bz >= g.zone.z0 && bz <= g.zone.z1) || null;
  }

  build() {
    const T = this.tex, r = rng(7);
    // --- Zemin (asfalt) ---
    const asphalt = T.asphalt; asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping; asphalt.anisotropy = this.q.aniso || 8; asphalt.colorSpace = THREE.SRGBColorSpace; asphalt.repeat.set(SIZE / 8, SIZE / 8);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE + 400, SIZE + 400), new THREE.MeshLambertMaterial({ map: asphalt, color: 0x9a9a9a }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; this.root.add(ground);
    asphalt.repeat.set((SIZE + 400) / 8, (SIZE + 400) / 8);

    // --- Şerit çizgileri ---
    const dashes = [];
    for (let i = 0; i <= N; i++) {
      const c = roadLine(i);
      for (let t = -HALF; t < HALF; t += 6) {
        const inter = ((t + HALF) % (B + R)) < R; if (inter) continue;
        const g1 = new THREE.PlaneGeometry(0.25, 2.6); g1.rotateX(-Math.PI / 2); g1.translate(c, 0.02, t + 1.5); dashes.push(g1);
        const g2 = new THREE.PlaneGeometry(2.6, 0.25); g2.rotateX(-Math.PI / 2); g2.translate(t + 1.5, 0.02, c); dashes.push(g2);
      }
    }
    const dm = new THREE.Mesh(mergeGeometries(dashes), new THREE.MeshLambertMaterial({ color: 0xe8e6cf, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    dm.renderOrder = 1; dm.receiveShadow = true;
    this.root.add(dm);
    // Yaya geçitleri
    const zebra = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      const cx = roadLine(i), cz = roadLine(j);
      for (const s of [-1, 1]) for (let k = -5; k <= 5; k += 1.4) {
        const a = new THREE.PlaneGeometry(0.7, 3); a.rotateX(-Math.PI / 2); a.translate(cx + k, 0.021, cz + s * (R / 2 + 1.8)); zebra.push(a);
        const b = new THREE.PlaneGeometry(3, 0.7); b.rotateX(-Math.PI / 2); b.translate(cx + s * (R / 2 + 1.8), 0.021, cz + k); zebra.push(b);
      }
    }
    { const zm = new THREE.Mesh(mergeGeometries(zebra), new THREE.MeshLambertMaterial({ color: 0xefefef, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); zm.renderOrder = 1; zm.receiveShadow = true; this.root.add(zm); }

    // --- Kaldırımlar ---
    const sw = T.sidewalk; sw.wrapS = sw.wrapT = THREE.RepeatWrapping; sw.anisotropy = this.q.aniso || 8; sw.colorSpace = THREE.SRGBColorSpace; sw.repeat.set(B / 3, B / 3);
    const swMat = new THREE.MeshLambertMaterial({ map: sw });
    const curbMat = new THREE.MeshLambertMaterial({ color: 0x8d8d8d });
    const slabs = [], curbs = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const cx = blockCenter(i), cz = blockCenter(j);
      const g = new THREE.BoxGeometry(B, 0.18, B); g.translate(cx, 0.09, cz); slabs.push(g);
      const c = new THREE.BoxGeometry(B + 0.3, 0.16, B + 0.3); c.translate(cx, 0.08, cz); curbs.push(c);
    }
    const slab = new THREE.Mesh(mergeGeometries(slabs), swMat); slab.receiveShadow = true; this.root.add(slab);
    this.root.add(new THREE.Mesh(mergeGeometries(curbs), curbMat));

    // --- Binalar ---
    const facades = T.facades;  // dizi
    const sideMats = [0xd8c3a5, 0xc9b79c, 0xe0d2bd, 0xbfa58a, 0xd3c0b0, 0xcdbfa8].map(c => new THREE.MeshLambertMaterial({ color: c }));
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x8a5a44 });
    const roofFlat = new THREE.MeshLambertMaterial({ color: 0x777777 });
    const facadeMats = facades.map(t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = this.q.aniso || 8; return new THREE.MeshLambertMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); });
    const ASPECT = facades.length && facades[0].image ? facades[0].image.height / facades[0].image.width : 1.5;
    // genişliğe göre kaç tekrar (her modül ~7 m), yükseklik resim oranından
    const tile = fw => { const n = Math.max(1, Math.round(fw / 7.2)); return { n, h: (fw / n) * ASPECT }; };
    const tiledPlane = (fw, n, h) => { const g = new THREE.PlaneGeometry(fw, h); const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * n); return g; };
    const fixedMap = new Map(FIXED.map(f => [`${f.bx},${f.bz},${f.side},${f.slot}`, f]));
    const isSpecial = (i, j) => Object.values(SPECIAL).some(s => s.bx === i && s.bz === j);
    const geomsBySide = new Map(); // malzeme -> geometri listesi (birleştirme)
    const winGeo = [];
    const push = (mat, g) => { if (!geomsBySide.has(mat)) geomsBySide.set(mat, []); geomsBySide.get(mat).push(g); };

    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      if (isSpecial(i, j)) continue;
      const cx = blockCenter(i), cz = blockCenter(j);
      const inset = 3.2; // kaldırım
      const L = B - inset * 2, depth = 11;
      for (let side = 0; side < 4; side++) {
        // Her kenara 4 bina
        const n = 4, w = L / n;
        for (let s = 0; s < n; s++) {
          // köşe binaları üst üste binmesin: doğu/batı kenarında derinlik kadar kısalt
          let a0 = -L / 2 + s * w, a1 = a0 + w;
          if (side === 1 || side === 3) { if (s === 0) a0 += depth; if (s === n - 1) a1 -= depth; }
          const ww = a1 - a0; if (ww < 4) continue;
          let x0, x1, z0, z1, rotY;
          const o = B / 2 - inset;
          if (side === 0) { x0 = cx + a0; x1 = cx + a1; z0 = cz - o; z1 = z0 + depth; rotY = Math.PI; }
          else if (side === 2) { x0 = cx + a0; x1 = cx + a1; z1 = cz + o; z0 = z1 - depth; rotY = 0; }
          else if (side === 1) { z0 = cz + a0; z1 = cz + a1; x1 = cx + o; x0 = x1 - depth; rotY = Math.PI / 2; }
          else { z0 = cz + a0; z1 = cz + a1; x0 = cx - o; x1 = x0 + depth; rotY = -Math.PI / 2; }
          const bw = x1 - x0, bd = z1 - z0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
          const fw = (side === 0 || side === 2) ? bw : bd;
          const tl = tile(fw), h = tl.h, floors = 3;
          // gövde (yan cepheler)
          const body = new THREE.BoxGeometry(bw, h, bd); body.translate(mx, h / 2, mz);
          push(sideMats[(i * 7 + j * 3 + side + s) % sideMats.length], body);
          // ön cephe (dokulu düzlem)
          const fp = tiledPlane(fw, tl.n, h);
          fp.rotateY(rotY);
          const off = 0.05;
          if (side === 0) fp.translate(mx, h / 2, z0 - off); else if (side === 2) fp.translate(mx, h / 2, z1 + off);
          else if (side === 1) fp.translate(x1 + off, h / 2, mz); else fp.translate(x0 - off, h / 2, mz);
          const key = `${i},${j},${side},${s}`;
          const fx = fixedMap.get(key);
          let fi = (i * 3 + j * 5 + side * 2 + s) % Math.max(1, facadeMats.length);
          if (fx) {
            fi = (i + j + s) % Math.max(1, facadeMats.length);
            this.root.add(new THREE.Mesh(fp, facadeMats[fi]));
            // tabela: ayrı pano, kendi oranında (ezilmez/uzamaz)
            const signW = Math.min(fw * 0.86, 9), signH = 0.95;
            const sign = this.shopSign(fx.type, signW, signH);
            sign.rotation.y = rotY;
            const sy = h * 0.33, so = 0.16;
            if (side === 0) sign.position.set(mx, sy, z0 - so); else if (side === 2) sign.position.set(mx, sy, z1 + so);
            else if (side === 1) sign.position.set(x1 + so, sy, mz); else sign.position.set(x0 - so, sy, mz);
            this.root.add(sign);
            const door = { x: mx, z: mz };
            const dd = (side === 0 ? -1 : side === 2 ? 1 : 0), dxx = (side === 1 ? 1 : side === 3 ? -1 : 0);
            if (side === 0) door.z = z0 - 2; else if (side === 2) door.z = z1 + 2; else if (side === 1) door.x = x1 + 2; else door.x = x0 - 2;
            this.shops.push({ type: fx.type, x: mx, z: mz, door, face: { dx: dxx, dz: dd }, id: this.shops.length });
            // tente
            const aw = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.8, 0.12, 1.6), new THREE.MeshLambertMaterial({ color: SHOP_TYPES[fx.type].color }));
            aw.rotation.y = rotY; aw.rotation.x = 0;
            const ax = side === 1 ? x1 + 0.8 : side === 3 ? x0 - 0.8 : mx, az = side === 0 ? z0 - 0.8 : side === 2 ? z1 + 0.8 : mz;
            aw.position.set(ax, h * 0.33 - 0.75, az);
            const tilt = new THREE.Group(); tilt.add(aw); this.root.add(tilt); aw.castShadow = this.q.shadows;
          } else if (facadeMats.length) push(facadeMats[fi], fp);
          // yan cepheler de gerçek bina dokusu (köşe ve komşudan yüksek kısımlar düz duvar kalmasın)
          if (facadeMats.length) {
            const lw = (side === 0 || side === 2) ? bd : bw, ln = Math.max(1, Math.round(lw * ASPECT / h));
            const sm = facadeMats[(fi + 3) % facadeMats.length], so2 = 0.05;
            for (const e of [0, 1]) {
              const g = tiledPlane(lw, ln, h);
              if (side === 0 || side === 2) { g.rotateY(e ? Math.PI / 2 : -Math.PI / 2); g.translate(e ? x1 + so2 : x0 - so2, h / 2, mz); }
              else { g.rotateY(e ? 0 : Math.PI); g.translate(mx, h / 2, e ? z1 + so2 : z0 - so2); }
              push(sm, g);
            }
          }
          // gece pencereleri: cephe resmindeki pencerelerle hizalı (üst iki kat, modül başına 3 pencere)
          {
            const mw = fw / tl.n, off2 = 0.07;
            const WL = (T.facadeWin && T.facadeWin[fi]) || { u: [0.2, 0.5, 0.8], v: [0.80, 0.555], w: 0.13, h: 0.085 };
            for (let m = 0; m < tl.n; m++) for (const vy of WL.v) for (const ux of WL.u) {
              if (r() < 0.5) continue;
              const wq = new THREE.PlaneGeometry(mw * WL.w, h * WL.h); wq.rotateY(rotY);
              const along = -fw / 2 + (m + ux) * mw, yy = h * vy;
              if (side === 0) wq.translate(mx - along, yy, z0 - off2); else if (side === 2) wq.translate(mx + along, yy, z1 + off2);
              else if (side === 1) wq.translate(x1 + off2, yy, mz - along); else wq.translate(x0 - off2, yy, mz + along);
              winGeo.push(wq);
            }
          }
          // çatı
          if (r() < 0.55) {
            const rf = new THREE.ConeGeometry(Math.max(bw, bd) * 0.72, 2.2, 4, 1); rf.rotateY(Math.PI / 4);
            rf.scale(bw / Math.max(bw, bd), 1, bd / Math.max(bw, bd)); rf.translate(mx, h + 1.1, mz); push(roofMat, rf);
          } else {
            const rf = new THREE.BoxGeometry(bw - 0.4, 0.6, bd - 0.4); rf.translate(mx, h + 0.3, mz); push(roofFlat, rf);
            if (r() < 0.5) { const tank = new THREE.CylinderGeometry(0.6, 0.6, 1.4, 8); tank.translate(mx + bw * 0.2, h + 1.2, mz); push(roofFlat, tank); }
          }
          this.addBox(x0, x1, z0, z1, h);
        }
      }
      // Blok iç avlusu: duvar kutusu (motor içeri girmesin)
      this.addBox(cx - B / 2 + 3.2 + 11, cx + B / 2 - 3.2 - 11, cz - B / 2 + 3.2 + 11, cz + B / 2 - 3.2 - 11, 3);
    }
    if (winGeo.length) { this.windows = new THREE.Mesh(mergeGeometries(winGeo), new THREE.MeshBasicMaterial({ color: 0xffd58a, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })); this.root.add(this.windows); }
    // harita çevresi: dışa kapalı bina sırası (cepheler içe bakar)
    {
      const depth = 12, step = 11;
      for (let side = 0; side < 4; side++) {
        for (let t = -HALF - depth; t < HALF + depth; t += step) {
          const w = step, h = (w / Math.max(1, Math.round(w / 7.2))) * ASPECT;
          let x0, x1, z0, z1, rotY;
          if (side === 0) { x0 = t; x1 = t + w; z1 = -HALF - 0.5; z0 = z1 - depth; rotY = 0; }
          else if (side === 2) { x0 = t; x1 = t + w; z0 = HALF + 0.5; z1 = z0 + depth; rotY = Math.PI; }
          else if (side === 1) { z0 = t; z1 = t + w; x0 = HALF + 0.5; x1 = x0 + depth; rotY = -Math.PI / 2; }
          else { z0 = t; z1 = t + w; x1 = -HALF - 0.5; x0 = x1 - depth; rotY = Math.PI / 2; }
          const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
          const body = new THREE.BoxGeometry(x1 - x0, h, z1 - z0); body.translate(mx, h / 2, mz);
          push(sideMats[Math.floor(r() * sideMats.length)], body);
          if (facadeMats.length) {
            const fp = tiledPlane(w, Math.max(1, Math.round(w / 7.2)), h); fp.rotateY(rotY);
            if (side === 0) fp.translate(mx, h / 2, z1 + 0.05); else if (side === 2) fp.translate(mx, h / 2, z0 - 0.05);
            else if (side === 1) fp.translate(x0 - 0.05, h / 2, mz); else fp.translate(x1 + 0.05, h / 2, mz);
            push(facadeMats[Math.floor(r() * facadeMats.length)], fp);
          }
          const rf = new THREE.BoxGeometry(x1 - x0 - 0.4, 0.6, z1 - z0 - 0.4); rf.translate(mx, h + 0.3, mz); push(roofFlat, rf);
        }
      }
      // kaldırım şeridi
      const ring = [];
      for (const [w, d, x, z] of [[SIZE + 2, 3, 0, -HALF + 1], [SIZE + 2, 3, 0, HALF - 1], [3, SIZE + 2, -HALF + 1, 0], [3, SIZE + 2, HALF - 1, 0]]) { const g = new THREE.BoxGeometry(w, 0.18, d); g.translate(x, 0.09, z); ring.push(g); }
      const rm = new THREE.Mesh(mergeGeometries(ring), swMat); rm.receiveShadow = true; this.root.add(rm);
    }
    for (const [mat, list] of geomsBySide) {
      const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = this.q.shadows; m.receiveShadow = true; this.root.add(m);
    }

    this.buildSquare(); this.buildPark(); this.buildFuel(); this.buildPlots(); this.buildProps(r); this.buildParked(r);
    this._flushTrees();
  }

  // Dükkân tabelası: pano oranında çizilen kanvas (yazı ezilmez)
  shopSign(type, w, h) {
    const st = SHOP_TYPES[type];
    const W = 1024, H = Math.max(64, Math.round(W * h / w));
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, st.color); grd.addColorStop(1, shade(st.color, -0.25));
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = Math.max(4, H * 0.05); g.strokeRect(H * 0.08, H * 0.08, W - H * 0.16, H - H * 0.16);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = H * 0.06; g.shadowOffsetY = H * 0.03;
    const label = (this.q.lang === 'en' ? st.en : st.tr);
    let fs = H * 0.6; g.font = `900 ${fs}px "Arial Black", Arial, sans-serif`;
    while (g.measureText(label).width > W * 0.86 && fs > 10) { fs -= 2; g.font = `900 ${fs}px "Arial Black", Arial, sans-serif`; }
    g.fillText(label, W / 2, H * 0.54);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.q.aniso || 8;
    const front = new THREE.MeshLambertMaterial({ map: t, emissive: 0x000000, emissiveMap: t, emissiveIntensity: 0 });
    this.signMats = this.signMats || []; this.signMats.push(front);
    const edge = new THREE.MeshLambertMaterial({ color: 0x2a2a2a });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), [edge, edge, edge, edge, front, edge]);
    m.castShadow = this.q.shadows;
    return m;
  }

  buildSquare() {
    const { bx, bz } = SPECIAL.square, cx = blockCenter(bx), cz = blockCenter(bz);
    if (this.tex.plaza && this.tex.plaza.image) {
      const pt = this.tex.plaza; pt.wrapS = pt.wrapT = THREE.RepeatWrapping; pt.repeat.set((B - 2) / 5, (B - 2) / 5); pt.colorSpace = THREE.SRGBColorSpace; pt.anisotropy = this.q.aniso || 8;
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(B - 2, B - 2), new THREE.MeshLambertMaterial({ map: pt, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 }));
      pl.rotation.x = -Math.PI / 2; pl.position.set(cx, 0.19, cz); pl.receiveShadow = true; this.root.add(pl);
    }
    const stone = new THREE.MeshLambertMaterial({ color: 0xbdb5a6 });
    // çeşme
    const f = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.7, 16), stone); base.position.y = 0.5; f.add(base);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 0.1, 16), new THREE.MeshLambertMaterial({ color: 0x4aa3c7, emissive: 0x0b3346 }));
    water.position.y = 0.82; f.add(water);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 2.6, 8), stone); col.position.y = 1.6; f.add(col);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8), stone); top.position.y = 3.1; f.add(top);
    f.position.set(cx, 0, cz); f.traverse(o => { o.castShadow = this.q.shadows; }); this.root.add(f);
    this.addBox(cx - 3.3, cx + 3.3, cz - 3.3, cz + 3.3, 1);
    this.fountains.push({ x: cx, z: cz + 4.2 });
    // banklar
    for (const [dx, dz, ry] of [[-9, 0, Math.PI / 2], [9, 0, -Math.PI / 2], [0, -9, 0], [0, 9, Math.PI], [-12, -12, Math.PI / 4], [12, 12, -3 * Math.PI / 4]]) {
      const b = this.bench(); b.position.set(cx + dx, 0.18, cz + dz); b.rotation.y = ry; this.root.add(b);
      this.benches.push({ x: cx + dx, z: cz + dz, ry });
    }
    // çay bahçesi masaları
    const tbl = new THREE.MeshLambertMaterial({ color: 0x8d6e63 }), chair = new THREE.MeshLambertMaterial({ color: 0x2e7d32 });
    for (let k = 0; k < 4; k++) {
      const tx = cx + 14, tz = cz - 15 + k * 5;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 10), tbl); t.position.set(tx, 0.95, tz); this.root.add(t);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 6), tbl); leg.position.set(tx, 0.55, tz); this.root.add(leg);
      for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), chair); c.position.set(tx + s * 0.9, 0.45, tz); this.root.add(c); }
    }
    this.teaGarden = { x: cx + 14, z: cz - 8 };
    // taksi durağı kulübesi
    const kiosk = new THREE.Group();
    {
      const wall = new THREE.MeshStandardMaterial({ color: 0xece6d8, roughness: 0.7 }), trim = new THREE.MeshStandardMaterial({ color: 0xf1c40f, roughness: 0.5, metalness: 0.1 });
      const glass = new THREE.MeshStandardMaterial({ color: 0x9fb8c4, roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.55 });
      const dark = new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.6 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.9, 2.3), wall); base.position.y = 0.45; kiosk.add(base);
      const band = new THREE.Mesh(new THREE.BoxGeometry(3.14, 0.14, 2.34), trim); band.position.y = 0.95; kiosk.add(band);
      for (const [w, d, x, z] of [[2.9, 0.04, 0, 1.13], [2.9, 0.04, 0, -1.13], [0.04, 2.1, 1.53, 0], [0.04, 2.1, -1.53, 0]]) { const gp = new THREE.Mesh(new THREE.BoxGeometry(w, 1.5, d), glass); gp.position.set(x, 1.77, z); kiosk.add(gp); }
      for (const x of [-1.53, 1.53]) for (const z of [-1.13, 1.13]) { const po = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.6, 0.1), dark); po.position.set(x, 1.77, z); kiosk.add(po); }
      const desk = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.5), dark); desk.position.set(0.5, 1.15, -0.7); kiosk.add(desk);
      const top = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.18, 2.7), trim); top.position.y = 2.65; kiosk.add(top);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.08, 2.9), dark); roof.position.y = 2.78; kiosk.add(roof);
      kiosk.traverse(o => { if (o.isMesh) o.castShadow = this.q.shadows; });
    }
    const sign = this.textSprite(this.q.lang === 'en' ? 'TAXI' : 'TAKSİ', '#111', '#f1c40f'); sign.position.set(0, 3.5, 0); sign.scale.set(2.6, 0.8, 1); kiosk.add(sign);
    kiosk.position.set(cx - 15, 0.18, cz - 16); this.root.add(kiosk);
    this.addBox(cx - 16.5, cx - 13.5, cz - 17.1, cz - 14.9, 3);
    this.stands.push({ x: cx - 15, z: cz - 13 });
    // ağaçlar köşelerde
    for (const [dx, dz] of [[-18, 18], [18, -18], [-18, -5], [5, 18]]) this.tree(cx + dx, cz + dz);
  }

  groundTex(t, size, rep) {
    if (!t || !t.image) return null;
    const c = t.clone(); c.needsUpdate = true; c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(size / rep, size / rep);
    c.colorSpace = THREE.SRGBColorSpace; c.anisotropy = this.q.aniso || 8; return c;
  }
  buildPark() {
    const { bx, bz } = SPECIAL.park, cx = blockCenter(bx), cz = blockCenter(bz);
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(B - 6, B - 6), new THREE.MeshLambertMaterial({ map: this.groundTex(this.tex.grass, B - 6, 6), color: this.tex.grass && this.tex.grass.image ? 0xffffff : 0x5c8f3a, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 }));
    grass.rotation.x = -Math.PI / 2; grass.position.set(cx, 0.19, cz); grass.receiveShadow = true; this.root.add(grass);
    const r = rng(99);
    for (let k = 0; k < 14; k++) {
      const x = cx + (r() - 0.5) * (B - 12), z = cz + (r() - 0.5) * (B - 12);
      if (Math.abs(x - cx) < 6 && Math.abs(z - cz) < 6) continue; this.tree(x, z);
    }
    // güvercinlik
    const coop = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x9c7a54 }), roof = new THREE.MeshLambertMaterial({ color: 0x5d4037 });
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.5, 0.3), wood);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = legs.clone(); l.position.set(dx, 1.25, dz); coop.add(l); }
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 2.6), wood); box.position.y = 3.2; coop.add(box);
    const rf = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.2, 4), roof); rf.rotation.y = Math.PI / 4; rf.position.y = 4.6; coop.add(rf);
    for (let k = 0; k < 3; k++) { const h = new THREE.Mesh(new THREE.CircleGeometry(0.22, 10), new THREE.MeshBasicMaterial({ color: 0x111111 })); h.position.set(-0.7 + k * 0.7, 3.3, 1.31); coop.add(h); }
    coop.position.set(cx, 0.19, cz); coop.traverse(o => { o.castShadow = this.q.shadows; }); this.root.add(coop);
    this.addBox(cx - 1.4, cx + 1.4, cz - 1.4, cz + 1.4, 4);
    this.coop = { x: cx, z: cz + 3 };
    for (const [dx, dz, ry] of [[-6, 8, Math.PI], [6, 8, Math.PI]]) {
      const b = this.bench(); b.position.set(cx + dx, 0.19, cz + dz); b.rotation.y = ry; this.root.add(b); this.benches.push({ x: cx + dx, z: cz + dz, ry });
    }
    this.fountains.push({ x: cx - 8, z: cz - 8 });
    const tap = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.2, 0.5), new THREE.MeshLambertMaterial({ color: 0xa1a1a1 })); tap.position.set(cx - 8, 0.8, cz - 8.6); this.root.add(tap);
  }

  buildFuel() {
    const { bx, bz } = SPECIAL.fuel, cx = blockCenter(bx), cz = blockCenter(bz);
    const padT = this.tex.asphalt.clone(); padT.needsUpdate = true; padT.repeat.set((B - 4) / 8, (B - 4) / 8);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(B - 4, B - 4), new THREE.MeshLambertMaterial({ map: padT, color: 0xb0b0b0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 }));
    pad.rotation.x = -Math.PI / 2; pad.position.set(cx, 0.19, cz); pad.receiveShadow = true; this.root.add(pad);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(18, 0.8, 10), new THREE.MeshLambertMaterial({ color: 0xe53935 }));
    canopy.position.set(cx, 5.2, cz); canopy.castShadow = this.q.shadows; this.root.add(canopy);
    const white = new THREE.MeshLambertMaterial({ color: 0xf5f5f5 });
    for (const dx of [-7, 7]) for (const dz of [-3.5, 3.5]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 5, 8), white); p.position.set(cx + dx, 2.6, cz + dz); this.root.add(p); }
    for (const dx of [-4, 0, 4]) {
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 0.6), new THREE.MeshLambertMaterial({ color: 0x1e88e5 }));
      pump.position.set(cx + dx, 1.1, cz); this.root.add(pump); this.addBox(cx + dx - 0.5, cx + dx + 0.5, cz - 0.35, cz + 0.35, 2);
      this.fuelPumps.push({ x: cx + dx, z: cz + 2 });
    }
    const shop = new THREE.Mesh(new THREE.BoxGeometry(12, 4, 7), white); shop.position.set(cx, 2.2, cz + 15); shop.castShadow = this.q.shadows; this.root.add(shop);
    this.addBox(cx - 6, cx + 6, cz + 11.5, cz + 18.5, 4);
    const sign = this.textSprite(this.q.lang === 'en' ? 'FUEL' : 'AKARYAKIT', '#fff', '#e53935'); sign.position.set(cx, 7.4, cz); sign.scale.set(7, 1.6, 1); this.root.add(sign);
  }

  buildPlots() {
    const { bx, bz } = SPECIAL.plots, cx = blockCenter(bx), cz = blockCenter(bz);
    const dirt = new THREE.Mesh(new THREE.PlaneGeometry(B - 6, B - 6), new THREE.MeshLambertMaterial({ map: this.groundTex(this.tex.dirt, B - 6, 7), color: this.tex.dirt && this.tex.dirt.image ? 0xffffff : 0x9b8462, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 }));
    dirt.rotation.x = -Math.PI / 2; dirt.position.set(cx, 0.19, cz); this.root.add(dirt);
    // 3 ev yeri: briket ev, müstakil ev, villa
    const spots = [[-11, -9], [11, -9], [0, 11]];
    spots.forEach(([dx, dz], k) => {
      const g = new THREE.Group(); g.position.set(cx + dx, 0.19, cz + dz); this.root.add(g);
      this.plots.push({ id: k, x: cx + dx, z: cz + dz, group: g, door: { x: cx + dx, z: cz + dz + (k === 2 ? -6 : 6) } });
      // satılık tabelası
      const s = this.textSprite(this.q.lang === 'en' ? 'FOR SALE' : 'SATILIK', '#fff', '#c0392b'); s.position.set(0, 2.2, 4.5); s.scale.set(2.6, 0.8, 1); g.add(s);
      this.plots[k].sign = s;
    });
  }
  // Ev modelleri (seviye 0: briket, 1: müstakil, 2: villa)
  buildHouse(k) {
    const p = this.plots[k]; if (p.built) return; p.built = true;
    if (p.sign) p.group.remove(p.sign);
    const g = p.group;
    const wallC = [0x9e9e9e, 0xf3e5ab, 0xfafafa][k], roofC = [0x616161, 0xb5523b, 0x37474f][k];
    const w = [6, 8, 11][k], d = [5, 7, 8][k], h = [3, 3.4, 6.5][k];
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: wallC })); body.position.y = h / 2; g.add(body);
    const roof = k === 0 ? new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.3, d + 0.4), new THREE.MeshLambertMaterial({ color: roofC }))
      : new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.75, 2.4, 4), new THREE.MeshLambertMaterial({ color: roofC }));
    if (k > 0) { roof.rotation.y = Math.PI / 4; roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d)); roof.position.y = h + 1.2; } else roof.position.y = h + 0.15;
    g.add(roof);
    const zf = k === 2 ? -d / 2 - 0.01 : d / 2 + 0.01, rot = k === 2 ? Math.PI : 0;
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.1), new THREE.MeshLambertMaterial({ color: 0x5d4037 })); door.position.set(0, 1.05, zf); door.rotation.y = rot; g.add(door);
    for (const dx of [-w / 3, w / 3]) { const win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1), new THREE.MeshLambertMaterial({ color: 0x90caf9, emissive: 0x223344 })); win.position.set(dx, 1.7, zf); win.rotation.y = rot; g.add(win); }
    if (k === 2) for (const dx of [-w / 3, 0, w / 3]) { const win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1), new THREE.MeshLambertMaterial({ color: 0x90caf9, emissive: 0x223344 })); win.position.set(dx, 4.6, zf); win.rotation.y = rot; g.add(win); }
    g.traverse(o => { if (o.isMesh) { o.castShadow = this.q.shadows; o.receiveShadow = true; } });
    this.addBox(p.x - w / 2, p.x + w / 2, p.z - d / 2, p.z + d / 2, h);
  }

  buildProps(r) {
    // sokak lambaları ve ağaçlar kaldırımda
    const pole = new THREE.MeshLambertMaterial({ color: 0x37474f });
    const lampGeo = [], headGeo = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const cx = blockCenter(i), cz = blockCenter(j), o = B / 2 - 1.2;
      for (const [x, z] of [[cx - o, cz - o], [cx + o, cz - o], [cx - o, cz + o], [cx + o, cz + o], [cx, cz - o], [cx, cz + o], [cx - o, cz], [cx + o, cz]]) {
        const p = new THREE.CylinderGeometry(0.09, 0.12, 5.5, 6); p.translate(x, 2.9, z); lampGeo.push(p);
        const h = new THREE.SphereGeometry(0.3, 8, 6); h.translate(x, 5.7, z); headGeo.push(h);
        this.lamps.push({ x, z });
        this.addBox(x - 0.15, x + 0.15, z - 0.15, z + 0.15, 5);
      }
      if (!(i === SPECIAL.square.bx && j === SPECIAL.square.bz) && !(i === SPECIAL.park.bx && j === SPECIAL.park.bz)) {
        for (const [x, z] of [[cx - B / 4, cz - o], [cx + B / 4, cz + o], [cx - o, cz + B / 4], [cx + o, cz - B / 4]]) if (r() < 0.6) this.tree(x, z, 0.7);
      }
    }
    this.root.add(new THREE.Mesh(mergeGeometries(lampGeo), pole));
    // gece ışık havuzları (sahte ışık, ekleyici karışım)
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g2 = cv.getContext('2d'), gr = g2.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(255,220,150,1)'); gr.addColorStop(0.5, 'rgba(255,190,110,0.35)'); gr.addColorStop(1, 'rgba(255,170,80,0)');
    g2.fillStyle = gr; g2.fillRect(0, 0, 128, 128);
    const poolGeo = [];
    for (const l of this.lamps) { const q = new THREE.PlaneGeometry(11, 11); q.rotateX(-Math.PI / 2); q.translate(l.x, 0.2, l.z); poolGeo.push(q); }
    this.pools = new THREE.Mesh(mergeGeometries(poolGeo), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
    this.pools.visible = false; this.root.add(this.pools);
    this.lampHeads = new THREE.Mesh(mergeGeometries(headGeo), new THREE.MeshBasicMaterial({ color: 0xfff1c1 }));
    this.root.add(this.lampHeads);
  }

  buildParked(r) {
    let n = 0, tries = 0;
    while (n < 16 && tries++ < 200) {
      const alongX = r() < 0.5, line = 1 + Math.floor(r() * (N - 1)), side = r() < 0.5 ? -1 : 1;
      const t = -HALF + 10 + r() * (SIZE - 20);
      if (((t + HALF) % (B + R)) < R + 6 || ((t + HALF) % (B + R)) > B + R - 6) continue; // kavşak yakını
      const off = roadLine(line) + side * (R / 2 - 1.15);
      const x = alongX ? t : off, z = alongX ? off : t;
      if (this.boxes.some(b => x > b.minX - 3 && x < b.maxX + 3 && z > b.minZ - 3 && z < b.maxZ + 3 && b.tag === 'car')) continue;
      const car = makeCar(r() < 0.15 ? 'van' : 'sedan');
      car.position.set(x, 0, z); car.rotation.y = alongX ? Math.PI / 2 : 0; this.root.add(car);
      const L = car.userData.L / 2, W = car.userData.W / 2;
      if (alongX) this.addBox(x - L, x + L, z - W, z + W, 1.5, 'car'); else this.addBox(x - W, x + W, z - L, z + L, 1.5, 'car');
      n++;
    }
  }

  _leafTex() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    const rr = rng(31);
    for (let k = 0; k < 420; k++) {
      const a = rr() * Math.PI * 2, d = Math.sqrt(rr()) * 112, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
      const sh = 0.55 + rr() * 0.45, l = 9 + rr() * 9;
      g.save(); g.translate(x, y); g.rotate(rr() * Math.PI * 2);
      g.fillStyle = `rgb(${Math.round((45 + rr() * 40) * sh)},${Math.round((95 + rr() * 60) * sh)},${Math.round((30 + rr() * 25) * sh)})`;
      g.beginPath(); g.ellipse(0, 0, l, l * 0.42, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(20,40,10,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke();
      g.restore();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.q.aniso || 8; return t;
  }
  _barkTex() {
    const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#5a4434'; g.fillRect(0, 0, 64, 256); const rr = rng(57);
    for (let k = 0; k < 140; k++) { const x = rr() * 64, w = 1 + rr() * 3; g.fillStyle = rr() < 0.5 ? 'rgba(30,20,14,0.55)' : 'rgba(140,115,90,0.35)'; g.fillRect(x, rr() * 256, w, 20 + rr() * 90); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  tree(x, z, s = 1) {
    if (!this._treeMats) {
      const leafMap = this._leafTex();
      this._treeMats = {
        trunk: new THREE.MeshLambertMaterial({ map: this._barkTex() }),
        leaf: [0xffffff, 0xdfeec8, 0xc8dcb0].map(c => new THREE.MeshLambertMaterial({ map: leafMap, color: c, alphaTest: 0.45, side: THREE.DoubleSide })),
      };
      this._trees = { trunk: [], leaf: [[], [], []] };
    }
    const rr = rng(Math.floor(Math.abs(x * 131 + z * 17)) + 3);
    s *= 0.85 + rr() * 0.35;
    const H = 2.8 * s;
    const t = new THREE.CylinderGeometry(0.13 * s, 0.24 * s, H, 8, 3);
    const pos = t.attributes.position; for (let v = 0; v < pos.count; v++) { const yy = pos.getY(v) / H + 0.5; pos.setX(v, pos.getX(v) + Math.sin(yy * 3) * 0.06 * s); }
    t.translate(x, H / 2 + 0.18, z); this._trees.trunk.push(t);
    // dallar
    for (let b = 0; b < 3; b++) {
      const br = new THREE.CylinderGeometry(0.04 * s, 0.09 * s, 1.5 * s, 5); br.translate(0, 0.75 * s, 0);
      br.rotateZ(0.7 + rr() * 0.3); br.rotateY(b * 2.1 + rr()); br.translate(x, H * (0.7 + b * 0.08) + 0.18, z); this._trees.trunk.push(br);
    }
    // yaprak kümeleri: çapraz kartlar
    const k = Math.floor(rr() * 3), cy = H + 1.2 * s + 0.18, R = 1.6 * s;
    for (let n = 0; n < 16; n++) {
      const a = rr() * Math.PI * 2, el = (rr() - 0.35) * 1.3, d = R * (0.35 + rr() * 0.6);
      const px = x + Math.cos(a) * Math.cos(el) * d, py = cy + Math.sin(el) * d * 0.8, pz = z + Math.sin(a) * Math.cos(el) * d;
      const sz = (1.3 + rr() * 0.8) * s;
      for (let q = 0; q < 2; q++) {
        const pl = new THREE.PlaneGeometry(sz, sz); pl.rotateX((rr() - 0.5) * 0.9); pl.rotateY(a + q * Math.PI / 2 + rr() * 0.4);
        // kartın normallerini dışa doğru çevir (daha hacimli ışık)
        const nm = pl.attributes.normal; for (let v = 0; v < nm.count; v++) { const dx = px - x, dy = py - cy + 0.3, dz = pz - z, L = Math.hypot(dx, dy, dz) || 1; nm.setXYZ(v, dx / L, dy / L, dz / L); }
        pl.translate(px, py, pz); this._trees.leaf[k].push(pl);
      }
    }
    this.addBox(x - 0.3, x + 0.3, z - 0.3, z + 0.3, 3);
  }
  _flushTrees() {
    // birleştirilmiş ağaç ağlarını yeniden kur
    if (this._treeMesh) this._treeMesh.forEach(m => { this.root.remove(m); m.geometry.dispose(); });
    this._treeMesh = [];
    const add = (list, mat) => { if (!list.length) return; const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = this.q.shadows; this.root.add(m); this._treeMesh.push(m); };
    add(this._trees.trunk, this._treeMats.trunk);
    this._trees.leaf.forEach((l, k) => add(l, this._treeMats.leaf[k]));
  }

  bench() {
    const g = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x8d5a2b }), iron = new THREE.MeshLambertMaterial({ color: 0x263238 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2, 0.1, 0.55), wood); seat.position.y = 0.5; g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2, 0.5, 0.08), wood); back.position.set(0, 0.85, -0.25); g.add(back);
    for (const dx of [-0.85, 0.85]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.5), iron); l.position.set(dx, 0.25, 0); g.add(l); }
    return g;
  }

  textSprite(text, fg, bg) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160;
    const g = cv.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 512, 160);
    g.fillStyle = fg; g.font = 'bold 90px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 84, 490);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Sprite(new THREE.SpriteMaterial({ map: t }));
  }
}
