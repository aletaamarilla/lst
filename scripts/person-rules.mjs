// Rules for a person of the LST team. Shared by Studio (at publish time) and the build.
// Pure: no Node built-ins, no I/O, so it also runs in the browser.

// What each person does, in page order. `title` is the heading on the site; `label`, the option in Studio.
export const PERSON_GROUPS = Object.freeze({
  tecnica: {title: 'Te corrigen la técnica', label: 'Corrige la técnica'},
  camara: {title: 'Te sacan las fotos', label: 'Saca las fotos'},
  cabeza: {title: 'Trabajan el miedo y la respiración', label: 'Trabaja el miedo y la respiración'},
  viaje: {title: 'Gestión, marketing y más staff', label: 'Gestión, marketing y más staff'},
});

export const PERSON_LIMITS = Object.freeze({name: 14, fullName: 60, role: 40, line: 160, help: 3, photos: 6, crew: 2, crewRole: 40, crewLine: 240, crewPoints: 3});

const clean = value => String(value ?? '').trim();

// Each rule returns '' when valid; otherwise a message for the editor.
const short = (value, limit, what) => !clean(value) ? `Falta ${what}.` : clean(value).length > limit ? `Como máximo ${limit} caracteres: ahora tiene ${clean(value).length}.` : '';

export const personNameProblem = value => short(value, PERSON_LIMITS.name, 'el nombre de portada');
export const personRoleProblem = value => short(value, PERSON_LIMITS.role, 'el papel');
// Optional. It heads the page and its title in Google.
export const personFullNameProblem = value => clean(value).length > PERSON_LIMITS.fullName ? `Como máximo ${PERSON_LIMITS.fullName} caracteres: ahora tiene ${clean(value).length}.` : '';
// «[PENDIENTE…» marks an unfinished text everywhere on the site.
export const personTextProblem = value => !clean(value) ? 'Falta el texto.' : clean(value).includes('[PENDIENTE') ? 'Queda un «[PENDIENTE» sin resolver en el texto.' : '';
export const personLineProblem = value => short(value, PERSON_LIMITS.line, 'la frase');

export function personSlugProblem(value) {
  return typeof value === 'string' && value.length <= 40 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? '' : 'Usa solo minúsculas sin acentos, números y guiones (máximo 40 caracteres).';
}

// Optional. The user name alone: the address is written by the site.
export function instagramProblem(value) {
  return !clean(value) || /^[A-Za-z0-9._]{1,30}$/.test(clean(value)) ? '' : 'Solo el usuario, sin @ ni enlace. Por ejemplo: letsurftogether';
}

export function personHelpProblem(value) {
  const points = Array.isArray(value) ? value.filter(clean) : [];
  return points.length >= 1 && points.length <= PERSON_LIMITS.help ? '' : 'Escribe de uno a tres puntos.';
}
