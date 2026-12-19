// Rules for a brand LST works with. Shared by Studio (at publish time) and the build.
// Pure: no Node built-ins, no I/O, so it also runs in the browser.

// The sections of «Prepara tu viaje» where a brand can appear, in page order.
// The key is also the id of the section.
export const TOPICS = Object.freeze({
  seguro: {label: 'Seguro', note: 'Obligatorio', button: () => 'Ver seguros'},
  internet: {label: 'Internet', note: 'Fuera de la UE', button: () => 'Ver eSIM'},
  neopreno: {label: 'Neopreno', note: 'Mira tu ficha', button: name => `Ir a ${name}`},
  surfskate: {label: 'Surfskate', note: 'Para casa', button: () => 'Ver surfskates'},
});

// Each rule returns '' when valid; otherwise a message for the editor.
export function partnerIdProblem(value) {
  return typeof value === 'string' && /^[a-z0-9_-]{1,40}$/.test(value) ? '' : 'Usa solo minúsculas, números y guiones (máximo 40 caracteres).';
}

export function partnerUrlProblem(value) {
  let url; try { url = new URL(String(value ?? '').trim()); } catch { url = null; }
  return url?.protocol === 'https:' && !url.username && !url.password ? '' : 'Pega un enlace completo que empiece por https://';
}

export function partnerDiscountProblem(value) {
  return Number.isInteger(value) && value >= 1 && value <= 90 ? '' : 'Escribe un número entero entre 1 y 90, sin el símbolo %.';
}

export function partnerCodeProblem(value, linkDiscount) {
  const code = String(value ?? '').trim();
  if (!code) return linkDiscount ? '' : 'Escribe el código, o marca que el enlace ya aplica el descuento.';
  return /^[A-Za-z0-9_-]{2,40}$/.test(code) ? '' : 'El código va sin espacios ni acentos.';
}
