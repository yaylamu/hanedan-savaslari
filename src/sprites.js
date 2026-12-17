// Yapay zekâ ile üretilmiş görseller (public/spr ve public/ic). Yüklenemezse çizim koduna düşülür.
import MANIFEST from './sprites.json';

const IMG = {};
const ICON = {};
export const ICON_KEYS = new Set(MANIFEST.icons || []);

function load(src) {
  return new Promise(res => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}

export async function loadSprites() {
  const jobs = [];
  for (const k of Object.keys(MANIFEST.sprites || {})) jobs.push(load(`spr/${k}.webp`).then(im => { if (im) IMG[k] = im; }));
  for (const k of ICON_KEYS) jobs.push(load(`ic/${k}.webp`).then(im => { if (im) ICON[k] = im; }));
  await Promise.all(jobs);
}

export function spr(k) {
  const im = IMG[k];
  if (!im) return null;
  return { im, ...MANIFEST.sprites[k] };
}
export function iconImg(k) { return ICON[k] || null; }
