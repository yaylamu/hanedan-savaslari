// Kodla üretilen ses efektleri ve hafif fon müziği (dosya gerekmez).
let ctx = null, master = null, musicGain = null, musicTimer = null;
export const audio = { sound: true, music: true };

function ac() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      musicGain = ctx.createGain(); musicGain.gain.value = 0.12; musicGain.connect(master);
    } catch (e) { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, dur, type = 'sine', vol = 0.3, when = 0, dest) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + when;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || master);
  o.start(t); o.stop(t + dur + 0.02);
}

export function sfx(name) {
  if (!audio.sound) return;
  switch (name) {
    case 'tap': tone(660, 0.06, 'triangle', 0.15); break;
    case 'open': tone(520, 0.08, 'triangle', 0.15); tone(780, 0.08, 'triangle', 0.12, 0.05); break;
    case 'plant': tone(300, 0.08, 'sine', 0.25); tone(420, 0.1, 'sine', 0.2, 0.05); break;
    case 'harvest': tone(700, 0.07, 'square', 0.1); tone(940, 0.09, 'square', 0.08, 0.05); break;
    case 'coin': tone(988, 0.08, 'square', 0.12); tone(1319, 0.16, 'square', 0.1, 0.07); break;
    case 'build': [220, 260, 330].forEach((f, i) => tone(f, 0.12, 'triangle', 0.25, i * 0.08)); break;
    case 'level': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.22, i * 0.1)); break;
    case 'bad': tone(200, 0.15, 'sawtooth', 0.12); break;
    case 'chop': tone(160, 0.08, 'square', 0.2); tone(120, 0.12, 'square', 0.18, 0.09); break;
  }
}

// Pentatonik, sakin, döngülü bir melodi
const SCALE = [392, 440, 523, 587, 659, 784];
export function setMusic(on) {
  audio.music = on;
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  if (!on) return;
  let step = 0;
  musicTimer = setInterval(() => {
    if (!ctx || document.hidden) return;
    const f = SCALE[(step * 3 + (step >> 2)) % SCALE.length];
    tone(f, 0.5, 'sine', 0.5, 0, musicGain);
    if (step % 4 === 0) tone(f / 2, 0.9, 'triangle', 0.4, 0, musicGain);
    step++;
  }, 520);
}
export function unlockAudio() { ac(); }

/* ---- Motor sesi ---- */
let eng = null;
export function engine(on) {
  const c = ac(); if (!c) return;
  if (on && !eng && audio.sound) {
    const o1 = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 600; g.gain.value = 0.0001;
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(master); o1.start(); o2.start();
    eng = { o1, o2, f, g };
  } else if (!on && eng) {
    const e = eng; eng = null; e.g.gain.setTargetAtTime(0.0001, c.currentTime, 0.08);
    setTimeout(() => { try { e.o1.stop(); e.o2.stop(); } catch (x) { /* */ } }, 400);
  }
}
export function engineSet(rpm, gas, kind = 1) {
  if (!eng || !ctx) return;
  const base = 38 * kind + rpm * 120 * kind;
  const t = ctx.currentTime;
  eng.o1.frequency.setTargetAtTime(base, t, 0.05); eng.o2.frequency.setTargetAtTime(base * 0.5 + 3, t, 0.05);
  eng.f.frequency.setTargetAtTime(400 + gas * 900 + rpm * 700, t, 0.05);
  eng.g.gain.setTargetAtTime(audio.sound ? 0.06 + gas * 0.07 + rpm * 0.04 : 0.0001, t, 0.06);
}
function noise(dur, vol = 0.3, freq = 1200, when = 0) {
  const c = ac(); if (!c || !audio.sound) return;
  const len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master); s.start(c.currentTime + when);
}
export function sfx2(name) {
  if (!audio.sound) return;
  switch (name) {
    case 'horn': tone(420, 0.35, 'square', 0.12); tone(530, 0.35, 'square', 0.1); break;
    case 'punch': noise(0.09, 0.5, 900); tone(120, 0.08, 'sine', 0.3); break;
    case 'whiff': noise(0.12, 0.15, 3000); break;
    case 'crash': noise(0.6, 0.6, 1500); tone(80, 0.4, 'sawtooth', 0.2); break;
    case 'bump': noise(0.15, 0.35, 700); break;
    case 'skid': noise(0.25, 0.12, 4000); break;
    case 'cash': tone(1200, 0.06, 'square', 0.12); tone(1600, 0.12, 'square', 0.1, 0.06); tone(2000, 0.15, 'triangle', 0.08, 0.12); break;
    case 'siren': [0, 0.3, 0.6].forEach(w => { tone(700, 0.28, 'square', 0.07, w); tone(950, 0.28, 'square', 0.07, w + 0.15); }); break;
    case 'pigeon': [0, 0.08, 0.16, 0.24].forEach(w => noise(0.05, 0.12, 2500, w)); break;
    case 'drink': [0, 0.15, 0.3].forEach(w => tone(300, 0.08, 'sine', 0.15, w)); break;
    case 'land': noise(0.12, 0.4, 500); break;
  }
}
