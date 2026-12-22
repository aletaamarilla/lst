// The pages of the LST team, what the trips say about who goes, and what search engines and the report get to know.
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {access, mkdtemp, readFile, rm} from 'node:fs/promises';
import {buildSite} from './build.mjs';
import {adaptPeople, photoId, withCrew} from './people.mjs';
import {TEAM_REGIONS, applyTeamLink, renderPerson, renderTeam, renderTeamRegion, teamPages, tripCrewBlock} from './render-team.mjs';
import {faceCrop, shareCrop} from './team-photo.mjs';
import {renderTrip} from './render-trips.mjs';
import {adaptTrips} from './sanity-trips.mjs';
import {prepareDrafts} from './import-departures.mjs';
import {structuredData, applyStructuredData} from './structured-data.mjs';
import {llmsTxt} from './llms.mjs';
import {analyticsPage} from './analytics.mjs';
import {sitemapXml} from './site-meta.mjs';

// Invented people: the real ones are the client's to change.
const image = (id, extra = {}) => ({url: `https://cdn.sanity.io/images/q5bj2rn2/production/${id}-1500x1000.jpg`, width: 1500, height: 1000, alt: `Foto de ${id}`, ...extra});
const record = (name, extra = {}) => ({_updatedAt: '2026-12-19T00:00:00Z', name, slug: {current: name.toLowerCase()}, visible: true, group: 'tecnica', position: 1, role: 'Coach de surf',
  line: `Frase de ${name}.`, help: [`Punto de ${name}`], text: `Primer párrafo de ${name}.\n\nSegundo.`, cover: image(`${name.toLowerCase()}portada`), ...extra});
const quiet = () => {};
const cutout = {w: 1500, h: 1000, face: [.4, .2, .1, .2], box: [.2, .1, .5, .9]};
const people = (...records) => adaptPeople(records, {[photoId(image('adaportada').url)]: cutout}, quiet);
const base = prepareDrafts(JSON.parse(await readFile('docs/sanity/2026-10-23/salidas.json', 'utf8')))[0];
const tripDoc = (...crews) => {
  const doc = structuredClone({...base, _id: base._id.slice(7)}), [first] = doc.departures;
  delete first.brevoValue;
  doc.departures = crews.map((crew, i) => ({...first, _key: `s${i}`, start: `2027-0${i + 2}-10`, end: `2027-0${i + 2}-17`, crew}));
  return doc;
};
const goes = (person, extra = {}) => ({person, role: 'Coordina el viaje', ...extra});
const site = {origin: 'https://www.example.com', indexable: true};
const count = (html, text) => html.split(text).length - 1;
const ada = record('Ada', {fullName: 'Ada Ola', instagram: 'ada.ola'}), bea = record('Bea', {role: 'Fotógrafa', group: 'camara', cover: undefined}), team = people(ada, bea);
const trips = withCrew(adaptTrips([tripDoc([goes('ada', {line: 'Va con vosotros.', points: ['Coordina']}), goes('bea')])]), team);

test('the team page shows everyone once, in their group, as plain links', () => {
  const html = renderTeam(team, trips);
  assert.equal(count(html, '<h1'), 1);
  assert.deepEqual([...html.matchAll(/data-scene="([^"]+)"/g)].map(([, slug]) => slug), ['ada', 'bea']);
  assert.match(html, /Te corrigen la técnica[\s\S]*href="\/equipo\/ada\/"[\s\S]*Te sacan las fotos[\s\S]*href="\/equipo\/bea\/"/);
  assert.doesNotMatch(html, /más staff|Trabajan el miedo/); // Nobody published in those groups.
  // The last group is everyone else who helps, not only who puts the trips together.
  const staff = renderTeam(people(ada, record('Dani', {group: 'viaje'})), []);
  assert.match(staff, /<h2 id="grupo-viaje">Gestión, marketing y más staff<\/h2>/);
  assert.match(staff, /content="[^"]*quién lleva la gestión\."/);
  // Only the first cover downloads its photos with the page.
  assert.equal(count(renderTeam(people(ada, record('Carla')), []), 'class="tm-scene-photo" src='), 1);
  assert.match(html, /Van Ada y Bea/);
  assert.doesNotMatch(renderTeam(team, []), /id="salidas"/);
});

test('without a cut-out there is no front layer, and without a photo the name stands alone', () => {
  const cover = html => /<div class="tm-scene[\s\S]*?<svg class="lp-edge"/.exec(html)[0];
  assert.match(cover(renderPerson(team[0], [])), /class="tm-scene-cut"[^>]*data-mask="\/assets\/equipo\/recortes\/adaportada-1500x1000\.png"/);
  const [carla] = people(record('Carla'));
  assert.doesNotMatch(cover(renderPerson(carla, [])), /tm-scene-cut|data-mask/);
  assert.match(cover(renderPerson(carla, [])), /data-guess/);
  assert.match(cover(renderPerson(team[1], [])), /tm-scene-plain[\s\S]*>Bea</);
  assert.doesNotMatch(cover(renderPerson(team[1], [])), /<img/);
});

test('a profile has the client\'s text, the next trips and nothing that is not there', () => {
  const html = renderPerson(team[0], trips);
  assert.match(html, /<h1>Ada Ola<\/h1>/);
  assert.match(html, /Primer párrafo de Ada\.[\s\S]*Segundo\./);
  assert.match(html, /instagram\.com\/ada\.ola\//);
  assert.match(html, /Viaja con Ada[\s\S]*Con Bea/);
  const alone = renderPerson(team[1], []);
  assert.doesNotMatch(alone, /instagram\.com\/ada|Viaja con Bea|id="viajes"|class="tm-next"/);
  assert.equal(count(alone, '<h1'), 1);
});

test('titles and descriptions fit in a search result', () => {
  const long = people(record('Ada', {fullName: 'Ada de las Olas Grandes y Pequeñas', role: 'x'.repeat(40), line: 'x'.repeat(160)}));
  const everyone = people(ada, bea, record('Carla', {group: 'cabeza'}), record('Dani', {group: 'viaje'}));
  for (const html of [renderTeam(everyone, []), renderTeam(long, []), renderPerson(long[0], []), renderPerson(team[0], [])]) {
    assert.ok(/<title>([^<]+)/.exec(html)[1].length <= 60, /<title>([^<]+)/.exec(html)[1]);
    assert.ok(/name="description" content="([^"]+)"/.exec(html)[1].length <= 160);
  }
  assert.match(renderPerson(team[0], []), /<title>Ada Ola, coach de surf en LST</);
});

test('what the client writes cannot break the page', () => {
  const nasty = `<b>"Olas" & 'sal'</b>`, [person] = people(record('Ada', {fullName: nasty, role: '<i>Coach</i> & más', line: nasty, help: [nasty], text: `${nasty}\n\n${nasty}`, photosTitle: nasty, photos: [image('una', {alt: nasty})], cover: image('adaportada', {alt: nasty})}));
  const [trip] = withCrew(adaptTrips([tripDoc([goes('ada', {role: '<i>x</i>', line: nasty, points: [nasty]})])]), [person]);
  for (const html of [renderTeam([person], [trip]), renderPerson(person, [trip]), tripCrewBlock(trip), renderTeamRegion('/preguntas-frecuentes/', '<!-- team-faq:start --><!-- team-faq:end -->', [person], [trip])])
    assert.doesNotMatch(html, /<b>|<i>|content="[^"]*<|alt="<|& (?!amp)/);
  const route = '/equipo/ada/', html = applyStructuredData(renderPerson(person, []), route, [], site, {public: true, people: [person]});
  const data = JSON.parse(/application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1]);
  assert.equal(data['@graph'].find(node => node['@type'] === 'Person').name, nasty);
});

test('the crops stay inside the photo whatever the circle of the editor says', () => {
  for (const hotspot of [undefined, {x: 0, y: 0, width: .05, height: .05}, {x: 1, y: 1, width: .3, height: .3}, {x: .5, y: .5, width: 1, height: 1}])
    for (const [width, height] of [[1500, 1000], [800, 1400], [300, 200]]) {
      const [person] = people(record('Ada', {cover: image('otra', {width, height, ...(hotspot ? {hotspot} : {})})}));
      for (const url of [faceCrop(person.cover, 88), shareCrop(person.cover)]) {
        const [x, y, w, h] = /rect=([\d,]+)/.exec(url)[1].split(',').map(Number);
        assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height, `${url} in ${width}×${height}`);
      }
    }
});

test('the trip says who goes, with only what was written for that trip', () => {
  const html = renderTrip(trips[0], trips);
  assert.match(html, /class="trip-meta-crew"[\s\S]*?Con Ada y Bea/);
  assert.match(html, /id="equipo-viaje"[\s\S]*Ada Ola[\s\S]*Va con vosotros\.[\s\S]*href="\/equipo\/ada\/"[\s\S]*href="\/equipo\/bea\/"/);
  assert.doesNotMatch(html, /Frase de|Punto de/); // The profile says what they do in general, not on this trip.
  assert.doesNotMatch(html, /href="\/conocenos\/#acompanamiento"/);
});

test('dates with different people name each one with their dates, and the line at the top stays out', () => {
  const [trip] = withCrew(adaptTrips([tripDoc([goes('ada')], [goes('bea')])]), team), html = renderTrip(trip, [trip]);
  assert.doesNotMatch(html, /class="trip-meta-crew"/);
  assert.equal(count(html, 'class="coach-dates"'), 2);
  assert.doesNotMatch(html, /class="coaches-plus"/); // They do not go together.
});

test('the same person with something different on each date: their name at the top, and each job with its date', () => {
  const [trip] = withCrew(adaptTrips([tripDoc([goes('ada')], [goes('ada', {role: 'Coach', line: 'Graba cada sesión.'})])]), team), html = renderTrip(trip, [trip]);
  assert.match(html, /class="trip-meta-crew"[\s\S]*?>Con Ada</);
  assert.equal(count(html, 'class="coach-dates"'), 2);
  assert.doesNotMatch(html, /class="coaches-plus"/);
});

test('the small face is the same one everywhere, also without the circle of the editor', () => {
  assert.equal(faceCrop(trips[0].departures[0].crew[0].portrait, 100), faceCrop(team[0].cover, 100));
});

test('with nobody assigned, or someone hidden, the trip reads exactly as it does today', () => {
  const plain = adaptTrips([tripDoc(undefined)]), before = renderTrip(plain[0], plain);
  assert.doesNotMatch(before, /equipo-viaje|trip-meta-crew|href="\/equipo\//);
  const hidden = withCrew(adaptTrips([tripDoc([goes('ada')])]), people({...ada, visible: false}));
  assert.equal(renderTrip(hidden[0], hidden), before);
});

test('Conócenos, the menus and the footer lead to the team only while there is one', async () => {
  const about = await readFile('dist/conocenos/index.html', 'utf8');
  assert.match(renderTeamRegion('/conocenos/', about, team, trips), /class="tm-strip"[\s\S]*href="\/equipo\/">Conoce al equipo</);
  assert.doesNotMatch(renderTeamRegion('/conocenos/', about, [], []), /\/equipo\//);
  const linked = applyTeamLink(about, true);
  const menus = html => [...html.matchAll(/<nav (?:id="main-nav"|class="(?:static-navigation|lst-footer-links))[\s\S]*?<\/nav>/g)].map(([nav]) => nav);
  assert.equal(menus(linked).length, 3);
  for (const nav of menus(linked)) assert.match(nav, />Conócenos<\/a><a href="\/equipo\/">Equipo<\/a>/);
  for (const nav of menus(applyTeamLink(linked, false))) assert.doesNotMatch(nav, /equipo/);
  // On the page itself the menu says so, and it survives the build going over it again.
  const own = renderTeam(team, trips);
  assert.match(own, /<nav id="main-nav"[\s\S]*?<a href="\/equipo\/" aria-current="page">Equipo<\/a>/);
  assert.equal(applyTeamLink(own, true), own);
  assert.doesNotMatch(renderPerson(team[0], trips), /href="\/equipo\/" aria-current/);
  assert.equal(applyTeamLink(linked, true), linked);
  assert.equal(applyTeamLink(linked, false), applyTeamLink(about, false));
});

test('«¿Quién viene en el viaje?» is answered with confirmed departures, or not asked', () => {
  const empty = '<!-- team-faq:start --><!-- team-faq:end -->', answer = renderTeamRegion('/preguntas-frecuentes/', empty, team, trips);
  assert.match(answer, /¿Quién viene en el viaje\?[\s\S]*con Ada Ola y Bea/);
  assert.equal(renderTeamRegion('/preguntas-frecuentes/', answer, team, []), empty);
  const faq = structuredData('/preguntas-frecuentes/', answer, trips, site, team)['@graph'].find(node => node['@type'] === 'FAQPage');
  assert.equal(faq.mainEntity[0].name, '¿Quién viene en el viaje?');
});

test('search engines get one entity per person, tied to LST, to their page and to their trips', () => {
  const graph = (route, html, members = team) => structuredData(route, html, trips, site, members)['@graph'], id = 'https://www.example.com/equipo/ada/#persona';
  const profile = graph('/equipo/ada/', renderPerson(team[0], trips));
  const person = profile.find(node => node['@type'] === 'Person');
  assert.deepEqual([person['@id'], person.name, person.jobTitle, person.sameAs, person.affiliation['@id']], [id, 'Ada Ola', 'Coach de surf', ['https://www.instagram.com/ada.ola/'], 'https://www.example.com/#organization']);
  assert.equal(profile.find(node => node['@type'] === 'ProfilePage').mainEntity['@id'], id);
  assert.deepEqual(profile.find(node => node['@type'] === 'BreadcrumbList').itemListElement.map(item => item.name), ['Inicio', 'Equipo', 'Ada Ola']);
  assert.equal(graph('/equipo/', renderTeam(team, trips)).find(node => node['@type'] === 'CollectionPage').mainEntity.itemListElement.length, 2);
  const trip = graph(`/viajes/${trips[0].slug}/`, renderTrip(trips[0], trips)).find(node => node['@type'] === 'TouristTrip');
  assert.deepEqual(trip.subTrip[0].provider.map(node => node['@id']), ['https://www.example.com/#organization', id, 'https://www.example.com/equipo/bea/#persona']);
  // The founder is their page when it is published, and a plain name until then.
  assert.equal(graph('/', '<title>x</title>')[0].founder.name, 'Lucas');
  assert.equal(graph('/', '<title>x</title>', people(record('Ada', {role: 'Fundadora de otra cosa'}), record('Lucas')))[0].founder.url, 'https://www.example.com/equipo/lucas/');
  assert.equal(graph('/', '<title>x</title>', people(record('Ada', {role: 'Fundadora de otra cosa'})))[0].founder.name, 'Lucas');
});

test('assistants read who the team is and who goes on each trip', () => {
  const text = llmsTxt(trips, site, team);
  assert.match(text, /## Equipo\n\n- \[Ada Ola\]\(https:\/\/www\.example\.com\/equipo\/ada\/\): Coach de surf\. Frase de Ada\./);
  assert.match(text, /con Ada Ola \(Coordina el viaje\) y Bea/);
  assert.doesNotMatch(llmsTxt(adaptTrips([tripDoc(undefined)]), site), /## Equipo|\/equipo\//);
});

test('the report tells the team pages apart and the map lists them', () => {
  assert.deepEqual(analyticsPage('/equipo/', trips), {page_type: 'team'});
  assert.deepEqual(analyticsPage('/equipo/ada/', trips), {page_type: 'team_member', team_member: 'ada'});
  assert.match(sitemapXml([...teamPages(team, trips).keys()], trips, site), /\/equipo\/<\/loc>[\s\S]*\/equipo\/ada\/<\/loc>/);
});

// Vercel runs the build and then the check: a text the Studio accepts can never stop the trips from being published.
test('whatever the Studio accepts in a record passes the check that guards every deployment', async () => {
  const out = await mkdtemp(path.join(os.tmpdir(), 'lst-team-check-')), warn = console.warn;
  const odd = record('Ada', {
    fullName: 'Ada María de los Ángeles Fernández-Villaverde «la Olas» Ruiz', role: 'Foto & vídeo, "maqueta" y diseño',
    line: `Cuesta $' & $& "${'ola '.repeat(34).trim()}" y 'ya'\nestá`.slice(0, 160), text: 'Hace la maqueta y la MAQUETACIÓN.\n\n<b>Nada</b> de </script> raro & $\'.', help: ['<i>Uno</i> & "dos"'], photosTitle: 'Fotos de "Ada" & $&',
  });
  const warnings = [];
  console.warn = message => warnings.push(message);
  const env = {...process.env, SITE_URL: 'https://www.letsurftogether.com', SITE_INDEXABLE: '1'};
  try {
    await buildSite({today: '2026-11-01', out, site: {origin: env.SITE_URL, indexable: true}, read: async () => [tripDoc([goes('ada'), goes('bea')])], readPartners: async () => [], readPeople: async () => [odd, bea, record('Carla', {text: 'Aquí va su texto. [PENDIENTE de Carla]'})]});
    const {people: published} = JSON.parse(await readFile(path.join(out, 'catalog-snapshot.json'), 'utf8'));
    assert.deepEqual(published.map(person => person.name), ['Ada', 'Bea']); // Carla waits: her text is not finished.
    assert.ok(warnings.some(message => /Carla.*PENDIENTE/.test(message)));
    const check = spawnSync(process.execPath, ['scripts/check.mjs', `--dir=${out}`], {env, encoding: 'utf8'});
    assert.equal(check.status, 0, check.stderr);
  } finally {
    console.warn = warn;
    await rm(out, {recursive: true, force: true});
  }
});

test('a full build writes the pages, and hiding someone or everyone takes them away', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'lst-team-')), warn = console.warn;
  const build = async (name, docs, template) => {
    const out = path.join(root, name);
    await buildSite({today: '2026-11-01', out, ...(template ? {template: path.join(root, template)} : {}), read: async () => [tripDoc([goes('ada'), goes('bea')])], readPartners: async () => [], readPeople: async () => docs});
    const read = route => readFile(path.join(out, route, 'index.html'), 'utf8'), exists = route => access(path.join(out, route, 'index.html')).then(() => true, () => false);
    return {read, exists, people: JSON.parse(await readFile(path.join(out, 'catalog-snapshot.json'), 'utf8')).people, trip: await read(`viajes/${trips[0].slug}`)};
  };
  console.warn = quiet;
  try {
    const full = await build('full', [ada, bea]);
    assert.deepEqual([await full.exists('equipo'), await full.exists('equipo/ada'), await full.exists('equipo/bea')], [true, true, true]);
    assert.match(await full.read(''), /<a href="\/equipo\/">Equipo<\/a>/);
    assert.match(full.trip, /Con Ada y Bea/);
    const fewer = await build('fewer', [ada, {...bea, visible: false}], 'full');
    assert.deepEqual([await fewer.exists('equipo/ada'), await fewer.exists('equipo/bea'), fewer.people.length], [true, false, 1]);
    assert.doesNotMatch(fewer.trip, /equipo\/bea/);
    const none = await build('none', [], 'fewer');
    assert.equal(await none.exists('equipo'), false);
    for (const route of ['', ...TEAM_REGIONS.map(region => region.slice(1)), `viajes/${trips[0].slug}`, 'cookies']) assert.doesNotMatch(await none.read(route), /\/equipo\//, route);
  } finally {
    console.warn = warn;
    await rm(root, {recursive: true, force: true});
  }
});
