// The pages of the LST team: /equipo/, one page per person, and what Conócenos, the FAQs and the footer say about them.
// The cover is the idea: each person cut out of their own photo, with their name behind. dist/equipo.js places the layers.
import {CUTOUTS, PERSON_GROUPS, nameList, outingIsFull, outings, photoId, tripCrew} from './people.mjs';
import {faceCrop, faceOf, focusPosition, shareCrop} from './team-photo.mjs';
import {sizedPhoto} from './photo.mjs';
import {siteFooter} from './legal.mjs';
import {tripsMenu} from './site-nav.mjs';
import {levelLabel} from './trip-model.mjs';
import {compactDepartureDate} from './trip-decision.mjs';

export const TEAM_ROUTE = '/equipo/';
export const personRoute = person => `${TEAM_ROUTE}${person.slug}/`;

const escape = value => String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const inSentence = text => text[0].toLocaleLowerCase('es') + text.slice(1);
const arrow = '<svg class="tm-arrow" aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>';
const instagramIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><circle cx="12" cy="12" r="3.8"/><circle cx="17" cy="7" r=".6" fill="currentColor"/></svg>';
const edge = '<svg class="lp-edge" viewBox="0 0 1440 28" preserveAspectRatio="none" aria-hidden="true"><path d="M0 18C120 6 240 6 360 16S600 28 720 18 960 6 1080 16 1320 26 1440 16V28H0Z"/></svg>';
const whatsapp = text => `https://wa.me/34648189257?text=${encodeURIComponent(text)}`;
const GENERAL_QUESTION = 'Hola, LST. Quiero consultar un viaje de surf.';

// Round face, or the initial while there is no photo. The name is always written beside it.
export function faceMarkup({name, portrait, cover}, size = 44) {
  const photo = portrait ?? cover;
  return photo
    ? `<img class="tm-face" src="${escape(faceCrop(photo, size * 2))}" srcset="${escape(`${faceCrop(photo, size * 2)} 2x, ${faceCrop(photo, size * 3)} 3x`)}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async">`
    : `<span class="tm-face tm-face-empty" aria-hidden="true">${escape(name[0])}</span>`;
}

const COVER_WIDTHS = [640, 960, 1280, 1600, 1920, 2560];
function coverSources(photo) {
  const widest = Math.min(photo.width, COVER_WIDTHS.at(-1)), widths = [...COVER_WIDTHS.filter(width => width < widest), widest];
  return {src: sizedPhoto(photo.src, Math.min(1280, widest)), srcset: widths.map(width => `${sizedPhoto(photo.src, width)} ${width}w`).join(', '),
    // The photo fills the cover both ways: as wide as the screen or, if taller, as wide as its height asks for.
    sizes: `max(100vw, ${Math.round(photo.width / photo.height * 65)}vh)`};
}

// One cover: the photo, the name and, in front, the person cut out of that same photo.
// Only the first one downloads its photos here; equipo.js asks for the others when they are needed.
function scene(person, {first = false, caption = ''} = {}) {
  const {cover} = person, name = `<span class="tm-scene-name" aria-hidden="true">${escape(person.name)}</span>`, state = first ? ' is-on' : '';
  if (!cover) return `<div class="tm-scene tm-scene-plain${state}" data-slug="${person.slug}">${name}${caption}</div>`;
  const {cutout} = cover, {src, srcset, sizes} = coverSources(cover), face = faceOf(cover), round = value => Math.round(value * 1000) / 1000;
  const source = `${first ? 'src' : 'data-src'}="${escape(src)}" ${first ? 'srcset' : 'data-srcset'}="${escape(srcset)}" sizes="${sizes}" width="${cover.width}" height="${cover.height}" decoding="async"`;
  return `<div class="tm-scene${state}" data-slug="${person.slug}" data-w="${cover.width}" data-h="${cover.height}" data-face="${[face.x, face.y, face.h].map(round).join(',')}"${face.known ? '' : ' data-guess'} style="--photo:url('${escape(sizedPhoto(cover.src, 64))}')"><img class="tm-scene-photo" ${source} alt="${escape(cover.alt)}"${first ? ' fetchpriority="high"' : ''}>${name}${cutout ? `<img class="tm-scene-cut" ${source} alt="" aria-hidden="true" data-mask="${CUTOUTS}${photoId(cover.src)}.png">` : ''}${caption}</div>`;
}

// The menu marks where you are: on «Equipo» itself, not on someone's page.
const header = kind => `<header class="site-header"><a class="brand" href="/" aria-label="Let's Surf Together, inicio"><img class="brand-light" src="/assets/brand/logo-cream.svg" alt="Let's Surf Together" width="774" height="126"><img class="brand-dark" src="/assets/brand/logo-black.svg" alt="" width="774" height="126" aria-hidden="true"></a><a class="lst-header-trip" href="/viajes/">Ver viajes</a><button class="menu-toggle" aria-controls="main-nav" aria-expanded="false" aria-label="Abrir menú"><span></span><span></span></button><nav id="main-nav" aria-label="Navegación principal">${tripsMenu()}<a href="/niveles/">Niveles</a><a href="/conocenos/">Conócenos</a><a href="${TEAM_ROUTE}"${kind ? '' : ' aria-current="page"'}>Equipo</a><a href="/preguntas-frecuentes/">FAQs</a><a class="lst-nav-contact" data-whatsapp="orientacion" href="${whatsapp(GENERAL_QUESTION)}" target="_blank" rel="noopener noreferrer">Hablamos</a></nav></header>`;

// Without JavaScript nothing places the name on the cover, so the page shows its heading and the menu as plain links.
const withoutScript = `<noscript><nav class="static-navigation lst-width" aria-label="Navegación sin JavaScript"><a href="/viajes/">Viajes</a><a href="/niveles/">Niveles</a><a href="/conocenos/">Conócenos</a><a href="${TEAM_ROUTE}">Equipo</a><a href="/preguntas-frecuentes/">FAQs</a></nav><style>body.hp-page .tm-id h1.tm-vh{position:static;width:auto;height:auto;margin:0 0 4px;overflow:visible;clip-path:none}</style></noscript>`;

const page = ({title, description, image, body, kind = ''}) => `<!doctype html>
<html lang="es"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#151513">
<title>${escape(title)}</title><meta name="description" content="${escape(description)}">${image ? `<meta property="og:image" content="${escape(shareCrop(image))}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${escape(image.alt)}">` : ''}
<link rel="preconnect" href="https://cdn.sanity.io"><link rel="preload" href="/assets/fonts/aura.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/home.css"><link rel="stylesheet" href="/homepage.css"><link rel="stylesheet" href="/about.css"><link rel="stylesheet" href="/equipo.css">
</head><body class="home-modern hp-page about-page team-page${kind}"><a class="skip-link" href="#contenido">Saltar al contenido</a>
${header(kind)}
<main id="contenido" tabindex="-1">
${withoutScript}
${body}
</main>
${applyTeamLink(siteFooter(), true)}
<script src="/app.js" type="module"></script><script src="/equipo.js" type="module"></script>
</body></html>
`;

// One departure: the trip on one side, who goes on the other. On someone's own page, the others who go with them.
function outing({trip, departure}, {except} = {}) {
  const crew = departure.crew, others = crew.filter(member => member.slug !== except).map(member => member.name);
  const who = others.length ? `${except ? 'Con' : crew.length > 1 ? 'Van' : 'Va'} ${nameList(others)}` : '';
  return `<li class="tm-out"><a href="/viajes/${trip.slug}/" data-team-trip="${escape(trip.slug)}"><span class="tm-out-trip"><span class="tm-out-date">${escape(compactDepartureDate(departure))}</span><strong>${escape(trip.name)}</strong><span class="tm-out-level">${escape(outingIsFull({trip, departure}) ? 'Completo' : levelLabel(trip))}</span></span><span class="tm-out-crew"><span class="tm-faces">${crew.map(member => faceMarkup(member, 54)).join('')}</span>${who ? `<span class="tm-out-who">${escape(who)}</span>` : ''}</span></a></li>`;
}

function board(list, {id, title, text, except}) {
  if (!list.length) return '';
  return `<section class="tm-board" id="${id}" aria-labelledby="${id}-title"><div class="hp-wrap">
<header class="tm-group-head"><h2 class="ab-h" id="${id}-title">${escape(title)}</h2><p>${escape(text)}</p></header>
<ul class="tm-outs">${list.map(item => outing(item, {except})).join('')}</ul>
</div></section>`;
}

const closing = question => `<section class="hp-close ab-next" aria-labelledby="next-title"><div class="hp-wrap">
<h2 class="hp-h2" id="next-title">Elige viaje y vente</h2>
<p>Si dudas entre dos salidas o quieres saber quién va, escríbenos y te contamos.</p>
<div class="hp-ctas about-actions"><a class="hp-btn" href="/viajes/" data-team-trip="">Ver viajes y fechas</a><a class="hp-btn hp-btn-line" data-whatsapp="equipo" href="${whatsapp(question)}" target="_blank" rel="noopener noreferrer">Preguntar por WhatsApp</a></div>
</div></section>`;

// What the groups that have someone published are called in the title and in the search result.
const SEARCH = {tecnica: ['coaches de surf', 'quién corrige la técnica'], camara: ['fotógrafos', 'quién saca las fotos'], cabeza: ['especialistas', 'quién trabaja el miedo y la respiración'], viaje: ['', 'quién monta los viajes']};

export function renderTeam(people, trips) {
  const groups = Object.entries(PERSON_GROUPS).map(([id, {title}]) => ({id, title, members: people.filter(person => person.group === id)})).filter(({members}) => members.length);
  const trades = groups.map(({id}) => SEARCH[id][0]).filter(Boolean);
  const caption = person => `<div class="tm-scene-caption"><p>${escape(person.name)}, ${escape(inSentence(person.role))}</p><a class="hp-btn" href="${personRoute(person)}" data-team-member="${person.slug}">Conoce a ${escape(person.name)}</a></div>`;
  return page({
    title: trades.length ? `Equipo de LST: ${nameList(trades)}` : 'El equipo de Let’s Surf Together',
    description: `El equipo de los viajes de surf de LST: ${nameList(groups.map(({id}) => SEARCH[id][1]))}.`,
    image: people.find(person => person.cover)?.cover,
    body: `<section class="tm-top" aria-labelledby="team-title">
<div class="tm-stage tm-stage-main" data-under-header>
${people.map((person, i) => scene(person, {first: i === 0, caption: caption(person)})).join('\n')}
${edge}<button class="tm-pause" type="button" hidden aria-label="Parar el pase de fotos"><svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path class="tm-pause-stop" d="M7 5h4v14H7zM13 5h4v14h-4z"/><path class="tm-pause-go" d="M8 5l11 7-11 7z"/></svg></button>
</div>
<div class="tm-roster"><div class="hp-wrap">
<header class="tm-roster-head"><h1 id="team-title">El equipo de LST</h1><p>Coaches, fotógrafos y especialistas. La ficha de cada salida dice quién va.</p></header>
<div class="tm-roster-groups">${groups.map(({id, title, members}) => `<section class="tm-roster-group" aria-labelledby="grupo-${id}"><h2 id="grupo-${id}">${escape(title)}</h2><ul>${members.map(person => `<li><a href="${personRoute(person)}" data-scene="${person.slug}" data-team-member="${person.slug}"${person === people[0] ? ' class="is-on"' : ''}>${escape(person.name)}</a></li>`).join('')}</ul></section>`).join('')}</div>
</div></div>
</section>
${board(outings(trips), {id: 'salidas', title: 'Quién va a cada salida', text: 'Las próximas fechas con equipo confirmado.'})}
${closing('Hola, LST. He visto el equipo y quiero preguntar qué viaje me encaja.')}`,
  });
}

export function renderPerson(person, trips) {
  const list = outings(trips, person.slug), [next] = list, named = person.fullName !== person.name;
  const titles = [`${person.fullName}, ${inSentence(person.role)} en LST`, `${person.fullName} en Let’s Surf Together`, `${person.name} en Let’s Surf Together`];
  const [opening, ...rest] = person.text;
  const photos = person.photos.length ? `<section class="tm-photos${person.photosTitle ? ' tm-photos-work' : ''}" aria-labelledby="fotos-title"><div class="hp-wrap">
<h2 class="ab-h" id="fotos-title">${escape(person.photosTitle ?? `${person.name}, en fotos`)}</h2>
<ul class="tm-photo-grid tm-photo-${person.photos.length}">${person.photos.map(photo => `<li><img src="${escape(sizedPhoto(photo.src, 900))}" srcset="${escape([480, 900, 1400].map(width => `${sizedPhoto(photo.src, width)} ${width}w`).join(', '))}" sizes="(min-width:900px) 33vw, 50vw" alt="${escape(photo.alt)}" width="${photo.width}" height="${photo.height}" loading="lazy" decoding="async" style="object-position:${focusPosition(photo)}"></li>`).join('')}</ul>
</div></section>` : '';
  return page({
    title: titles.find(title => title.length <= 60), // The last one always fits: the cover name is short.
    description: person.line, image: person.cover ?? person.portrait, kind: ' team-profile',
    body: `<section class="tm-stage tm-stage-profile" data-under-header aria-hidden="true">${scene(person, {first: true})}${edge}</section>
<section class="tm-about" aria-label="Sobre ${escape(person.name)}"><div class="hp-wrap">
<header class="tm-id"><h1${named ? '' : ' class="tm-vh"'}>${escape(person.fullName)}</h1><p class="tm-id-role">${escape(person.role)}</p>${person.instagram ? `<a class="tm-ig" data-team-profile href="https://www.instagram.com/${escape(person.instagram)}/" target="_blank" rel="noopener noreferrer">${instagramIcon}<span>@${escape(person.instagram)}</span></a>` : ''}</header>
<div class="tm-bio"><p>${escape(opening)}</p>${rest.length ? `<details class="tm-more"><summary>Seguir leyendo</summary>${rest.map(paragraph => `<p>${escape(paragraph)}</p>`).join('')}</details><script>if(matchMedia('(min-width:720px)').matches)document.querySelector('.tm-more').open=true</script>` : ''}</div>
<aside class="tm-with" aria-labelledby="ayuda-title"><h2 id="ayuda-title">En qué te ayuda</h2><ul>${person.help.map(point => `<li>${escape(point)}</li>`).join('')}</ul>${next ? `<a class="tm-next" href="#viajes">Próximo viaje: ${escape(next.trip.name)}, <span>${escape(compactDepartureDate(next.departure))}</span></a>` : ''}</aside>
</div></section>
${photos}
${board(list, {id: 'viajes', title: `Viaja con ${person.name}`, text: 'Las próximas salidas a las que va.', except: person.slug})}
<p class="tm-back"><a href="${TEAM_ROUTE}">${arrow}<span>Todo el equipo</span></a></p>
${closing(next ? `Hola, LST. Quiero preguntar por un viaje con ${person.name}.` : `Hola, LST. He visto la ficha de ${person.name} y quiero preguntar por un viaje.`)}`,
  });
}

// The entries to the team from pages written by hand. With nobody published they read exactly as before.
function aboutStrip(people) {
  const faces = people.filter(person => person.portrait ?? person.cover), trips = (className = 'hp-btn') => `<a class="${className}" href="/viajes/">Ver viajes y su programa</a>`;
  if (!people.length) return `<p class="ab-team-cta">${trips()}</p>`;
  return `<div class="tm-strip">${faces.length ? `<a class="tm-strip-faces" href="${TEAM_ROUTE}" aria-label="Conoce al equipo de LST">${faces.map(person => faceMarkup(person, 52)).join('')}</a>` : ''}<p class="ab-team-cta"><a class="hp-btn" href="${TEAM_ROUTE}">Conoce al equipo</a>${trips('hp-btn hp-btn-line')}</p></div>`;
}

// «¿Quién viene en el viaje?» is answered only with departures whose team is confirmed.
function faqAnswer(people, trips) {
  const list = outings(trips);
  if (!list.length) return '';
  const said = list.map(({trip, departure}) => `<a href="/viajes/${trip.slug}/">${escape(trip.name)}</a> (${escape(compactDepartureDate(departure))}), con ${escape(nameList(departure.crew.map(member => member.fullName)))}`);
  return `<details><summary>¿Quién viene en el viaje?<span aria-hidden="true"></span></summary><div class="faq-a"><p>La ficha de cada salida dice quién va. Estas ya tienen equipo: ${said.join('; ')}. En <a href="${TEAM_ROUTE}">el equipo de LST</a> los conoces a todos.</p></div></details>`;
}

const REGIONS = {'/conocenos/': ['team-strip', aboutStrip], '/preguntas-frecuentes/': ['team-faq', faqAnswer]};
export const TEAM_REGIONS = Object.freeze(Object.keys(REGIONS));
export function renderTeamRegion(route, html, people, trips) {
  const [name, render] = REGIONS[route], markers = new RegExp(`<!-- ${name}:start -->[\\s\\S]*?<!-- ${name}:end -->`);
  if (!markers.test(html)) throw Error(`Falta la zona del equipo «${name}» en ${route}`);
  return html.replace(markers, () => `<!-- ${name}:start -->${render(people, trips)}<!-- ${name}:end -->`);
}

// «Equipo» next to «Conócenos» in the menu, in its version without JavaScript and in the footer, only while the page exists.
// Idempotent, like the rest of the build helpers.
const MENUS = /<nav (?:id="main-nav"|class="(?:static-navigation|lst-footer-links)[ "])[\s\S]*?<\/nav>/g;
const ABOUT_LINK = /<a href="\/conocenos\/"(?: aria-current="page")?>Conócenos<\/a>/, TEAM_LINK = /<a href="\/equipo\/"(?: aria-current="page")?>Equipo<\/a>/;
export function applyTeamLink(html, published) {
  return html.replace(MENUS, nav => {
    const link = TEAM_LINK.exec(nav)?.[0] ?? `<a href="${TEAM_ROUTE}">Equipo</a>`, clean = nav.replace(TEAM_LINK, '');
    return published ? clean.replace(ABOUT_LINK, about => about + link) : clean;
  });
}

// Every page of the team, by route.
export function teamPages(people, trips) {
  return people.length ? new Map([[TEAM_ROUTE, renderTeam(people, trips)], ...people.map(person => [personRoute(person), renderPerson(person, trips)])]) : new Map();
}

// --- The trip page ---------------------------------------------------------------------------
const tripPhoto = (photo, width) => sizedPhoto(photo.src, width);

// «Con Lucas y Sergio», next to the dates. Only when the same people go on every date.
export function tripCrewFact(trip) {
  const {everyDate: members} = tripCrew(trip);
  if (!members.length) return '';
  return `<div class="trip-meta-crew"><dt class="visually-hidden">Equipo</dt><dd><a href="#equipo-viaje"><span class="tm-faces">${members.map(member => faceMarkup(member, 34)).join('')}</span><span>Con ${escape(nameList(members.map(member => member.name)))}</span></a></dd></div>`;
}

// «Quién viene contigo»: each person says only what was written for this trip.
export function tripCrewBlock(trip) {
  const {members, shared} = tripCrew(trip);
  if (!members.length) return '';
  const card = (member, i) => {
    const {photo, portrait} = member, dates = shared ? '' : `<p class="coach-dates">${escape(nameList(member.departures.map(compactDepartureDate)))}</p>`;
    const media = photo
      ? `<figure class="coach-photo"><img src="${escape(tripPhoto(photo, 1100))}" alt="${escape(photo.alt)}" width="1000" height="900" loading="lazy" decoding="async" style="object-position:${focusPosition(photo)}">${portrait ? `<img class="coach-portrait" src="${escape(faceCrop(portrait, 240))}" alt="" width="120" height="120" loading="lazy" decoding="async">` : ''}</figure>`
      : `<figure class="coach-photo"><span class="coach-empty" aria-hidden="true">${escape(member.name[0])}</span></figure>`;
    return `<article class="coach" aria-labelledby="coach-${i}-name">${media}<div class="coach-copy"><p class="coach-role">${escape(member.role)}</p><h4 id="coach-${i}-name">${escape(member.fullName)}</h4>${dates}${member.line ? `<p>${escape(member.line)}</p>` : ''}${member.points.length ? `<ul class="coach-focus">${member.points.map(point => `<li>${escape(point)}</li>`).join('')}</ul>` : ''}<a class="coach-more" href="${personRoute(member)}" data-team-member="${member.slug}">Conoce a ${escape(member.name)} ${arrow}</a></div></article>`;
  };
  // Two people who go together share one strip of photos joined by a «+». Otherwise each one has their row.
  const [one, two] = members, pair = members.length === 2 && one.slug !== two.slug && String(one.departures.map(({id}) => id)) === String(two.departures.map(({id}) => id));
  return `<section class="trip-block trip-coaches" id="equipo-viaje" aria-labelledby="coaches-title"><div class="coaches-intro"><h3 id="coaches-title">Quién viene contigo</h3>${trip.team?.text ? `<p>${escape(trip.team.text)}</p>` : ''}</div><div class="coaches-grid coaches-${pair ? 2 : 1}">${members.map(card).join(pair ? '<span class="coaches-plus" aria-hidden="true">+</span>' : '')}</div><a class="text-link" href="${TEAM_ROUTE}">Todo el equipo de LST ${arrow}</a></section>`;
}
