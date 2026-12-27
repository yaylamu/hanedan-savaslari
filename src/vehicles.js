// Gerçekçi motor ve araba modelleri (PBR malzeme + ortam yansıması).
import * as THREE from 'three';

const cache = new Map();
export function pbr(color, rough = 0.5, metal = 0, extra = {}) {
  const k = [color, rough, metal, JSON.stringify(extra)].join('|');
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }));
  return cache.get(k);
}
export const M = {
  chrome: () => pbr(0xd8d8d8, 0.18, 1),
  steel: () => pbr(0x8a8d90, 0.35, 0.9),
  alu: () => pbr(0xb9bcc0, 0.3, 0.85),
  black: () => pbr(0x151515, 0.55, 0.2),
  rubber: () => pbr(0x111111, 0.92, 0),
  plastic: () => pbr(0x1d1d1f, 0.6, 0),
  seat: () => pbr(0x161616, 0.75, 0),
  glass: () => pbr(0x1a2630, 0.05, 0.1, { transparent: true, opacity: 0.55 }),
  lamp: () => pbr(0xfff6d8, 0.1, 0, { emissive: 0xfff2c0, emissiveIntensity: 0.6 }),
  tail: () => pbr(0xb71c1c, 0.2, 0, { emissive: 0x880000, emissiveIntensity: 0.5 }),
  paint: c => pbr(c, 0.28, 0.45, {})
};
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; };

// Desenli lastik + telli/döküm jant + fren diski
export function bikeWheel(r, width, spoke = 'cast') {
  const w = new THREE.Group();
  // lastik: yuvarlatılmış kesitli torna
  const pts = [];
  const tw = width / 2, tr = r * 0.22;
  for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + (i / 12) * Math.PI; pts.push(new THREE.Vector2(r - tr + Math.cos(a) * tr, Math.sin(a) * tw)); }
  const tireG = new THREE.LatheGeometry(pts, 32); tireG.rotateZ(Math.PI / 2);
  w.add(mesh(tireG, M.rubber()));
  // diş deseni
  const treadG = new THREE.BoxGeometry(width * 0.92, 0.012, 0.035);
  const treads = new THREE.InstancedMesh(treadG, M.rubber(), 28);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), a); m4.compose(new THREE.Vector3(0, Math.cos(a) * r, Math.sin(a) * r), q, s); treads.setMatrixAt(i, m4); }
  w.add(treads);
  // jant
  const rimR = r - tr * 1.6;
  const rim = new THREE.TorusGeometry(rimR, 0.018, 8, 36); rim.rotateY(Math.PI / 2); w.add(mesh(rim, spoke === 'wire' ? M.chrome() : M.black()));
  const hub = new THREE.CylinderGeometry(0.06, 0.06, width * 0.8, 16); hub.rotateZ(Math.PI / 2); w.add(mesh(hub, M.alu()));
  if (spoke === 'wire') {
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; const sg = new THREE.CylinderGeometry(0.004, 0.004, rimR, 4); sg.translate(0, rimR / 2, 0); sg.rotateX(a); sg.translate((i % 2 ? 1 : -1) * width * 0.18, 0, 0); w.add(mesh(sg, M.chrome())); }
  } else {
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const sg = new THREE.BoxGeometry(0.02, rimR - 0.04, 0.035); sg.translate(0, (rimR + 0.04) / 2, 0); sg.rotateX(a); w.add(mesh(sg, M.black())); }
  }
  // fren diski
  const disc = new THREE.CylinderGeometry(rimR * 0.62, rimR * 0.62, 0.008, 28); disc.rotateZ(Math.PI / 2); disc.translate(width * 0.32, 0, 0); w.add(mesh(disc, M.steel()));
  return w;
}

// Eğri boyunca boru (egzoz, şasi)
export const tube = (points, r, m, seg = 24) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), seg, r, 10, false), m);

/* ------------------------- Araba ------------------------- */
export function buildCar(kind, color) {
  const g = new THREE.Group();
  const van = kind === 'van', taxi = kind === 'taxi', police = kind === 'police';
  const L = van ? 4.7 : 4.35, W = 1.78, bodyH = van ? 1.95 : 1.42;
  const paint = M.paint(taxi ? 0xf2c200 : police ? 0xf3f3f3 : color);
  // yan profil (z ileri) → ekstrüzyon
  const sh = new THREE.Shape();
  const r0 = 0.12, gz = 0.18; // yerden yükseklik
  if (van) {
    sh.moveTo(-L / 2, gz + 0.15); sh.lineTo(-L / 2, bodyH - 0.1); sh.quadraticCurveTo(-L / 2, bodyH, -L / 2 + 0.15, bodyH);
    sh.lineTo(L / 2 - 0.9, bodyH); sh.quadraticCurveTo(L / 2 - 0.45, bodyH - 0.05, L / 2 - 0.2, 1.05); sh.lineTo(L / 2, 0.85); sh.lineTo(L / 2, gz + 0.15);
  } else {
    sh.moveTo(-L / 2, gz + 0.2); sh.lineTo(-L / 2, 0.86); sh.quadraticCurveTo(-L / 2 + 0.05, 0.98, -L / 2 + 0.35, 1.0);
    sh.lineTo(-L / 2 + 0.85, 1.02); sh.quadraticCurveTo(-0.95, bodyH, -0.55, bodyH); sh.lineTo(0.35, bodyH); sh.quadraticCurveTo(0.75, bodyH, 1.15, 0.98);
    sh.lineTo(L / 2 - 0.2, 0.88); sh.quadraticCurveTo(L / 2, 0.84, L / 2, 0.65); sh.lineTo(L / 2, gz + 0.2);
  }
  sh.lineTo(-L / 2, gz + 0.2);
  const bodyG = new THREE.ExtrudeGeometry(sh, { depth: W - 0.16, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 4, curveSegments: 10 });
  bodyG.translate(0, 0, -(W - 0.16) / 2); bodyG.rotateY(-Math.PI / 2);
  g.add(mesh(bodyG, paint));
  // camlar: gövdeden biraz büyük siyah bant + parlak cam (yan ve ön/arka)
  const winY0 = van ? 1.08 : 1.02, winY1 = bodyH - 0.06;
  const glass = M.glass();
  for (const sx of [-1, 1]) {
    const wsh = new THREE.Shape();
    if (van) { wsh.moveTo(-L / 2 + 0.2, winY0); wsh.lineTo(-L / 2 + 0.2, winY1); wsh.lineTo(L / 2 - 0.95, winY1); wsh.lineTo(L / 2 - 0.55, winY0); }
    else { wsh.moveTo(-L / 2 + 0.95, winY0); wsh.quadraticCurveTo(-0.95, winY1, -0.55, winY1); wsh.lineTo(0.35, winY1); wsh.quadraticCurveTo(0.7, winY1, 1.08, winY0); }
    const wg = new THREE.ShapeGeometry(wsh, 8); wg.rotateY(sx > 0 ? Math.PI / 2 : -Math.PI / 2);
    const wm = mesh(wg, glass); wm.position.x = sx * (W / 2 + 0.005); g.add(wm);
    // kapı çizgisi + kol
    const ln = mesh(new THREE.BoxGeometry(0.01, 0.62, 0.012), M.black()); ln.position.set(sx * (W / 2 + 0.006), 0.62, van ? 0.6 : 0.05); g.add(ln);
    const hd = mesh(new THREE.BoxGeometry(0.02, 0.03, 0.14), M.chrome()); hd.position.set(sx * (W / 2 + 0.01), 0.88, van ? 0.35 : -0.2); g.add(hd);
    // ayna
    const mr = mesh(new THREE.BoxGeometry(0.16, 0.1, 0.08), paint); mr.position.set(sx * (W / 2 + 0.08), 1.0, van ? L / 2 - 0.95 : 0.95); g.add(mr);
  }
  // ön cam / arka cam
  const fw = mesh(new THREE.PlaneGeometry(W - 0.25, van ? 0.75 : 0.5), glass);
  if (van) { fw.position.set(0, 1.45, L / 2 - 0.48); fw.rotation.x = -0.55; } else { fw.position.set(0, 1.18, 0.76); fw.rotation.x = -1.0; }
  g.add(fw);
  if (!van) { const bw = mesh(new THREE.PlaneGeometry(W - 0.3, 0.42), glass); bw.position.set(0, 1.16, -1.2); bw.rotation.set(1.05, Math.PI, 0); g.add(bw); }
  // tamponlar, plakalar, farlar
  for (const sz of [-1, 1]) {
    const bp = mesh(new THREE.BoxGeometry(W + 0.04, 0.2, 0.18), M.plastic()); bp.position.set(0, 0.42, sz * (L / 2 + 0.02)); g.add(bp);
    const pl = mesh(new THREE.PlaneGeometry(0.52, 0.12), pbr(0xf5f5f5, 0.4, 0)); pl.position.set(0, 0.45, sz * (L / 2 + 0.115)); if (sz < 0) pl.rotation.y = Math.PI; g.add(pl);
    const blue = mesh(new THREE.PlaneGeometry(0.05, 0.12), pbr(0x1446a0, 0.4, 0)); blue.position.set(-0.235 * sz, 0.45, sz * (L / 2 + 0.116)); if (sz < 0) blue.rotation.y = Math.PI; g.add(blue);
    for (const sx of [-1, 1]) {
      const lm = mesh(new THREE.BoxGeometry(0.34, 0.12, 0.04), sz > 0 ? M.lamp() : M.tail()); lm.position.set(sx * 0.6, van ? 0.8 : 0.72, sz * (L / 2 + 0.01)); g.add(lm);
    }
  }
  const grill = mesh(new THREE.BoxGeometry(0.7, 0.14, 0.03), M.black()); grill.position.set(0, van ? 0.66 : 0.6, L / 2 + 0.02); g.add(grill);
  // tekerler
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const wh = new THREE.Group();
    const tg = new THREE.CylinderGeometry(0.33, 0.33, 0.22, 24); tg.rotateZ(Math.PI / 2); wh.add(mesh(tg, M.rubber()));
    const rg = new THREE.CylinderGeometry(0.21, 0.21, 0.225, 20); rg.rotateZ(Math.PI / 2); wh.add(mesh(rg, M.alu()));
    for (let i = 0; i < 5; i++) { const sp = mesh(new THREE.BoxGeometry(0.23, 0.035, 0.16), M.steel()); sp.rotation.x = i * Math.PI * 2 / 5; wh.add(sp); }
    wh.position.set(sx * (W / 2 - 0.08), 0.33, sz * (L / 2 - (van ? 0.75 : 0.85)));
    g.add(wh);
    // çamurluk boşluğu (koyu)
    const arch = mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.06, 20, 1, true, 0, Math.PI), M.black()); arch.rotation.z = Math.PI / 2; arch.rotation.y = Math.PI / 2;
    arch.position.set(sx * (W / 2 + 0.01), 0.36, wh.position.z); g.add(arch);
  }
  if (police) {
    const st = mesh(new THREE.BoxGeometry(W + 0.17, 0.16, L * 0.62), pbr(0x1446a0, 0.35, 0.3)); st.position.y = 0.66; g.add(st);
    const lb = mesh(new THREE.BoxGeometry(0.95, 0.12, 0.26), pbr(0xe53935, 0.3, 0, { emissive: 0x330000 })); lb.position.y = bodyH + 0.1; g.add(lb); g.userData.siren = lb;
  }
  if (taxi) {
    const tb = mesh(new THREE.BoxGeometry(0.55, 0.16, 0.22), pbr(0x111111, 0.4, 0)); tb.position.y = bodyH + 0.11; g.add(tb);
    const ch = mesh(new THREE.BoxGeometry(W + 0.17, 0.08, L * 0.5), pbr(0x111111, 0.5, 0)); ch.position.y = 0.72; g.add(ch);
  }
  g.userData.L = L; g.userData.W = W;
  return g;
}
