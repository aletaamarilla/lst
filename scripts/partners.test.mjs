// The brands LST works with: their records in Sanity, and the pages where they appear.
import test from 'node:test';
import assert from 'node:assert/strict';
import {access, mkdtemp, readFile, readdir, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {buildSite} from './build.mjs';
import {TOPICS, adaptPartners, partnerAnchor, partnerProblems, insuranceOffer} from './partners.mjs';
import {PARTNER_PAGES, renderPartnerPage} from './render-partners.mjs';
import {readPublishedPartners} from './sanity.mjs';
import {sanityWebhook} from './deployment-config.mjs';
import {practicalDetails} from './trip-sales-content.mjs';
import {renderTrip} from './render-trips.mjs';
import {structuredData} from './structured-data.mjs';
import {llmsTxt} from './llms.mjs';
import {analyticsPage} from './analytics.mjs';
import {siteFooter} from './legal.mjs';

const {trips, partners} = JSON.parse(await readFile('dist/catalog-snapshot.json', 'utf8'));
const confirmed = trips.filter(trip => trip.state === 'confirmed');
const read = route => readFile(`dist${route}index.html`, 'utf8');
const plain = html => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\u00a0/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1');
const section = (html, id) => new RegExp(`<section[^>]*\\bid="${id}"[\\s\\S]*?</section>`).exec(html)?.[0] ?? '';

// Records as Sanity returns them. Invented brands: the real ones are the client's to change.
const LOGO = {url: 'https://cdn.sanity.io/images/q5bj2rn2/production/abc-600x200.png', width: 600, height: 200};
const record = (topic, extra = {}) => ({name: `Marca ${topic}`, slug: {current: `marca_${topic}`}, visible: true, topic, discount: 7,
  url: `https://${topic}.example.com/?r=1`, linkDiscount: true, text: `Colaboramos con Marca ${topic}.`, ...extra});
const all = () => [record('seguro', {logo: LOGO}), record('internet', {code: 'AMBOS7'}), record('neopreno', {linkDiscount: false, code: 'CODIGO7'}), record('surfskate')];
const quiet = () => {};

async function pages(dir = 'dist') {
  const found = [];
  for (const entry of await readdir(dir, {withFileTypes: true})) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...await pages(file));
    else if (entry.name.endsWith('.html')) found.push(file);
  }
  return found;
}

test('a record becomes what the pages need, in the order of the page', () => {
  const brands = adaptPartners(all().reverse(), quiet);
  assert.deepEqual(Object.keys(brands), Object.keys(TOPICS));
  assert.deepEqual(brands.seguro, {id: 'marca_seguro', name: 'Marca seguro', url: 'https://seguro.example.com/?r=1', discount: 7, viaLink: true, text: 'Colaboramos con Marca seguro.', logo: {src: LOGO.url, width: 600, height: 200}});
  assert.equal(brands.neopreno.code, 'CODIGO7');
  assert.equal(brands.neopreno.viaLink, false);
});

test('a hidden brand is left out', () => {
  assert.deepEqual(Object.keys(adaptPartners([record('seguro', {visible: false}), record('internet')], quiet)), ['internet']);
});

// A brand must never stop the trips from being published: the record is skipped and the log says why.
test('a record with a mistake is skipped with a warning instead of stopping the build', () => {
  const bad = [{url: 'http://a.example.com/'}, {url: 'javascript:alert(1)'}, {discount: 0}, {discount: 7.5}, {name: ' '}, {text: ''}, {slug: {current: 'Con Espacios'}}, {topic: 'otro'},
    {linkDiscount: false}, {linkDiscount: false, code: 'CON ESPACIO'}, {logo: {...LOGO, url: 'https://example.com/logo.png'}}];
  for (const extra of bad) {
    const warnings = [];
    assert.deepEqual(adaptPartners([record('seguro', extra)], message => warnings.push(message)), {}, JSON.stringify(extra));
    assert.equal(warnings.length, 1, JSON.stringify(extra));
  }
});

test('two visible brands for the same section: the last one edited is shown', () => {
  const warnings = [];
  const brands = adaptPartners([record('seguro', {name: 'Nueva', _updatedAt: '2027-02-01T00:00:00Z'}), record('seguro', {name: 'Antigua', _updatedAt: '2026-12-19T00:00:00Z'})], message => warnings.push(message));
  assert.equal(brands.seguro.name, 'Nueva');
  assert.match(warnings[0], /Antigua/);
});

test('a brand link is marked as sponsored, opens apart and says which brand it is', () => {
  const {seguro} = adaptPartners([record('seguro', {url: 'https://a.example.com/?r=1&b=2'})], quiet);
  assert.equal(partnerAnchor(seguro, 'el enlace de LST'), '<a href="https://a.example.com/?r=1&amp;b=2" target="_blank" rel="sponsored noopener" data-partner="marca_seguro">el enlace de LST</a>');
});

test('a brand link without its mark, or to an address outside the list, is a problem', () => {
  const brands = adaptPartners(all(), quiet), {url} = brands.seguro;
  assert.deepEqual(partnerProblems(partnerAnchor(brands.seguro, 'x'), brands), []);
  for (const bad of [`<a href="${url}" target="_blank" rel="noopener" data-partner="marca_seguro">x</a>`, `<a href="${url}" rel="sponsored noopener" data-partner="marca_seguro">x</a>`,
    `<a href="${url}" target="_blank" rel="sponsored noopener">x</a>`, '<a href="https://seguro.example.com/?r=otro" target="_blank" rel="sponsored noopener" data-partner="marca_seguro">x</a>',
    '<a href="https://retirada.example.com/" target="_blank" rel="sponsored noopener" data-partner="retirada">x</a>'])
    assert.equal(partnerProblems(bad, brands).length, 1, bad);
  assert.deepEqual(partnerProblems('<a href="https://www.instagram.com/letsurftogether/">x</a><a href="/viajes/">x</a>', brands), []);
});

test('the insurance sentence says how the saving is obtained', () => {
  const offer = extra => insuranceOffer(adaptPartners([record('seguro', extra)], quiet).seguro);
  assert.deepEqual(offer(), {text: 'Con el enlace de LST pagas un 7 % menos en Marca seguro.', link: 'el enlace de LST'});
  assert.deepEqual(offer({linkDiscount: false, code: 'SOLO7'}), {text: 'Con el código SOLO7 pagas un 7 % menos en Marca seguro.', link: 'Marca seguro'});
});

test('the insurance card of a trip follows the record, and keeps the rest when there is no brand', () => {
  const trip = confirmed[0], brands = adaptPartners(all(), quiet);
  const card = list => practicalDetails(trip, list).find(item => item.title === 'El seguro para tu viaje').text;
  assert.match(card(brands), /Con el enlace de LST pagas un 7 % menos en Marca seguro\.$/);
  assert.ok(section(renderTrip(trip, trips, brands), 'practico').includes(`Con ${partnerAnchor(brands.seguro, 'el enlace de LST')} pagas un 7 % menos en Marca seguro.`));
  assert.match(card({}), /El seguro de viaje es obligatorio/);
  assert.doesNotMatch(card({}), /pagas un/);
  assert.doesNotMatch(section(renderTrip(trip, trips), 'practico'), /data-partner/);
});

test('«Prepara tu viaje» shows each brand with its link, its discount, how to get it and its logo or its name', async () => {
  const brands = adaptPartners(all(), quiet), html = renderPartnerPage('/prepara-tu-viaje/', await read('/prepara-tu-viaje/'), brands);
  const board = /<nav class="pt-board"[\s\S]*?<\/nav>/.exec(html)[0];
  for (const [topic, brand] of Object.entries(brands)) {
    const block = section(html, topic);
    assert.ok(block.includes(`href="${brand.url}"`), `${topic}: link`);
    assert.match(plain(block), new RegExp(`7 % de descuento en ${brand.name}`));
    assert.ok(plain(block).includes(brand.text), `${topic}: text`);
    assert.ok(board.includes(`href="#${topic}"`), `${topic}: on the board`);
  }
  assert.match(plain(section(html, 'seguro')), /Va con el enlace, sin código/);
  assert.match(section(html, 'internet'), /Con el enlace o con el código <code>AMBOS7<\/code>/);
  assert.match(section(html, 'neopreno'), /Con el código <code>CODIGO7<\/code>/);
  assert.match(board, /<img src="https:\/\/cdn\.sanity\.io\/[^"]+" width="600" height="200" alt="Marca seguro"/);
  assert.match(section(html, 'seguro'), /<img src="https:\/\/cdn\.sanity\.io\/[^"]+" width="600" height="200" alt=""/); // The name is in the sentence beside it.
  assert.match(board, /<span class="pt-sticker[^"]*">Marca neopreno<\/span>/);
  assert.match(plain(html), /con descuento en cuatro marcas/);
  assert.match(plain(html), /Colaboramos con estas cuatro marcas[\s\S]*LST puede recibir una comisión/);
});

test('hiding brands takes out only what is theirs', async () => {
  const page = await read('/prepara-tu-viaje/');
  const one = renderPartnerPage('/prepara-tu-viaje/', page, adaptPartners([record('internet')], quiet));
  assert.match(plain(one), /con descuento en una marca\./);
  assert.match(plain(one), /Colaboramos con esta marca\./);
  assert.equal((one.match(/<li><a href="#/g) ?? []).length, 1);
  assert.doesNotMatch(section(one, 'seguro'), /data-partner|pt-deal/);
  assert.match(plain(section(one, 'seguro')), /el seguro es obligatorio[\s\S]*comprueba en la póliza/);
  const none = renderPartnerPage('/prepara-tu-viaje/', page, {});
  assert.doesNotMatch(none, /data-partner|pt-disclosure"|descuento en/);
  assert.match(plain(none), /Lo que conviene dejar listo antes de salir\./);
  for (const topic of Object.keys(TOPICS)) assert.ok(section(none, topic), topic);
  // Showing them again gives back the same page.
  assert.equal(renderPartnerPage('/prepara-tu-viaje/', none, partners), page);
});

test('texts written in Sanity are text, never markup', async () => {
  const html = renderPartnerPage('/prepara-tu-viaje/', await read('/prepara-tu-viaje/'), adaptPartners([record('seguro', {name: 'A & <b>B</b>', text: 'Uno $& <script>x</script>\n\nDos'})], quiet));
  assert.ok(section(html, 'seguro').includes('<p>Uno $&amp; &lt;script&gt;x&lt;/script&gt;</p><p>Dos</p>'));
  assert.ok(section(html, 'seguro').includes('A &amp; &lt;b&gt;B&lt;/b&gt;'));
});

test('the FAQs and the conditions follow the insurance record', async () => {
  const brands = adaptPartners(all(), quiet);
  const faq = renderPartnerPage('/preguntas-frecuentes/', await read('/preguntas-frecuentes/'), brands);
  assert.ok(faq.includes(`Con ${partnerAnchor(brands.seguro, 'el enlace de LST')} pagas un 7 % menos en Marca seguro.`));
  const conditions = renderPartnerPage('/condiciones/', await read('/condiciones/'), brands);
  assert.ok(conditions.replace(/<!-- [^>]*-->/g, '').includes(`Nuestros participantes tienen un 7 % de descuento en Marca seguro con ${partnerAnchor(brands.seguro, 'el enlace de Let’s Surf Together')}. Sin seguro`));
  for (const route of ['/preguntas-frecuentes/', '/condiciones/']) {
    const without = renderPartnerPage(route, await read(route), {});
    // The build writes the schema.org data after the brands, so its copy of the answers is checked in the full build below.
    assert.doesNotMatch(without.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, ''), /data-partner|% de descuento en|% menos en/, route);
    assert.match(plain(without), /seguro/);
  }
  assert.match(/<summary>¿Tengo que llevar tabla y neopreno\?[\s\S]*?<\/details>/.exec(faq)[0], /href="\/prepara-tu-viaje\/#neopreno"/);
});

test('the published pages match the published records', async () => {
  for (const route of PARTNER_PAGES) {
    const html = await read(route);
    assert.equal(renderPartnerPage(route, html, partners), html, route);
  }
  for (const brand of Object.values(partners)) assert.doesNotMatch(`${brand.name} ${brand.code}`, /warmouth|LUCAS15/i);
});

test('a full build shows the published brands, and a wrong or hidden one leaves no trace even for Google', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'lst-partners-'));
  const build = async (name, docs) => {
    const out = path.join(root, name);
    await buildSite({today: '2026-11-01', out, read: async () => [], readPartners: async () => docs, readPeople: async () => []});
    const pages = Object.fromEntries(await Promise.all(PARTNER_PAGES.map(async route => [route, await readFile(path.join(out, route, 'index.html'), 'utf8')])));
    return {pages, snapshot: JSON.parse(await readFile(path.join(out, 'catalog-snapshot.json'), 'utf8'))};
  };
  const warn = console.warn;
  console.warn = quiet;
  try {
    const shown = await build('shown', all());
    assert.equal(shown.snapshot.partners.seguro.name, 'Marca seguro');
    for (const route of PARTNER_PAGES) assert.ok(shown.pages[route].includes('data-partner="marca_seguro"'), route);
    assert.equal(shown.pages['/preguntas-frecuentes/'].split('% menos en Marca seguro').length, 3); // On the page and in its schema.org copy.
    const gone = await build('gone', [record('seguro', {visible: false}), record('internet', {discount: 0})]);
    assert.deepEqual(gone.snapshot.partners, {});
    for (const route of PARTNER_PAGES) assert.doesNotMatch(gone.pages[route], /data-partner|% menos en|% de descuento en|Marca |IATI/, route);
  } finally {
    console.warn = warn;
    await rm(root, {recursive: true, force: true});
  }
});

test('the brands are read from Sanity once, published only, and a change rebuilds the site', async () => {
  const urls = [];
  const fetchImpl = async url => { urls.push(new URL(url)); return {ok: true, json: async () => ({result: []})}; };
  assert.deepEqual(await readPublishedPartners({env: {}, fetchImpl}), []);
  assert.equal(urls.length, 1);
  assert.equal(urls[0].searchParams.get('perspective'), 'published');
  assert.match(urls[0].searchParams.get('query'), /_type == "partner"/);
  assert.match(sanityWebhook.rule.filter, /before\(\)\._type in \["trip", "partner", "person"\] \|\| after\(\)\._type in \["trip", "partner", "person"\]/);
});

test('a trip on sale leads to «Prepara tu viaje»; one without dates does not', () => {
  const trip = confirmed[0];
  assert.match(section(renderTrip(trip, trips), 'practico'), /<a class="text-link" href="\/prepara-tu-viaje\/">/);
  const upcoming = renderTrip({...trip, state: 'upcoming', availability: 'enquiry', departures: []}, trips, partners);
  assert.doesNotMatch(upcoming.replace(/<footer[\s\S]*<\/footer>/, ''), /prepara-tu-viaje|data-partner/);
});

test('«Prepara tu viaje» names surf in its title, answers the insurance question on its own, and is shared with its own photo', async () => {
  const html = await read('/prepara-tu-viaje/');
  assert.equal(plain(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)[1]), 'Prepara tu viaje de surf');
  // An assistant quotes one sentence, not the page: it has to say who asks for the insurance.
  assert.match(plain(section(html, 'seguro')), /Para viajar con Let’s Surf Together el seguro es obligatorio/);
  const image = /property="og:image" content="https:\/\/[^/]+([^"]+)"/.exec(html)[1];
  assert.equal(image, '/assets/og-prepara-tu-viaje.jpg');
  await access(`dist${image}`);
});

test('the insurance section says what it must cover and sends people to read the policy', async () => {
  const text = plain(section(await read('/prepara-tu-viaje/'), 'seguro'));
  for (const fact of [/obligatorio/, /Accidentes/, /Asistencia médica/, /surf/, /Repatriación/, /póliza/]) assert.match(text, fact);
});

test('no published page links to a brand without its mark', async () => {
  const problems = [];
  for (const file of await pages()) problems.push(...partnerProblems(await readFile(file, 'utf8'), partners).map(problem => `${file}: ${problem}`));
  assert.deepEqual(problems, []);
});

test('every footer leads to «Prepara tu viaje», and the main menu stays as it was', async () => {
  assert.match(siteFooter(), /<a href="\/prepara-tu-viaje\/">Prepara tu viaje<\/a>/);
  for (const file of await pages()) {
    const html = await readFile(file, 'utf8');
    const links = /<nav class="lst-footer-links"[\s\S]*?<\/nav>/.exec(html)?.[0];
    if (links) assert.ok(links.includes('href="/prepara-tu-viaje/"'), file);
    assert.doesNotMatch(/<nav id="main-nav"[\s\S]*?<\/nav>/.exec(html)?.[0] ?? '', /prepara-tu-viaje/, file);
  }
});

test('search engines, assistants and the report know the page', () => {
  const site = {origin: 'https://www.example.com', indexable: true};
  const crumbs = structuredData('/prepara-tu-viaje/', '<title>x</title>', [], site)['@graph'].find(node => node['@type'] === 'BreadcrumbList');
  assert.equal(crumbs?.itemListElement.at(-1).name, 'Prepara tu viaje');
  assert.match(llmsTxt(trips, site), /\(https:\/\/www\.example\.com\/prepara-tu-viaje\/\)/);
  assert.deepEqual(analyticsPage('/prepara-tu-viaje/', trips), {page_type: 'prepare'});
});
