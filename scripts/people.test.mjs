// The LST team: the records of Sanity, and who goes on each departure.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {adaptPeople, departureCrew, nameList, outings, photoId, tripCrew, withCrew} from './people.mjs';
import {adaptTrips} from './sanity-trips.mjs';
import {readPublishedPeople, readPublishedTrips} from './sanity.mjs';
import {prepareDrafts} from './import-departures.mjs';

// Invented people: the real ones are the client's to change.
const image = (id, extra = {}) => ({url: `https://cdn.sanity.io/images/q5bj2rn2/production/${id}-1500x1000.jpg`, width: 1500, height: 1000, alt: `Foto ${id}`, ...extra});
const record = (name, extra = {}) => ({_updatedAt: '2026-12-19T00:00:00Z', name, slug: {current: name.toLowerCase()}, visible: true, group: 'tecnica', position: 1, role: 'Coach de surf',
  line: `Frase de ${name}.`, help: ['Te corrige'], text: `Primer párrafo de ${name}.\n\nSegundo.`, cover: image(`${name.toLowerCase()}portada`), ...extra});
const quiet = () => {};
const people = (...records) => adaptPeople(records, {}, quiet);
const base = prepareDrafts(JSON.parse(await readFile('docs/sanity/2026-10-23/salidas.json', 'utf8')))[0];
const tripWith = (...crews) => {
  const doc = structuredClone({...base, _id: base._id.slice(7)}), [first] = doc.departures;
  delete first.brevoValue;
  doc.departures = crews.map((crew, i) => ({...first, _key: `s${i}`, start: `2027-0${i + 2}-10`, end: `2027-0${i + 2}-17`, crew}));
  return adaptTrips([doc]);
};
const goes = (person, extra = {}) => ({person, role: 'Coordina el viaje', ...extra});

test('a record becomes what the pages need', () => {
  const [ada] = people(record('Ada', {fullName: 'Ada Ola', instagram: 'ada.ola', photos: [image('una')], cover: image('adaportada', {hotspot: {x: .61234, y: .3, width: .2, height: .4}})}));
  assert.deepEqual({slug: ada.slug, name: ada.name, fullName: ada.fullName, group: ada.group, instagram: ada.instagram}, {slug: 'ada', name: 'Ada', fullName: 'Ada Ola', group: 'tecnica', instagram: 'ada.ola'});
  assert.deepEqual(ada.text, ['Primer párrafo de Ada.', 'Segundo.']);
  assert.deepEqual(ada.cover.focus, [.612, .3, .2, .4]);
  assert.equal(people(record('Bea'))[0].fullName, 'Bea');
});

test('people come out by group, then by their number, then by name', () => {
  const order = people(record('Zoe', {group: 'viaje'}), record('Carla', {position: 2}), record('Bea', {position: 2}), record('Ada', {position: undefined}), record('Dani', {group: 'camara'}), record('Lucas')).map(person => person.name);
  assert.deepEqual(order, ['Lucas', 'Bea', 'Carla', 'Ada', 'Dani', 'Zoe']);
});

test('a record with a mistake is left out with a warning, and the rest are published', () => {
  const bad = [{name: 'Nombre demasiado largo'}, {slug: {current: 'Con Espacio'}}, {slug: undefined}, {group: 'otro'}, {role: ' '}, {role: 'x'.repeat(41)}, {line: ''}, {line: 'x'.repeat(161)},
    {help: []}, {help: ['1', '2', '3', '4']}, {text: ' '}, {instagram: '@ada'}, {cover: image('x', {alt: ''})}, {cover: image('x', {url: 'https://example.com/a-1x1.jpg'})}, {photos: [image('x', {alt: ' '})]}];
  for (const extra of bad) {
    const warnings = [];
    assert.deepEqual(adaptPeople([record('Ada', extra), record('Bea', {cover: undefined})], {}, message => warnings.push(message)).map(person => person.name), ['Bea'], JSON.stringify(extra));
    assert.equal(warnings.length, 1, JSON.stringify(extra));
  }
});

test('two people with the same address: the last one edited is shown', () => {
  const warnings = [];
  const found = adaptPeople([record('Antigua', {slug: {current: 'ada'}, cover: undefined}), record('Nueva', {slug: {current: 'ada'}, cover: undefined, _updatedAt: '2027-01-01T00:00:00Z'})], {}, message => warnings.push(message));
  assert.deepEqual(found.map(person => person.name), ['Nueva']);
  assert.match(warnings[0], /Antigua/);
});

test('a cover only takes the cut-out made from that very photo', () => {
  const cutout = {w: 1500, h: 1000, face: [.4, .2, .1, .2]}, warnings = [], warn = message => warnings.push(message);
  const id = photoId(image('adaportada').url);
  assert.deepEqual(adaptPeople([record('Ada')], {[id]: cutout}, warn)[0].cover.cutout, cutout);
  assert.equal(warnings.length, 0);
  assert.equal(adaptPeople([record('Ada', {cover: image('otrafoto')})], {[id]: cutout}, warn)[0].cover.cutout, undefined);
  assert.match(warnings[0], /sin recorte \(Ada\)/);
});

test('«Quién va» keeps one or two people and drops what is wrong without stopping', () => {
  const warnings = [], crew = value => departureCrew(value, 'Viaje', message => warnings.push(message)).map(member => member.person);
  assert.deepEqual(crew(undefined), []);
  assert.deepEqual(crew([goes('ada')]), ['ada']);
  assert.deepEqual(crew([goes('ada'), goes('bea')]), ['ada', 'bea']);
  assert.equal(warnings.length, 0);
  assert.deepEqual(crew([goes('ada'), goes('bea'), goes('carla')]), ['ada', 'bea']);
  assert.deepEqual(crew([goes(null), goes('ada', {role: ''}), goes('bea'), goes('bea')]), ['bea']);
  assert.equal(warnings.length, 4);
});

test('a trip only says what was written for that trip, never the profile', () => {
  const [trip] = withCrew(tripWith([goes('ada')]), people(record('Ada', {action: image('accion')})));
  const [member] = tripCrew(trip).members;
  assert.equal(member.role, 'Coordina el viaje');
  assert.equal(member.line, undefined);
  assert.deepEqual(member.points, []);
  assert.match(member.photo.src, /accion/);
  assert.match(member.portrait.src, /adaportada/);
  assert.doesNotMatch(JSON.stringify(trip), /Te corrige|Frase de Ada|Primer párrafo/);
});

test('someone hidden drops out of the trip and the trip is still published', () => {
  const trips = tripWith([goes('ada'), goes('bea')]);
  assert.deepEqual(tripCrew(withCrew(trips, people(record('Ada', {visible: false}), record('Bea')))[0]).members.map(member => member.name), ['Bea']);
  const [none] = withCrew(trips, []);
  assert.equal(none.departures[0].crew, undefined);
  assert.deepEqual(tripCrew(none), {members: [], shared: false, everyDate: []});
});

test('nobody is promised what was written for another date', () => {
  const ids = ({members, ...rest}) => [members.map(member => [member.name, member.role, member.departures.map(departure => departure.id)]), rest.shared, rest.everyDate.map(member => member.name)];
  const team = people(record('Ada'));
  const [trip] = withCrew(tripWith([goes('ada')], [goes('ada', {role: 'Coach', line: 'Graba cada sesión.', points: ['Videoanálisis diario']})]), team);
  assert.deepEqual(ids(tripCrew(trip)), [[['Ada', 'Coordina el viaje', ['s0']], ['Ada', 'Coach', ['s1']]], false, ['Ada']]);
  assert.equal(tripCrew(trip).members[0].line, undefined);
  assert.deepEqual(tripCrew(trip).members[0].points, []);
  // The same words on both dates: once, and a comma in the role changes nothing.
  const role = 'Coordina el viaje, coach de surf';
  assert.deepEqual(ids(tripCrew(withCrew(tripWith([goes('ada', {role})], [goes('ada', {role})]), team)[0])), [[['Ada', role, ['s0', 's1']]], true, ['Ada']]);
});

test('dates with different people stay on one page and each person keeps their dates', () => {
  const trips = withCrew(tripWith([goes('ada'), goes('bea')], [goes('ada', {role: 'Coach'})]), people(record('Ada'), record('Bea')));
  assert.equal(trips.length, 1);
  const {members, shared, everyDate} = tripCrew(trips[0]);
  assert.equal(shared, false);
  assert.deepEqual(everyDate, []);
  assert.deepEqual(members.map(member => [member.name, member.role, member.departures.map(departure => departure.id)]), [['Ada', 'Coordina el viaje', ['s0']], ['Bea', 'Coordina el viaje', ['s0']], ['Ada', 'Coach', ['s1']]]);
  assert.equal(tripCrew(withCrew(tripWith([goes('ada')], [goes('ada')]), people(record('Ada')))[0]).shared, true);
  assert.deepEqual(outings(trips).map(({departure}) => departure.id), ['s0', 's1']);
  assert.deepEqual(outings(trips, 'bea').map(({departure}) => departure.id), ['s0']);
});

test('names read as a Spanish sentence', () => {
  assert.equal(nameList(['Lucas']), 'Lucas');
  assert.equal(nameList(['Lucas', 'Inés']), 'Lucas e Inés');
});

test('Sanity is asked only for published people, and each departure brings the address of who goes', async () => {
  const asked = [];
  const fetchImpl = async url => { asked.push(new URL(url)); return {ok: true, json: async () => ({result: []})}; };
  await readPublishedPeople({env: {}, fetchImpl});
  await readPublishedTrips({env: {}, fetchImpl});
  assert.ok(asked.every(url => url.searchParams.get('perspective') === 'published'));
  assert.match(asked[0].searchParams.get('query'), /_type == "person" && !\(_id in path\("drafts\.\*\*"\)\)/);
  assert.match(asked[1].searchParams.get('query'), /"person": person->slug\.current/);
});
