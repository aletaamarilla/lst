// The LST team. Each person is a record in Sanity («Persona del equipo»); each departure says who goes («Quién va»).
// This module turns both into what the pages need: render-team.mjs writes the team pages and render-trips.mjs the trips.
// A record with a mistake is left out with a warning: it must never stop the trips from being published.
import {PERSON_GROUPS, PERSON_LIMITS, instagramProblem, personFullNameProblem, personHelpProblem, personLineProblem, personNameProblem, personRoleProblem, personSlugProblem, personTextProblem} from './person-rules.mjs';
import {departuresFor, isFull} from './trip-model.mjs';

export {PERSON_GROUPS};

const PHOTOS = 'https://cdn.sanity.io/images/q5bj2rn2/production/';
export const CUTOUTS = '/assets/equipo/recortes/';
const clean = value => String(value ?? '').trim();
const oneLine = value => clean(value).replace(/\s+/g, ' ');
const texts = value => (Array.isArray(value) ? value : []).map(clean).filter(Boolean);

// The same asset always has the same id: a new photo never takes the cut-out of the old one.
export const photoId = src => /\/([a-z0-9]+-\d+x\d+)\.[a-z0-9]+$/i.exec(src ?? '')?.[1] ?? '';

function photoProblem(photo, what) {
  if (!photo) return '';
  if (!clean(photo.url).startsWith(PHOTOS) || !photoId(photo.url) || !(photo.width > 0) || !(photo.height > 0)) return `${what} no es una imagen publicada`;
  return clean(photo.alt) ? '' : `falta la descripción de ${what}`;
}

function photoFrom(photo) {
  if (!photo) return null;
  const spot = photo.hotspot, number = (value, fallback) => Number.isFinite(value) && value >= 0 && value <= 1 ? Math.round(value * 1000) / 1000 : fallback;
  return {src: clean(photo.url), alt: clean(photo.alt), width: photo.width, height: photo.height,
    // Centre and size of the circle the editor draws on the face, as fractions of the photo.
    ...(spot ? {focus: [number(spot.x, .5), number(spot.y, .5), number(spot.width, 1), number(spot.height, 1)]} : {})};
}

function problem(doc) {
  if (!Object.hasOwn(PERSON_GROUPS, doc.group ?? '')) return 'falta elegir qué hace';
  if (JSON.stringify(doc).includes('[PENDIENTE')) return 'queda un «[PENDIENTE» sin resolver';
  return personTextProblem(doc.text) || personFullNameProblem(doc.fullName) || personNameProblem(doc.name) || personSlugProblem(doc.slug?.current) || personRoleProblem(doc.role) || personLineProblem(doc.line)
    || personHelpProblem(doc.help) || instagramProblem(doc.instagram)
    || photoProblem(doc.cover, 'la foto de portada') || photoProblem(doc.portrait, 'el retrato') || photoProblem(doc.action, 'la foto en acción')
    || (doc.photos ?? []).map(photo => photoProblem(photo, 'una de las fotos')).find(Boolean) || '';
}

// People in page order: by group, then by the number set in Studio, then by name.
// `cutouts` is recortes.json: what scripts/team-cutouts.mjs found in each cover photo.
export function adaptPeople(docs, cutouts = {}, warn = console.warn) {
  const found = new Map();
  const recent = [...docs ?? []].sort((a, b) => String(b._updatedAt ?? '').localeCompare(String(a._updatedAt ?? '')));
  for (const doc of recent) {
    if (doc.visible === false) continue;
    const who = clean(doc.name) || 'sin nombre', wrong = problem(doc);
    if (wrong) { warn(`Persona del equipo sin publicar (${who}): ${wrong}`); continue; }
    if (found.has(doc.slug.current)) { warn(`Persona del equipo sin publicar (${who}): otra persona ya usa la dirección /equipo/${doc.slug.current}/`); continue; }
    const cover = photoFrom(doc.cover), portrait = photoFrom(doc.portrait), action = photoFrom(doc.action);
    const cutout = cover && cutouts[photoId(cover.src)];
    if (cover && !cutout) warn(`Portada sin recorte (${who}): sale sin el efecto de profundidad. Ejecuta npm run equipo:recortes en un Mac.`);
    found.set(doc.slug.current, {position: Number.isFinite(doc.position) ? doc.position : 99, person: {
      slug: doc.slug.current, name: clean(doc.name), fullName: clean(doc.fullName) || clean(doc.name), group: doc.group, role: oneLine(doc.role), line: oneLine(doc.line),
      help: texts(doc.help), text: clean(doc.text).split(/\n\s*\n/).map(paragraph => paragraph.replace(/\s+/g, ' ').trim()).filter(Boolean),
      ...(clean(doc.instagram) ? {instagram: clean(doc.instagram)} : {}),
      ...(cover ? {cover: {...cover, ...(cutout ? {cutout} : {})}} : {}), ...(portrait ? {portrait} : {}), ...(action ? {action} : {}),
      photos: (doc.photos ?? []).slice(0, PERSON_LIMITS.photos).map(photoFrom), ...(clean(doc.photosTitle) ? {photosTitle: clean(doc.photosTitle)} : {}),
    }});
  }
  const groups = Object.keys(PERSON_GROUPS);
  return [...found.values()].sort((a, b) => groups.indexOf(a.person.group) - groups.indexOf(b.person.group) || a.position - b.position || a.person.name.localeCompare(b.person.name, 'es')).map(({person}) => person);
}

// «Quién va» of one departure, as Sanity returns it: {person: slug, role, line, points}.
export function departureCrew(value, where, warn = console.warn) {
  const crew = [];
  for (const member of Array.isArray(value) ? value : []) {
    const person = clean(member?.person), role = clean(member?.role);
    if (!person) { warn(`«Quién va» en ${where}: hay una persona sin elegir o sin publicar`); continue; }
    if (!role) { warn(`«Quién va» en ${where}: falta qué hace ${person} en este viaje`); continue; }
    if (crew.some(other => other.person === person)) { warn(`«Quién va» en ${where}: ${person} está dos veces`); continue; }
    if (crew.length === PERSON_LIMITS.crew) { warn(`«Quién va» en ${where}: como máximo ${PERSON_LIMITS.crew} personas; ${person} no sale`); continue; }
    crew.push({person, role, ...(clean(member.line) ? {line: oneLine(member.line)} : {}), points: texts(member.points).slice(0, PERSON_LIMITS.crewPoints)});
  }
  return crew;
}

// Puts name and photos on the people of each departure. Someone hidden or with a mistake drops out of every trip.
// The trip says only what was written for that trip: the line and the points of the profile are never borrowed.
export function withCrew(trips, people) {
  const bySlug = new Map(people.map(person => [person.slug, person]));
  return trips.map(trip => ({...trip, departures: trip.departures.map(({crew, ...departure}) => {
    const members = (crew ?? []).flatMap(({person: slug, ...said}) => {
      const person = bySlug.get(slug);
      if (!person) return [];
      const {name, fullName, cover, portrait, action} = person;
      return [{slug, name, fullName, ...said, ...(action ?? cover ? {photo: action ?? cover} : {}), ...(portrait ?? cover ? {portrait: portrait ?? cover} : {})}];
    });
    return members.length ? {...departure, crew: members} : departure;
  })}));
}

// Who goes on this trip and what they do, with the departures it was written for. Someone with the same words on
// several dates appears once; with different ones, once for each: nobody is promised what was written for another date.
// `shared` is false when not everything applies to every date: then each entry needs its dates.
// `everyDate` is the team, once each, when the same people go on every date.
export function tripCrew(trip) {
  const departures = trip.state === 'confirmed' ? departuresFor(trip) : [], members = new Map();
  for (const departure of departures) for (const member of departure.crew ?? []) {
    const job = JSON.stringify([member.slug, member.role, member.line, member.points]), known = members.get(job);
    if (known) known.departures.push(departure);
    else members.set(job, {...member, departures: [departure]});
  }
  const list = [...members.values()], once = [...new Map(list.map(member => [member.slug, member])).values()];
  const always = once.every(({slug}) => departures.every(departure => departure.crew?.some(member => member.slug === slug)));
  return {members: list, shared: list.length > 0 && list.every(member => member.departures.length === departures.length), everyDate: always ? once : []};
}

// Upcoming departures with a confirmed team, soonest first. With a slug, only that person's.
export function outings(trips, slug) {
  return trips.filter(trip => trip.state === 'confirmed').flatMap(trip => departuresFor(trip).map(departure => ({trip, departure})))
    .filter(({departure}) => departure.crew?.some(member => !slug || member.slug === slug))
    .sort((a, b) => a.departure.start.localeCompare(b.departure.start));
}
export const outingIsFull = ({trip, departure}) => isFull(trip) || isFull(departure);

const conjunction = new Intl.ListFormat('es', {type: 'conjunction'});
export const nameList = names => conjunction.format(names);
