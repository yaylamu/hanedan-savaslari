// Oyun motoru: sahne, oyuncu (motor / yaya), fizik, kamera, gün-gece, efektler.
import * as THREE from 'three';
import { Person } from './avatar.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { World, HALF, blockCenter, SPECIAL } from './world.js';
import { Bike, BIKES } from './models.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
export { clamp, lerp, angDiff };

export const DAY_LEN = 720; // bir oyun günü = 12 dakika

export class Game {
  constructor(canvas, tex, opts) {
    this.opts = opts; // {shadows, lang, quality}
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: opts.quality !== 'low', powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, opts.quality === 'low' ? 1 : 1.75));
    this.renderer.shadowMap.enabled = !!opts.shadows; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    // ortam yansıması (metalik boya, krom, cam)
    { const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.55; pm.dispose(); }
    this.scene.fog = new THREE.Fog(0xd9c7a8, 60, opts.quality === 'low' ? 140 : 220);
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.25, 900);
    this.camMode = 'tp';
    // ışıklar
    this.hemi = new THREE.HemisphereLight(0xfff2dd, 0x5a5040, 1.1); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0d0, 1.8); this.sun.castShadow = !!opts.shadows;
    this.sun.shadow.mapSize.set(opts.quality === 'high' ? 2048 : 1024, opts.quality === 'high' ? 2048 : 1024);
    const sc = this.sun.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 160;
    this.sun.shadow.bias = -0.0006; this.scene.add(this.sun); this.scene.add(this.sun.target);
    this.headlight = new THREE.SpotLight(0xfff2c0, 0, 40, 0.5, 0.5, 1.2); this.scene.add(this.headlight); this.scene.add(this.headlight.target);
    // gökyüzü
    tex.sky.colorSpace = THREE.SRGBColorSpace; tex.sky.wrapS = THREE.RepeatWrapping; tex.sky.repeat.x = 2;
    this.skyMat = new THREE.MeshBasicMaterial({ map: tex.sky, side: THREE.BackSide, fog: false });
    this.sky = new THREE.Mesh(new THREE.CylinderGeometry(700, 700, 560, 32, 1, true), this.skyMat);
    this.sky.position.y = 240; this.scene.add(this.sky);
    this.stars = this.makeStars(); this.scene.add(this.stars);

    this.world = new World(this.scene, tex, { shadows: !!opts.shadows, lang: opts.lang, aniso: Math.min(8, this.renderer.capabilities.getMaxAnisotropy()) });
    this.effects = new Effects(this.scene);

    // oyuncu
    this.p = { mode: 'foot', x: 0, z: 0, h: 0, v: 0, moveDir: 0, lean: 0, pitch: 0, pitchVel: 0, steer: 0, crash: 0, hp: 100, stun: 0, carry: null, seated: null };
    this.human = new Person('player');
    this.scene.add(this.human.root);
    this.bike = null; this.bikeState = { x: 0, z: 0, h: 0, fuel: 10, hp: 100, seized: false };
    this.input = { sx: 0, sy: 0, gas: 0, brake: 0, wheelie: false, drift: false };
    this.stunt = { wheelieT: 0, driftT: 0, driftScore: 0, wheelieScore: 0, best: 0 };
    this.time = DAY_LEN * 0.35; // sabah 08:24
    this.listeners = {};
    this.tmpV = new THREE.Vector3();
    this.camPos = new THREE.Vector3(0, 10, 10); this.camLook = new THREE.Vector3();
    this.paused = false;
  }
  on(ev, f) { (this.listeners[ev] = this.listeners[ev] || []).push(f); }
  emit(ev, a) { (this.listeners[ev] || []).forEach(f => f(a)); }

  makeStars() {
    const g = new THREE.BufferGeometry(), n = 600, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const th = Math.random() * Math.PI * 2, ph = Math.random() * 1.2; pos.set([Math.cos(th) * Math.cos(ph) * 600, 60 + Math.sin(ph) * 500, Math.sin(th) * Math.cos(ph) * 600], i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0 });
    return new THREE.Points(g, m);
  }

  resize(w, h) { this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  // ---------- motor ----------
  setBike(def, paint, up) {
    if (this.bike) this.scene.remove(this.bike.root);
    this.bike = new Bike(def, paint); this.bikeDef = def; this.up = up || { engine: 0, brake: 0, tire: 0 };
    this.scene.add(this.bike.root);
    this.syncBike();
  }
  stats() {
    const d = this.bikeDef, u = this.up;
    return { max: d.max * (1 + u.engine * 0.07), acc: d.acc * (1 + u.engine * 0.09), turn: d.turn, grip: d.grip * (1 + u.tire * 0.06), brake: 13 + u.brake * 3, wh: d.wh, tank: d.tank };
  }
  syncBike() {
    if (!this.bike) return;
    const b = this.bikeState;
    if (this.p.mode === 'bike') { b.x = this.p.x; b.z = this.p.z; b.h = this.p.h; }
    this.bike.root.position.set(b.x, 0.18 * (this.world.isRoad(b.x, b.z) ? 0 : 1), b.z);
    this.bike.root.rotation.y = b.h;
    this.bike.root.visible = !b.seized;
    if (this.p.mode !== 'bike') { this.bike.leanG.rotation.z = -0.16; this.bike.pitchG.rotation.x = 0; this.bike.fork.rotation.y = 0.3; }
  }
  nearBike() { const b = this.bikeState; return this.bike && !b.seized && Math.hypot(this.p.x - b.x, this.p.z - b.z) < 2.6; }
  mount() {
    if (!this.nearBike() || this.p.carry) return false;
    const b = this.bikeState; Object.assign(this.p, { mode: 'bike', x: b.x, z: b.z, h: b.h, v: 0, moveDir: b.h, pitch: 0, pitchVel: 0, seated: null });
    this.human.pose = 'ride'; this.emit('mount'); return true;
  }
  dismount() {
    if (this.p.mode !== 'bike') return;
    const p = this.p; this.endStunts();
    this.bikeState.x = p.x; this.bikeState.z = p.z; this.bikeState.h = p.h;
    p.mode = 'foot'; p.v = 0; p.pitch = 0;
    p.x += Math.cos(p.h) * 0.9; p.z -= Math.sin(p.h) * 0.9;
    const c = this.world.collide(p.x, p.z, 0.35); p.x += c.px; p.z += c.pz;
    this.human.pose = 'idle'; this.emit('dismount');
  }

  crash(reason) {
    const p = this.p; if (p.mode !== 'bike') return;
    this.endStunts(true);
    const sp = Math.abs(p.v);
    this.bikeState.hp = Math.max(0, this.bikeState.hp - Math.min(40, sp * 1.6));
    p.hp = Math.max(5, p.hp - Math.min(30, sp * 1.2));
    this.bikeState.x = p.x; this.bikeState.z = p.z; this.bikeState.h = p.h + 0.6;
    p.mode = 'crash'; p.crash = 2.2; p.v = sp * 0.5; p.flyY = 0; p.flyV = 4 + sp * 0.15;
    this.human.pose = 'down';
    this.effects.burst(p.x, 0.4, p.z, 0xbbbbbb, 14);
    this.emit('crash', { reason, speed: sp });
  }
  endStunts(failed) {
    const s = this.stunt;
    if (s.wheelieT > 1 && !failed) this.emit('stunt', { kind: 'wheelie', t: s.wheelieT, score: Math.round(s.wheelieScore) });
    if (s.driftT > 0.8 && !failed) this.emit('stunt', { kind: 'drift', t: s.driftT, score: Math.round(s.driftScore) });
    if (failed && (s.wheelieT > 1 || s.driftT > 1)) this.emit('stuntFail');
    s.wheelieT = 0; s.driftT = 0; s.wheelieScore = 0; s.driftScore = 0;
  }

  // ---------- güncelleme ----------
  update(dt) {
    if (this.paused) return;
    dt = Math.min(dt, 0.05);
    this.time += dt * (this.timeScale || 1);
    const p = this.p, I = this.input;
    if (p.mode === 'bike') this.updateBike(dt);
    else if (p.mode === 'crash') {
      p.crash -= dt; p.flyV -= 18 * dt; p.flyY = Math.max(0, p.flyY + p.flyV * dt);
      p.v *= Math.pow(0.15, dt);
      p.x += Math.sin(p.h) * p.v * dt; p.z += Math.cos(p.h) * p.v * dt;
      const c = this.world.collide(p.x, p.z, 0.4); p.x += c.px; p.z += c.pz;
      if (p.crash <= 0) { p.mode = 'foot'; p.v = 0; this.human.pose = 'idle'; this.human.play('hit', 0.4); }
    } else this.updateFoot(dt);

    // insan modeli
    const H = this.human.root;
    if (p.mode === 'bike' && this.bike) {
      // sürücü motorun pitch/lean grubuna bağlı gibi hesaplanır
      const sp = this.bike.seatPos;
      const m = new THREE.Matrix4(); this.bike.body.updateWorldMatrix(true, false);
      const wp = sp.clone().add(new THREE.Vector3(0, -(this.human.seatDrop ?? 0.93), this.human.seatBack ?? 0)).applyMatrix4(this.bike.body.matrixWorld);
      H.position.copy(wp);
      H.rotation.set(0, 0, 0);
      H.quaternion.copy(this.bike.body.getWorldQuaternion(new THREE.Quaternion()));
      this.human.update(dt, 0);
    } else {
      H.quaternion.identity();
      const gy = this.world.isRoad(p.x, p.z) ? 0 : 0.18; this.footY = this.footY == null ? gy : this.footY + (gy - this.footY) * (1 - Math.exp(-14 * dt));
      H.position.set(p.x, this.footY + (p.mode === 'crash' ? p.flyY : 0), p.z);
      H.rotation.set(0, p.h, 0);
      if (p.seated) { H.position.set(p.seated.x, 0.18, p.seated.z); H.rotation.y = p.seated.ry; }
      this.human.update(dt, p.mode === 'foot' ? Math.abs(p.v) : 0);
    }
    this.syncBike();
    this.updateCamera(dt);
    this.updateDayNight();
    this.effects.update(dt);
  }

  updateBike(dt) {
    const p = this.p, I = this.input, b = this.bikeState, s = this.stats();
    const fuelOk = b.fuel > 0;
    const gas = fuelOk ? I.gas : 0, brk = I.brake;
    const steer = I.sx;
    p.steer = lerp(p.steer, steer, 1 - Math.pow(0.0005, dt));
    // hız
    let a = 0;
    if (gas > 0 && p.v >= -0.5) a += s.acc * gas * (1 - clamp(p.v / s.max, 0, 1.05)) * (b.hp < 30 ? 0.6 : 1);
    if (brk > 0) { if (p.v > 0.4) a -= s.brake * brk; else a -= 4 * brk; }
    a -= 0.12 * p.v + (gas === 0 && brk === 0 ? 1.3 * Math.sign(p.v) : 0);
    if (!this.world.isRoad(p.x, p.z)) a -= 0.5 * p.v; // kaldırım/çim yavaşlatır
    const pv = p.v; p.v += a * dt;
    if (gas === 0 && brk === 0 && Math.sign(p.v) !== Math.sign(pv)) p.v = 0;
    p.v = clamp(p.v, -4, s.max * 1.05);
    // yakıt
    b.fuel = Math.max(0, b.fuel - (0.004 + gas * 0.018) * dt * (s.max / 25) * (Math.abs(p.v) > 0.5 || gas ? 1 : 0.2));
    // dönüş
    const sp = Math.abs(p.v);
    const drifting = I.drift && sp > 6 && Math.abs(p.steer) > 0.15 && p.pitch < 0.2;
    const turnK = clamp(sp / 5, 0, 1) * (1 - 0.4 * clamp(sp / s.max, 0, 1)) * (drifting ? 1.75 : 1);
    p.h -= p.steer * s.turn * turnK * dt * Math.sign(p.v || 1) * (p.pitch > 0.3 ? 0.4 : 1);
    // kayma: hareket yönü burun yönüne yaklaşır
    const gripRate = drifting ? 1.5 : (I.brake && sp > 10 ? 7 : 15) * s.grip;
    p.moveDir += angDiff(p.h, p.moveDir) * (1 - Math.exp(-gripRate * dt));
    const slip = angDiff(p.h, p.moveDir);
    if (drifting) p.v -= sp * 0.08 * dt;
    // konum
    const nx = p.x + Math.sin(p.moveDir) * p.v * dt, nz = p.z + Math.cos(p.moveDir) * p.v * dt;
    p.x = nx; p.z = nz;
    const c = this.world.collide(p.x, p.z, 0.7);
    if (c.hit) {
      p.x += c.px; p.z += c.pz;
      const impact = Math.abs(p.v) * Math.abs(Math.cos(Math.atan2(c.px, c.pz) - p.moveDir));
      if (impact > 10) return this.crash('wall');
      p.v *= 0.55; if (impact > 3) { this.emit('bump', impact); this.effects.burst(p.x + Math.sin(p.h) * 0.8, 0.5, p.z + Math.cos(p.h) * 0.8, 0x999999, 5); }
    }
    // tek teker
    const lift = I.wheelie && gas > 0.3 && sp > 4;
    const wob = Math.sin(this.time * 7.3) * 0.5 + Math.sin(this.time * 3.1) * 0.6;
    p.pitchVel += ((lift ? 1.15 * s.wh * gas : -2.6) + wob * 0.45 + (p.pitch > 0.95 ? (p.pitch - 0.95) * 3 : 0) - (sp < 3 ? 3 : 0)) * dt * 1.6;
    p.pitchVel *= Math.pow(0.15, dt);
    p.pitch += p.pitchVel * dt;
    if (p.pitch <= 0) { if (p.pitchVel < -1.6 && this.stunt.wheelieT > 0.3) { this.emit('land'); this.effects.burst(p.x, 0.2, p.z + 0, 0x888888, 4); } p.pitch = 0; p.pitchVel = Math.max(0, p.pitchVel); }
    if (p.pitch > 1.38) { p.pitch = 0; return this.crash('wheelie'); }
    // dublör puanları
    const st = this.stunt;
    if (p.pitch > 0.32) { st.wheelieT += dt; st.wheelieScore += dt * (10 + sp * 1.2) * (1 + p.pitch); }
    else if (st.wheelieT > 0) { if (st.wheelieT > 1) this.emit('stunt', { kind: 'wheelie', t: st.wheelieT, score: Math.round(st.wheelieScore) }); st.wheelieT = 0; st.wheelieScore = 0; }
    if (drifting && Math.abs(slip) > 0.18) { st.driftT += dt; st.driftScore += dt * Math.abs(slip) * sp * 3; }
    else if (st.driftT > 0 && !drifting) { if (st.driftT > 0.8) this.emit('stunt', { kind: 'drift', t: st.driftT, score: Math.round(st.driftScore) }); st.driftT = 0; st.driftScore = 0; }
    // görsel
    p.lean = lerp(p.lean, p.steer * clamp(sp / 12, 0, 1) * 0.45 - slip * 0.5, 1 - Math.pow(0.002, dt));
    if (this.bike) {
      this.bike.leanG.rotation.z = p.lean;
      this.bike.pitchG.rotation.x = -p.pitch;
      const rot = p.v * dt / this.bike.wheelR;
      this.bike.wR.rotation.x += rot * (drifting ? 1.6 : 1); this.bike.wF.rotation.x += rot;
      this.bike.fork.rotation.y = -p.steer * 0.35 * (1 - clamp(sp / 25, 0, 0.7));
      // efektler
      const rx = p.x - Math.sin(p.h) * this.bike.wb * 0.5, rz = p.z - Math.cos(p.h) * this.bike.wb * 0.5;
      if ((drifting && Math.abs(slip) > 0.15) || (brk > 0.5 && sp > 12)) {
        this.effects.skid(rx, rz, p.h, this.smokeColor);
        if (Math.random() < 0.7) this.effects.smoke(rx, 0.3, rz, this.smokeColor || 0xdddddd, 1.2 + sp * 0.03);
      }
      if (gas > 0.6 && Math.random() < 0.25 * gas) this.effects.smoke(rx - Math.cos(p.h) * 0.2, 0.35, rz + Math.sin(p.h) * 0.2, this.exhaustColor || 0x777777, 0.4);
      if (p.pitch > 0.3) this.effects.skid(rx, rz, p.h, null, 0.25);
    }
    this.emit('engine', { rpm: clamp(sp / s.max, 0, 1) * 0.7 + gas * 0.3, gas });
  }

  updateFoot(dt) {
    const p = this.p, I = this.input;
    if (p.seated) { p.v = 0; return; }
    if (p.stun > 0) { p.stun -= dt; p.v = 0; return; }
    const mag = Math.min(1, Math.hypot(I.sx, I.sy));
    // kamera yönüne göre hareket
    const camYaw = this.camYaw ?? p.h;
    let sp = 0;
    if (mag > 0.12) {
      const dir = camYaw - Math.atan2(I.sx, -I.sy); // yukarı = ileri
      const run = mag > 0.82 && !p.carry && !p.pushing;
      sp = (p.pushing ? 1.6 : p.carry ? 2.0 : run ? 4.8 : 2.2) * Math.min(1, mag * 1.3);
      p.h += angDiff(dir, p.h) * (1 - Math.exp(-12 * dt));
      p.x += Math.sin(p.h) * sp * dt; p.z += Math.cos(p.h) * sp * dt;
      const c = this.world.collide(p.x, p.z, 0.35); p.x += c.px; p.z += c.pz;
      if (p.pushing && this.bike) { const b = this.bikeState; b.x = p.x + Math.sin(p.h) * 1.1; b.z = p.z + Math.cos(p.h) * 1.1; b.h = p.h; }
    }
    p.v = sp;
    this.human.pose = p.carry ? 'carry' : p.pushing ? 'push' : 'walk';
  }

  updateCamera(dt) {
    const p = this.p, cam = this.camera;
    const onBike = p.mode === 'bike';
    let target, desired;
    if (onBike && this.camMode === 'fp' && this.bike) {
      const hp = new THREE.Vector3(0, 1.45, 0.1); this.human.head.updateWorldMatrix(true, false);
      const wp = this.human.head.getWorldPosition(new THREE.Vector3());
      cam.position.copy(wp).add(new THREE.Vector3(Math.sin(p.h) * 0.25, 0.08, Math.cos(p.h) * 0.25));
      const look = wp.clone().add(new THREE.Vector3(Math.sin(p.h) * 10, -0.6 - p.pitch * 2, Math.cos(p.h) * 10));
      cam.up.set(Math.sin(p.lean * 0.6) * Math.cos(p.h), 1, -Math.sin(p.lean * 0.6) * Math.sin(p.h)).normalize();
      cam.lookAt(look); this.camYaw = p.h; this.camPos.copy(cam.position); this.camLook.copy(look);
      cam.fov = lerp(cam.fov, 70 + Math.abs(p.v) * 0.4, 0.1); cam.updateProjectionMatrix();
      return;
    }
    cam.up.set(0, 1, 0);
    const sp = Math.abs(p.v);
    // hedef yön: motorda burun yönü (geri giderken ters), yürürken yavaşça arkaya
    const want = onBike ? p.h - (p.v < -0.5 ? Math.PI : 0) : (sp > 0.5 ? p.h : (this.camYaw ?? p.h));
    if (this.camYawS == null) this.camYawS = want;
    this.camYawS += angDiff(want, this.camYawS) * (1 - Math.exp(-(onBike ? 4.5 : 1.8) * dt));
    this.camYaw = onBike ? p.h : this.camYawS;
    const yaw = this.camYawS + (this.camOrbit || 0);
    // izlenen nokta: karakterin yumuşatılmış konumu (kaldırım basamağında zıplamaz)
    const H = this.human.root.position;
    if (!this.camFocus) this.camFocus = new THREE.Vector3(p.x, 0, p.z);
    this.camFocus.x = p.x; this.camFocus.z = p.z; this.camFocus.y += ((onBike ? 0 : (this.footY || 0)) - this.camFocus.y) * (1 - Math.exp(-6 * dt));
    const fx = this.camFocus.x, fz = this.camFocus.z, fy = this.camFocus.y;
    const distWant = onBike ? 5.2 + sp * 0.07 : 4.4, hgt = onBike ? 2.25 + sp * 0.025 : 2.2;
    // duvar: kameradan karaktere doğru engel varsa mesafeyi kısalt (hızlı kısal, yavaş uzan)
    let dmax = distWant;
    for (let k = 1; k <= 10; k++) {
      const d = distWant * k / 10, x = fx - Math.sin(yaw) * d, z = fz - Math.cos(yaw) * d;
      if (this.world.near(x, z).some(b => x > b.minX - 0.35 && x < b.maxX + 0.35 && z > b.minZ - 0.35 && z < b.maxZ + 0.35 && b.h > hgt - 0.3)) { dmax = Math.max(1.6, d - distWant / 10); break; }
    }
    if (this.camDist == null) this.camDist = dmax;
    this.camDist += (dmax - this.camDist) * (1 - Math.exp(-(dmax < this.camDist ? 14 : 2.5) * dt));
    const d = this.camDist, lift = (distWant - d) * 0.25;
    desired = new THREE.Vector3(fx - Math.sin(yaw) * d, fy + hgt + lift, fz - Math.cos(yaw) * d);
    target = new THREE.Vector3(fx + Math.sin(yaw) * (onBike ? 2.6 : 0.4), fy + 1.3, fz + Math.cos(yaw) * (onBike ? 2.6 : 0.4));
    this.camPos.lerp(desired, 1 - Math.exp(-(onBike ? 9 : 7) * dt));
    this.camLook.lerp(target, 1 - Math.exp(-12 * dt));
    cam.position.copy(this.camPos); cam.lookAt(this.camLook);
    const fov = 62 + (onBike ? Math.min(sp, 35) * 0.3 : 0);
    cam.fov += (fov - cam.fov) * (1 - Math.exp(-3 * dt)); cam.updateProjectionMatrix();
    // sarsıntı: düzgün gürültü, zamanla söner
    if (this.shake > 0.002) {
      const t = performance.now() / 25;
      cam.position.x += Math.sin(t * 1.7) * this.shake * 0.5; cam.position.y += Math.sin(t * 2.3 + 1) * this.shake * 0.5;
      this.shake *= Math.exp(-8 * dt);
    } else this.shake = 0;
  }

  // 0..1 (0 = gece yarısı)
  dayFrac() { return (this.time % DAY_LEN) / DAY_LEN; }
  isNight() { const f = this.dayFrac(); return f < 0.25 || f > 0.8; }
  updateDayNight() {
    const f = this.dayFrac();
    const sunAng = (f - 0.25) * Math.PI * 2; // 06:00'da doğar
    const elev = Math.sin(sunAng);
    const dayK = clamp(elev * 2.2 + 0.25, 0, 1);
    const dusk = clamp(1 - Math.abs(elev) * 4, 0, 1) * (elev > -0.3 ? 1 : 0);
    const p = this.p;
    this.sun.position.set(p.x + Math.cos(sunAng) * 60, Math.max(8, elev * 90), p.z + 30);
    this.sun.target.position.set(p.x, 0, p.z);
    this.sun.intensity = 1.9 * dayK;
    this.sun.color.setRGB(1, lerp(0.75, 0.96, dayK), lerp(0.55, 0.88, dayK));
    this.hemi.intensity = lerp(0.5, 1.15, dayK);
    this.hemi.color.setRGB(lerp(0.45, 1, dayK), lerp(0.5, 0.95, dayK), lerp(0.8, 0.87, dayK));
    const fogC = new THREE.Color().setRGB(lerp(0.05, 0.85, dayK) + dusk * 0.1, lerp(0.07, 0.78, dayK), lerp(0.14, 0.66, dayK));
    this.scene.fog.color.copy(fogC);
    this.renderer.setClearColor(fogC);
    this.skyMat.color.setRGB(lerp(0.12, 1, dayK) + dusk * 0.15, lerp(0.14, 1, dayK), lerp(0.28, 1, dayK));
    this.stars.material.opacity = clamp(1 - dayK * 2, 0, 1);
    this.sky.position.x = p.x; this.sky.position.z = p.z; this.stars.position.set(p.x, 0, p.z);
    const night = dayK < 0.35;
    if (this.world.lampHeads) this.world.lampHeads.material.color.setHex(night ? 0xffe9a8 : 0x9a9a8a);
    if (this.world.pools) { this.world.pools.visible = dayK < 0.6; this.world.pools.material.opacity = clamp((0.6 - dayK) * 1.2, 0, 0.42); }
    if (this.world.windows) this.world.windows.material.opacity = clamp((0.55 - dayK) * 2, 0, 0.9);
    // far
    if (this.bike && p.mode === 'bike' && night) {
      this.headlight.intensity = 60;
      this.headlight.position.set(p.x + Math.sin(p.h) * 0.8, 1.1, p.z + Math.cos(p.h) * 0.8);
      this.headlight.target.position.set(p.x + Math.sin(p.h) * 12, 0, p.z + Math.cos(p.h) * 12);
    } else this.headlight.intensity = 0;
    this.nightK = 1 - dayK;
  }

  clock() { const m = Math.floor(this.dayFrac() * 1440); return { h: Math.floor(m / 60), m: m % 60 }; }
  day() { return Math.floor(this.time / DAY_LEN) + 1; }

  render() { this.renderer.render(this.scene, this.camera); }
}

/* ---------------- Efektler: duman, lastik izi, kıvılcım ---------------- */
class Effects {
  constructor(scene) {
    this.scene = scene;
    // duman parçacıkları (sprite havuzu)
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    this.smokeTex = new THREE.CanvasTexture(cv);
    this.pool = []; this.live = [];
    for (let i = 0; i < 90; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, transparent: true, depthWrite: false, opacity: 0 }));
      s.visible = false; scene.add(s); this.pool.push(s);
    }
    // lastik izleri: halka tampon
    this.maxMarks = 1400; this.markI = 0;
    const geo = new THREE.BufferGeometry();
    this.markPos = new Float32Array(this.maxMarks * 4 * 3);
    const idx = []; for (let i = 0; i < this.maxMarks; i++) { const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    geo.setIndex(idx); geo.setAttribute('position', new THREE.BufferAttribute(this.markPos, 3));
    this.marks = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.marks.frustumCulled = false; scene.add(this.marks);
    this.lastMark = null;
  }
  smoke(x, y, z, color = 0xdddddd, size = 1) {
    const s = this.pool.pop(); if (!s) return;
    s.visible = true; s.position.set(x, y, z); s.material.color.setHex(color); s.material.opacity = 0.55; s.scale.setScalar(size * 0.6);
    s.userData = { life: 1.1 + Math.random() * 0.6, t: 0, vy: 0.6 + Math.random() * 0.5, vx: (Math.random() - 0.5) * 0.8, vz: (Math.random() - 0.5) * 0.8, size };
    this.live.push(s);
  }
  burst(x, y, z, color, n = 8) { for (let i = 0; i < n; i++) this.smoke(x + (Math.random() - 0.5), y, z + (Math.random() - 0.5), color, 1 + Math.random()); }
  skid(x, z, h, color, w = 0.18) {
    const y = 0.025 + (Math.abs(x) % 1) * 0.0001;
    const lm = this.lastMark;
    if (lm && Math.hypot(lm.x - x, lm.z - z) < 0.25) return;
    if (lm && Math.hypot(lm.x - x, lm.z - z) < 1.5) {
      const o = this.markI * 12, px = Math.cos(h) * w, pz = -Math.sin(h) * w;
      const arr = this.markPos;
      arr.set([lm.x - lm.px, y, lm.z - lm.pz, lm.x + lm.px, y, lm.z + lm.pz, x + px, y, z + pz, x - px, y, z - pz], o);
      this.markI = (this.markI + 1) % this.maxMarks;
      this.marks.geometry.attributes.position.needsUpdate = true;
      this.lastMark = { x, z, px, pz, t: performance.now() };
    } else this.lastMark = { x, z, px: Math.cos(h) * w, pz: -Math.sin(h) * w, t: performance.now() };
  }
  update(dt) {
    if (this.lastMark && performance.now() - this.lastMark.t > 150) this.lastMark = null;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const s = this.live[i], u = s.userData; u.t += dt;
      const k = u.t / u.life;
      s.position.x += u.vx * dt; s.position.y += u.vy * dt; s.position.z += u.vz * dt;
      s.scale.setScalar(u.size * (0.6 + k * 2.2)); s.material.opacity = 0.5 * (1 - k);
      if (k >= 1) { s.visible = false; this.live.splice(i, 1); this.pool.push(s); }
    }
  }
}
