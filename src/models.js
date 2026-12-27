// Kodla üretilen 3D modeller: insan (eklemli), motorlar, arabalar, güvercin.
import * as THREE from 'three';
import { M as VM, pbr, bikeWheel, tube, buildCar } from './vehicles.js';

const matCache = new Map();
export function mat(color, opts = {}) {
  const k = color + JSON.stringify(opts);
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshLambertMaterial({ color, ...opts }));
  return matCache.get(k);
}
const box = (w, h, d, c) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
const cyl = (r1, r2, h, c, s = 10) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, s), mat(c));

const SKIN = [0xf1c27d, 0xe0ac69, 0xc68642, 0xffdbac, 0xd9a066];
const HAIR = [0x1b1b1b, 0x3b2a1a, 0x5a3825, 0x777777, 0x2c1b10];

/* ---------------- İnsan ---------------- */
// Eklem yapısı: kök > kalça > gövde > (baş, omuzlar > dirsek), kalçalar > diz
export class Human {
  constructor(look = {}) {
    const skin = look.skin ?? SKIN[(Math.random() * SKIN.length) | 0];
    const shirt = look.shirt ?? 0x3366aa, pants = look.pants ?? 0x333344, hair = look.hair ?? HAIR[(Math.random() * HAIR.length) | 0];
    this.root = new THREE.Group();
    const s = look.scale ?? 1;
    this.root.scale.setScalar(s);
    const hips = new THREE.Group(); hips.position.y = 0.95; this.root.add(hips); this.hips = hips;
    const torso = new THREE.Group(); hips.add(torso); this.torso = torso;
    const belly = look.belly ? 0.05 : 0;
    const cap = (r, l, c, seg = 8) => new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, seg), mat(c));
    const sph = (r, c, w = 10, h = 8) => new THREE.Mesh(new THREE.SphereGeometry(r, w, h), mat(c));
    // gövde
    const pelvis = cap(0.15 + belly * 0.5, 0.12, pants); pelvis.rotation.z = Math.PI / 2; pelvis.scale.set(1, 1, 0.75); pelvis.position.y = 0.02; torso.add(pelvis);
    const chest = cap(0.2 + belly, 0.24, look.jacket ?? shirt, 10); chest.scale.set(1.12, 1, 0.68 + belly * 1.5); chest.position.y = 0.33; torso.add(chest);
    if (look.jacket) { const inner = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.34), mat(shirt)); inner.position.set(0, 0.36, 0.142 + belly * 0.8); torso.add(inner); }
    const neck = cyl(0.055, 0.065, 0.1, skin, 8); neck.position.y = 0.62; torso.add(neck);
    const head = new THREE.Group(); head.position.y = 0.8; torso.add(head); this.head = head;
    const skull = sph(0.135, skin, 14, 12); skull.scale.set(0.95, 1.12, 1.02); head.add(skull);
    const jaw = sph(0.105, skin, 10, 8); jaw.scale.set(1, 0.8, 1); jaw.position.set(0, -0.07, 0.025); head.add(jaw);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.06, 6), mat(skin)); nose.rotation.x = Math.PI / 2; nose.position.set(0, -0.005, 0.145); head.add(nose);
    for (const dx of [-0.13, 0.13]) { const ear = sph(0.032, skin, 6, 6); ear.scale.set(0.5, 1, 0.8); ear.position.set(dx, 0, 0); head.add(ear); }
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.142, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(hair)); hairCap.scale.set(0.97, 1.05, 1.06); hairCap.position.y = 0.025; hairCap.rotation.x = -0.25; head.add(hairCap);
    if (look.cap) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.148, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), mat(look.cap)); c.position.y = 0.04; head.add(c); const v = box(0.2, 0.02, 0.12, look.cap); v.position.set(0, 0.07, 0.15); head.add(v); }
    if (look.mustache) { const m = cap(0.016, 0.07, hair, 6); m.rotation.z = Math.PI / 2; m.position.set(0, -0.055, 0.135); head.add(m); }
    if (look.glasses) { for (const dx of [-0.05, 0.05]) { const g = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 4, 10), mat(0x111111)); g.position.set(dx, 0.02, 0.135); head.add(g); } }
    if (look.helmet) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), mat(look.helmet)); h.position.y = 0.03; h.scale.set(1, 1, 1.08); head.add(h); }
    const eyeW = mat(0xffffff), eyeM = mat(0x111111);
    for (const dx of [-0.045, 0.045]) { const w = sph(0.02, 0xffffff, 6, 6); w.position.set(dx, 0.025, 0.118); w.scale.z = 0.5; head.add(w); const e = sph(0.011, 0x111111, 6, 6); e.position.set(dx, 0.025, 0.127); head.add(e); const br = box(0.045, 0.008, 0.01, hair); br.position.set(dx, 0.06, 0.125); head.add(br); }
    if (look.chain) { const ch = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 4, 14), mat(0xffd700, { emissive: 0x332200 })); ch.position.set(0, 0.52, 0.06); ch.rotation.x = 1.25; torso.add(ch); }
    // kollar
    this.arms = [-1, 1].map(sd => {
      const sh = new THREE.Group(); sh.position.set(sd * (0.25 + belly), 0.5, 0); torso.add(sh);
      const shoulder = sph(0.075, look.jacket ?? shirt, 8, 6); sh.add(shoulder);
      const up = cap(0.058, 0.2, look.jacket ?? shirt); up.position.y = -0.15; sh.add(up);
      const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
      const lo = cap(0.05, 0.18, look.sleeves === false ? skin : (look.jacket ?? shirt)); lo.position.y = -0.12; el.add(lo);
      const hand = sph(0.048, skin, 8, 6); hand.scale.set(0.85, 1.1, 0.7); hand.position.y = -0.27; el.add(hand);
      return { sh, el, hand };
    });
    // bacaklar
    this.legs = [-1, 1].map(sd => {
      const hp = new THREE.Group(); hp.position.set(sd * 0.1, 0, 0); hips.add(hp);
      const th = cap(0.075, 0.28, pants); th.position.y = -0.22; hp.add(th);
      const kn = new THREE.Group(); kn.position.y = -0.44; hp.add(kn);
      const sk = cap(0.063, 0.28, pants); sk.position.y = -0.2; kn.add(sk);
      const shoe = cap(0.055, 0.14, look.shoes ?? 0x222222, 6); shoe.rotation.x = Math.PI / 2; shoe.scale.set(1.1, 1, 0.75); shoe.position.set(0, -0.44, 0.05); kn.add(shoe);
      return { hp, kn };
    });
    this.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
    this.t = Math.random() * 10; this.pose = 'idle'; this.action = null; this.actionT = 0;
  }
  // Aksiyon: 'punch' | 'kick' | 'hit' | 'fall' | 'ask'
  play(a, dur = 0.4) { this.action = a; this.actionT = 0; this.actionDur = dur; }
  update(dt, speed = 0) {
    this.t += dt;
    const A = this.arms, L = this.legs;
    const reset = () => {
      this.hips.position.y = 0.95; this.hips.rotation.set(0, 0, 0); this.torso.rotation.set(0, 0, 0); this.head.rotation.set(0, 0, 0);
      A.forEach(a => { a.sh.rotation.set(0, 0, 0); a.el.rotation.set(0, 0, 0); }); L.forEach(l => { l.hp.rotation.set(0, 0, 0); l.kn.rotation.set(0, 0, 0); });
    };
    reset();
    if (this.pose === 'ride') {
      this.hips.position.y = 0.95; L.forEach((l, i) => { l.hp.rotation.x = -1.35; l.hp.rotation.z = (i ? -1 : 1) * -0.12; l.kn.rotation.x = 1.55; });
      this.torso.rotation.x = 0.35 + (this.lean || 0) * 0;
      A.forEach((a, i) => { a.sh.rotation.x = -1.15; a.sh.rotation.z = (i ? 1 : -1) * 0.18; a.el.rotation.x = -0.35; });
    } else if (this.pose === 'sit') {
      this.hips.position.y = 0.52; L.forEach(l => { l.hp.rotation.x = -1.5; l.kn.rotation.x = 1.5; });
      A.forEach((a, i) => { a.sh.rotation.x = -0.5; a.el.rotation.x = -0.6; });
    } else if (this.pose === 'sleep') {
      this.hips.position.y = 0.7; this.hips.rotation.x = -Math.PI / 2 + 0.1; A.forEach(a => { a.sh.rotation.x = -2.8; });
    } else if (this.pose === 'down') {
      this.hips.position.y = 0.2; this.hips.rotation.x = -Math.PI / 2; A.forEach((a, i) => { a.sh.rotation.z = (i ? 1 : -1) * 1.2; });
    } else if (this.pose === 'carry') {
      const sw = Math.sin(this.t * 9) * Math.min(1, speed / 2) * 0.6;
      L[0].hp.rotation.x = sw; L[1].hp.rotation.x = -sw; L[0].kn.rotation.x = Math.max(0, -sw) * 1.1; L[1].kn.rotation.x = Math.max(0, sw) * 1.1;
      A.forEach(a => { a.sh.rotation.x = -1.3; a.el.rotation.x = -0.4; });
    } else if (this.pose === 'push') {
      const sw = Math.sin(this.t * 7) * Math.min(1, speed / 1.5) * 0.5;
      L[0].hp.rotation.x = sw; L[1].hp.rotation.x = -sw; L[0].kn.rotation.x = Math.max(0, -sw); L[1].kn.rotation.x = Math.max(0, sw);
      this.torso.rotation.x = 0.35; A.forEach(a => { a.sh.rotation.x = -1.2; });
    } else {
      // yürüme / koşma / bekleme
      const k = Math.min(1, speed / 2), run = speed > 3.2;
      const f = run ? 12 : 8, amp = (run ? 0.9 : 0.55) * k;
      const sw = Math.sin(this.t * f) * amp;
      L[0].hp.rotation.x = sw; L[1].hp.rotation.x = -sw;
      L[0].kn.rotation.x = Math.max(0, -Math.sin(this.t * f - 0.6)) * amp * 1.4; L[1].kn.rotation.x = Math.max(0, Math.sin(this.t * f - 0.6)) * amp * 1.4;
      A[0].sh.rotation.x = -sw * 0.9; A[1].sh.rotation.x = sw * 0.9; A.forEach(a => { a.el.rotation.x = -0.25 - (run ? 0.8 : 0.1) * k; });
      this.hips.position.y = 0.95 + Math.abs(Math.sin(this.t * f)) * 0.04 * k;
      if (run) this.torso.rotation.x = 0.15;
      if (k < 0.1) { this.torso.rotation.y = Math.sin(this.t * 0.7) * 0.05; A.forEach(a => { a.sh.rotation.z = 0; }); this.head.rotation.y = Math.sin(this.t * 0.4) * 0.3; }
    }
    // aksiyonlar üst katman
    if (this.action) {
      this.actionT += dt; const p = Math.min(1, this.actionT / this.actionDur), e = Math.sin(p * Math.PI);
      if (this.action === 'punch') { const a = A[(Math.floor(this.t * 3) % 2)]; A[1].sh.rotation.x = -1.6 * e; A[1].el.rotation.x = -0.1; this.torso.rotation.y = -0.5 * e; A[0].sh.rotation.x = -1.1; A[0].el.rotation.x = -1.6; }
      else if (this.action === 'kick') { L[1].hp.rotation.x = -1.5 * e; L[1].kn.rotation.x = 0.2; this.torso.rotation.x = -0.25 * e; A.forEach(a => { a.sh.rotation.z = 0.6 * e * (a === A[0] ? -1 : 1); }); }
      else if (this.action === 'hit') { this.torso.rotation.x = -0.4 * e; this.head.rotation.x = -0.5 * e; }
      else if (this.action === 'ask') { A[1].sh.rotation.x = -1.2 * e; A[1].el.rotation.x = -0.6 * e; this.head.rotation.x = 0.15 * e; }
      else if (this.action === 'drink') { A[1].sh.rotation.x = -2.2 * e; A[1].el.rotation.x = -1.8 * e; this.head.rotation.x = -0.4 * e; }
      else if (this.action === 'cheer') { A.forEach(a => { a.sh.rotation.x = -2.9 * e; }); }
      if (p >= 1) this.action = null;
    }
  }
}

/* ---------------- Motorlar ---------------- */
// stats: max (m/s), acc, turn, grip, tank (litre), wheelie kolaylığı
export const BIKES = [
  { id: 'scooter', tr: 'Mobilet 50', en: 'Moped 50', price: 9000, max: 16, acc: 6.5, turn: 2.6, grip: 0.9, tank: 6, wh: 1.25, color: 0xe53935, style: 'scooter' },
  { id: 'cg', tr: 'Kırmızı CG 125', en: 'Red CG 125', price: 0, max: 21, acc: 8, turn: 2.4, grip: 0.85, tank: 10, wh: 1.0, color: 0xc62828, style: 'classic' },
  { id: 'kurye', tr: 'Kurye 150', en: 'Courier 150', price: 15000, max: 22, acc: 8.5, turn: 2.55, grip: 0.92, tank: 9, wh: 1.1, color: 0xeceff1, style: 'scooter', box: true },
  { id: 'enduro', tr: 'Arazi 250', en: 'Enduro 250', price: 22000, max: 25, acc: 10, turn: 2.5, grip: 0.95, tank: 11, wh: 1.15, color: 0xff9800, style: 'enduro' },
  { id: 'naked', tr: 'Naked 400', en: 'Naked 400', price: 48000, max: 31, acc: 12, turn: 2.35, grip: 0.9, tank: 13, wh: 1.05, color: 0x263238, style: 'naked' },
  { id: 'cafe', tr: 'Kafe Yarışçı 500', en: 'Cafe Racer 500', price: 62000, max: 33, acc: 12.5, turn: 2.3, grip: 0.92, tank: 12, wh: 1.0, color: 0x1b5e20, style: 'naked', cafe: true },
  { id: 'chopper', tr: 'Kruvazör 650', en: 'Cruiser 650', price: 75000, max: 29, acc: 10.5, turn: 1.9, grip: 0.8, tank: 16, wh: 0.75, color: 0x4a148c, style: 'chopper' },
  { id: 'sport', tr: 'Süper Sport 1000', en: 'Super Sport 1000', price: 140000, max: 42, acc: 16, turn: 2.2, grip: 1.0, tank: 15, wh: 1.2, color: 0x1565c0, style: 'sport' }
];

export class Bike {
  constructor(def, paint) {
    this.def = def;
    this.root = new THREE.Group();      // konum + yön
    this.pitchG = new THREE.Group();    // tek teker eğimi (arka teker ekseni)
    this.leanG = new THREE.Group();     // yatış
    this.root.add(this.leanG); this.leanG.add(this.pitchG);
    this.body = new THREE.Group(); this.pitchG.add(this.body);
    this.build(paint ?? def.color);
    this.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  }
  build(color) {
    const g = this.body; while (g.children.length) g.remove(g.children[0]);
    const st = this.def.style;
    const wb = st === 'chopper' ? 1.7 : st === 'scooter' ? 1.28 : st === 'sport' ? 1.42 : 1.4; // dingil mesafesi
    const wr = st === 'scooter' ? 0.25 : st === 'enduro' ? 0.36 : 0.31;
    this.wheelR = wr; this.wb = wb;
    this.pitchG.position.set(0, wr, -wb / 2);
    const P = VM.paint(color), C = VM.chrome(), K = VM.black(), A = VM.alu();
    const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; g.add(o); return o; };
    const ell = (r, sx, sy, sz) => { const ge = new THREE.SphereGeometry(r, 24, 16); ge.scale(sx, sy, sz); return ge; };
    const spokes = st === 'classic' || st === 'enduro' || st === 'chopper' ? 'wire' : 'cast';
    const tireW = st === 'sport' || st === 'naked' ? 0.17 : st === 'chopper' ? 0.16 : st === 'scooter' ? 0.12 : 0.11;
    this.wR = bikeWheel(wr, tireW + (st === 'sport' ? 0.04 : 0), spokes); g.add(this.wR);
    // ön takım (direksiyonla döner)
    const fork = new THREE.Group(); fork.position.set(0, 0, wb); g.add(fork); this.fork = fork;
    this.wF = bikeWheel(st === 'chopper' ? wr * 0.95 : wr, tireW, spokes); fork.add(this.wF);
    const rake = st === 'chopper' ? 0.62 : st === 'scooter' ? 0.32 : 0.42;
    const forkLen = st === 'chopper' ? 1.15 : st === 'enduro' ? 0.95 : st === 'scooter' ? 0.62 : 0.82;
    const top = new THREE.Vector3(0, Math.cos(rake) * forkLen, -Math.sin(rake) * forkLen);
    if (st === 'scooter') {
      fork.add(Object.assign(tube([[0.06, 0, 0], [0.06, top.y * 0.6, top.z * 0.6]], 0.03, C), {}));
    } else {
      for (const dx of [-0.1, 0.1]) {
        const up = st === 'sport' || st === 'naked'; // ters çatal: altın rengi üst boru
        fork.add(tube([[dx, 0.02, 0], [dx, top.y * 0.55, top.z * 0.55]], 0.026, up ? pbr(0xc9a227, 0.25, 0.9) : C));
        fork.add(tube([[dx, top.y * 0.5, top.z * 0.5], [dx, top.y, top.z]], 0.03, up ? K : C));
      }
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.09), A); clamp.position.copy(top); clamp.rotation.x = -rake; fork.add(clamp);
    }
    // gidon
    const barY = top.y + (st === 'chopper' ? 0.28 : st === 'sport' ? -0.04 : st === 'enduro' ? 0.12 : 0.08), barZ = top.z + (st === 'sport' ? 0.02 : -0.06);
    const bw = st === 'chopper' ? 0.42 : st === 'sport' ? 0.3 : st === 'enduro' ? 0.4 : 0.36;
    fork.add(tube([[-bw, barY + (st === 'chopper' ? 0.12 : 0.02), barZ - 0.08], [-0.12, barY, barZ], [0.12, barY, barZ], [bw, barY + (st === 'chopper' ? 0.12 : 0.02), barZ - 0.08]], 0.014, st === 'chopper' || st === 'classic' ? C : K, 20));
    for (const sx of [-1, 1]) {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.12, 10), VM.rubber()); grip.rotation.z = Math.PI / 2; grip.position.set(sx * (bw - 0.03), barY + (st === 'chopper' ? 0.11 : 0.02), barZ - 0.07); fork.add(grip);
      if (st !== 'sport') { // aynalar
        fork.add(tube([[sx * 0.2, barY, barZ], [sx * 0.24, barY + 0.2, barZ - 0.02]], 0.007, C, 6));
        const mr = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 16), K); mr.rotation.x = Math.PI / 2; mr.position.set(sx * 0.25, barY + 0.24, barZ - 0.02); fork.add(mr);
      }
    }
    // far
    if (st === 'sport') {
      const fair = new THREE.Mesh(ell(0.26, 1.0, 0.95, 1.35), P); fair.position.set(0, top.y - 0.12, top.z + 0.06); fork.add(fair);
      const ws = new THREE.Mesh(ell(0.2, 0.9, 0.12, 1.2), VM.glass()); ws.position.set(0, top.y + 0.06, top.z - 0.02); ws.rotation.x = -0.5; fork.add(ws);
      for (const sx of [-0.08, 0.08]) { const hl = new THREE.Mesh(ell(0.05, 1.4, 0.7, 0.5), VM.lamp()); hl.position.set(sx, top.y - 0.14, top.z + 0.37); fork.add(hl); }
    } else {
      const lampR = st === 'scooter' ? 0.075 : 0.09;
      const bucket = new THREE.Mesh(new THREE.CylinderGeometry(lampR, lampR * 0.8, 0.12, 20), st === 'classic' || st === 'chopper' ? C : K);
      bucket.rotation.x = Math.PI / 2; bucket.position.set(0, top.y - 0.08, top.z + 0.1); fork.add(bucket);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(lampR * 0.92, 20), VM.lamp()); lens.position.set(0, top.y - 0.08, top.z + 0.161); fork.add(lens);
      if (st === 'enduro') { const plate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.03), P); plate.position.set(0, top.y - 0.06, top.z + 0.18); plate.rotation.x = -0.25; fork.add(plate); }
    }
    // ön çamurluk
    if (st === 'enduro') { const fd = new THREE.Mesh(ell(0.2, 0.55, 0.12, 1.5), P); fd.position.set(0, top.y * 0.55, top.z * 0.5 + 0.05); fork.add(fd); }
    else { const fd = new THREE.Mesh(new THREE.CylinderGeometry(wr + 0.03, wr + 0.03, tireW + 0.04, 20, 1, true, -0.4, 1.9), st === 'scooter' ? P : st === 'classic' || st === 'chopper' ? C : P); fd.rotation.z = Math.PI / 2; fork.add(fd); }
    const mid = wb / 2;
    let seatTop;
    if (st === 'scooter') {
      add(new THREE.BoxGeometry(0.34, 0.06, 0.66), K, 0, -0.1, mid + 0.05);                   // basamak
      // ön kalkan: önden yuvarlatılmış panel
      const sh = new THREE.Shape(); const sw = 0.19, sb = -0.05, stp = 0.62;
      sh.moveTo(-sw * 0.8, sb); sh.lineTo(sw * 0.8, sb); sh.quadraticCurveTo(sw, sb, sw, sb + 0.1); sh.lineTo(sw * 0.75, stp - 0.08); sh.quadraticCurveTo(sw * 0.55, stp, 0, stp); sh.quadraticCurveTo(-sw * 0.55, stp, -sw * 0.75, stp - 0.08); sh.lineTo(-sw, sb + 0.1); sh.quadraticCurveTo(-sw, sb, -sw * 0.8, sb);
      const shG = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 3, curveSegments: 10 });
      const shield = new THREE.Mesh(shG, P); shield.position.set(0, 0.02, wb - 0.36); shield.rotation.x = -0.28; shield.castShadow = true; g.add(shield);
      // arka gövde: yandan bakışta yumuşak profil (Vespa tarzı), dar
      const bp = new THREE.Shape();
      bp.moveTo(-0.32, 0.05); bp.quadraticCurveTo(-0.36, 0.30, -0.18, 0.42); bp.lineTo(0.30, 0.42); bp.quadraticCurveTo(0.46, 0.40, 0.48, 0.20); bp.quadraticCurveTo(0.48, 0.04, 0.36, 0.02); bp.lineTo(-0.2, 0.02); bp.quadraticCurveTo(-0.3, 0.02, -0.32, 0.05);
      const bG = new THREE.ExtrudeGeometry(bp, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 5, curveSegments: 14 });
      bG.translate(0, 0, -0.11); bG.rotateY(-Math.PI / 2);
      const body = new THREE.Mesh(bG, P); body.position.set(0, 0.0, 0.08); body.castShadow = true; g.add(body);
      add(ell(0.2, 0.62, 0.28, 1.75), VM.seat(), 0, 0.47, 0.2);                               // sele
      add(new THREE.BoxGeometry(0.16, 0.05, 0.04), VM.tail(), 0, 0.33, -0.27);
      add(new THREE.CylinderGeometry(0.045, 0.05, 0.4, 12), C, 0.14, -0.05, -0.05, Math.PI / 2 - 0.1);
      this.exhaust = new THREE.Vector3(0.14, -0.08, -0.28);
      seatTop = new THREE.Vector3(0, 0.53, 0.16);
    } else {
      const chop = st === 'chopper', sport = st === 'sport';
      const head = new THREE.Vector3(0, top.y - 0.05, wb + top.z);
      const pivot = new THREE.Vector3(0, 0.12, mid - 0.18);
      // salıncak
      for (const sx of [-0.11, 0.11]) g.add(tube([[sx, 0, 0], [sx, pivot.y, pivot.z]], sport ? 0.035 : 0.022, sport || st === 'naked' ? A : K, 6));
      // şasi
      const fM = sport || st === 'naked' ? A : K;
      for (const sx of [-0.09, 0.09]) g.add(tube([[sx * 0.4, head.y, head.z], [sx, head.y - 0.12, mid + 0.25], [sx, pivot.y + 0.12, pivot.z + 0.02]], 0.022, fM, 16));
      g.add(tube([[0, head.y - 0.05, head.z - 0.02], [0, 0.0, mid + 0.35], [0, -0.1, mid]], 0.022, K, 12));
      g.add(tube([[0, head.y, head.z], [0, head.y + 0.02, mid - 0.05], [0, chop ? 0.3 : 0.42, 0.12]], 0.02, K, 12));
      // motor bloğu
      const eng = new THREE.Group(); eng.position.set(0, -0.02, mid + 0.05); g.add(eng);
      const crank = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.42), K); crank.castShadow = true; eng.add(crank);
      const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.33, 20), A); cover.rotation.z = Math.PI / 2; cover.position.set(0, -0.02, -0.08); eng.add(cover);
      if (chop) {
        for (const [z, rx] of [[0.14, -0.35], [-0.1, 0.35]]) { const cy = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.3, 16), C); cy.position.set(0, 0.22, z); cy.rotation.x = rx; eng.add(cy); for (let f = 0; f < 6; f++) { const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 16), A); fin.position.set(0, 0.12 + f * 0.035, z + (rx < 0 ? -1 : 1) * f * 0.012); fin.rotation.x = rx; eng.add(fin); } }
      } else {
        const cy = new THREE.Group(); cy.position.set(0, 0.2, 0.08); cy.rotation.x = sport ? -0.5 : -0.25; eng.add(cy);
        const blk = new THREE.Mesh(new THREE.BoxGeometry(sport ? 0.34 : 0.16, 0.26, 0.17), st === 'classic' ? A : K); cy.add(blk);
        if (st === 'classic' || st === 'enduro') for (let f = 0; f < 7; f++) { const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.21), A); fin.position.y = -0.11 + f * 0.035; cy.add(fin); }
        const hd = new THREE.Mesh(new THREE.BoxGeometry(sport ? 0.36 : 0.2, 0.07, 0.2), A); hd.position.y = 0.16; cy.add(hd);
      }
      // radyatör (sport/naked)
      if (sport || st === 'naked') add(new THREE.BoxGeometry(0.36, 0.28, 0.04), K, 0, 0.24, mid + 0.38, -0.25);
      // depo
      const tankZ = mid + (chop ? 0.28 : 0.2), tankY = chop ? 0.48 : sport ? 0.55 : 0.52;
      add(ell(0.22, chop ? 0.68 : 0.82, chop ? 0.6 : 0.58, chop ? 1.25 : sport ? 1.35 : 1.2), P, 0, tankY, tankZ, sport ? -0.08 : 0.05);
      if (st === 'classic') for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.01, 0.07, 0.14), C, sx * 0.175, tankY + 0.01, tankZ + 0.02);
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 14), C, 0, tankY + 0.125, tankZ + 0.06);
      // sele
      const seatY = chop ? 0.3 : sport ? 0.5 : st === 'enduro' ? 0.5 : 0.45, seatZ = chop ? mid - 0.15 : mid - 0.25;
      add(ell(0.2, 0.75, 0.3, chop ? 1.2 : 2.0), VM.seat(), 0, seatY, seatZ);
      if (chop) add(new THREE.BoxGeometry(0.26, 0.28, 0.05), VM.seat(), 0, seatY + 0.17, seatZ - 0.27, -0.2);
      // kuyruk
      if (sport || st === 'naked') { const tl = add(ell(0.16, 0.8, 0.55, 1.9), P, 0, seatY + 0.06, 0.18, 0.12); }
      else if (st === 'enduro') add(ell(0.15, 0.6, 0.18, 2.2), P, 0, seatY + 0.02, 0.05, 0.15);
      else add(new THREE.CylinderGeometry(wr + 0.04, wr + 0.04, 0.16, 20, 1, true, Math.PI * 0.95, Math.PI * 0.8), chop ? P : C, 0, 0, 0, 0, 0, Math.PI / 2);
      add(new THREE.BoxGeometry(0.12, 0.05, 0.05), VM.tail(), 0, seatY + (sport ? 0.08 : 0.02), sport ? -0.02 : -0.06);
      add(new THREE.BoxGeometry(0.18, 0.12, 0.01), pbr(0xf2f2f2, 0.4, 0), 0, seatY - 0.12, -0.12, 0.35);
      // amortisör(ler)
      if (st === 'classic' || chop) for (const sx of [-0.13, 0.13]) g.add(tube([[sx, 0.03, 0.02], [sx, seatY - 0.06, 0.2]], 0.022, C, 4));
      // egzoz
      if (sport) { g.add(tube([[0.08, 0.26, mid + 0.25], [0.12, -0.15, mid + 0.1], [0.14, -0.12, mid - 0.25], [0.16, 0.05, 0.25]], 0.03, VM.steel(), 24)); add(new THREE.CylinderGeometry(0.06, 0.07, 0.36, 16), pbr(0x333333, 0.3, 0.9), 0.17, 0.12, 0.12, Math.PI / 2 - 0.45); this.exhaust = new THREE.Vector3(0.18, 0.2, -0.05); }
      else if (chop) { for (const dy of [0, 0.09]) { g.add(tube([[0.1, 0.22 + dy, mid + 0.2], [0.16, -0.08 + dy, mid - 0.05], [0.16, -0.06 + dy, -0.2]], 0.032, C, 24)); } this.exhaust = new THREE.Vector3(0.16, -0.05, -0.25); }
      else { const ey = st === 'enduro' ? 0.35 : -0.1; g.add(tube([[0.06, 0.18, mid + 0.25], [0.12, -0.12, mid + 0.1], [0.15, ey, mid - 0.3]], 0.026, C, 20)); add(new THREE.CylinderGeometry(0.055, 0.045, 0.45, 16), C, 0.16, ey + 0.03, 0.05, Math.PI / 2 - (st === 'enduro' ? 0.35 : 0.08)); this.exhaust = new THREE.Vector3(0.16, ey + 0.05, -0.2); }
      // basamaklar
      for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 8), A, sx * 0.2, chop ? -0.02 : 0.02, chop ? mid + 0.35 : mid - 0.12, 0, 0, Math.PI / 2);
      // zincir
      g.add(tube([[-0.11, 0.03, 0], [-0.11, 0.06, mid + 0.02]], 0.012, K, 4));
      seatTop = new THREE.Vector3(0, seatY + 0.07, seatZ + 0.02);
    }
    if (!this.exhaust) this.exhaust = new THREE.Vector3(0.18, 0.25, -0.25);
    // kurye çantası: sele arkasında taşıyıcı + kutu
    if (this.def.box) {
      const by = (seatTop?.y ?? 0.55) + 0.02, bz = (seatTop?.z ?? 0.2) - 0.42;
      add(new THREE.BoxGeometry(0.34, 0.02, 0.32), VM.black(), 0, by - 0.02, bz);
      const box = add(new THREE.BoxGeometry(0.42, 0.36, 0.4), pbr(0xd84315, 0.55, 0.05), 0, by + 0.17, bz);
      add(new THREE.BoxGeometry(0.43, 0.04, 0.41), pbr(0x3e2723, 0.6, 0), 0, by + 0.3, bz);
      add(new THREE.BoxGeometry(0.2, 0.08, 0.01), pbr(0xffffff, 0.4, 0), 0, by + 0.2, bz - 0.205);
      void box;
    }
    // kafe yarışçı: tek kişilik kambur sele + yuvarlak far kubbesi
    if (this.def.cafe) {
      const sy = (seatTop?.y ?? 0.6), sz = (seatTop?.z ?? 0.2);
      add(ell(0.13, 1.0, 0.75, 1.3), VM.paint(color), 0, sy + 0.03, sz - 0.2);
      add(ell(0.11, 1, 1, 0.6), VM.black(), 0, sy + 0.32, this.wb - 0.02);
    }
    // sürücü kalçası sele üstüne oturur
    this.seatPos = seatTop;
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  }
  setPaint(c) { this.build(c); }
}

/* ---------------- Arabalar ---------------- */
const CAR_COLORS = [0xeeeeee, 0x222222, 0xc62828, 0x1565c0, 0x9e9e9e, 0xf9a825, 0x2e7d32, 0x6d4c41];
export function makeCar(kind = 'sedan', color) {
  return buildCar(kind, color ?? CAR_COLORS[(Math.random() * CAR_COLORS.length) | 0]);
}

/* ---------------- Güvercin ---------------- */
export function makePigeon(color = 0x9aa0a8) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mat(color)); body.scale.set(1, 0.9, 1.5); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mat(color)); head.position.set(0, 0.13, 0.2); g.add(head);
  const neck = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), mat(0x4a7a6a)); neck.position.set(0, 0.07, 0.15); g.add(neck);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.06, 5), mat(0xd9a066)); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.12, 0.29); g.add(beak);
  const wings = [-1, 1].map(s => { const w = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.2), mat(color)); w.position.set(s * 0.15, 0.05, 0); g.add(w); return w; });
  g.userData.wings = wings;
  return g;
}
