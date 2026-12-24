import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adaptTrips} from './sanity-trips.mjs';
import {renderTrip} from './render-trips.mjs';
import {renderCatalog} from './render-catalog.mjs';
import {renderHomeTrips} from './render-home-trips.mjs';
import {renderRegistration} from './render-registration.mjs';
import {structuredData} from './structured-data.mjs';
import {pageMeta} from './site-meta.mjs';
import {llmsTxt} from './llms.mjs';

const site = {origin: 'https://www.example.test', indexable: true};
const AFTER = '2027-01-20';
const departure = (start, end, more = {}) => ({_key: `s-${start}`, start, end, duration: '7 noches', price: 899, ...more});
const doc = (slug, departures, more = {}) => ({_id: `id-${slug}`, _type: 'trip', name: 'Costa Norte', slug: {current: slug}, state: 'confirmed', availability: 'last_places', levels: [1, 2],
  place: 'Costa · Norte', destinationDescription: 'Una semana de olas.', dossier: 'https://descargas.letsurftogether.com/costa.pdf', includes: ['Alojamiento'], capacity: {total: 15},
  payment: {depositAmount: 270, terms: 'Reserva con 270 €.'}, priceNote: 'Precio de enero', story: [{title: 'Surf', text: 'Dos sesiones al día.'}],
  testimonial: {quote: 'Volvería mañana.', author: 'Ana'}, departures, ...more});
const past = [departure('2027-01-17', '2027-01-24')];
const adapt = docs => adaptTrips(docs, {today: AFTER});

test('the page of a trip that has left keeps its content, says there is no date and stays in Google', () => {
  const trips = adapt([doc('costa', past)]), html = renderTrip(trips[0], trips);
  for (const kept of ['Una semana de olas.', 'Dos sesiones al día.', 'Volvería mañana.', 'Alojamiento']) assert.ok(html.includes(kept), kept);
  assert.ok(html.includes('Aún no hay fecha para la próxima salida'));
  assert.ok(html.includes(encodeURIComponent('¿Me avisáis cuando haya fecha para la próxima salida?')));
  assert.deepEqual(pageMeta('/viajes/costa/', trips, site), {canonical: '/viajes/costa/', index: true});
});

test('the filmed travellers stay on the page when the group has left', () => {
  const trips = adapt([doc('marruecos', past, {name: 'Marruecos'})]), html = renderTrip(trips[0], trips);
  assert.ok(html.includes('class="vz vz-grupo"') && html.includes('/voces.js'));
  assert.ok(html.includes('Avísame de la próxima') && !html.includes('Ver cómo reservar'));
});

test('nothing of the departure that left is still on offer', () => {
  const trips = adapt([doc('costa', past)]), html = renderTrip(trips[0], trips);
  for (const gone of ['899', '270', '17–24', '7 noches', 'costa.pdf', 'ltimas plazas', 'LTIMAS PLAZAS', '/inscripciones/', 'Precio de enero']) assert.ok(!html.includes(gone), gone);
  const node = structuredData('/viajes/costa/', html, trips, site)['@graph'].find(item => item['@type'] === 'TouristTrip');
  assert.ok(!('offers' in node) && !('subTrip' in node));
  assert.ok(!renderRegistration(trips[0]).includes('<form'));
});

test('answers tied to the dates or prices of the departure that left go with it', () => {
  const faqs = [
    {question: '¿Vuelos?', answer: 'La ida es el domingo 17 de enero (21:25).'},
    {question: '¿Rango?', answer: 'El otro viaje va del 17 al 24 de enero.'},
    {question: '¿Pago?', answer: '500 € para reservar.'},
    {question: '¿Tabla?', answer: 'La tabla está incluida.'}];
  assert.deepEqual(adapt([doc('costa', past, {faqs})])[0].faqs.map(([q]) => q), ['¿Tabla?']);
  assert.equal(adaptTrips([doc('costa', past, {faqs})], {today: '2027-01-01'})[0].faqs.length, 4);
});

test('the catalogue lists it last under its own heading; the home, which sells dates, leaves it out', () => {
  const trips = adapt([doc('costa', past), doc('sur', [departure('2027-03-01', '2027-03-08')], {name: 'Sur'})]);
  assert.deepEqual(trips.map(t => t.slug), ['sur', 'costa']);
  const catalogue = renderCatalog('<!-- catalog:start --><!-- catalog:end -->', trips);
  assert.ok(catalogue.indexOf('Sin próxima fecha') > catalogue.indexOf('/viajes/sur/'));
  assert.ok(catalogue.includes('/viajes/costa/'));
  const home = renderHomeTrips('<!-- home-trips:start --><!-- home-trips:end -->', trips);
  assert.ok(home.includes('/viajes/sur/') && !home.includes('/viajes/costa/'));
  assert.match(renderHomeTrips('<!-- home-trips:start --><!-- home-trips:end -->', adapt([doc('costa', past)])), /No hay viajes publicados/);
  assert.match(llmsTxt(trips, site, []), /viajes\/costa\/\): Sin próxima fecha/);
});

test('a new departure takes the page back, in the same document or in a new one with another programme', () => {
  const same = adapt([doc('costa', [...past, departure('2027-05-02', '2027-05-09')])]);
  assert.deepEqual([same.length, same[0].state, same[0].departures.length, 'ended' in same[0]], [1, 'confirmed', 1, false]);
  const next = doc('costa-2027-05-02', [departure('2027-05-02', '2027-05-09')], {story: [{title: 'Otro', text: 'Otro programa.'}]});
  const [trip, ...rest] = adapt([doc('costa-2027-01-17', past), next]);
  assert.equal(rest.length, 0);
  assert.equal(trip.slug, 'costa');
  assert.equal(trip.state, 'confirmed');
  assert.deepEqual([...trip.aliases].sort(), ['costa-2027-01-17', 'costa-2027-05-02']);
});

test('a new trip may reuse the very same address, and of several that left only the latest stays', () => {
  const reused = adapt([doc('costa', past), {...doc('costa', [departure('2027-05-02', '2027-05-09')]), _id: 'other'}]);
  assert.deepEqual(reused.map(t => [t.slug, t.state]), [['costa', 'confirmed']]);
  const left = adapt([doc('costa-2026-11-01', [departure('2026-11-01', '2026-11-08')], {place: 'Vieja', story: []}), doc('costa-2027-01-17', past)]);
  assert.deepEqual(left.map(t => [t.slug, t.ended]), [['costa', '2027-01-17']]);
  assert.ok(left[0].aliases.includes('costa-2026-11-01'));
  assert.throws(() => adapt([doc('sur', [departure('2027-05-02', '2027-05-09')]), {...doc('sur', [departure('2027-06-02', '2027-06-09')]), _id: 'other'}]), /Slugs duplicados/);
});

test('the title for Google is optional, only changes the title and does not outlive its year', () => {
  const live = more => { const trips = adaptTrips([doc('costa', past, more)], {today: '2027-01-01'}); return renderTrip(trips[0], trips); };
  assert.match(live({}), /<title>Viaje de surf a Costa Norte — Let’s Surf Together<\/title>/);
  const html = live({seoTitle: ' Viaje de surf para principiantes <1-2> '});
  assert.match(html, /<title>Viaje de surf para principiantes &lt;1-2&gt; — Let’s Surf Together<\/title>/);
  assert.match(html, /<h1[^>]*>Costa Norte<\/h1>/);
  // The brand gives way before the title is cut, and a title that does not fit alone is ignored.
  for (const [length, expected] of [[38, 60], [39, 45], [54, 60], [55, 55], [60, 60]]) assert.equal(/<title>([^<]*)/.exec(live({seoTitle: 'a'.repeat(length)}))[1].length, expected);
  assert.match(live({seoTitle: 'a'.repeat(61)}), /<title>Viaje de surf a Costa Norte — /);
  assert.equal(adapt([doc('costa', past, {seoTitle: 'Costa Norte en Semana Santa 2027'})])[0].seoTitle, undefined);
  assert.equal(adapt([doc('costa', past, {seoTitle: 'Costa Norte para principiantes'})])[0].seoTitle, 'Costa Norte para principiantes');
});

test('the title for Google survives when several dates share a page', () => {
  const [trip] = adaptTrips([doc('costa-2027-01-17', past), doc('costa-2027-05-02', [departure('2027-05-02', '2027-05-09')], {seoTitle: 'Costa para principiantes'})], {today: '2027-01-01'});
  assert.deepEqual([trip.departures.length, trip.seoTitle], [2, 'Costa para principiantes']);
});
