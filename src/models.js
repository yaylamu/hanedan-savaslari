// Kodla üretilen 3D modeller: insan (eklemli), motorlar, arabalar, güvercin.
import * as THREE from 'three';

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
  { id: 'enduro', tr: 'Arazi 250', en: 'Enduro 250', price: 22000, max: 25, acc: 10, turn: 2.5, grip: 0.95, tank: 11, wh: 1.15, color: 0xff9800, style: 'enduro' },
  { id: 'naked', tr: 'Naked 400', en: 'Naked 400', price: 48000, max: 31, acc: 12, turn: 2.35, grip: 0.9, tank: 13, wh: 1.05, color: 0x263238, style: 'naked' },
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
    const st = this.def.style, dark = 0x1a1a1a, chrome = 0xb0b0b0;
    const wb = st === 'chopper' ? 1.75 : st === 'scooter' ? 1.25 : 1.45; // dingil mesafesi
    const wr = st === 'scooter' ? 0.26 : st === 'enduro' ? 0.38 : 0.33;
    this.wheelR = wr; this.wb = wb;
    // arka teker z=0, ön teker z=wb (pitchG orijini arka tekerde)
    this.pitchG.position.set(0, wr, -wb / 2);
    g.position.set(0, 0, 0);
    const wheel = r => {
      const w = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.TorusGeometry(r * 0.78, r * 0.24, 8, 16), mat(0x111111)); tire.rotation.y = Math.PI / 2; w.add(tire);
      const rim = cyl(r * 0.55, r * 0.55, 0.06, chrome, 12); rim.rotation.z = Math.PI / 2; w.add(rim);
      for (let k = 0; k < 3; k++) { const sp = box(0.03, r * 1.1, 0.04, 0x555555); sp.rotation.x = k * Math.PI / 3; w.add(sp); }
      return w;
    };
    this.wR = wheel(wr); g.add(this.wR);
    this.wF = wheel(wr); this.wF.position.set(0, 0, wb);
    const fork = new THREE.Group(); fork.position.set(0, 0, wb); g.add(fork); this.fork = fork;
    this.wF.position.set(0, 0, 0); fork.add(this.wF);
    const rake = st === 'chopper' ? 0.6 : 0.35;
    for (const dx of [-0.1, 0.1]) { const f = cyl(0.03, 0.03, 0.9, chrome, 6); f.position.set(dx, 0.42, -0.15); f.rotation.x = -rake; fork.add(f); }
    const bar = cyl(0.025, 0.025, st === 'chopper' ? 0.9 : 0.7, dark, 6); bar.rotation.z = Math.PI / 2; bar.position.set(0, 0.88 + (st === 'chopper' ? 0.2 : 0), -0.32); fork.add(bar);
    const head = box(0.18, 0.16, 0.12, st === 'sport' ? color : chrome); head.position.set(0, 0.75, -0.12); fork.add(head);
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.07, 10), new THREE.MeshBasicMaterial({ color: 0xfffbe0 })); lamp.position.set(0, 0.75, -0.055); fork.add(lamp);
    if (st === 'enduro' || st === 'naked') { const mg = box(0.12, 0.04, 0.4, color); mg.position.set(0, wr + 0.06, -0.02); fork.add(mg); }
    // gövde
    const mid = wb / 2;
    if (st === 'scooter') {
      const floor = box(0.36, 0.12, 0.7, dark); floor.position.set(0, 0.15, mid); g.add(floor);
      const front = box(0.42, 0.75, 0.2, color); front.position.set(0, 0.48, wb - 0.32); front.rotation.x = -0.25; g.add(front);
      const rear = box(0.42, 0.42, 0.62, color); rear.position.set(0, 0.36, 0.25); g.add(rear);
      const seat = box(0.34, 0.08, 0.55, dark); seat.position.set(0, 0.62, 0.28); g.add(seat);
    } else {
      const frame = box(0.12, 0.1, wb * 0.75, dark); frame.position.set(0, 0.45, mid); frame.rotation.x = 0.12; g.add(frame);
      const engine = box(0.36, 0.34, 0.42, st === 'chopper' ? chrome : 0x333333); engine.position.set(0, 0.36, mid - 0.05); g.add(engine);
      const tankLen = st === 'sport' ? 0.55 : 0.48;
      const tank = box(0.36, 0.24, tankLen, color); tank.position.set(0, 0.72 + (st === 'chopper' ? -0.02 : 0), mid + 0.22); g.add(tank);
      const seatY = st === 'chopper' ? 0.6 : st === 'sport' ? 0.78 : 0.74;
      const seat = box(0.32, 0.08, st === 'chopper' ? 0.45 : 0.62, dark); seat.position.set(0, seatY, mid - 0.25); g.add(seat);
      const tail = box(0.28, 0.12, 0.38, color); tail.position.set(0, seatY - 0.02, 0.12); g.add(tail);
      const exh = cyl(0.05, 0.06, 0.7, chrome, 8); exh.rotation.x = Math.PI / 2 - 0.1; exh.position.set(0.2, 0.3, 0.18); g.add(exh);
      this.exhaust = new THREE.Vector3(0.2, 0.3, -0.2);
      if (st === 'sport') { const fair = box(0.42, 0.42, 0.5, color); fair.position.set(0, 0.68, wb - 0.35); fair.rotation.x = -0.5; g.add(fair); const ws = box(0.3, 0.16, 0.02, 0x88aacc); ws.position.set(0, 0.95, wb - 0.5); ws.rotation.x = -0.9; g.add(ws); }
      if (st === 'enduro') { const fd = box(0.14, 0.05, 0.5, color); fd.position.set(0, 0.55, -0.05); fd.rotation.x = -0.2; g.add(fd); }
      const sw = box(0.06, 0.06, 0.55, chrome); sw.position.set(0.14, 0.2, 0.22); g.add(sw);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.02), new THREE.MeshBasicMaterial({ color: 0xff2222 })); tl.position.set(0, seatY + 0.02, -0.08); g.add(tl);
    }
    if (!this.exhaust) this.exhaust = new THREE.Vector3(0.18, 0.25, -0.25);
    this.seatPos = new THREE.Vector3(0, st === 'chopper' ? 0.32 : st === 'scooter' ? 0.38 : 0.45, wb / 2 - 0.3);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  }
  setPaint(c) { this.build(c); }
}

/* ---------------- Arabalar ---------------- */
const CAR_COLORS = [0xeeeeee, 0x222222, 0xc62828, 0x1565c0, 0x9e9e9e, 0xf9a825, 0x2e7d32, 0x6d4c41];
export function makeCar(kind = 'sedan', color) {
  const c = color ?? CAR_COLORS[(Math.random() * CAR_COLORS.length) | 0];
  const g = new THREE.Group();
  const L = kind === 'van' ? 4.6 : kind === 'taxi' ? 4.3 : 4.2, W = 1.8, H = kind === 'van' ? 1.9 : 1.35;
  const body = box(W, H * 0.55, L, kind === 'taxi' ? 0xf9c80e : kind === 'police' ? 0xf5f5f5 : c); body.position.y = 0.55; g.add(body);
  const cab = box(W * 0.92, H * 0.48, kind === 'van' ? L * 0.9 : L * 0.55, kind === 'taxi' ? 0xf9c80e : kind === 'police' ? 0xf5f5f5 : c); cab.position.set(0, 0.55 + H * 0.5, kind === 'van' ? -0.1 : -0.2); g.add(cab);
  const glass = mat(0x223344, { emissive: 0x0a0f14 });
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.85, H * 0.4), glass); ws.position.set(0, 0.55 + H * 0.5, (kind === 'van' ? L * 0.45 : L * 0.275) - 0.2 + 0.01); g.add(ws);
  for (const s of [-1, 1]) { const sg = new THREE.Mesh(new THREE.PlaneGeometry(kind === 'van' ? L * 0.8 : L * 0.5, H * 0.36), glass); sg.rotation.y = s * Math.PI / 2; sg.position.set(s * (W * 0.46 + 0.01), 0.55 + H * 0.52, -0.2); g.add(sg); }
  if (kind === 'police') { const st = box(W + 0.02, 0.18, L * 0.6, 0x1565c0); st.position.y = 0.6; g.add(st); const lb = box(0.9, 0.12, 0.25, 0xe53935); lb.position.y = 0.55 + H; g.add(lb); g.userData.siren = lb; }
  if (kind === 'taxi') { const tb = box(0.5, 0.16, 0.22, 0x111111); tb.position.y = 0.58 + H; g.add(tb); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = cyl(0.33, 0.33, 0.24, 0x111111, 12); w.rotation.z = Math.PI / 2; w.position.set(sx * W / 2, 0.33, sz * L * 0.32); g.add(w);
  }
  const hl = new THREE.MeshBasicMaterial({ color: 0xfffbe0 }), tl = new THREE.MeshBasicMaterial({ color: 0xcc1111 });
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.14), hl); h.position.set(s * 0.6, 0.62, L / 2 + 0.01); g.add(h);
    const t = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.14), tl); t.rotation.y = Math.PI; t.position.set(s * 0.6, 0.62, -L / 2 - 0.01); g.add(t);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData.L = L; g.userData.W = W;
  return g;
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
