import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import path from 'node:path';
import {TRIP_WAYS, tripsMenu, applyTripsMenu} from './site-nav.mjs';
import {routeOf} from './site-meta.mjs';

async function pages(dir = 'dist') {
  const found = [];
  for (const entry of await readdir(dir, {withFileTypes: true})) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...await pages(file));
    else if (entry.name.endsWith('.html')) found.push(file);
  }
  return found;
}

test('«Viajes» opens the three ways to travel, the catalogue first', () => {
  const menu = tripsMenu();
  assert.match(menu, /<button type="button" class="nav-trips-toggle" aria-expanded="false" aria-controls="nav-trips-panel">Viajes/);
  assert.deepEqual([...menu.matchAll(/<a href="([^"]+)"/g)].map(m => m[1]), ['/viajes/', '/organiza-tu-viaje/', '/grupos-y-empresas/']);
  assert.deepEqual(TRIP_WAYS.map(way => way.label), ['Viajes organizados', 'Organiza tu propio viaje', 'Grupos y empresas']);
  assert.doesNotMatch(menu, /aria-current/);
});

test('the page of one of the three ways is marked as the current one', () => {
  const menu = tripsMenu('/grupos-y-empresas/');
  assert.match(menu, /class="nav-trips is-current"/);
  assert.match(menu, /<a href="\/grupos-y-empresas\/" aria-current="page">/);
  assert.equal((menu.match(/aria-current/g) ?? []).length, 1);
  assert.doesNotMatch(tripsMenu('/viajes/el-palmar/'), /is-current|aria-current/);
});

test('the old «Ver viajes» link is replaced, and applying it again changes nothing', () => {
  const old = '<header class="site-header"><nav id="main-nav" aria-label="Navegación principal"><a class="lst-nav-trip" href="/viajes/" aria-current="page">Ver viajes</a><a href="/niveles/">Niveles</a></nav></header>';
  const once = applyTripsMenu(old, '/viajes/');
  assert.doesNotMatch(once, /Ver viajes/);
  assert.match(once, /<nav id="main-nav" aria-label="Navegación principal"><div class="nav-trips is-current">/);
  assert.match(once, /<\/div><\/div><a href="\/niveles\/">Niveles<\/a><\/nav>/);
  assert.equal(applyTripsMenu(once, '/viajes/'), once);
  assert.equal(applyTripsMenu('<p>Sin menú</p>', '/'), '<p>Sin menú</p>');
});

test('every published page with the main menu carries the current «Viajes» menu', async () => {
  let withMenu = 0;
  for (const file of await pages()) {
    const html = await readFile(file, 'utf8');
    if (!html.includes('id="main-nav"')) continue;
    withMenu++;
    assert.equal(applyTripsMenu(html, routeOf(path.relative('dist', file))), html, file);
    assert.doesNotMatch(html, /class="lst-nav-trip"/, file);
  }
  assert.ok(withMenu > 30, `expected the menu on the published pages, found it on ${withMenu}`);
});
