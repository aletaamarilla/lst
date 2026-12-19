import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {voices, film, HOME_VOICES, TRIP_VOICES, VIDEO_PATH, renderHomeVoices, renderHomeFilm, renderTripVoices} from './voices.mjs';
import {renderTrip} from './render-trips.mjs';

const {trips} = JSON.parse(readFileSync('dist/catalog-snapshot.json', 'utf8'));
const morocco = trips.find(trip => trip.slug === 'marruecos');
const ids = html => [...html.matchAll(/data-video="([^"]+)"/g)].map(m => m[1]);
const ctas = html => [...new Set([...html.matchAll(/data-cta-href="([^"]+)"/g)].map(m => m[1]))];

test('every voice placed on a page exists, with its two covers in dist', () => {
  const placed = [...HOME_VOICES, ...Object.values(TRIP_VOICES).flatMap(({group, reserve}) => [...group, reserve])];
  assert.equal(new Set(placed).size, placed.length, 'nobody is shown twice');
  for (const id of placed) {
    assert.ok(voices[id], id);
    for (const cover of [`${id}.jpg`, `${id}-mini.jpg`]) assert.ok(existsSync(`dist/assets/voces/${cover}`), cover);
  }
  assert.ok(existsSync(`dist/assets/voces/${film.id}.jpg`));
});

test('the home shows three voices before the booking steps and the film first in the photo strip', () => {
  const home = readFileSync('dist/index.html', 'utf8');
  assert.deepEqual(ids(home), [...HOME_VOICES, film.id]);
  assert.ok(home.indexOf('id="voces"') < home.indexOf('id="reservar"'));
  assert.ok(home.indexOf('vz-film') > home.indexOf('id="day-strip"'));
  assert.ok(home.includes(renderHomeFilm()));
  assert.match(home, /<script src="\/voces\.js" type="module">/);
});

test('no page downloads a video by itself: the address is only on the button', () => {
  for (const file of ['dist/index.html', 'dist/viajes/marruecos/index.html']) {
    const html = readFileSync(file, 'utf8');
    assert.doesNotMatch(html, /<video|autoplay|\s(?:src|href|srcset)="[^"]*\.mp4/);
    for (const [, address] of html.matchAll(/data-voz="([^"]+)"/g)) assert.ok(address.startsWith(`${VIDEO_PATH}/`), address);
  }
});

test('the home button goes to the trip while it is published, and to the list otherwise', () => {
  assert.deepEqual(ctas(renderHomeVoices(trips)), ['/viajes/marruecos/']);
  assert.deepEqual(ctas(renderHomeVoices([])), ['#viajes']);
  assert.deepEqual(ctas(renderHomeVoices([{...morocco, state: 'upcoming'}])), ['#viajes']);
});

test('on the trip page the voices replace the written testimonial, and only where someone was filmed', () => {
  const html = renderTrip(morocco, trips);
  assert.deepEqual(ids(html), ['liberto', 'santi', 'paula']);
  assert.doesNotMatch(html, /trip-guest-voice/);
  assert.ok(html.indexOf('data-video="paula"') > html.indexOf('id="reservar"'));
  for (const trip of trips.filter(t => t.slug !== 'marruecos')) assert.doesNotMatch(renderTrip(trip, trips), /data-voz|voces\.js/, trip.slug);
});

test('the player only leads to the form when there is one open date to ask for', () => {
  const page = trip => { const {group, reserve} = renderTripVoices(trip); return group + reserve; };
  assert.deepEqual(ctas(page(morocco)), ['/inscripciones/marruecos/']);
  assert.match(page(morocco), /data-cta-registration=/);
  const full = page({...morocco, availability: 'full'});
  assert.deepEqual(ctas(full), ['#reservar']);
  assert.doesNotMatch(full, /data-cta-registration/);
  const [departure] = morocco.departures;
  assert.deepEqual(ctas(page({...morocco, departures: [departure, {...departure, id: 'otra', start: '2027-03-07', end: '2027-03-14'}]})), ['#reservar']);
  assert.equal(page({...morocco, state: 'upcoming'}), '');
});
