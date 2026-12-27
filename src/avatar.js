// Gerçekçi insanlar: Microsoft Rocketbox avatarları (MIT) + Rocketbox animasyonları.
// Eski kapsül Human sınıfıyla aynı arayüz: root, head, torso, pose, play(), update(dt, speed).
import * as THREE from 'three';
import { loadAvatar, loadClipSet, clipSetUrl, clipSkeletonFor, AvatarAnimator } from 'rocketbox-threejs';

// Rol → avatar listesi (hepsi düşük ayrıntı, oyuncu orta ayrıntı)
export const CAST = {
  player: ['Male_Adult_07'],
  pedM: ['Male_Adult_01', 'Male_Adult_02', 'Male_Adult_03', 'Male_Adult_05', 'Male_Adult_08', 'Male_Adult_13', 'Male_Adult_14', 'Business_Male_02', 'Delivery_Male_01'],
  pedF: ['Female_Adult_01', 'Female_Adult_02', 'Female_Adult_04', 'Female_Adult_05', 'Female_Adult_09', 'Female_Adult_12', 'Female_Adult_14', 'Business_Female_02'],
  karga: ['Male_Adult_04', 'Male_Adult_09', 'Male_Adult_12'],
  takla: ['Male_Adult_06', 'Male_Adult_16', 'Male_Adult_17'],
  police: ['Police_Male_01', 'Security_Male_01'],
  passenger: ['Female_Adult_05', 'Male_Adult_08', 'Business_Female_02', 'Male_Adult_02']
};
const LOD = id => (id === CAST.player[0] ? 'mid' : 'low');

const templates = new Map();   // id -> Avatar (şablon, sahnede değil)
const clipSets = {};           // 'male' | 'female' -> ClipSet
let ready = false;

export async function preloadPeople(onProgress) {
  const ids = [...new Set(Object.values(CAST).flat())];
  let done = 0; const total = ids.length + 2;
  const tick = () => onProgress && onProgress(++done / total);
  const [male, female] = await Promise.all([
    loadClipSet(clipSetUrl('male', 'anims/')).then(c => (tick(), c)),
    loadClipSet(clipSetUrl('female', 'anims/')).then(c => (tick(), c))
  ]);
  clipSets.male = male; clipSets.female = female;
  // aynı anda en fazla 4 indirme
  let k = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (k < ids.length) {
      const id = ids[k++];
      try { templates.set(id, await loadAvatar({ id, lod: LOD(id), baseUrl: 'avatars' }, { castShadow: true, receiveShadow: false })); }
      catch (e) { console.warn('avatar yüklenemedi', id, e); }
      tick();
    }
  }));
  ready = true;
}
export const peopleReady = () => ready;

const pick = a => a[(Math.random() * a.length) | 0];
export const RIDE = { spine: 0.42, up: -1.15, upZ: 0.32, fore: 0.45 };
if (typeof window !== 'undefined') window.__RIDE = RIDE;
const tmpQ = new THREE.Quaternion(), tmpQ2 = new THREE.Quaternion(), tmpV = new THREE.Vector3();
const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

// Rol adı ya da avatar kimliği ile kişi
export class Person {
  constructor(spec = 'pedM') {
    const id = CAST[spec] ? pick(CAST[spec]) : spec;
    this.id = id;
    this.root = new THREE.Group();
    this.torso = new THREE.Group(); this.torso.position.y = 0.85; this.root.add(this.torso); // taşınan kutu bağlantısı
    this.pose = 'idle'; this.action = null; this.actionT = 0; this.actionDur = 0.4;
    this.t = Math.random() * 10; this.lean = 0; this.speed = 0; this.seatDrop = 0.55; this.seatBack = -0.05;
    this.idleClip = pick(['idle', 'idle', 'look', 'wait']);
    const tpl = templates.get(id) || templates.values().next().value;
    if (!tpl) { this.head = new THREE.Object3D(); this.root.add(this.head); return; }
    this.avatar = tpl.clone();
    this.root.add(this.avatar.scene);
    this.avatar.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = true; } });
    this.skel = clipSkeletonFor(this.avatar) || 'male';
    this.clips = clipSets[this.skel] || clipSets.male;
    this.anim = new AvatarAnimator(this.avatar, { inPlace: true, fade: 0.25, warnUnmatched: false });
    const B = n => this.avatar.getBone(n);
    this.b = {
      pelvis: B('Bip01 Pelvis'), spine: B('Bip01 Spine'), spine1: B('Bip01 Spine1'), spine2: B('Bip01 Spine2'), neck: B('Bip01 Neck'), head: B('Bip01 Head'),
      lUp: B('Bip01 L UpperArm'), lFore: B('Bip01 L Forearm'), rUp: B('Bip01 R UpperArm'), rFore: B('Bip01 R Forearm'),
      lTh: B('Bip01 L Thigh'), lCalf: B('Bip01 L Calf'), rTh: B('Bip01 R Thigh'), rCalf: B('Bip01 R Calf')
    };
    this.head = this.b.head || this.root;
    this.cur = null; this.setBase(this.idleClip, 1);
  }

  clip(name) { return this.clips && this.clips.get(name) ? this.clips.clipFor ? this.clips.clipFor(name, this.avatar) : this.clips.get(name) : null; }
  setBase(name, timeScale = 1, fade) {
    if (!this.anim) return;
    const c = this.clip(name); if (!c) return;
    if (this.cur === name) { const a = this.anim.current; if (a) a.timeScale = timeScale; return; }
    this.cur = name;
    this.anim.play(c, { timeScale, loop: true, fade: fade ?? 0.25 });
  }
  // Aksiyon: 'punch' | 'kick' | 'hit' | 'ask' | 'drink' | 'cheer'
  play(a, dur = 0.4) { this.action = a; this.actionT = 0; this.actionDur = dur; }

  // Kemiği karakter uzayındaki bir eksen etrafında döndür (animasyonun üstüne)
  turn(bone, axis, ang) {
    if (!bone || !ang) return;
    const parent = bone.parent; parent.updateWorldMatrix(true, false);
    parent.getWorldQuaternion(tmpQ);
    this.root.getWorldQuaternion(tmpQ2);
    tmpV.copy(axis).applyQuaternion(tmpQ2);                   // karakter ekseni → dünya
    const qw = new THREE.Quaternion().setFromAxisAngle(tmpV, ang);
    const inv = tmpQ.clone().invert();
    bone.quaternion.premultiply(inv.multiply(qw).multiply(tmpQ));
    bone.updateMatrixWorld(true);
  }

  update(dt, speed = 0) {
    this.t += dt; this.speed = speed;
    if (!this.anim) return;
    const P = this.pose;
    // temel animasyon (hıza uygun, ayak kayması olmasın diye zaman ölçeği gerçek hıza bağlı)
    if (P === 'ride' || P === 'sit') this.setBase('sit', 1, 0.2);
    else if (P === 'down' || P === 'sleep') this.setBase('crouch', 1, 0.15);
    else if (this.action === 'drink') this.setBase('drink', 1.2, 0.2);
    else if (this.action === 'cheer') this.setBase('cheer', 1.3, 0.2);
    else if (speed < 0.15) this.setBase(this.angry ? 'angry' : this.idleClip, 1, 0.3);
    else if (speed < 2.0) this.setBase(P === 'carry' || P === 'push' ? 'walk' : 'walk', speed / (this.skel === 'male' ? 1.01 : 1.21), 0.25);
    else if (speed < 4.2) this.setBase('run', speed / 3.1, 0.2);
    else this.setBase('sprint', speed / 5.6, 0.2);
    this.anim.update(dt);

    // ---- animasyon üstü düzeltmeler ----
    const b = this.b;
    // yere düşmüş: sırtüstü yat
    this.avatar.scene.rotation.set(0, 0, 0); this.avatar.scene.position.set(0, 0, 0);
    if (P === 'down' || P === 'sleep') { this.avatar.scene.rotation.x = -Math.PI / 2; this.avatar.scene.position.set(0, 0.18, -0.85); }
    if (P === 'ride') {
      // gidona uzanan kollar, hafif öne eğik gövde
      const R = RIDE;
      this.turn(b.spine, AX.x, R.spine);
      for (const [up, fore, s] of [[b.lUp, b.lFore, 1], [b.rUp, b.rFore, -1]]) {
        this.turn(up, AX.x, R.up); this.turn(up, AX.z, s * R.upZ); this.turn(fore, AX.x, R.fore);
      }
      // dizler motorun yanlarına
      this.turn(b.lTh, AX.z, -0.12); this.turn(b.rTh, AX.z, 0.12);
      this.turn(b.lCalf, AX.x, 0.25); this.turn(b.rCalf, AX.x, 0.25);
    } else if (P === 'carry') {
      for (const [up, fore] of [[b.lUp, b.lFore], [b.rUp, b.rFore]]) { this.turn(up, AX.x, -1.0); this.turn(fore, AX.x, -0.6); }
    } else if (P === 'push') {
      this.turn(b.spine, AX.x, 0.25);
      for (const [up, fore] of [[b.lUp, b.lFore], [b.rUp, b.rFore]]) { this.turn(up, AX.x, -1.1); this.turn(fore, AX.x, -0.2); }
    }
    // aksiyonlar
    if (this.action) {
      this.actionT += dt; const p = Math.min(1, this.actionT / this.actionDur);
      const e = Math.sin(p * Math.PI), snap = p < 0.35 ? p / 0.35 : 1 - (p - 0.35) / 0.65;
      if (this.action === 'punch') {
        // gard + sağ düz yumruk
        this.turn(b.spine1, AX.y, 0.45 * snap);
        this.turn(b.lUp, AX.x, -1.3); this.turn(b.lFore, AX.x, -1.9);
        this.turn(b.rUp, AX.x, -1.2 - 0.45 * snap); this.turn(b.rFore, AX.x, -1.8 * (1 - snap));
      } else if (this.action === 'kick') {
        this.turn(b.spine, AX.x, -0.3 * e);
        this.turn(b.rTh, AX.x, -1.45 * snap); this.turn(b.rCalf, AX.x, 0.9 * (1 - snap));
        this.turn(b.lUp, AX.z, 0.7 * e); this.turn(b.rUp, AX.z, -0.7 * e);
      } else if (this.action === 'hit') {
        this.turn(b.spine1, AX.x, -0.35 * e); this.turn(b.head, AX.x, -0.45 * e); this.turn(b.spine, AX.z, 0.2 * e);
      } else if (this.action === 'ask') {
        this.turn(b.rUp, AX.x, -0.95 * e); this.turn(b.rFore, AX.x, -0.7 * e); this.turn(b.head, AX.x, 0.15 * e);
      }
      if (p >= 1) this.action = null;
    }
  }
  dispose() { if (this.avatar) this.avatar.dispose(); }
}
