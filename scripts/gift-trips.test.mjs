import test from 'node:test';
import assert from 'node:assert/strict';
import {nextTrips, madridDay} from './gift-trips.mjs';

const FOTO = 'https://cdn.sanity.io/images/q5bj2rn2/production/abc-6000x4000.jpg';
const MINI = `${FOTO}?w=240&h=180&fit=crop&auto=format`;
const trip = (slug, name, salidas, extra = {}) => ({slug, name, availability: 'available', foto: FOTO, salidas, ...extra});
const TODAY = '2026-12-15';

test('los tres próximos destinos, el más cercano primero', () => {
  const docs = [
    trip('maldivas-2027-03-21', 'Maldivas', [{start: '2027-03-21', end: '2027-03-28'}]),
    trip('senegal-2027-02-28', 'Senegal', [{start: '2027-02-28', end: '2027-03-07'}]),
    trip('marruecos-2027-01-17', 'Marruecos', [{start: '2027-01-17', end: '2027-01-24'}]),
    trip('fuerteventura-2027-02-12', 'Fuerteventura', [{start: '2027-02-12', end: '2027-02-16'}]),
  ];
  assert.deepEqual(nextTrips(docs, TODAY), [
    {nombre: 'Marruecos', fechas: '17–24 ene 2027', enlace: 'https://www.letsurftogether.com/viajes/marruecos-2027-01-17/', foto: MINI},
    {nombre: 'Fuerteventura', fechas: '12–16 feb 2027', enlace: 'https://www.letsurftogether.com/viajes/fuerteventura-2027-02-12/', foto: MINI},
    {nombre: 'Senegal', fechas: '28 feb – 7 mar 2027', enlace: 'https://www.letsurftogether.com/viajes/senegal-2027-02-28/', foto: MINI},
  ]);
});

test('una salida que ya ha empezado o empieza hoy no cuenta', () => {
  const docs = [
    trip('hossegor-2026-11-20', 'Hossegor', [{start: '2026-11-20', end: '2026-11-22'}]),
    trip('el-palmar', 'El Palmar', [{start: '2026-12-15', end: '2026-12-19'}]),
    trip('senegal', 'Senegal', [{start: '2026-12-16', end: '2026-12-20'}]),
  ];
  assert.deepEqual(nextTrips(docs, TODAY).map(t => t.nombre), ['Senegal']);
});

test('un viaje con varias salidas enseña la primera que queda por delante', () => {
  const docs = [trip('azores', 'Azores', [{start: '2027-06-01', end: '2027-06-08'}, {start: '2026-10-01', end: '2026-10-08'}, {start: '2027-04-10', end: '2027-04-17'}])];
  assert.deepEqual(nextTrips(docs, TODAY).map(t => t.fechas), ['10–17 abr 2027']);
});

test('dos fichas del mismo destino ocupan un solo hueco, con la fecha más cercana', () => {
  const docs = [
    trip('marruecos-2027-01-24', 'Marruecos avanzado', [{start: '2027-01-24', end: '2027-01-31'}]),
    trip('marruecos-2027-01-17', 'Marruecos principiante', [{start: '2027-01-17', end: '2027-01-24'}]),
    trip('senegal-2027-02-28', 'Senegal', [{start: '2027-02-28', end: '2027-03-07'}]),
  ];
  assert.deepEqual(nextTrips(docs, TODAY).map(t => t.nombre), ['Marruecos principiante', 'Senegal']);
});

test('lo completo no se enseña: ni el viaje completo ni la salida completa', () => {
  const docs = [
    trip('senegal', 'Senegal', [{start: '2027-02-28', end: '2027-03-07'}], {availability: 'full'}),
    trip('azores', 'Azores', [{start: '2027-04-10', end: '2027-04-17', availability: 'full'}, {start: '2027-06-01', end: '2027-06-08'}]),
    trip('euskadi', 'Euskadi', [{start: '2027-05-01', end: '2027-05-03', availability: 'last_places'}], {availability: 'full'}),
  ];
  assert.deepEqual(nextTrips(docs, TODAY).map(t => [t.nombre, t.fechas]), [['Euskadi', '1–3 may 2027'], ['Azores', '1–8 jun 2027']]);
});

test('las fechas que cruzan de año llevan los dos años', () => {
  const docs = [trip('canarias', 'Canarias', [{start: '2026-12-28', end: '2027-01-03'}])];
  assert.deepEqual(nextTrips(docs, TODAY).map(t => t.fechas), ['28 dic 2026 – 3 ene 2027']);
});

test('una ficha con datos raros se salta sin romper las demás', () => {
  const good = trip('senegal', 'Senegal', [{start: '2027-02-28', end: '2027-03-07'}]);
  const docs = [
    null, 'texto', {},
    trip('sin-foto', 'Sin foto', [{start: '2027-02-01', end: '2027-02-05'}], {foto: null}),
    trip('foto-ajena', 'Foto ajena', [{start: '2027-02-01', end: '2027-02-05'}], {foto: 'https://ejemplo.com/x.jpg'}),
    trip('Slug Raro/..', 'Slug raro', [{start: '2027-02-01', end: '2027-02-05'}]),
    trip('sin-nombre', '  ', [{start: '2027-02-01', end: '2027-02-05'}]),
    trip('fecha-rota', 'Fecha rota', [{start: '2027-02-30', end: '2027-03-05'}]),
    trip('al-reves', 'Al revés', [{start: '2027-02-10', end: '2027-02-05'}]),
    trip('sin-salidas', 'Sin salidas', null),
    good,
  ];
  assert.deepEqual(nextTrips(docs, TODAY).map(t => t.nombre), ['Senegal']);
  for (const junk of [null, undefined, 'x', {}, 7]) assert.deepEqual(nextTrips(junk, TODAY), []);
});

test('el día se cuenta en hora de España', () => {
  assert.equal(madridDay(Date.parse('2027-01-16T22:59:00Z')), '2027-01-16');
  assert.equal(madridDay(Date.parse('2027-01-16T23:30:00Z')), '2027-01-17');
  assert.equal(madridDay(Date.parse('2027-07-01T21:59:00Z')), '2027-07-01');
  assert.equal(madridDay(Date.parse('2027-07-01T22:01:00Z')), '2027-07-02');
});
