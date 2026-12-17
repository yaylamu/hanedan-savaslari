// Hanedan Savaşları — oyun verileri (tamamen özgün içerik)

export const RES = ['food', 'wood', 'stone', 'gold'];
export const RES_ICON = { food: 'food', wood: 'wood', stone: 'stone', gold: 'gold' };

// Binalar. lv: kale seviyesi şartı. prod: saatlik üretim. kind: davranış
export const BUILDINGS = {
  kale:        { tr: 'Kale', en: 'Castle', max: 25, unlock: 1, base: { food: 0, wood: 120, stone: 60, gold: 0 }, time: 20, kind: 'hall' },
  ciftlik:     { tr: 'Çiftlik', en: 'Farm', max: 25, unlock: 1, base: { food: 0, wood: 60, stone: 0, gold: 0 }, time: 8, kind: 'prod', res: 'food', rate: 220 },
  kereste:     { tr: 'Kereste Atölyesi', en: 'Lumber Mill', max: 25, unlock: 1, base: { food: 60, wood: 0, stone: 0, gold: 0 }, time: 8, kind: 'prod', res: 'wood', rate: 200 },
  kisla:       { tr: 'Kışla', en: 'Barracks', max: 25, unlock: 1, base: { food: 80, wood: 90, stone: 0, gold: 0 }, time: 12, kind: 'train', troop: 'piyade' },
  depo:        { tr: 'Ambar', en: 'Storehouse', max: 25, unlock: 1, base: { food: 50, wood: 80, stone: 0, gold: 0 }, time: 10, kind: 'store' },
  tasocagi:    { tr: 'Taş Ocağı', en: 'Quarry', max: 25, unlock: 2, base: { food: 80, wood: 80, stone: 0, gold: 0 }, time: 12, kind: 'prod', res: 'stone', rate: 150 },
  okcu:        { tr: 'Okçu Talimgâhı', en: 'Archery Range', max: 25, unlock: 2, base: { food: 90, wood: 110, stone: 0, gold: 0 }, time: 14, kind: 'train', troop: 'okcu' },
  sifahane:    { tr: 'Şifahane', en: 'Infirmary', max: 25, unlock: 2, base: { food: 100, wood: 120, stone: 0, gold: 0 }, time: 14, kind: 'heal' },
  akademi:     { tr: 'Akademi', en: 'Academy', max: 25, unlock: 3, base: { food: 150, wood: 180, stone: 60, gold: 0 }, time: 20, kind: 'research' },
  ahir:        { tr: 'Süvari Ahırı', en: 'Stable', max: 25, unlock: 3, base: { food: 120, wood: 150, stone: 40, gold: 0 }, time: 18, kind: 'train', troop: 'suvari' },
  altinmadeni: { tr: 'Altın Madeni', en: 'Gold Mine', max: 25, unlock: 4, base: { food: 160, wood: 160, stone: 120, gold: 0 }, time: 20, kind: 'prod', res: 'gold', rate: 90 },
  kule:        { tr: 'Gözcü Kulesi', en: 'Watchtower', max: 25, unlock: 4, base: { food: 120, wood: 160, stone: 140, gold: 0 }, time: 20, kind: 'tower' },
  atolye:      { tr: 'Kuşatma Atölyesi', en: 'Siege Workshop', max: 25, unlock: 5, base: { food: 200, wood: 260, stone: 160, gold: 20 }, time: 24, kind: 'train', troop: 'kusatma' },
  han:         { tr: 'Han', en: 'Tavern', max: 25, unlock: 5, base: { food: 160, wood: 200, stone: 100, gold: 40 }, time: 22, kind: 'tavern' },
  sur:         { tr: 'Sur', en: 'City Wall', max: 25, unlock: 2, base: { food: 0, wood: 140, stone: 160, gold: 0 }, time: 18, kind: 'wall' }
};
export const BUILD_ORDER = ['kale', 'ciftlik', 'kereste', 'kisla', 'depo', 'sur', 'tasocagi', 'okcu', 'sifahane', 'akademi', 'ahir', 'altinmadeni', 'kule', 'atolye', 'han'];

// Şehir yerleşimi (izometrik ızgara koordinatları, boyut 2x2)
export const PLOTS = {
  kale: [8, 8], ciftlik: [4, 13], kereste: [13, 4], kisla: [11, 11], depo: [5, 9],
  sur: [8, 15], tasocagi: [15, 8], okcu: [13, 13], sifahane: [8, 4], akademi: [4, 5],
  ahir: [15, 12], altinmadeni: [11, 1], kule: [1, 8], atolye: [12, 16], han: [1, 12]
};
export const CITY_W = 19, CITY_H = 19;

export function levelCost(key, lv) {
  // lv: ulaşılacak seviye
  const b = BUILDINGS[key];
  const m = Math.pow(1.62, lv - 1) * (lv > 10 ? Math.pow(1.12, lv - 10) : 1);
  const out = {};
  for (const r of RES) {
    let v = b.base[r] * m;
    if (r === 'gold' && lv >= 8 && b.base.gold === 0 && key !== 'altinmadeni') v = 40 * Math.pow(1.6, lv - 8);
    if (v > 0) out[r] = Math.round(v / 10) * 10;
  }
  return out;
}
export function levelTime(key, lv) {
  const b = BUILDINGS[key];
  return Math.round(b.time * Math.pow(1.72, lv - 1) * (lv > 12 ? 1.3 : 1));
}
export function prodRate(key, lv) {
  const b = BUILDINGS[key];
  if (b.kind !== 'prod' || lv <= 0) return 0;
  return Math.round(b.rate * lv * (1 + 0.14 * lv));
}
export function storeCap(lv) { return 8000 + Math.round(6000 * lv * (1 + 0.25 * lv)); }
export function protectCap(lv) { return lv <= 0 ? 0 : Math.round(3000 * lv * (1 + 0.2 * lv)); }
export function trainBatch(lv) { return lv <= 0 ? 0 : 30 + lv * 20; }
export function healCap(lv) { return lv <= 0 ? 150 : 200 + lv * 220; }
export function marchSlots(towerLv, hallLv) { return 1 + (hallLv >= 6 ? 1 : 0) + (towerLv >= 8 ? 1 : 0) + (hallLv >= 16 ? 1 : 0); }
export function armyCap(hallLv) { return 200 + hallLv * 180; }

// Birlikler: 4 tür x 3 kademe
export const TROOP_TYPES = ['piyade', 'okcu', 'suvari', 'kusatma'];
export const TROOPS = {
  piyade:  { tr: 'Piyade', en: 'Infantry', icon: ['u_mizrak', 'u_kilic', 'u_kilic'], tiers: [
    { atk: 10, def: 14, hp: 12, load: 10, cost: { food: 50, wood: 40 }, time: 4 },
    { atk: 18, def: 24, hp: 20, load: 12, cost: { food: 90, wood: 70, stone: 20 }, time: 7 },
    { atk: 30, def: 38, hp: 32, load: 14, cost: { food: 150, wood: 110, stone: 40, gold: 10 }, time: 11 }] },
  okcu:    { tr: 'Okçu', en: 'Archer', icon: ['u_okcu', 'u_arbalet', 'u_arbalet'], tiers: [
    { atk: 14, def: 9, hp: 10, load: 8, cost: { food: 40, wood: 55 }, time: 4 },
    { atk: 25, def: 16, hp: 17, load: 9, cost: { food: 70, wood: 95, stone: 20 }, time: 7 },
    { atk: 40, def: 26, hp: 27, load: 10, cost: { food: 110, wood: 150, stone: 40, gold: 10 }, time: 11 }] },
  suvari:  { tr: 'Süvari', en: 'Cavalry', icon: ['u_atli', 'u_sovalye', 'u_sovalye'], tiers: [
    { atk: 15, def: 11, hp: 13, load: 7, cost: { food: 60, wood: 30, stone: 25 }, time: 5 },
    { atk: 27, def: 19, hp: 22, load: 8, cost: { food: 100, wood: 55, stone: 45 }, time: 8 },
    { atk: 44, def: 30, hp: 35, load: 9, cost: { food: 160, wood: 90, stone: 70, gold: 15 }, time: 12 }] },
  kusatma: { tr: 'Kuşatma', en: 'Siege', icon: ['u_mancinik', 'u_kocbasi', 'u_mancinik'], tiers: [
    { atk: 18, def: 6, hp: 10, load: 20, cost: { food: 40, wood: 70, stone: 40 }, time: 6 },
    { atk: 32, def: 11, hp: 17, load: 24, cost: { food: 70, wood: 120, stone: 70 }, time: 9 },
    { atk: 52, def: 18, hp: 27, load: 28, cost: { food: 110, wood: 190, stone: 110, gold: 15 }, time: 13 }] }
};
export const TIER_UNLOCK = [1, 6, 12]; // eğitim binası seviyesi
export const TIER_NAMES = { tr: ['I', 'II', 'III'], en: ['I', 'II', 'III'] };
// Karşı birlik çarpanı: saldıran -> savunan
export const COUNTER = { piyade: 'suvari', suvari: 'okcu', okcu: 'piyade' };
export function troopPower(type, tier) { const t = TROOPS[type].tiers[tier]; return Math.round((t.atk + t.def + t.hp) / 6); }

// Hanedanlar (özgün)
export const FACTIONS = {
  bozkir: { tr: 'Bozkır Hanlığı', en: 'Steppe Khanate', color: '#d9822b', bonus: { suvari_atk: 0.06, march: 0.08 }, hero: 'kaan',
    desc: { tr: 'Süvari saldırısı +%6, yürüyüş hızı +%8', en: 'Cavalry attack +6%, march speed +8%' } },
  dag:    { tr: 'Dağ Krallığı', en: 'Mountain Kingdom', color: '#7d8a99', bonus: { piyade_def: 0.08, stone: 0.12 }, hero: 'doruk',
    desc: { tr: 'Piyade savunması +%8, taş üretimi +%12', en: 'Infantry defense +8%, stone production +12%' } },
  orman:  { tr: 'Orman Beyliği', en: 'Forest Principality', color: '#3f9a52', bonus: { okcu_atk: 0.07, wood: 0.12 }, hero: 'ela',
    desc: { tr: 'Okçu saldırısı +%7, odun üretimi +%12', en: 'Archer attack +7%, wood production +12%' } },
  deniz:  { tr: 'Deniz Cumhuriyeti', en: 'Sea Republic', color: '#2b7bd9', bonus: { gold: 0.15, research: 0.08 }, hero: 'nur',
    desc: { tr: 'Altın üretimi +%15, araştırma hızı +%8', en: 'Gold production +15%, research speed +8%' } }
};

// Komutanlar (özgün kurgu karakterler)
export const HEROES = {
  leyla: { tr: 'Leyla Ateşkılıç', en: 'Leyla Flameblade', portrait: 'h_leyla', rarity: 3, type: 'piyade', skill: { piyade_atk: 0.12, piyade_def: 0.08 },
    sk: { tr: 'Piyade saldırısı ve savunması artar', en: 'Boosts infantry attack and defense' } },
  doruk: { tr: 'Doruk Ak Sakal', en: 'Doruk Greybeard', portrait: 'h_doruk', rarity: 2, type: 'piyade', skill: { all_def: 0.1, hp: 0.06 },
    sk: { tr: 'Tüm birliklerin savunması ve canı artar', en: 'Boosts defense and health of all troops' } },
  kaan:  { tr: 'Kaan Bozok', en: 'Kaan Bozok', portrait: 'h_kaan', rarity: 2, type: 'suvari', skill: { suvari_atk: 0.12, march: 0.1 },
    sk: { tr: 'Süvari saldırısı ve yürüyüş hızı artar', en: 'Boosts cavalry attack and march speed' } },
  ela:   { tr: 'Ela Yeşilok', en: 'Ela Greenarrow', portrait: 'h_ela', rarity: 2, type: 'okcu', skill: { okcu_atk: 0.14 },
    sk: { tr: 'Okçu saldırısı büyük ölçüde artar', en: 'Greatly boosts archer attack' } },
  burak: { tr: 'Balta Burak', en: 'Burak the Axe', portrait: 'h_burak', rarity: 1, type: 'piyade', skill: { all_atk: 0.08 },
    sk: { tr: 'Tüm birliklerin saldırısı artar', en: 'Boosts attack of all troops' } },
  nur:   { tr: 'Bilge Nur', en: 'Nur the Wise', portrait: 'h_nur', rarity: 2, type: 'toplama', skill: { gather: 0.25, load: 0.2 },
    sk: { tr: 'Toplama hızı ve taşıma kapasitesi artar', en: 'Boosts gathering speed and load' } },
  karahan: { tr: 'Kara Han', en: 'The Black Khan', portrait: 'h_karahan', rarity: 3, type: 'kusatma', skill: { kusatma_atk: 0.18, all_atk: 0.05 },
    sk: { tr: 'Kuşatma saldırısı büyük ölçüde artar', en: 'Greatly boosts siege attack' } },
  emir:  { tr: 'Altın Emir', en: 'Golden Emir', portrait: 'h_emir', rarity: 3, type: 'karma', skill: { all_atk: 0.08, all_def: 0.08, hp: 0.05 },
    sk: { tr: 'Tüm birliklere dengeli güç verir', en: 'Balanced boost to all troops' } }
};
export const RARITY = { 1: { tr: 'Sıradan', en: 'Common', color: '#7cb342' }, 2: { tr: 'Nadir', en: 'Rare', color: '#2b8ae0' }, 3: { tr: 'Efsanevi', en: 'Legendary', color: '#f2a516' } };
export function heroXpNeed(lv) { return Math.round(80 * Math.pow(lv, 1.6)); }
export const HERO_MAX = 40;
export function heroMult(h) { return 1 + (h.level - 1) * 0.02 + (h.stars - 1) * 0.08; }

// Araştırmalar
export const TECH = {
  tarim:     { tr: 'Tarım', en: 'Agriculture', icon: 'food', max: 10, eff: 'food', per: 0.05, base: { food: 300, wood: 300 }, time: 60, req: 1 },
  ormancilik:{ tr: 'Ormancılık', en: 'Forestry', icon: 'wood', max: 10, eff: 'wood', per: 0.05, base: { food: 300, wood: 300 }, time: 60, req: 1 },
  tascilik:  { tr: 'Taşçılık', en: 'Masonry', icon: 'stone', max: 10, eff: 'stone', per: 0.05, base: { food: 400, wood: 400 }, time: 90, req: 2 },
  madencilik:{ tr: 'Madencilik', en: 'Mining', icon: 'gold', max: 10, eff: 'gold', per: 0.05, base: { food: 500, wood: 500, stone: 200 }, time: 120, req: 4 },
  insaat:    { tr: 'Mimarlık', en: 'Architecture', icon: 'hourglass', max: 10, eff: 'build', per: 0.04, base: { food: 600, wood: 600, stone: 300 }, time: 150, req: 2 },
  talim:     { tr: 'Talim', en: 'Drill', icon: 'hourglass', max: 10, eff: 'train', per: 0.05, base: { food: 600, wood: 500, stone: 200 }, time: 150, req: 3 },
  toplama:   { tr: 'Kervan Yolları', en: 'Caravan Roads', icon: 'scroll', max: 10, eff: 'gather', per: 0.06, base: { food: 500, wood: 500 }, time: 120, req: 3 },
  piyadeZ:   { tr: 'Demir Kalkanlar', en: 'Iron Shields', icon: 'shield', max: 10, eff: 'piyade_def', per: 0.03, base: { food: 800, wood: 700, stone: 300 }, time: 180, req: 4 },
  okcuZ:     { tr: 'Çelik Uçlu Oklar', en: 'Steel Arrows', icon: 'shield', max: 10, eff: 'okcu_atk', per: 0.03, base: { food: 800, wood: 800, stone: 300 }, time: 180, req: 4 },
  suvariZ:   { tr: 'Zırhlı Atlar', en: 'Barded Horses', icon: 'shield', max: 10, eff: 'suvari_atk', per: 0.03, base: { food: 900, wood: 700, stone: 400 }, time: 200, req: 5 },
  kusatmaZ:  { tr: 'Mühendislik', en: 'Engineering', icon: 'shield', max: 10, eff: 'kusatma_atk', per: 0.04, base: { food: 900, wood: 1000, stone: 500 }, time: 220, req: 6 },
  yuruyus:   { tr: 'Lojistik', en: 'Logistics', icon: 'scroll', max: 10, eff: 'march', per: 0.04, base: { food: 700, wood: 700, stone: 300 }, time: 180, req: 5 },
  ordu:      { tr: 'Seferberlik', en: 'Mobilization', icon: 'power', max: 10, eff: 'army', per: 0.06, base: { food: 1000, wood: 1000, stone: 500, gold: 100 }, time: 240, req: 7 },
  sifa:      { tr: 'Şifa Bilimi', en: 'Medicine', icon: 'power', max: 10, eff: 'heal', per: 0.06, base: { food: 700, wood: 700, stone: 300 }, time: 180, req: 4 }
};
export function techCost(key, lv) {
  const t = TECH[key]; const m = Math.pow(1.7, lv - 1); const o = {};
  for (const r of RES) if (t.base[r]) o[r] = Math.round(t.base[r] * m / 10) * 10;
  return o;
}
export function techTime(key, lv) { return Math.round(TECH[key].time * Math.pow(1.75, lv - 1)); }

// Dünya haritası
export const WORLD_W = 48, WORLD_H = 48;
export const NODE_TYPES = {
  n_food:  { res: 'food', tr: 'Bereketli Tarla', en: 'Fertile Field', sprite: 'm_food' },
  n_wood:  { res: 'wood', tr: 'Koru', en: 'Grove', sprite: 'm_wood' },
  n_stone: { res: 'stone', tr: 'Taş Yatağı', en: 'Stone Deposit', sprite: 'm_stone' },
  n_gold:  { res: 'gold', tr: 'Altın Damarı', en: 'Gold Vein', sprite: 'm_gold' }
};
export function nodeAmount(type, lv) { return Math.round((type === 'n_gold' ? 4000 : 12000) * lv * (1 + 0.2 * lv)); }
export const GATHER_RATE = { food: 30, wood: 30, stone: 22, gold: 10 }; // birim/sn (seviye 1)

export const RIVALS = [
  { name: { tr: 'Kızıl Kurt Beyliği', en: 'Red Wolf Lordship' }, sprite: 'c_red', lv: 3 },
  { name: { tr: 'Zümrüt Vadi', en: 'Emerald Vale' }, sprite: 'c_green', lv: 5 },
  { name: { tr: 'Mor Sis Krallığı', en: 'Violet Mist Realm' }, sprite: 'c_purple', lv: 7 },
  { name: { tr: 'Turuncu Güneş Hanlığı', en: 'Orange Sun Khanate' }, sprite: 'c_orange', lv: 9 },
  { name: { tr: 'Demir Yumruk', en: 'Iron Fist Hold' }, sprite: 'c_red', lv: 12 },
  { name: { tr: 'Gümüş Nehir', en: 'Silver River' }, sprite: 'c_green', lv: 14 },
  { name: { tr: 'Gece Kartalları', en: 'Night Eagles' }, sprite: 'c_purple', lv: 17 },
  { name: { tr: 'Alev Taç', en: 'Flame Crown' }, sprite: 'c_orange', lv: 20 }
];

// Barbar ordusu: seviyeye göre birlikler
export function barbarianArmy(lv) {
  const n = Math.round(38 * lv * (1 + 0.3 * lv));
  const tier = lv >= 16 ? 2 : lv >= 7 ? 1 : 0;
  return { piyade: [0, 0, 0].map((_, i) => i === tier ? Math.round(n * 0.45) : 0), okcu: [0, 0, 0].map((_, i) => i === tier ? Math.round(n * 0.3) : 0), suvari: [0, 0, 0].map((_, i) => i === tier ? Math.round(n * 0.25) : 0), kusatma: [0, 0, 0] };
}
export function cityGarrison(lv) {
  const n = Math.round(90 * lv * (1 + 0.32 * lv));
  const tier = lv >= 15 ? 2 : lv >= 7 ? 1 : 0;
  const mk = f => [0, 0, 0].map((_, i) => i === tier ? Math.round(n * f) : 0);
  return { piyade: mk(0.4), okcu: mk(0.3), suvari: mk(0.2), kusatma: mk(0.1), wall: lv };
}
export const BOSS = { lv: 30, name: { tr: 'Kara Kale', en: 'The Black Citadel' } };

// Günlük ödüller (7 gün)
export const DAILY = [
  { gems: 20, food: 2000 }, { wood: 3000, speed: 1 }, { gems: 30, stone: 2000 }, { gold: 1000, speed: 2 },
  { gems: 40, food: 5000, wood: 5000 }, { speed: 3, stone: 4000 }, { gems: 100, chest: 1 }
];

export const START = { food: 3000, wood: 3000, stone: 1000, gold: 300, gems: 120, speed5: 3 };
