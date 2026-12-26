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
