// İlk açılışta doğum yılını soran yaş ekranı.
// Yönlendirmesiz: hiçbir yıl önceden seçili değildir, yaş sınırı ima edilmez.
import { getLang } from './i18n.js';

const TEXT = {
  tr: { title: 'Hanedan Savaşları', ask: 'Doğum yılın hangisi?', pick: 'Yıl seç', go: 'Devam' },
  en: { title: 'Dynasty Wars', ask: 'What year were you born?', pick: 'Choose year', go: 'Continue' },
  es: { title: '¡Bienvenido!', ask: '¿En qué año naciste?', pick: 'Elige el año', go: 'Continuar' }
};

export function ageOf(birthYear) {
  if (!birthYear) return null;
  return new Date().getFullYear() - birthYear;
}

export function askBirthYear() {
  return new Promise(resolve => {
    const tx = TEXT[getLang()] || TEXT.en;
    const now = new Date().getFullYear();
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;' +
      'background:rgba(43,29,20,.92);font-family:-apple-system,system-ui,sans-serif;';
    const card = document.createElement('div');
    card.style.cssText = 'width:min(86vw,340px);background:#fff4e0;border-radius:22px;padding:26px 22px;text-align:center;' +
      'box-shadow:0 10px 0 #c97a2c;color:#4a2c17;';
    const h = document.createElement('div');
    h.textContent = tx.title;
    h.style.cssText = 'font-size:26px;font-weight:800;margin-bottom:8px;';
    const p = document.createElement('div');
    p.textContent = tx.ask;
    p.style.cssText = 'font-size:17px;margin-bottom:18px;';
    const sel = document.createElement('select');
    sel.style.cssText = 'width:100%;font-size:20px;padding:12px;border-radius:14px;border:3px solid #e8a25a;background:#fff;color:#4a2c17;';
    const ph = document.createElement('option');
    ph.value = ''; ph.textContent = tx.pick; ph.disabled = true; ph.selected = true;
    sel.appendChild(ph);
    for (let y = now; y >= now - 100; y--) {
      const o = document.createElement('option');
      o.value = String(y); o.textContent = String(y);
      sel.appendChild(o);
    }
    const btn = document.createElement('button');
    btn.textContent = tx.go;
    btn.disabled = true;
    btn.style.cssText = 'margin-top:20px;width:100%;font-size:20px;font-weight:800;padding:14px;border:0;border-radius:16px;' +
      'background:#5cb85c;color:#fff;box-shadow:0 5px 0 #3d8b3d;opacity:.45;';
    sel.addEventListener('change', () => { btn.disabled = !sel.value; btn.style.opacity = sel.value ? '1' : '.45'; });
    btn.addEventListener('click', () => {
      if (!sel.value) return;
      wrap.remove();
      resolve(parseInt(sel.value, 10));
    });
    card.append(h, p, sel, btn);
    wrap.appendChild(card);
    document.body.appendChild(wrap);
  });
}
