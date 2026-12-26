// Oyun verileri: karakterler, işler, fiyatlar, sokak adları.
import { N, B, roadLine, blockCenter, SPECIAL } from './world.js';

export const CHARS = {
  player: { tr: 'Sen', en: 'You', img: 'a0' },
  tefeci: { tr: 'Tefeci Rıza', en: 'Rıza the Lender', img: 'a1' },
  bakkal: { tr: 'Bakkal Hüsnü Amca', en: 'Uncle Hüsnü (Grocer)', img: 'a2' },
  market: { tr: 'Marketçi Cengiz', en: 'Cengiz (Market)', img: 'a2' },
  cay: { tr: 'Çaycı Sabri', en: 'Sabri (Tea Stall)', img: 'a3' },
  kahve: { tr: 'Kahveci Ömer Abi', en: 'Ömer (Coffeehouse)', img: 'a3' },
  tamirci: { tr: 'Usta Kemal', en: 'Kemal the Mechanic', img: 'a4' },
  galeri: { tr: 'Usta Kemal', en: 'Kemal the Mechanic', img: 'a4' },
  berber: { tr: 'Berber Tayfun', en: 'Tayfun the Barber', img: 'a5' },
  firin: { tr: 'Fırıncı Mahmut', en: 'Mahmut the Baker', img: 'a2' },
  eczane: { tr: 'Eczacı Selin', en: 'Selin the Pharmacist', img: 'b4' },
  kasap: { tr: 'Kasap Hayri', en: 'Hayri the Butcher', img: 'a5' },
  emlak: { tr: 'Emlakçı Selin', en: 'Selin (Real Estate)', img: 'b4' },
  karga: { tr: 'Karga Necmi', en: 'Necmi the Crow', img: 'b0' },
  takla: { tr: 'Taklacı Bayram', en: 'Bayram the Tumbler', img: 'b1' },
  zabita: { tr: 'Zabıta Memuru', en: 'Municipal Officer', img: 'b2' },
  taksi: { tr: 'Durakçı Nuri Baba', en: 'Old Nuri (Taxi Stand)', img: 'b3' },
  kid: { tr: 'Güvercinci Emre', en: 'Emre the Pigeon Kid', img: 'b5' }
};

// Dükkân işlerinde taşınan şeyler
export const ITEMS = {
  bakkal: [['ekmek ve süt', 'bread and milk'], ['kola kasası', 'a crate of soda'], ['gazete', 'newspapers']],
  market: [['market poşetleri', 'grocery bags'], ['su damacanası', 'a water jug'], ['deterjan kolisi', 'a box of detergent']],
  berber: [['temiz havlular', 'clean towels'], ['tıraş köpüğü kolisi', 'shaving foam box']],
  cay: [['çay tepsisi', 'a tea tray', true], ['simit ve çay', 'simit and tea', true]],
  kahve: [['okey takımı', 'an okey set'], ['tavla', 'a backgammon board'], ['kahve paketi', 'coffee packs']],
  firin: [['sıcak simit tablası', 'a tray of hot simit', true], ['pide siparişi', 'a pide order']],
  eczane: [['acil ilaç', 'urgent medicine'], ['tansiyon aleti', 'a blood pressure monitor']],
  kasap: [['kıyma siparişi', 'a minced meat order'], ['kuzu pirzola', 'lamb chops']]
};

export const STREETS_Z = ['Gül Sk.', 'Lale Sk.', 'Papatya Sk.', 'Menekşe Sk.', 'Karanfil Sk.', 'Nergis Sk.'];
export const STREETS_X = ['Çınar Cd.', 'Ihlamur Sk.', 'Söğüt Sk.', 'Kavak Sk.', 'Meşe Sk.', 'Akasya Sk.'];

// Teslimat adresleri: her normal bloğun dört kenar ortası ve çeyrekleri
export function makeAddresses() {
  const out = [];
  const special = Object.values(SPECIAL);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if (special.some(s => s.bx === i && s.bz === j)) continue;
    const cx = blockCenter(i), cz = blockCenter(j), o = B / 2 - 1.7;
    for (const t of [-0.25, 0.25]) {
      out.push({ x: cx + t * B, z: cz - o, street: STREETS_X[j], no: 2 + ((i * 7 + j * 3) % 40) * 2 });
      out.push({ x: cx + t * B, z: cz + o, street: STREETS_X[j + 1], no: 1 + ((i * 5 + j) % 40) * 2 });
      out.push({ x: cx - o, z: cz + t * B, street: STREETS_Z[i], no: 3 + ((i + j * 9) % 30) * 2 });
      out.push({ x: cx + o, z: cz + t * B, street: STREETS_Z[i + 1], no: 4 + ((i * 3 + j * 4) % 30) * 2 });
    }
  }
  return out;
}

export const UPGRADES = {
  engine: { tr: 'Motor', en: 'Engine', prices: [1800, 4500, 9500] },
  brake: { tr: 'Fren', en: 'Brakes', prices: [900, 2200, 5000] },
  tire: { tr: 'Lastik', en: 'Tires', prices: [1200, 3000, 6500] }
};
export const PAINTS = [0xc62828, 0x1565c0, 0x2e7d32, 0xf9a825, 0x212121, 0xeeeeee, 0x6a1b9a, 0xff6f00, 0x00838f, 0xad1457];
export const SMOKES = [
  { c: 0xdddddd, tr: 'Beyaz', en: 'White', price: 0 },
  { c: 0xe53935, tr: 'Kırmızı', en: 'Red', price: 650 },
  { c: 0x8e24aa, tr: 'Mor', en: 'Purple', price: 650 },
  { c: 0x1e88e5, tr: 'Mavi', en: 'Blue', price: 650 },
  { c: 0x43a047, tr: 'Yeşil', en: 'Green', price: 650 },
  { c: 0xfdd835, tr: 'Sarı', en: 'Yellow', price: 900 },
  { c: 0xff4081, tr: 'Pembe', en: 'Pink', price: 900 }
];
export const HOUSES = [
  { tr: 'Briket Ev', en: 'Cinderblock Hut', price: 12000, comfort: 1 },
  { tr: 'Müstakil Ev', en: 'Detached House', price: 60000, comfort: 2 },
  { tr: 'Villa', en: 'Villa', price: 220000, comfort: 3 }
];
export const FURNITURE = [
  { id: 'bed', tr: 'Yatak', en: 'Bed', price: 1500 },
  { id: 'sofa', tr: 'Kanepe', en: 'Sofa', price: 2500 },
  { id: 'tv', tr: 'Televizyon', en: 'TV', price: 4000 },
  { id: 'fridge', tr: 'Buzdolabı', en: 'Fridge', price: 3500 },
  { id: 'console', tr: 'Oyun Konsolu', en: 'Game Console', price: 9000 },
  { id: 'carpet', tr: 'Halı', en: 'Carpet', price: 1200 }
];
export const FOOD = [
  { id: 'simit', tr: 'Simit', en: 'Simit', price: 15, hunger: 18 },
  { id: 'tost', tr: 'Kaşarlı Tost', en: 'Cheese Toastie', price: 45, hunger: 40 },
  { id: 'ayran', tr: 'Ayran', en: 'Ayran', price: 20, thirst: 35 },
  { id: 'durum', tr: 'Tavuk Dürüm', en: 'Chicken Wrap', price: 90, hunger: 75 }
];
export const PIGEON_PRICE = 600, FEED_PRICE = 60, FUEL_PRICE = 48, TOW_PRICE = 250;
export const INSTALLMENTS = [2, 4, 6, 8, 10].map(d => ({ day: d, amt: 1500 }));
