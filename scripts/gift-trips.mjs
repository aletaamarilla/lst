// The dated trips shown under a gift email: one per destination, soonest first.
// Pure: no Node built-ins, no I/O. Never throws: a trip it cannot read is left out, so the gift still goes.
import {GIFT_SITE} from './gift-rules.mjs';

// Read in the same request as the gift page, so trips add no request and no second way to fail.
export const GIFT_TRIPS_QUERY = '*[_type == "trip" && state == "confirmed"]{name, "slug": slug.current, availability, '
  + '"foto": coalesce(cardImage.asset->url, hero.asset->url), "salidas": departures[]{start, end, availability}}';

// Calendar day in Spain (YYYY-MM-DD): a departure that starts today is no longer offered.
export const madridDay = ms =>
  new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(ms));

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PHOTO_HOST = 'https://cdn.sanity.io/images/';
const utc = day => new Date(`${day}T00:00:00Z`);
const isDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && Number.isFinite(utc(value).getTime()) && utc(value).toISOString().slice(0, 10) === value;

const format = new Intl.DateTimeFormat('es-ES', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'});
const parts = day => Object.fromEntries(format.formatToParts(utc(day)).filter(p => p.type !== 'literal').map(p => [p.type, p.value.replace('.', '')]));

// «17–24 ene 2027», «28 feb – 7 mar 2027», «28 dic 2026 – 3 ene 2027».
function dateRange(start, end) {
  const [a, b] = [parts(start), parts(end)];
  if (a.year !== b.year) return `${a.day} ${a.month} ${a.year} – ${b.day} ${b.month} ${b.year}`;
  if (a.month !== b.month) return `${a.day} ${a.month} – ${b.day} ${b.month} ${a.year}`;
  return `${a.day}–${b.day} ${a.month} ${a.year}`;
}

// The first open departure still ahead, or null when the page cannot be shown.
function tripCard(doc, today) {
  if (!doc || typeof doc !== 'object') return null;
  const {name, slug, foto, salidas} = doc;
  if (typeof name !== 'string' || !name.trim() || typeof slug !== 'string' || !SLUG.test(slug)) return null;
  if (typeof foto !== 'string' || !foto.startsWith(PHOTO_HOST) || !Array.isArray(salidas)) return null;
  const next = salidas
    .filter(d => d && isDay(d.start) && isDay(d.end) && d.end >= d.start && d.start > today && (d.availability ?? doc.availability) !== 'full')
    .sort((a, b) => a.start.localeCompare(b.start))[0];
  if (!next) return null;
  return {
    // Dated pages of one destination share a slot: «marruecos-2027-01-17» and «marruecos-2027-01-24».
    place: slug.replace(/-\d{4}-\d{2}-\d{2}$/, ''), start: next.start,
    nombre: name.trim(), fechas: dateRange(next.start, next.end), enlace: `${GIFT_SITE}/viajes/${slug}/`,
    foto: `${foto}?w=240&h=180&fit=crop&auto=format`,
  };
}

export function nextTrips(docs, today, {limit = 3} = {}) {
  if (!Array.isArray(docs)) return [];
  const byPlace = new Map();
  for (const doc of docs) {
    const card = tripCard(doc, today);
    if (card && !(byPlace.get(card.place)?.start <= card.start)) byPlace.set(card.place, card);
  }
  return [...byPlace.values()]
    .sort((a, b) => a.start.localeCompare(b.start) || a.enlace.localeCompare(b.enlace))
    .slice(0, limit)
    .map(({nombre, fechas, enlace, foto}) => ({nombre, fechas, enlace, foto}));
}
