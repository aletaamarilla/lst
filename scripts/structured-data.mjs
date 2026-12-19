// Social preview tags and schema.org JSON-LD for every public page.
// Both are written between markers so the versioned output can be rebuilt idempotently.
import {departuresFor} from './trip-model.mjs';
import {shareCrop} from './team-photo.mjs';

export const organization = Object.freeze({
  name: 'Let’s Surf Together',
  alternateName: 'LST',
  email: 'info@letsurftogether.com',
  telephone: '+34648189257',
  locality: 'Bilbao',
  country: 'ES',
  sameAs: ['https://www.instagram.com/letsurftogether/'],
  description: 'Let’s Surf Together (LST) organiza viajes de surf en grupo por niveles, de iniciación a avanzado, con clases, coaching, videoanálisis y convivencia. También diseña viajes de surf a medida para empresas, colegios, grupos de amigos y familias, y con creadores de contenido y especialistas para su comunidad. Con base en Bilbao, en marcha desde finales de 2024.',
  // From Conócenos: Lucas started LST, which launched at the end of 2024.
  founder: 'Lucas',
  foundingDate: '2024',
});

const DEFAULT_IMAGE = '/assets/og-default.jpg';
// Pages whose preview should be their own hero photo, cropped to 1200×630.
const PAGE_IMAGES = {
  '/': '/assets/og-home.jpg',
  '/grupos-y-empresas/': '/assets/og-grupos-y-empresas.jpg',
  '/organiza-tu-viaje/': '/assets/og-organiza-tu-viaje.jpg',
  '/prepara-tu-viaje/': '/assets/og-prepara-tu-viaje.jpg',
};
const sections = {
  '/viajes/': 'Viajes', '/niveles/': 'Niveles', '/conocenos/': 'Conócenos', '/preguntas-frecuentes/': 'Preguntas frecuentes',
  '/prepara-tu-viaje/': 'Prepara tu viaje', '/equipo/': 'Equipo',
  '/organiza-tu-viaje/': 'Organiza tu propio viaje', '/grupos-y-empresas/': 'Grupos y empresas',
  '/aviso-legal/': 'Aviso legal', '/condiciones/': 'Condiciones', '/privacidad/': 'Privacidad', '/cookies/': 'Cookies',
};
const availability = {available: 'InStock', last_places: 'LimitedAvailability', full: 'SoldOut', enquiry: 'InStock'};

const decode = value => value.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&nbsp;/g, ' ');
const escapeAttr = value => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const plain = html => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const absolute = (url, site) => /^https?:\/\//.test(url) ? url : `${site.origin}${url}`;
const title = html => plain(/<title>([\s\S]*?)<\/title>/.exec(html)?.[1] ?? '');
const description = html => decode(/<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? '');

// FAQs are written as <details><summary>Question<span>+</span></summary>Answer</details>,
// or, on the custom-trip landings, as chat bubbles: <dl class="am-qa"><dt>Question</dt><dd>Answer</dd></dl>.
export function faqsFrom(html) {
  const folded = [...html.matchAll(/<details[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)]
    .map(([, q, a]) => [q.replace(/<span[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/span>/g, ''), a]);
  const bubbles = [...html.matchAll(/<dl class="am-qa">([\s\S]*?)<\/dl>/g)]
    .flatMap(([, list]) => [...list.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g)].map(([, q, a]) => [q, a]));
  return [...folded, ...bubbles].map(([q, a]) => [plain(q), plain(a)]).filter(([q, a]) => q.endsWith('?') && a);
}

// The custom-trip landings sell a service, not a dated trip: what it is and for whom.
// Where it can go is read from the page itself, so the schema never promises a place the page doesn't show.
const services = {
  '/grupos-y-empresas/': {name: 'Viajes de surf a medida para grupos y empresas', serviceType: 'Viaje de surf a medida para grupos',
    audience: ['Empresas (team building)', 'Colegios y universidades', 'Clubs', 'Grupos de amigos', 'Familias']},
  '/organiza-tu-viaje/': {name: 'Viajes de surf organizados con creadores y especialistas', serviceType: 'Viaje de surf a medida para comunidades',
    audience: ['Creadores de contenido', 'Profesores de yoga y de respiración', 'Especialistas en nutrición y entrenamiento', 'Fotógrafos y videógrafos', 'Escuelas de surf']},
};
const placesFrom = html => [...html.matchAll(/<li class="am-place">[\s\S]*?<span class="am-place-name">([\s\S]*?)<\/span>/g)].map(([, name]) => plain(name));

function serviceNode(route, html, site) {
  const {name, serviceType, audience} = services[route];
  return {'@type': 'Service', '@id': `${site.origin}${route}#servicio`, name, serviceType, description: description(html), url: `${site.origin}${route}`,
    provider: {'@id': `${site.origin}/#organization`}, audience: audience.map(audienceType => ({'@type': 'Audience', audienceType})),
    areaServed: placesFrom(html).map(place => ({'@type': 'Place', name: place}))};
}

// A person is one entity on the whole site: their page defines it and everything else points at it.
// «affiliation», not «worksFor»: some of them only collaborate.
const personId = (slug, site) => `${site.origin}/equipo/${slug}/#persona`;
function personNode(person, site) {
  const photo = person.portrait ?? person.cover;
  return {'@type': 'Person', '@id': personId(person.slug, site), name: person.fullName, ...(person.fullName !== person.name ? {alternateName: person.name} : {}),
    jobTitle: person.role, description: person.line, url: `${site.origin}/equipo/${person.slug}/`, ...(photo ? {image: shareCrop(photo)} : {}),
    ...(person.instagram ? {sameAs: [`https://www.instagram.com/${person.instagram}/`]} : {}), affiliation: {'@id': `${site.origin}/#organization`}};
}
const personLink = ({slug, fullName}, site) => ({'@type': 'Person', '@id': personId(slug, site), name: fullName, url: `${site.origin}/equipo/${slug}/`});

function teamNode(people, html, site) {
  const url = `${site.origin}/equipo/`;
  return {'@type': 'CollectionPage', '@id': `${url}#pagina`, url, name: title(html), description: description(html), inLanguage: 'es-ES', about: {'@id': `${site.origin}/#organization`},
    mainEntity: {'@type': 'ItemList', numberOfItems: people.length, itemListElement: people.map((person, i) => ({'@type': 'ListItem', position: i + 1, item: personNode(person, site)}))}};
}

function organizationNode(site, people) {
  // The founder has a page of their own once it is published.
  const founder = people.find(person => person.name === organization.founder);
  return {'@type': 'Organization', '@id': `${site.origin}/#organization`, name: organization.name, alternateName: organization.alternateName,
    url: `${site.origin}/`, logo: `${site.origin}/assets/brand/logo-black.svg`, image: `${site.origin}${DEFAULT_IMAGE}`,
    description: organization.description, foundingDate: organization.foundingDate, founder: founder ? personLink(founder, site) : {'@type': 'Person', name: organization.founder},
    email: organization.email, telephone: organization.telephone,
    address: {'@type': 'PostalAddress', addressLocality: organization.locality, addressCountry: organization.country},
    sameAs: organization.sameAs,
    contactPoint: {'@type': 'ContactPoint', contactType: 'customer service', telephone: organization.telephone, email: organization.email, availableLanguage: ['es']}};
}

function breadcrumb(route, name, site) {
  const items = [{name: 'Inicio', path: '/'}];
  if (route.startsWith('/viajes/') && route !== '/viajes/') items.push({name: 'Viajes', path: '/viajes/'});
  if (route.startsWith('/equipo/') && route !== '/equipo/') items.push({name: 'Equipo', path: '/equipo/'});
  items.push({name, path: route});
  return {'@type': 'BreadcrumbList', itemListElement: items.map((item, i) => ({'@type': 'ListItem', position: i + 1, name: item.name, item: `${site.origin}${item.path}`}))};
}

function tripNode(trip, route, html, site) {
  const departures = trip.state === 'confirmed' ? departuresFor(trip) : [];
  const levels = [...trip.levels].sort();
  return {'@type': 'TouristTrip', '@id': `${site.origin}${route}#viaje`, name: `Viaje de surf a ${trip.name}`, url: `${site.origin}${route}`,
    description: plain(trip.destinationDescription || trip.intro || '') || description(html),
    ...(trip.hero ? {image: trip.hero} : {}),
    touristType: `Surfistas de nivel ${levels.length > 1 ? `${levels[0]} a ${levels.at(-1)}` : levels[0]} (escala LST de 1 a 4)`,
    ...(trip.place ? {itinerary: {'@type': 'Place', name: `${trip.place}`}} : {}),
    provider: {'@id': `${site.origin}/#organization`},
    ...(departures.length ? {offers: departures.filter(d => Number.isFinite(d.price)).map(d => ({'@type': 'Offer',
      name: `${trip.name} · ${d.date}`, price: d.price, priceCurrency: 'EUR', url: `${site.origin}${route}`,
      availability: `https://schema.org/${availability[d.availability ?? trip.availability] ?? 'InStock'}`,
      ...(d.earlyBird ? {priceValidUntil: d.earlyBird.until} : {}),
      ...(d.start ? {validThrough: d.start} : {})}))} : {}),
    ...(departures.length ? {subTrip: departures.map(d => ({'@type': 'Trip', name: `${trip.name} · ${d.date}`, departureTime: d.start, arrivalTime: d.end,
      ...(d.crew?.length ? {provider: [{'@id': `${site.origin}/#organization`}, ...d.crew.map(member => personLink(member, site))]} : {})}))} : {})};
}

export function structuredData(route, html, trips, site, people = []) {
  const graph = [organizationNode(site, people)];
  if (route === '/') graph.push({'@type': 'WebSite', '@id': `${site.origin}/#website`, name: organization.name, url: `${site.origin}/`, inLanguage: 'es-ES', publisher: {'@id': `${site.origin}/#organization`}});
  const slug = /^\/viajes\/([^/]+)\/$/.exec(route)?.[1];
  const trip = slug && trips.find(t => t.slug === slug);
  if (trip) graph.push(tripNode(trip, route, html, site), breadcrumb(route, trip.name, site));
  else if (sections[route]) graph.push(breadcrumb(route, sections[route], site));
  if (route === '/equipo/') graph.push(teamNode(people, html, site));
  const person = people.find(({slug: own}) => route === `/equipo/${own}/`);
  if (person) graph.push({'@type': 'ProfilePage', '@id': `${site.origin}${route}#pagina`, url: `${site.origin}${route}`, name: title(html), inLanguage: 'es-ES', mainEntity: {'@id': personId(person.slug, site)}},
    personNode(person, site), breadcrumb(route, person.fullName, site));
  if (services[route]) graph.push(serviceNode(route, html, site));
  // Trip pages also use <details> for other blocks: take their FAQs from Sanity.
  const faqs = trip ? (trip.faqs ?? []).map(([q, a]) => [plain(q), plain(a)]).filter(([q, a]) => q && a) : faqsFrom(html);
  if (faqs.length) graph.push({'@type': 'FAQPage', '@id': `${site.origin}${route}#faq`, url: `${site.origin}${route}`,
    mainEntity: faqs.map(([q, a]) => ({'@type': 'Question', name: q, acceptedAnswer: {'@type': 'Answer', text: a}}))});
  return {'@context': 'https://schema.org', '@graph': graph};
}

// Pages that only lack social tags get them from <title>, the description and a default photo.
export function socialTags(html, route, site) {
  const has = property => new RegExp(`<meta property="${property}"`).test(html);
  const tags = [];
  if (!has('og:title')) tags.push(['og:title', title(html)]);
  if (!has('og:description') && description(html)) tags.push(['og:description', description(html)]);
  if (!has('og:image')) tags.push(['og:image', absolute(PAGE_IMAGES[route] ?? DEFAULT_IMAGE, site)], ['og:image:width', '1200'], ['og:image:height', '630']);
  if (!has('og:url')) tags.push(['og:url', `${site.origin}${route}`]);
  if (!has('og:type')) tags.push(['og:type', /^\/equipo\/[^/]+\/$/.test(route) ? 'profile' : 'website']);
  if (!has('og:site_name')) tags.push(['og:site_name', organization.name]);
  if (!has('og:locale')) tags.push(['og:locale', 'es_ES']);
  const meta = tags.map(([p, c]) => `<meta property="${p}" content="${escapeAttr(c)}">`).join('');
  return `${meta}${/<meta name="twitter:card"/.test(html) ? '' : '<meta name="twitter:card" content="summary_large_image">'}`;
}

const region = /<!-- seo:start -->[\s\S]*?<!-- seo:end -->/;
export function applyStructuredData(html, route, trips, site, {public: isPublic, people = []}) {
  const clean = html.replace(region, '');
  if (!isPublic) return clean;
  const json = JSON.stringify(structuredData(route, clean, trips, site, people)).replace(/</g, '\\u003c');
  const block = `<!-- seo:start -->${socialTags(clean, route, site)}<script type="application/ld+json">${json}</script><!-- seo:end -->`;
  if (!clean.includes('</head>')) throw Error(`Falta </head> en ${route}`);
  return clean.replace('</head>', () => `${block}</head>`); // A function: «$» in a text is not a pattern.
}
