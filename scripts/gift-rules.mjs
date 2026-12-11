// Rules for a gift requested by email (Instagram). Shared by Studio (slug and link, at publish time) and the
// serverless function (the request). Pure: no Node built-ins, no I/O, so it also runs in the browser.
import {DOSSIER_HOST, dossierProblem, dossierHref} from './dossier-url.mjs';

export const GIFT_SITE = 'https://www.letsurftogether.com';

// Key that arrives in the request -> text for the email.
export const GIFT_ORIGINS = {instagram: 'Instagram'};

const parse = value => { try { return new URL(value); } catch { return null; } };

// '' when valid; otherwise a message for the editor.
export function giftSlugProblem(value) {
  return typeof value === 'string' && /^[a-z0-9-]{1,40}$/.test(value)
    ? '' : 'Usa solo minúsculas, números y guiones (máximo 40 caracteres).';
}

export function giftUrlProblem(value) {
  const url = parse(value == null ? '' : String(value).trim());
  if (!url || url.protocol !== 'https:') return 'Pega un enlace completo que empiece por https://';
  return url.hostname === DOSSIER_HOST ? dossierProblem(String(value).trim()) : '';
}

// The stored link -> the absolute link that goes in the email (PDFs through the site's own domain).
export function giftHref(value) {
  const url = parse(value);
  return url && url.protocol === 'https:' && url.hostname === DOSSIER_HOST ? GIFT_SITE + dossierHref(value) : value;
}

const clean = text => text.replace(/[\u0000-\u001f\u007f-\u009f<>]/g, ' ').replace(/\s+/g, ' ').trim();
const YES = new Set(['true', 'si', 'sí', '1']);

export function parseGiftRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || !Object.hasOwn(GIFT_ORIGINS, body.origen))
    return {ok: false, motivo: 'peticion'};
  if (typeof body.regalo !== 'string' || giftSlugProblem(body.regalo)) return {ok: false, motivo: 'regalo'};
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return {ok: false, motivo: 'email'};
  const handle = typeof body.instagram === 'string' ? body.instagram.trim().replace(/^@/, '') : '';
  const novedades = body.novedades === true || (typeof body.novedades === 'string' && YES.has(body.novedades.trim().toLowerCase()));
  return {ok: true, value: {
    email,
    nombre: typeof body.nombre === 'string' ? clean(body.nombre).slice(0, 80).trim() : '',
    instagram: /^[A-Za-z0-9._]{1,30}$/.test(handle) ? handle : '',
    regalo: body.regalo,
    origen: body.origen,
    novedades,
  }};
}
