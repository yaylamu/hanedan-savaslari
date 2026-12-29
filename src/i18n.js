// Dil seçimi (Türkçe / İngilizce)
let lang = 'tr';
export function detectLang() { const l = (navigator.language || 'tr').toLowerCase(); return l.startsWith('tr') ? 'tr' : 'en'; }
export function setLang(l) { lang = l === 'en' ? 'en' : 'tr'; try { document.documentElement.lang = lang; } catch (e) { /* yok */ } }
export function getLang() { return lang; }
export const tx = (tr, en) => (lang === 'tr' ? tr : en);
export const nm = o => (o ? (o[lang] || o.tr) : '');
