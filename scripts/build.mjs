import {readFile, writeFile, mkdir, cp, rm, rename, readdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readPublishedTrips, readPublishedPartners, readPublishedPeople} from './sanity.mjs';
import {adaptTrips, madridToday} from './sanity-trips.mjs';
import {adaptPartners} from './partners.mjs';
import {PARTNER_PAGES, renderPartnerPage} from './render-partners.mjs';
import {CUTOUTS, adaptPeople, withCrew} from './people.mjs';
import {TEAM_REGIONS, TEAM_ROUTE, applyTeamLink, renderTeamRegion, teamPages} from './render-team.mjs';
import {assertDossiersReachable} from './dossier-check.mjs';
import {DOSSIER_ROUTE, dossierPages, redirectPage} from './dossier-pages.mjs';
import {renderTrip} from './render-trips.mjs';
import {renderRegistration} from './render-registration.mjs';
import {renderCatalog} from './render-catalog.mjs';
import {renderLevelTrips} from './render-level-trips.mjs';
import {renderHomeTrips} from './render-home-trips.mjs';
import {legalLinks} from './legal.mjs';
import {applyStructuredData} from './structured-data.mjs';
import {llmsTxt} from './llms.mjs';
import {TRIP_BUNDLE, tripBundle} from './trip-styles.mjs';
import {analyticsConfig, analyticsPage, applyAnalytics} from './analytics.mjs';
import {siteConfig, pageMeta, applySiteMeta, robotsTxt, sitemapXml, routeOf} from './site-meta.mjs';

export const legacySlugs = ['el-salvador', 'asturias', 'azores', 'euskadi', 'marruecos', 'cadiz'];
export function unavailablePage() {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#FFFAE7"><title>Viaje no disponible · Let’s Surf Together</title><meta name="description" content="Consulta las próximas salidas de Let’s Surf Together."><link rel="preload" href="/assets/fonts/aura.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/trip.css"></head><body class="trip-page"><a class="skip-link" href="#contenido">Saltar al contenido</a><header class="trip-header"><a class="brand" href="/" aria-label="Let’s Surf Together, inicio"><img src="/assets/brand/logo-black.svg" alt="Let’s Surf Together" width="774" height="126"></a><nav class="trip-header-nav" aria-label="Navegación principal"><a class="trip-back" href="/viajes/">Viajes</a><a class="trip-header-levels" href="/niveles/">Niveles</a></nav></header><main id="contenido" class="trip-shell section-space"><section class="trip-summary"><p class="eyebrow">VIAJES DE SURF</p><h1>Este viaje no está publicado.</h1><p>Consulta las próximas salidas con el equipo.</p><p><a class="text-link" href="/viajes/">Ver todos los viajes</a></p><a class="button" data-whatsapp="general" href="https://wa.me/34648189257?text=Hola%20LST%2C%20quiero%20consultar%20las%20pr%C3%B3ximas%20salidas." target="_blank" rel="noopener noreferrer">Consultar por WhatsApp</a></section></main><footer class="trip-footer trip-shell"><a href="/">Let’s Surf Together</a><a href="/conocenos/">Conócenos</a><a href="/preguntas-frecuentes/">FAQs</a>${legalLinks}</footer></body></html>`;
}

async function htmlFiles(dir, base = dir) {
  const found = [];
  for (const entry of await readdir(dir, {withFileTypes: true})) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...await htmlFiles(file, base));
    else if (entry.name === 'index.html') found.push(path.relative(base, file));
  }
  return found;
}

// What scripts/team-cutouts.mjs left in the repository. Without it the covers come out without depth.
export const readCutouts = async dir => JSON.parse(await readFile(path.join(dir, CUTOUTS, 'recortes.json'), 'utf8').catch(error => { if (error.code === 'ENOENT') return '{}'; throw error; }));

export async function buildSite({out = 'dist', read = readPublishedTrips, readPartners = readPublishedPartners, readPeople = readPublishedPeople, template = 'dist', site = siteConfig(), analytics = analyticsConfig(process.env, site), today = madridToday(), verifyDossiers = null} = {}) {
  const target = path.resolve(out);
  // Fetch once and validate everything before touching the existing output.
  const [tripDocuments, partnerDocuments, personDocuments] = await Promise.all([read(), readPartners(), readPeople()]);
  const people = adaptPeople(personDocuments, await readCutouts(template));
  const trips = withCrew(adaptTrips(tripDocuments, {today}), people), partners = adaptPartners(partnerDocuments);
  await verifyDossiers?.(trips);
  const parent = path.dirname(target);
  await mkdir(parent, {recursive: true});
  const lock = `${target}.build-lock`;
  await mkdir(lock); // Do not allow concurrent writers to the same output.
  const stage = `${target}.stage-${process.pid}`;
  const backup = `${target}.backup-${process.pid}`;
  let moved = false;
  try {
    await cp(template, stage, {recursive: true});
    // Keep every existing route reachable, but remove stale/unpublished commercial content.
    const previous = (await readdir(path.join(stage, 'viajes'), {withFileTypes: true})).filter(e => e.isDirectory()).map(e => e.name);
    for (const slug of new Set([...legacySlugs, ...previous])) {
      const dir = path.join(stage, 'viajes', slug);
      await rm(dir, {recursive: true, force: true});
      await mkdir(dir, {recursive: true});
      await writeFile(path.join(dir, 'index.html'), unavailablePage());
    }
    // Retain old registration URLs without leaving an unpublished form active.
    const registrationRoot = path.join(stage, 'inscripciones');
    const previousRegistrations = await readdir(registrationRoot, {withFileTypes: true}).catch(error => { if (error.code === 'ENOENT') return []; throw error; });
    for (const entry of previousRegistrations.filter(e => e.isDirectory())) {
      const dir = path.join(registrationRoot, entry.name);
      await rm(dir, {recursive: true, force: true});
      await mkdir(dir, {recursive: true});
      await writeFile(path.join(dir, 'index.html'), unavailablePage());
    }
    for (const trip of trips) {
      for (const slug of [trip.slug, ...(trip.aliases ?? [])]) {
        const dir = path.join(stage, 'viajes', slug);
        await mkdir(dir, {recursive: true});
        await writeFile(path.join(dir, 'index.html'), renderTrip(trip, trips, partners));
        const registrationDir = path.join(registrationRoot, slug);
        await mkdir(registrationDir, {recursive: true});
        await writeFile(path.join(registrationDir, 'index.html'), renderRegistration(trip, slug));
      }
    }
    for (const [file, render] of [['index.html', renderHomeTrips], ['viajes/index.html', renderCatalog], ['niveles/index.html', renderLevelTrips]]) {
      const output = path.join(stage, file);
      await writeFile(output, render(await readFile(output, 'utf8'), trips));
    }
    for (const route of PARTNER_PAGES) {
      const output = path.join(stage, route, 'index.html');
      await writeFile(output, renderPartnerPage(route, await readFile(output, 'utf8'), partners));
    }
    for (const route of TEAM_REGIONS) {
      const output = path.join(stage, route, 'index.html');
      await writeFile(output, renderTeamRegion(route, await readFile(output, 'utf8'), people, trips));
    }
    // The template is the previous output: whoever is no longer published must not keep their page.
    await rm(path.join(stage, TEAM_ROUTE), {recursive: true, force: true});
    for (const [route, html] of teamPages(people, trips)) {
      await mkdir(path.join(stage, route), {recursive: true});
      await writeFile(path.join(stage, route, 'index.html'), html);
    }
    // Dossier links are rewritten after the crawler files, so they skip meta, analytics and the sitemap.
    const dossierRoot = path.join(stage, DOSSIER_ROUTE);
    await rm(dossierRoot, {recursive: true, force: true});
    // Canonical URL and indexing for every page, then the crawler files that list them.
    const routes = [];
    for (const file of await htmlFiles(stage)) {
      const route = routeOf(file);
      routes.push(route);
      const output = path.join(stage, file);
      const meta = pageMeta(route, trips, site);
      const html = applySiteMeta(applyTeamLink(await readFile(output, 'utf8'), people.length > 0), meta, site);
      // Social previews and schema.org only on pages that are their own canonical URL.
      const structured = applyStructuredData(html, route, trips, site, {public: meta.canonical === route, people});
      await writeFile(output, applyAnalytics(structured, analyticsPage(route, trips), analytics));
    }
    const missing = path.join(stage, '404.html'); // The only page outside the loop: its footer is the same.
    await writeFile(missing, applyTeamLink(await readFile(missing, 'utf8'), people.length > 0));
    await writeFile(path.join(stage, 'robots.txt'), robotsTxt(site));
    await writeFile(path.join(stage, 'sitemap.xml'), sitemapXml(routes, trips, site));
    // A link already sent by email never 404s: vercel.json rewrites unknown /dossier/* to this catalogue fallback.
    await mkdir(dossierRoot, {recursive: true});
    await writeFile(path.join(dossierRoot, 'index.html'), redirectPage('/viajes/'));
    for (const {id, target} of dossierPages(trips)) {
      await mkdir(path.join(dossierRoot, id), {recursive: true});
      await writeFile(path.join(dossierRoot, id, 'index.html'), redirectPage(target));
    }
    await writeFile(path.join(stage, TRIP_BUNDLE), await tripBundle(stage));
    // The summary for AI assistants only exists where crawlers are invited.
    if (site.indexable) await writeFile(path.join(stage, 'llms.txt'), llmsTxt(trips, site, people));
    else await rm(path.join(stage, 'llms.txt'), {force: true});
    // Only the whitelisted public model; never tokens, raw CMS documents or import evidence.
    await writeFile(path.join(stage, 'catalog-snapshot.json'), JSON.stringify({source: 'sanity-published', trips, partners, people}, null, 2) + '\n');
    try { await rename(target, backup); moved = true; } catch (error) { if (error.code !== 'ENOENT') throw error; }
    try { await rename(stage, target); } catch (error) { if (moved) { await rename(backup, target); moved = false; } throw error; }
    if (moved) await rm(backup, {recursive: true, force: true});
    return {source: 'sanity-published', count: trips.length, out: target};
  } finally {
    await rm(stage, {recursive: true, force: true});
    await rm(lock, {recursive: true, force: true});
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.some(a => !a.startsWith('--out='))) throw Error('Uso: build.mjs [--out=/ruta/local]');
  try { console.log(JSON.stringify(await buildSite({out: args.find(a => a.startsWith('--out='))?.slice(6) ?? 'dist', verifyDossiers: assertDossiersReachable}))); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
