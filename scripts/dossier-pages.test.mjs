import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, mkdtemp, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {dossierPages, redirectPage} from './dossier-pages.mjs';
import {prepareDrafts} from './import-departures.mjs';
import {buildSite} from './build.mjs';

const R2 = 'https://descargas.letsurftogether.com/';

test('dossierPages uses the departure\'s own dossier, then the trip\'s, then the trip page', () => {
  const trips = [
    {slug: 'x', dossier: R2 + 'general.pdf', departures: [{id: 'x-1', dossier: R2 + 'a-v2.pdf'}, {id: 'x-2'}]},
    {slug: 'y', dossier: '', departures: [{id: 'y-1'}]},
  ];
  assert.deepEqual(dossierPages(trips), [
    {id: 'x-1', target: '/descargas/a-v2.pdf'},
    {id: 'x-2', target: '/descargas/general.pdf'},
    {id: 'y-1', target: '/viajes/y/'},
  ]);
});

test('dossierPages refuses two departures with the same id, because their links would collide', () => {
  const trips = [
    {slug: 'x', dossier: R2 + 'x.pdf', departures: [{id: 'marruecos-2027-01-24'}]},
    {slug: 'x-copia', dossier: R2 + 'y.pdf', departures: [{id: 'marruecos-2027-01-24'}]},
  ];
  assert.throws(() => dossierPages(trips), /marruecos-2027-01-24/);
});

test('redirectPage names where it goes: the dossier, the trip or the catalogue', () => {
  assert.match(redirectPage('/descargas/x.pdf'), />Abrir el dossier<\/a>/);
  assert.match(redirectPage('/viajes/marruecos/'), />Ver el viaje<\/a>/);
  const catalogue = redirectPage('/viajes/');
  assert.match(catalogue, />Ver los viajes<\/a>/);
  assert.doesNotMatch(catalogue, /dossier/i);
});

test('redirectPage escapes the target and is not indexable', () => {
  const html = redirectPage('/descargas/a&b".pdf');
  assert.match(html, /<meta http-equiv="refresh" content="0; url=\/descargas\/a&amp;b&quot;\.pdf">/);
  assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
  assert.match(html, /<a href="\/descargas\/a&amp;b&quot;\.pdf">Abrir el dossier<\/a>/);
  assert.doesNotMatch(html, /<script/);
  assert.doesNotMatch(html, /rel="canonical"/);
});

test('build writes one page per departure and a fallback for links that are gone', async () => {
  const inventory = JSON.parse(await readFile('docs/sanity/2026-10-23/salidas.json', 'utf8'));
  const documents = prepareDrafts(inventory).map(doc => ({...doc, _id: doc._id.replace(/^drafts\./, '')}));
  const marruecos = documents.find(doc => doc.departures?.some(d => d._key === 'marruecos-2027-01-17'));
  marruecos.dossier = R2 + 'marruecos-2027-01-17-v2.pdf';
  const temp = await mkdtemp(path.join(os.tmpdir(), 'lst-dossier-'));
  const out = path.join(temp, 'dist');
  const page = path.join(out, 'dossier/marruecos-2027-01-17/index.html');
  try {
    await buildSite({readPartners: async () => [], readPeople: async () => [], today: '2026-11-01', out, read: async () => documents});
    const html = await readFile(page, 'utf8');
    assert.match(html, /url=\/descargas\/marruecos-2027-01-17-v2\.pdf"/);
    assert.doesNotMatch(html, /gtag|googletagmanager/);
    assert.doesNotMatch(await readFile(path.join(out, 'sitemap.xml'), 'utf8'), /\/dossier\//);
    // The deploy check (vercel.json buildCommand) must accept the redirect pages.
    execFileSync(process.execPath, ['scripts/check.mjs', `--dir=${out}`], {stdio: 'pipe'});
    // A departure that is gone loses its page; vercel.json sends unknown dossier links to this fallback.
    await buildSite({readPartners: async () => [], readPeople: async () => [], today: '2026-11-01', out, read: async () => []});
    await assert.rejects(readFile(page, 'utf8'), {code: 'ENOENT'});
    assert.match(await readFile(path.join(out, 'dossier/index.html'), 'utf8'), /url=\/viajes\/"/);
  } finally { await rm(temp, {recursive: true, force: true}); }
});

test('an unknown dossier link falls back to the catalogue page, after real files', async () => {
  const config = JSON.parse(await readFile('vercel.json', 'utf8'));
  const fallback = config.rewrites.find(r => r.destination === '/dossier/index.html');
  assert.ok(fallback, 'no rewrite to the dossier fallback');
  // trailingSlash: true means every visitor arrives with the slash, so the rule must match it.
  for (const url of ['/dossier/gone/', '/dossier/gone']) assert.ok(new RegExp('^' + fallback.source + '$').test(url), url);
  for (const redirect of config.redirects) assert.ok(!new RegExp('^' + redirect.source + '$').test('/dossier/marruecos-2027-01-17/'), redirect.source);
});
