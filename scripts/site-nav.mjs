// The «Viajes» entry of the main menu: one button that opens three ways to travel with LST.
// Every page carries the same markup; trip and registration pages render it, the hand-written
// pages of dist/ get it through applyTripsMenu (idempotent, like the rest of the build helpers).
export const TRIP_WAYS = [
  {href: '/viajes/', label: 'Viajes organizados', note: 'Salidas en grupo con fecha fija'},
  {href: '/organiza-tu-viaje/', label: 'Organiza tu propio viaje', note: 'Para creadores y especialistas'},
  {href: '/grupos-y-empresas/', label: 'Grupos y empresas', note: 'Team building, colegios, amigos, familias'},
];

// `current` is the route of the page, so its own entry is marked for screen readers and the eye.
// The short notes repeat what the label says in other words: shown, but kept out of the link names.
export function tripsMenu(current = '') {
  const here = TRIP_WAYS.some(way => way.href === current);
  const links = TRIP_WAYS.map(way => `<a href="${way.href}"${way.href === current ? ' aria-current="page"' : ''}>${way.label}<span class="nav-sub" aria-hidden="true">${way.note}</span></a>`).join('');
  return `<div class="nav-trips${here ? ' is-current' : ''}"><button type="button" class="nav-trips-toggle" aria-expanded="false" aria-controls="nav-trips-panel">Viajes<span class="nav-sub" aria-hidden="true">Con fecha, a tu medida o en grupo</span></button><div class="nav-trips-panel" id="nav-trips-panel">${links}</div></div>`;
}

const oldEntry = /<a class="lst-nav-trip" href="\/viajes\/"( aria-current="page")?>Ver viajes<\/a>/;
const currentEntry = /<div class="nav-trips[^"]*"><button[\s\S]*?<\/div><\/div>/;

// Puts the menu first in #main-nav, replacing the old «Ver viajes» link or an earlier version of itself.
export function applyTripsMenu(html, route) {
  const inNav = /<nav id="main-nav"[\s\S]*?<\/nav>/.exec(html);
  if (!inNav) return html;
  const nav = inNav[0].replace(currentEntry, '').replace(oldEntry, '');
  const start = nav.indexOf('>') + 1;
  return html.replace(inNav[0], nav.slice(0, start) + tripsMenu(route) + nav.slice(start));
}
