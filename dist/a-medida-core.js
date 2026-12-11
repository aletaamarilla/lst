// Lógica pura del billete a medida (Grupos y empresas, Organiza tu propio viaje). Sin DOM, para poder
// probarla con node --test (scripts/a-medida.test.mjs); dist/a-medida.js la usa en el navegador.

export const DESTINATIONS = ['espana', 'canarias', 'marruecos', 'senegal', 'maldivas', 'otro'];

// The trip a visitor comes from (a trip page link) → the destination tile it belongs to.
export function destinationForTrip(slug) {
  const trip = String(slug ?? '').replace(/-\d{4}-\d{2}-\d{2}$/, '');
  if (trip === 'el-palmar') return 'espana';
  if (trip === 'fuerteventura') return 'canarias';
  if (trip === 'senegal') return 'senegal';
  if (/^marruecos(-|$)/.test(trip)) return 'marruecos';
  if (/^maldivas(-|$)/.test(trip)) return 'maldivas';
  return null;
}

// Only short lowercase keys get through: they pick a tile, they are never shown or sent as they come.
const KEY = /^[a-z-]{1,30}$/;

export function presetFromUrl(search, firstParam) {
  const params = new URLSearchParams(search);
  const first = params.get(firstParam);
  const place = params.get('destino');
  let destination = null;
  if (place && KEY.test(place)) destination = DESTINATIONS.includes(place) ? place : destinationForTrip(place);
  return {first: first && KEY.test(first) ? first : null, destination};
}

export function clampCount(raw) {
  const value = Number.parseInt(String(raw).trim(), 10);
  if (!Number.isFinite(value)) return 10;
  return Math.min(200, Math.max(2, value));
}

export const MAX_FIGURES = 24;

export function lineup(count) {
  const figures = Math.min(count, MAX_FIGURES);
  return {figures, extra: count - figures};
}

const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i;
const PHONE = /^\+?[\d\s().-]+$/;

// Brevo joins the prefix chosen in the list and the number, and takes 6 to 19 digits in all, with no
// + or 0 in front. Spaces, dashes, a trunk 0 and a typed prefix (+33, 0033) go; a typed prefix also picks
// the country, the longest one that fits.
export function brevoPhone(raw, code = '', codes = []) {
  const typed = String(raw ?? '').trim();
  let digits = typed.replace(/\D/g, '');
  let prefix = String(code ?? '');
  if (/^(\+|00)/.test(typed)) {
    if (typed.startsWith('00')) digits = digits.slice(2);
    const match = codes.map(c => [c, c.replace(/\D/g, '')]).filter(([, d]) => d && digits.startsWith(d)).sort((a, b) => b[1].length - a[1].length)[0];
    if (match) [prefix, digits] = [match[0], digits.slice(match[1].length)];
  }
  digits = digits.replace(/^0+/, '');
  const total = prefix.replace(/\D/g, '').length + digits.length;
  return {code: prefix, number: digits, ok: digits.length > 0 && total >= 6 && total <= 19};
}

export function fieldProblem({type, required, value = '', checked = false, missing, code = '', codes = []}) {
  const answer = type === 'checkbox' ? checked : String(value).trim();
  if (required && !answer) return missing || 'Rellena este campo.';
  if (!answer || type === 'checkbox') return '';
  if (type === 'email' && !EMAIL.test(answer)) return 'Revisa el correo: tiene que ser como nombre@gmail.com.';
  if (type === 'tel' && (!PHONE.test(answer) || !brevoPhone(answer, code, codes).ok)) return 'Revisa el teléfono: elige el prefijo en la lista y escribe el número.';
  return '';
}

// Brevo names the answers it refuses in `errors`, or only at the start of its message («WHATSAPP: revisa…»).
// Only this form's own names count; the prefix and the number are one answer.
export function refusedFields(result, names) {
  const named = Object.keys(result?.errors ?? {});
  if (typeof result?.message === 'string') named.push(...[...result.message.matchAll(/\b([A-Z][A-Z0-9_]*)\s*:/g)].map(([, name]) => name));
  return [...new Set(named.map(name => name === 'WHATSAPP__COUNTRY_CODE' ? 'WHATSAPP' : name))].filter(name => names.includes(name));
}

// «España, Senegal o Maldivas»: the last two joined with the word given; without one, just commas.
export function joinList(items, word) {
  if (items.length < 2 || !word) return items.join(', ');
  return `${items.slice(0, -1).join(', ')} ${word} ${items.at(-1)}`;
}

export function whatsappText(intro, rows, outro) {
  const lines = rows.filter(([, value]) => value && value.trim() && value.trim() !== '—').map(([label, value]) => `${label}: ${value.trim()}`);
  return [intro, ...lines, outro].join('\n');
}
