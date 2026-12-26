import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const config = JSON.parse(await readFile('vercel.json', 'utf8'));
// Vercel applies the first redirect whose source matches the whole path.
const target = route => config.redirects.find(r => new RegExp('^' + r.source + '$').test(route))?.destination;

// Trip pages of the previous site that Bing and Brave still listed on 2026-12-24, plus the ones the Internet Archive holds.
const OLD_TRIP_PAGES = [
  '/asturias/', '/astururias-2024/', '/azores-sao-miguel-noviembre/', '/azores-sold-out/',
  '/cadiz-el-palmar/', '/cadiz-el-palmar-2024/', '/cadiz-el-palmar-diciembre/', '/cadiz-el-palmar-junio/',
  '/cantabria-oyambre-septiembre/', '/costa-rica-santa-teresa-surftrip/',
  '/euskadi-laga-2024/', '/euskadi-sopelana-junio-2/',
  '/francia-hossegor-2024/', '/francia-hossegor-mayo/', '/hossegor-francia-2/', '/hossegor-halloween-sold-out/',
  '/galicia-a-coruna-septiembre/', '/indonesia-lombok-surftrip/', '/lost-shore-experience/',
  '/lst-surf-yoga-%C2%B7-peniche/', '/lst-surf-yoga-·-peniche/',
  '/maldivas-himmafushi/', '/maldivas-himmafushi-marzo/',
  '/marruecos-2024-n1-n2/', '/marruecos-10-17-enero-2026/', '/marruecos-24-31-enero-2026/',
  '/portugal-peniche-abril/',
  '/inicio/surftrips/', '/inicio/general/'
];

test('the trip pages of the previous site lead to the trip list', () => {
  for (const route of OLD_TRIP_PAGES) assert.equal(target(route), '/viajes/', route);
});

test('the first level page of the previous site leads to level 1 of the guide', () => {
  assert.equal(target('/nivel/'), '/niveles/#nivel-1');
});

test('old addresses still being visited lead to the current page', () => {
  assert.equal(target('/nivel-ii/'), '/niveles/#nivel-2');
  assert.equal(target('/inicio-2/'), '/');
  assert.equal(target('/descargas/marruecos-2027-01-17-v2.pdf'), '/dossier/marruecos-2027-01-17/');
  assert.equal(target('/descargas/senegal-2027-02-28-v2.pdf'), '/dossier/senegal-2027-02-28/');
});

test('the current dossier files are not redirected', () => {
  for (const route of ['/descargas/marruecos-2027-01-17.pdf', '/descargas/senegal-2027-02-28.pdf'])
    assert.equal(target(route), undefined, route);
});

test('no redirect captures a page of the current site', () => {
  for (const route of ['/', '/viajes/', '/viajes/marruecos/', '/viajes/maldivas-pascua/', '/inscripciones/marruecos/', '/niveles/', '/conocenos/', '/equipo/', '/equipo/lucas/', '/grupos-y-empresas/', '/organiza-tu-viaje/', '/prepara-tu-viaje/', '/preguntas-frecuentes/', '/condiciones/', '/aviso-legal/', '/privacidad/', '/cookies/', '/dossier/marruecos/'])
    assert.equal(target(route), undefined, route);
});
