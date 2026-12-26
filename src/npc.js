// NPC'ler: trafik, yayalar, çeteler, zabıta/polis, ortam güvercinleri; kavga sistemi.
import * as THREE from 'three';
import { N, B, R, HALF, roadLine, blockCenter, GANGS, SPECIAL } from './world.js';
import { Human, makeCar, makePigeon } from './models.js';
import { clamp, angDiff } from './game.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const SHIRTS = [0xc0392b, 0x2980b9, 0x27ae60, 0x8e44ad, 0xf39c12, 0x16a085, 0x7f8c8d, 0xd35400, 0xecf0f1, 0x34495e];
const PANTS = [0x2c3e50, 0x1f2a36, 0x4e342e, 0x37474f, 0x263238, 0x5d6d7e];
const LANE = 3.4;

export class NPCs {
  constructor(game) {
    this.g = game; this.scene = game.scene; this.world = game.world;
    this.cars = []; this.peds = []; this.gang = []; this.cops = []; this.pigeons = []; this.copCar = null;
    this.wanted = 0; this.unseen = 0;
    this.rep = { karga: 0, takla: 0 }; // -100..100
    const q = game.opts.quality;
    this.spawnCars(q === 'low' ? 7 : 11);
    this.spawnPeds(q === 'low' ? 12 : 20);
    this.spawnGangs();
    this.spawnPigeons();
  }

  /* ---------- Trafik ---------- */
  spawnCars(n) {
    for (let k = 0; k < n; k++) {
      const kind = k === 0 || k === 5 ? 'taxi' : k % 4 === 3 ? 'van' : 'sedan';
      const m = makeCar(kind); this.scene.add(m);
      const axis = Math.random() < 0.5 ? 'x' : 'z', line = 1 + ((Math.random() * (N - 1)) | 0), dir = Math.random() < 0.5 ? 1 : -1;
      const c = { m, axis, line, dir, s: rnd(-HALF + 20, HALF - 20), v: 0, vmax: rnd(7, 10), turnCD: 0, honk: 0, kind, hx: 0, hz: 0, h: 0 };
      this.carPos(c); c.rx = c.x; c.rz = c.z; c.rh = c.h;
      this.cars.push(c);
    }
  }
  carPos(c) {
    const off = c.dir * -LANE; // sağdan gidiş
    if (c.axis === 'z') { c.x = roadLine(c.line) + (c.dir > 0 ? -LANE : LANE); c.z = c.s; c.h = c.dir > 0 ? 0 : Math.PI; }
    else { c.z = roadLine(c.line) + (c.dir > 0 ? LANE : -LANE); c.x = c.s; c.h = c.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
  }
  updateCars(dt) {
    const p = this.g.p;
    for (const c of this.cars) {
      // önünde engel var mı (oyuncu, yaya, araba)
      const fx = Math.sin(c.h), fz = Math.cos(c.h);
      let block = false;
      const ahead = (x, z, r) => { const dx = x - c.x, dz = z - c.z; const f = dx * fx + dz * fz, l = Math.abs(dx * fz - dz * fx); return f > 0 && f < 7.5 && l < r; };
      if (ahead(p.x, p.z, 1.6)) block = true;
      for (const o of this.cars) if (o !== c && ahead(o.x, o.z, 1.4)) { block = true; break; }
      if (!block) for (const pd of this.peds) if (ahead(pd.x, pd.z, 1.2)) { block = true; break; }
      const target = block ? 0 : c.vmax;
      c.v += clamp(target - c.v, -14 * dt, 4 * dt);
      if (block && c.v < 0.5 && ahead(p.x, p.z, 1.6) && (c.honk -= dt) <= 0) { c.honk = 3; this.g.emit('honk', c); }
      // kavşak kontrolü
      const prev = c.s; c.s += c.dir * c.v * dt;
      for (let k = 0; k <= N; k++) {
        const L = roadLine(k);
        if ((prev - L) * (c.s - L) <= 0 && prev !== L) {
          const edge = (k === 0 && c.dir < 0) || (k === N && c.dir > 0);
          const r = Math.random();
          const canStraight = !edge;
          if (!canStraight || r < 0.38) {
            // dön
            const newAxis = c.axis === 'z' ? 'x' : 'z';
            const oldLine = c.line;
            let nd = Math.random() < 0.5 ? 1 : -1;
            if (oldLine === 0) nd = 1; if (oldLine === N) nd = -1;
            c.axis = newAxis; c.line = k; c.dir = nd; c.s = roadLine(oldLine);
          }
          break;
        }
      }
      this.carPos(c);
      // görsel yumuşatma
      c.rx += (c.x - c.rx) * Math.min(1, dt * 4); c.rz += (c.z - c.rz) * Math.min(1, dt * 4);
      c.rh += angDiff(c.h, c.rh) * Math.min(1, dt * 4);
      c.m.position.set(c.rx, 0, c.rz); c.m.rotation.y = c.rh;
      // oyuncu ile çarpışma
      this.carHitPlayer(c);
    }
  }
  carHitPlayer(c) {
    const g = this.g, p = g.p;
    // araba kutusunu yerel uzaya çevir
    const dx = p.x - c.rx, dz = p.z - c.rz, ch = Math.cos(c.rh), sh = Math.sin(c.rh);
    const lx = dx * ch - dz * sh, lz = dx * sh + dz * ch;
    const hw = 1.05 + (p.mode === 'bike' ? 0.5 : 0.3), hl = c.m.userData.L / 2 + (p.mode === 'bike' ? 0.6 : 0.3);
    if (Math.abs(lx) < hw && Math.abs(lz) < hl) {
      // dışarı it
      const ox = hw - Math.abs(lx), oz = hl - Math.abs(lz);
      let nlx = lx, nlz = lz;
      if (ox < oz) nlx = Math.sign(lx) * hw; else nlz = Math.sign(lz) * hl;
      const wx = nlx * ch + nlz * sh, wz = -nlx * sh + nlz * ch;
      p.x = c.rx + wx; p.z = c.rz + wz;
      if (p.mode === 'bike') {
        const rel = Math.abs(p.v) + c.v * 0.5;
        if (rel > 9) g.crash('car'); else { p.v *= 0.4; g.emit('bump', rel); }
        if (rel > 6) this.addWanted(0.34, 'kaza');
      } else if (p.mode === 'foot' && c.v > 5) { p.stun = 1.2; g.human.play('hit', 0.5); p.hp = Math.max(5, p.hp - 8); g.emit('hurt'); }
    }
  }

  /* ---------- Yayalar ---------- */
  pedLook() {
    const female = Math.random() < 0.4;
    return { shirt: pick(SHIRTS), pants: female ? pick([0x6a1b9a, 0x1565c0, 0x4e342e, 0x263238]) : pick(PANTS), mustache: !female && Math.random() < 0.5, cap: Math.random() < 0.15 ? pick(SHIRTS) : null, belly: !female && Math.random() < 0.25, scale: female ? 0.94 : rnd(0.97, 1.05), jacket: Math.random() < 0.3 ? pick([0x3e2723, 0x212121, 0x37474f]) : null };
  }
  spawnPeds(n) {
    const blocks = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) blocks.push([i, j]);
    for (let k = 0; k < n; k++) {
      const [bi, bj] = pick(blocks);
      const h = new Human(this.pedLook()); this.scene.add(h.root);
      const pd = { h, bi, bj, s: Math.random() * 4, dir: Math.random() < 0.5 ? 1 : -1, sp: rnd(1.1, 1.6), pause: 0, state: 'walk', hp: 30, down: 0, asked: 0, flee: 0, x: 0, z: 0, ang: 0 };
      this.pedPos(pd); this.peds.push(pd);
    }
  }
  // blok çevresinde dikdörtgen yol: s ∈ [0,4)
  pedPos(pd) {
    const o = B / 2 - 2.0, cx = blockCenter(pd.bi), cz = blockCenter(pd.bj);
    const s = ((pd.s % 4) + 4) % 4, side = Math.floor(s), t = s - side;
    let x, z, ang;
    if (side === 0) { x = cx - o + t * 2 * o; z = cz - o; ang = Math.PI / 2; }
    else if (side === 1) { x = cx + o; z = cz - o + t * 2 * o; ang = 0; }
    else if (side === 2) { x = cx + o - t * 2 * o; z = cz + o; ang = -Math.PI / 2; }
    else { x = cx - o; z = cz + o - t * 2 * o; ang = Math.PI; }
    if (pd.dir < 0) ang += Math.PI;
    pd.tx = x; pd.tz = z; pd.tang = ang;
  }
  updatePeds(dt) {
    const g = this.g, p = g.p;
    for (const pd of this.peds) {
      const h = pd.h;
      if (pd.down > 0) {
        pd.down -= dt; h.pose = 'down';
        if (pd.down <= 0) { pd.state = 'flee'; pd.flee = 5; h.pose = 'walk'; }
        h.root.position.set(pd.x, 0.18, pd.z); h.update(dt, 0); continue;
      }
      let speed = 0;
      if (pd.state === 'fight') {
        // oyuncuya saldır
        const dx = p.x - pd.x, dz = p.z - pd.z, d = Math.hypot(dx, dz);
        pd.ang = Math.atan2(dx, dz);
        if (d > 1.2 && p.mode === 'foot') { pd.x += dx / d * 3.2 * dt; pd.z += dz / d * 3.2 * dt; speed = 3.2; }
        else if (p.mode === 'foot') { if ((pd.atk = (pd.atk || 0.6) - dt) <= 0) { pd.atk = rnd(1, 1.6); h.play('punch', 0.35); this.hitPlayer(rnd(4, 7)); } }
        if (d > 25 || p.mode !== 'foot') { pd.state = 'walk'; }
        const c = this.world.collide(pd.x, pd.z, 0.35); pd.x += c.px; pd.z += c.pz;
      } else if (pd.state === 'flee') {
        pd.flee -= dt;
        const dx = pd.x - p.x, dz = pd.z - p.z, d = Math.hypot(dx, dz) || 1;
        pd.x += dx / d * 4.2 * dt; pd.z += dz / d * 4.2 * dt; pd.ang = Math.atan2(dx, dz); speed = 4.2;
        const c = this.world.collide(pd.x, pd.z, 0.35); pd.x += c.px; pd.z += c.pz;
        if (pd.flee <= 0) { pd.state = 'return'; }
      } else if (pd.state === 'return') {
        const dx = pd.tx - pd.x, dz = pd.tz - pd.z, d = Math.hypot(dx, dz);
        if (d < 0.5) pd.state = 'walk'; else { pd.x += dx / d * 1.6 * dt; pd.z += dz / d * 1.6 * dt; pd.ang = Math.atan2(dx, dz); speed = 1.6; }
        const c = this.world.collide(pd.x, pd.z, 0.35); pd.x += c.px; pd.z += c.pz;
      } else {
        if (pd.pause > 0) { pd.pause -= dt; }
        else {
          pd.s += pd.dir * pd.sp * dt / (B - 4);
          if (Math.random() < 0.002) pd.pause = rnd(2, 5);
          if (Math.random() < 0.0008) pd.dir *= -1;
          speed = pd.sp;
        }
        this.pedPos(pd);
        // ilk kez: konuma ışınla
        if (pd.x === 0 && pd.z === 0) { pd.x = pd.tx; pd.z = pd.tz; }
        pd.x += (pd.tx - pd.x) * Math.min(1, dt * 6); pd.z += (pd.tz - pd.z) * Math.min(1, dt * 6);
        pd.ang += angDiff(pd.tang, pd.ang) * Math.min(1, dt * 8);
        // oyuncuya bak
        const dpx = p.x - pd.x, dpz = p.z - pd.z;
        if (p.mode === 'foot' && dpx * dpx + dpz * dpz < 4 && pd.pause <= 0 && Math.random() < 0.01) pd.pause = 2;
        if (pd.pause > 0 && dpx * dpx + dpz * dpz < 6) pd.ang += angDiff(Math.atan2(dpx, dpz), pd.ang) * Math.min(1, dt * 5);
      }
      // motorla çarpma
      if (p.mode === 'bike') {
        const dx = p.x - pd.x, dz = p.z - pd.z;
        if (dx * dx + dz * dz < 1.1 && Math.abs(p.v) > 2.5) {
          pd.down = 4; pd.hp -= 10; h.play('hit', 0.3);
          p.v *= 0.5; g.emit('pedHit', pd); this.addWanted(0.5, 'yaya');
          if (Math.abs(p.v) > 14) g.crash('ped');
        }
      }
      h.root.position.set(pd.x, 0.18 * (this.world.isRoad(pd.x, pd.z) ? 0 : 1), pd.z); h.root.rotation.y = pd.ang;
      h.pose = pd.pause > 0 && pd.state === 'walk' ? 'idle' : 'walk';
      h.update(dt, speed);
    }
  }
  nearestPed(r = 2.2) {
    const p = this.g.p; let best = null, bd = r * r;
    for (const pd of this.peds) { if (pd.down > 0 || pd.state !== 'walk') continue; const d = (pd.x - p.x) ** 2 + (pd.z - p.z) ** 2; if (d < bd) { bd = d; best = pd; } }
    return best;
  }
  // Yol parası iste: sonuç döndürür
  askMoney(pd) {
    const g = this.g; pd.pause = 3; pd.ang = Math.atan2(g.p.x - pd.x, g.p.z - pd.z);
    g.human.play('ask', 0.8);
    if (pd.asked > performance.now()) return { kind: 'already' };
    pd.asked = performance.now() + 90000;
    const r = Math.random(), night = g.isNight();
    if (r < 0.42) { const amt = Math.round(rnd(5, night ? 25 : 40)); pd.h.play('ask', 0.6); return { kind: 'give', amt }; }
    if (r < 0.75) return { kind: 'refuse' };
    if (r < 0.88) { pd.state = 'fight'; pd.atk = 0.8; return { kind: 'angry' }; }
    this.addWanted(1, 'şikâyet'); pd.state = 'flee'; pd.flee = 4; return { kind: 'police' };
  }

  /* ---------- Kavga ---------- */
  hitPlayer(dmg) {
    const g = this.g, p = g.p; if (p.mode !== 'foot') return;
    p.hp = Math.max(0, p.hp - dmg); g.human.play('hit', 0.3); g.shake = 0.15; g.emit('hurt');
    if (p.hp <= 0) g.emit('knockout');
  }
  // oyuncu vuruşu: yakındaki hedefleri bulur
  playerAttack(kind) {
    const g = this.g, p = g.p;
    const range = kind === 'kick' ? 1.7 : 1.4, dmg = kind === 'kick' ? 16 : 10;
    g.human.play(kind, kind === 'kick' ? 0.5 : 0.32);
    const fx = Math.sin(p.h), fz = Math.cos(p.h);
    const all = [...this.peds.map(x => ({ o: x, t: 'ped' })), ...this.gang.map(x => ({ o: x, t: 'gang' })), ...this.cops.map(x => ({ o: x, t: 'cop' }))];
    let hit = null;
    setTimeout(() => {
      for (const { o, t } of all) {
        if (o.down > 0 || o.gone) continue;
        const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz);
        if (d < range && (dx * fx + dz * fz) / (d || 1) > 0.4) {
          o.hp -= dmg; o.h.play('hit', 0.3); o.x += fx * 0.6; o.z += fz * 0.6; hit = o;
          g.emit('hitNpc', { o, t, kind });
          if (t === 'ped') { this.addWanted(0.5, 'kavga'); if (o.hp <= 0) { o.down = 6; o.hp = 30; } else if (o.state === 'walk') { o.state = Math.random() < 0.5 ? 'fight' : 'flee'; o.flee = 5; } }
          if (t === 'gang') { o.state = 'fight'; if (o.hp <= 0) { o.down = 8; g.emit('gangKO', o); } }
          if (t === 'cop') { this.addWanted(1, 'memur'); if (o.hp <= 0) o.down = 5; }
          break;
        }
      }
      if (!hit) g.emit('whiff');
    }, kind === 'kick' ? 220 : 140);
  }

  /* ---------- Çeteler ---------- */
  spawnGangs() {
    for (const gg of GANGS) {
      const z = gg.zone;
      // buluşma noktası: bölgedeki bloğun kavşağa bakan kaldırım köşesi
      const hx = blockCenter(z.x1) - B / 2 + 2.2, hz = blockCenter(z.z1) - B / 2 + 2.2;
      for (let k = 0; k < 3; k++) {
        const look = gg.id === 'karga' ? { shirt: 0x111111, jacket: 0x1a1a1a, pants: 0x222222, cap: k === 0 ? 0x111111 : null, chain: true } : { shirt: 0xf5f5f5, jacket: k === 0 ? 0x8d6e63 : null, pants: 0x5d4037, cap: 0x795548, mustache: true };
        const h = new Human(look); this.scene.add(h.root);
        const m = { h, gang: gg.id, home: { x: hx + [0, 2.2, 0.4][k], z: hz + [0, 0.5, 2.2][k] }, x: 0, z: 0, ang: 0, hp: 45, state: 'idle', down: 0, atk: 1, boss: k === 0 };
        m.x = m.home.x; m.z = m.home.z;
        this.gang.push(m);
      }
    }
  }
  hostile(gid) { return this.rep[gid] < -20; }
  updateGang(dt) {
    const g = this.g, p = g.p;
    for (const m of this.gang) {
      const h = m.h; let speed = 0;
      if (m.down > 0) {
        m.down -= dt; h.pose = 'down';
        if (m.down <= 0) { m.hp = 45; m.state = 'return'; }
        h.root.position.set(m.x, 0, m.z); h.update(dt, 0); continue;
      }
      const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz);
      if (m.state !== 'fight' && this.hostile(m.gang) && d < 14 && p.mode === 'foot') { m.state = 'fight'; g.emit('gangAggro', m); }
      if (m.state === 'fight') {
        m.ang = Math.atan2(dx, dz);
        if (d > 1.15 && p.mode === 'foot') { const s = 3.6; m.x += dx / d * s * dt; m.z += dz / d * s * dt; speed = s; }
        else if (p.mode === 'foot') { if ((m.atk -= dt) <= 0) { m.atk = rnd(0.9, 1.4); h.play(Math.random() < 0.3 ? 'kick' : 'punch', 0.38); this.hitPlayer(rnd(6, 10)); } }
        if (d > 30 || p.mode !== 'foot' || p.hp <= 0) m.state = 'return';
      } else if (m.state === 'return') {
        const ex = m.home.x - m.x, ez = m.home.z - m.z, e = Math.hypot(ex, ez);
        if (e < 0.5) m.state = 'idle'; else { m.x += ex / e * 1.8 * dt; m.z += ez / e * 1.8 * dt; m.ang = Math.atan2(ex, ez); speed = 1.8; }
      } else {
        if (d < 8) m.ang += angDiff(Math.atan2(dx, dz), m.ang) * Math.min(1, dt * 3);
      }
      const c = this.world.collide(m.x, m.z, 0.35); m.x += c.px; m.z += c.pz;
      h.root.position.set(m.x, this.world.isRoad(m.x, m.z) ? 0 : 0.18, m.z); h.root.rotation.y = m.ang;
      h.pose = 'walk'; h.update(dt, speed);
    }
  }

  /* ---------- Aranma / zabıta / polis ---------- */
  addWanted(v, why) {
    const before = Math.floor(this.wanted);
    this.wanted = clamp(this.wanted + v, 0, 5); this.unseen = 0;
    if (Math.floor(this.wanted) > before) this.g.emit('wanted', { stars: Math.floor(this.wanted), why });
  }
  clearWanted() { this.wanted = 0; this.cops.forEach(c => { this.scene.remove(c.h.root); }); this.cops = []; if (this.copCar) { this.scene.remove(this.copCar.m); this.copCar = null; } }
  spawnCop() {
    const p = this.g.p, a = Math.random() * Math.PI * 2;
    const h = new Human({ shirt: 0x1a237e, pants: 0x1a237e, jacket: 0x283593, cap: 0x0d1442, mustache: Math.random() < 0.5 });
    const c = { h, x: p.x + Math.cos(a) * 28, z: p.z + Math.sin(a) * 28, ang: 0, hp: 40, down: 0 };
    const col = this.world.collide(c.x, c.z, 0.5); c.x += col.px; c.z += col.pz;
    this.scene.add(h.root); this.cops.push(c);
  }
  updateCops(dt) {
    const g = this.g, p = g.p, stars = Math.floor(this.wanted);
    // görülmüyorsa yıldız azalır
    let seen = false;
    for (const c of this.cops) if (c.down <= 0 && Math.hypot(c.x - p.x, c.z - p.z) < 30 && this.world.lineClear(c.x, c.z, p.x, p.z)) seen = true;
    if (this.copCar && Math.hypot(this.copCar.x - p.x, this.copCar.z - p.z) < 45) seen = true;
    if (this.wanted > 0) {
      this.unseen = seen ? 0 : this.unseen + dt;
      if (this.unseen > 12) { this.wanted = Math.max(0, this.wanted - dt / 10); if (this.wanted === 0) { g.emit('lostCops'); this.clearWanted(); } }
    }
    const want = stars === 0 ? 0 : stars === 1 ? 1 : stars === 2 ? 2 : 3;
    while (this.cops.length < want) this.spawnCop();
    if (stars >= 3 && !this.copCar) {
      const m = makeCar('police'); this.scene.add(m);
      const a = Math.random() * Math.PI * 2; this.copCar = { m, x: p.x + Math.cos(a) * 50, z: p.z + Math.sin(a) * 50, h: 0, v: 0 };
    }
    for (const c of this.cops) {
      const h = c.h; let sp = 0;
      if (c.down > 0) { c.down -= dt; h.pose = 'down'; h.root.position.set(c.x, 0, c.z); h.update(dt, 0); continue; }
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
      c.ang = Math.atan2(dx, dz);
      const s = p.mode === 'bike' ? 5.2 : 4.4;
      if (d > 1.1) { c.x += dx / d * s * dt; c.z += dz / d * s * dt; sp = s; }
      const col = this.world.collide(c.x, c.z, 0.35); c.x += col.px; c.z += col.pz;
      if (d < 1.4 && (p.mode === 'foot' || (p.mode === 'bike' && Math.abs(p.v) < 3))) { g.emit('busted', { stars }); this.clearWanted(); return; }
      if (d > 90) { c.x = p.x - Math.sin(p.h) * 30; c.z = p.z - Math.cos(p.h) * 30; }
      h.root.position.set(c.x, this.world.isRoad(c.x, c.z) ? 0 : 0.18, c.z); h.root.rotation.y = c.ang; h.pose = 'walk'; h.update(dt, sp);
    }
    if (this.copCar) {
      const cc = this.copCar, dx = p.x - cc.x, dz = p.z - cc.z, d = Math.hypot(dx, dz);
      const th = Math.atan2(dx, dz); cc.h += angDiff(th, cc.h) * Math.min(1, dt * 2.5);
      const tv = d > 6 ? 17 : 4; cc.v += clamp(tv - cc.v, -20 * dt, 8 * dt);
      cc.x += Math.sin(cc.h) * cc.v * dt; cc.z += Math.cos(cc.h) * cc.v * dt;
      const col = this.world.collide(cc.x, cc.z, 1.4); if (col.hit) { cc.x += col.px; cc.z += col.pz; cc.v *= 0.5; cc.h += 0.6 * Math.sign(Math.sin(performance.now())); }
      cc.m.position.set(cc.x, 0, cc.z); cc.m.rotation.y = cc.h;
      const sir = cc.m.userData.siren; if (sir) sir.material.color.setHex(Math.floor(performance.now() / 200) % 2 ? 0xe53935 : 0x1e88e5);
      if (d < 3 && Math.abs(p.v) < 4) { g.emit('busted', { stars }); this.clearWanted(); }
    }
  }

  /* ---------- Güvercinler ---------- */
  spawnPigeons() {
    const spots = [{ x: blockCenter(SPECIAL.square.bx), z: blockCenter(SPECIAL.square.bz) + 6 }, { x: blockCenter(SPECIAL.park.bx) + 4, z: blockCenter(SPECIAL.park.bz) - 6 }];
    for (const sp of spots) for (let k = 0; k < 7; k++) {
      const m = makePigeon(pick([0x9aa0a8, 0x8a8f96, 0xb0b5bb, 0x6d6f73, 0xe8e8e8])); this.scene.add(m);
      const pg = { m, hx: sp.x + rnd(-3, 3), hz: sp.z + rnd(-3, 3), y: 0.3, fly: 0, ang: Math.random() * 6, t: Math.random() * 5 };
      pg.x = pg.hx; pg.z = pg.hz; this.pigeons.push(pg);
    }
  }
  updatePigeons(dt) {
    const p = this.g.p;
    for (const pg of this.pigeons) {
      pg.t += dt;
      const d = Math.hypot(p.x - pg.x, p.z - pg.z);
      if (pg.fly <= 0 && d < (p.mode === 'bike' ? 6 : 2.5) && (Math.abs(p.v) > 1)) { pg.fly = rnd(4, 7); pg.ang = Math.atan2(pg.x - p.x, pg.z - p.z) + rnd(-0.5, 0.5); this.g.emit('pigeons'); }
      if (pg.fly > 0) {
        pg.fly -= dt; pg.y = Math.min(12, pg.y + dt * 4);
        pg.x += Math.sin(pg.ang) * 6 * dt; pg.z += Math.cos(pg.ang) * 6 * dt; pg.ang += dt * 0.8;
        pg.m.userData.wings.forEach((w, i) => { w.rotation.z = Math.sin(pg.t * 30) * 0.9 * (i ? 1 : -1); });
        if (pg.fly <= 0) pg.back = true;
      } else if (pg.back) {
        const dx = pg.hx - pg.x, dz = pg.hz - pg.z, e = Math.hypot(dx, dz);
        pg.ang = Math.atan2(dx, dz); pg.x += dx / (e || 1) * Math.min(e, 6 * dt); pg.z += dz / (e || 1) * Math.min(e, 6 * dt);
        pg.y = Math.max(0.3, Math.min(pg.y, 0.3 + e * 0.6) - dt * 2);
        pg.m.userData.wings.forEach((w, i) => { w.rotation.z = Math.sin(pg.t * 30) * 0.9 * (i ? 1 : -1); });
        if (e < 0.2 && pg.y <= 0.31) pg.back = false;
      } else {
        // yere gaga vurma
        pg.m.userData.wings.forEach(w => { w.rotation.z = 0; });
        if (Math.random() < 0.01) pg.ang += rnd(-1, 1);
        if (Math.random() < 0.006) { pg.x += Math.sin(pg.ang) * 0.3; pg.z += Math.cos(pg.ang) * 0.3; }
      }
      pg.m.position.set(pg.x, pg.y + (pg.fly > 0 ? 0 : Math.max(0, Math.sin(pg.t * 6)) * 0.02), pg.z); pg.m.rotation.y = pg.ang;
      pg.m.rotation.x = pg.fly <= 0 && !pg.back ? Math.max(0, Math.sin(pg.t * 3)) * 0.4 : 0;
    }
  }

  update(dt) {
    this.updateCars(dt); this.updatePeds(dt); this.updateGang(dt); this.updateCops(dt); this.updatePigeons(dt);
  }
}
