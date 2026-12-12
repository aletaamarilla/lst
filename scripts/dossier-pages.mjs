// Fixed link per departure (/dossier/<departure id>/) that always opens the current PDF.
// Emails (Brevo) point here, so replacing a dossier in Studio never leaves an old link in an email.
import {dossierHref} from './dossier-url.mjs';

export const DOSSIER_ROUTE = 'dossier';

const escape = value => String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);

// One entry per departure: its own dossier, else the trip's, else the trip page.
export function dossierPages(trips) {
  const pages = trips.flatMap(trip => trip.departures.map(departure => {
    const dossier = departure.dossier || trip.dossier;
    return {id: departure.id, target: dossier ? dossierHref(dossier) : `/viajes/${trip.slug}/`};
  }));
  const seen = new Set();
  for (const {id} of pages) {
    if (seen.has(id)) throw new Error(`Two departures share the id ${id}, so /${DOSSIER_ROUTE}/${id}/ would open only one of their dossiers. Give one of them a new id in Studio.`);
    seen.add(id);
  }
  return pages;
}

// A page that sends the browser on at once; no scripts, no canonical, never indexed.
export function redirectPage(target) {
  const href = escape(target);
  const [title, label] = target.startsWith('/descargas/') ? ['Dossier', 'Abrir el dossier']
    : target === '/viajes/' ? ['Viajes', 'Ver los viajes'] : ['Viaje', 'Ver el viaje'];
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta http-equiv="refresh" content="0; url=${href}"><title>${title} · Let’s Surf Together</title></head><body><p><a href="${href}">${label}</a></p></body></html>`;
}
