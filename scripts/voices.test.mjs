import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, statSync} from 'node:fs';
import {voices, film, HOME_VOICES, TRIP_VOICES, renderHomeVoices, renderHomeFilm, renderTripVoices} from './voices.mjs';
import {renderTrip} from './render-trips.mjs';

const {trips} = JSON.parse(readFileSync('dist/catalog-snapshot.json', 'utf8'));
const morocco = trips.find(trip => trip.slug === 'marruecos');
const ids = html => [...html.matchAll(/data-video="([^"]+)"/g)].map(m => m[1]);
// Width and height, read from the file itself: a small photograph stretched over a panel is what made them look bad.
function jpegSize(file) {
  const bytes = readFileSync(file);
  for (let at = 2; at < bytes.length; at += 2 + bytes.readUInt16BE(at + 2)) if ([0xc0, 0xc1, 0xc2].includes(bytes[at + 1])) return [bytes.readUInt16BE(at + 7), bytes.readUInt16BE(at + 5)];
}
// An AVIF made on a Mac is a grid of tiles, each with its size, and the whole picture: the largest is the one that counts.
function avifSize(file) {
  const bytes = readFileSync(file);
  let size = [0, 0];
  for (let at = bytes.indexOf('ispe'); at > 0; at = bytes.indexOf('ispe', at + 4)) size = [0, 1].map(side => Math.max(size[side], bytes.readUInt32BE(at + 8 + side * 4)));
  return size;
}
const ctas = html => [...new Set([...html.matchAll(/data-cta-href="([^"]+)"/g)].map(m => m[1]))];

test('every voice placed on a page exists, with its photograph in two sizes, and the film with its moving moment', () => {
  const placed = [...HOME_VOICES, ...Object.values(TRIP_VOICES).flatMap(({group, reserve}) => [...group, reserve])];
  assert.equal(new Set(placed).size, placed.length, 'nobody is shown twice');
  for (const id of placed) {
    assert.ok(voices[id], id);
    assert.deepEqual(avifSize(`dist/assets/voces/${id}.avif`), [1080, 1920], id);
    assert.deepEqual(avifSize(`dist/assets/voces/${id}-720.avif`), [720, 1280], id);
    assert.deepEqual(jpegSize(`dist/assets/voces/${id}.jpg`), [720, 1280], id);
    assert.match(voices[id].focus, /^\d+% \d+%$/, id);
  }
  for (const file of ['asturias-plano', 'asturias-plano-movil'].flatMap(name => ['.avif', '.jpg', '.mp4', '-hevc.mp4'].map(end => name + end))) assert.ok(existsSync(`dist/assets/voces/${file}`), file);
});

test('the home opens «Así se vive un viaje» with the film, after the trips, and then three voices before the booking steps', () => {
  const home = readFileSync('dist/index.html', 'utf8');
  assert.deepEqual(ids(home), [film.id, ...HOME_VOICES]);
  assert.ok(home.indexOf('id="voces"') < home.indexOf('id="reservar"'));
  const order = ['id="viajes"', 'id="experiencia"', 'vz-film', 'id="day-strip"', 'id="voces"', 'id="reservar"'].map(mark => home.indexOf(mark));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.equal(home.match(/id="day-title"/g).length, 1);
  assert.ok(home.includes(renderHomeFilm()));
  assert.match(home, /<script src="\/voces\.js" type="module">/);
});

test('the pages ask for no video while they load: the player waits for a tap and the moving film is light and waits for the screen', () => {
  for (const file of ['dist/index.html', 'dist/viajes/marruecos/index.html']) {
    const html = readFileSync(file, 'utf8');
    assert.doesNotMatch(html, /<video|autoplay|\s(?:src|href|srcset)="[^"]*\.mp4/);
    for (const [, name, address] of html.matchAll(/data-voz(-hevc(?:-movil)?)?="([^"]+)"/g)) assert.match(address, {undefined: /^\/descargas\/videos\/[a-z0-9-]+-hd\.mp4$/, '-hevc': /-hd-hevc\.mp4$/, '-hevc-movil': /-movil-hevc\.mp4$/}[name]);
    for (const [, address] of html.matchAll(/data-plano(?:-movil)?="([^"]+)"/g)) {
      const phone = address.endsWith('-movil'), weight = end => statSync(`dist${address}${end}`).size;
      assert.ok(weight('-hevc.mp4') < (phone ? 1.1e6 : 2e6), address);
      assert.ok(weight('.mp4') < (phone ? 2.2e6 : 3.5e6), address);
    }
  }
});

test('on a phone the photographs of the three people weigh less than 250 KB together', () => {
  const [first, ...others] = HOME_VOICES;
  const weight = [`${first}.avif`, ...others.map(id => `${id}-720.avif`)].reduce((sum, file) => sum + statSync(`dist/assets/voces/${file}`).size, 0);
  assert.ok(weight < 250e3, String(weight));
});

test('the home button goes to the trip while it is published, and to the list otherwise', () => {
  assert.deepEqual(ctas(renderHomeVoices(trips)), ['/viajes/marruecos/']);
  assert.deepEqual(ctas(renderHomeVoices([])), ['#viajes']);
  assert.deepEqual(ctas(renderHomeVoices([{...morocco, state: 'upcoming'}])), ['#viajes']);
  const labels = renderHomeVoices([{...morocco, name: 'Marruecos nivel 1-2'}]).match(/data-cta-label="[^"]+"/g);
  assert.deepEqual([...new Set(labels)], ['data-cta-label="Ver el viaje a Marruecos"']);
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
