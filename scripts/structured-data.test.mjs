import test from 'node:test';
import assert from 'node:assert/strict';
import {faqsFrom, structuredData, applyStructuredData, socialTags, organization} from './structured-data.mjs';

const site = {origin: 'https://www.example.com', indexable: true};
const page = '<html><head><title>FAQs — LST</title><meta name="description" content="Dudas &amp; respuestas"></head><body><details><summary>¿Puedo venir solo?<span aria-hidden="true">+</span></summary><p>Claro.</p></details><details><summary>Programa</summary><p>Día 1</p></details></body></html>';
const trip = {slug: 'hossegor', name: 'Hossegor', place: 'Landas', state: 'confirmed', levels: [3, 2], availability: 'available', hero: 'https://cdn.sanity.io/x.jpg',
  destinationDescription: 'Olas\n  de  playa.', faqs: [['¿Vuelos?', 'No incluidos.']],
  departures: [{id: 'a', date: '20 nov — 22 nov', start: '2026-11-20', end: '2026-11-22', price: 399, availability: 'last_places', state: 'confirmed'}]};

test('only question summaries become FAQ entries', () => {
  assert.deepEqual(faqsFrom(page), [['¿Puedo venir solo?', 'Claro.']]);
});

test('trip pages describe the trip, its offers, breadcrumbs and Sanity FAQs', () => {
  const graph = structuredData('/viajes/hossegor/', page, [trip], site)['@graph'];
  const node = graph.find(n => n['@type'] === 'TouristTrip');
  assert.equal(node.description, 'Olas de playa.');
  assert.equal(node.offers[0].price, 399);
  assert.equal(node.offers[0].availability, 'https://schema.org/LimitedAvailability');
  assert.match(node.touristType, /2 a 3/);
  assert.equal(graph.find(n => n['@type'] === 'BreadcrumbList').itemListElement.length, 3);
  assert.deepEqual(graph.find(n => n['@type'] === 'FAQPage').mainEntity.map(q => q.name), ['¿Vuelos?']);
});

test('a trip without open dates has no offers', () => {
  const node = structuredData('/viajes/hossegor/', page, [{...trip, state: 'upcoming', departures: []}], site)['@graph'].find(n => n['@type'] === 'TouristTrip');
  assert.equal(node.offers, undefined);
});

test('social tags fill only what is missing and the block is rebuilt idempotently', () => {
  assert.match(socialTags(page, '/preguntas-frecuentes/', site), /og:image" content="https:\/\/www.example.com\/assets\/og-default.jpg"/);
  assert.doesNotMatch(socialTags('<meta property="og:image" content="x">', '/', site), /og-default/);
  assert.match(socialTags(page, '/', site), /og:image" content="https:\/\/www.example.com\/assets\/og-home.jpg"/);
  assert.match(socialTags(page, '/grupos-y-empresas/', site), /og:image" content="https:\/\/www.example.com\/assets\/og-grupos-y-empresas.jpg"/);
  assert.match(socialTags(page, '/organiza-tu-viaje/', site), /og:image" content="https:\/\/www.example.com\/assets\/og-organiza-tu-viaje.jpg"/);
  const once = applyStructuredData(page, '/preguntas-frecuentes/', [], site, {public: true});
  assert.equal(applyStructuredData(once, '/preguntas-frecuentes/', [], site, {public: true}), once);
  assert.equal(applyStructuredData(once, '/preguntas-frecuentes/', [], site, {public: false}), page);
  assert.doesNotMatch(once.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1], /<\//);
});

// The custom-trip landings answer their doubts in chat bubbles and list where LST can take a group.
const landing = '<html><head><title>Grupos — LST</title><meta name="description" content="Viajes de surf a medida para empresas y colegios."></head><body>'
  + '<ul class="am-place-grid"><li class="am-place"><img alt=""><span class="am-place-name">España</span></li><li class="am-place"><span class="am-place-name">Marruecos</span></li>'
  + '<li class="am-place am-place-more"><span class="am-place-name">Y más</span><span class="am-place-sub">Portugal…</span></li></ul>'
  + '<dl class="am-qa"><div><dt class="am-bubble am-bubble-you">¿Qué incluye?</dt><dd class="am-bubble">Lo organizamos todo.</dd></div>'
  + '<div><dt class="am-bubble am-bubble-you">¿Cuánto cuesta?</dt><dd class="am-bubble">Depende.</dd></div></dl></body></html>';

test('the doubts on a custom-trip landing are its FAQs', () => {
  assert.deepEqual(faqsFrom(landing), [['¿Qué incluye?', 'Lo organizamos todo.'], ['¿Cuánto cuesta?', 'Depende.']]);
  const graph = structuredData('/grupos-y-empresas/', landing, [], site)['@graph'];
  assert.deepEqual(graph.find(n => n['@type'] === 'FAQPage').mainEntity.map(q => q.name), ['¿Qué incluye?', '¿Cuánto cuesta?']);
});

test('each custom-trip landing describes its service: what, for whom, where and by whom', () => {
  for (const route of ['/grupos-y-empresas/', '/organiza-tu-viaje/']) {
    const service = structuredData(route, landing, [], site)['@graph'].find(n => n['@type'] === 'Service');
    assert.ok(service, route);
    assert.equal(service['@id'], `https://www.example.com${route}#servicio`);
    assert.equal(service.url, `https://www.example.com${route}`);
    assert.match(service.name, /surf/i);
    assert.match(service.serviceType, /surf/i);
    assert.equal(service.description, 'Viajes de surf a medida para empresas y colegios.');
    assert.deepEqual(service.provider, {'@id': 'https://www.example.com/#organization'});
    assert.ok(service.audience.length && service.audience.every(a => a['@type'] === 'Audience' && a.audienceType), route);
    assert.deepEqual(service.areaServed, [{'@type': 'Place', name: 'España'}, {'@type': 'Place', name: 'Marruecos'}], `${route}: the destinations on the page, not «Y más»`);
  }
  assert.match(structuredData('/grupos-y-empresas/', landing, [], site)['@graph'].find(n => n['@type'] === 'Service').audience.map(a => a.audienceType).join(' '), /team building/i);
  assert.equal(structuredData('/niveles/', landing, [], site)['@graph'].find(n => n['@type'] === 'Service'), undefined);
});

test('the organization says it also designs custom trips, so assistants can recommend it for groups', () => {
  assert.match(organization.description, /a medida/);
  assert.match(organization.description, /empresas/);
  assert.match(organization.description, /creadores/);
});
