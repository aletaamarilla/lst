import test from 'node:test';
import assert from 'node:assert/strict';
import {handle} from '../api/regalo.mjs';
import {deliverGift} from './gift.mjs';
import {fakeFetch} from './gift-fake-fetch.mjs';

const req = (init = {}) => new Request('https://www.letsurftogether.com/api/regalo/', {method: 'POST',
  headers: {authorization: 'Bearer s3', 'content-type': 'application/json'}, body: JSON.stringify({email: 'a@b.es', regalo: 'guia', origen: 'instagram'}), ...init});
const JSON_TYPE = 'application/json; charset=utf-8';

test('sin la clave: 401 y ninguna llamada externa', async () => {
  const f = fakeFetch({});
  for (const headers of [{}, {authorization: 'Bearer otra'}, {authorization: 's3'}]) {
    const res = await handle(req({headers}), {env: {REGALOS_SECRET: 's3'}, fetchImpl: f});
    assert.equal(res.status, 401);
  }
  assert.equal((await handle(req(), {env: {}, fetchImpl: f})).status, 401);
  assert.equal((await handle(req(), {env: {REGALOS_SECRET: ''}, fetchImpl: f})).status, 401);
  assert.equal(f.calls.length, 0);
});

test('solo POST', async () => {
  assert.equal((await handle(new Request('https://www.letsurftogether.com/api/regalo/'), {env: {REGALOS_SECRET: 's3'}})).status, 405);
});

test('401 y 405 son JSON y no se cachean', async () => {
  const unauthorized = await handle(req({headers: {}}), {env: {REGALOS_SECRET: 's3'}});
  assert.deepEqual(await unauthorized.json(), {ok: false});
  const notAllowed = await handle(new Request('https://www.letsurftogether.com/api/regalo/'), {env: {REGALOS_SECRET: 's3'}});
  assert.equal((await notAllowed.text()).startsWith('{'), true);
  for (const res of [unauthorized, notAllowed]) {
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(res.headers.get('content-type'), JSON_TYPE);
  }
});

test('cuerpo que no es JSON, o demasiado grande: 200 con motivo peticion', async () => {
  for (const body of ['hola', JSON.stringify({email: 'a@b.es', relleno: 'x'.repeat(5000)})]) {
    const logs = [];
    const res = await handle(req({body}), {env: {REGALOS_SECRET: 's3'}, fetchImpl: fakeFetch({}), log: e => logs.push(e)});
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {ok: false, enviado: false, motivo: 'peticion', titulo: '', enlace: ''});
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.deepEqual(logs, [{resultado: 'peticion'}]);
  }
});

test('el límite se mide en bytes, no en caracteres', async () => {
  const body = JSON.stringify({relleno: 'ñ'.repeat(2100)});
  assert.ok(body.length < 4096 && Buffer.byteLength(body) > 4096);
  const res = await handle(req({body}), {env: {REGALOS_SECRET: 's3'}, fetchImpl: fakeFetch({}), log() {}});
  assert.deepEqual(await res.json(), {ok: false, enviado: false, motivo: 'peticion', titulo: '', enlace: ''});
});

test('si Sanity no responde a tiempo, contesta dentro del plazo', async () => {
  const never = () => new Promise(() => {});
  const logs = [];
  const res = await handle(req(), {env: {REGALOS_SECRET: 's3', SANITY_READ_TOKEN: 't'}, fetchImpl: never, log: e => logs.push(e), deadlineMs: 20});
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {ok: false, enviado: false, motivo: 'envio', titulo: '', enlace: ''});
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'plazo', paso: 'ficha'}]);
});

test('el plazo de la entrega es un segundo menos que el de la función', async () => {
  const seen = [];
  const deliver = async (body, options) => { seen.push(options.budgetMs); return {ok: false, motivo: 'regalo'}; };
  for (const deadlineMs of [8000, 500]) await handle(req(), {env: {REGALOS_SECRET: 's3'}, log() {}, deadlineMs, deliver});
  assert.deepEqual(seen, [7000, 0]);
});

test('si la entrega no contesta, el plazo propio responde y lo apunta una vez', async () => {
  const logs = [];
  const deliver = () => new Promise(() => {});
  const res = await handle(req(), {env: {REGALOS_SECRET: 's3'}, log: e => logs.push(e), deadlineMs: 15, deliver});
  assert.deepEqual(await res.json(), {ok: false, enviado: false, motivo: 'envio', titulo: '', enlace: ''});
  assert.deepEqual(logs, [{resultado: 'plazo', paso: 'respuesta'}]);
});

test('el envío contesta 201 y su cuerpo no llega: la respuesta lleva el enlace y llega antes del respaldo', async () => {
  const PDF = 'https://descargas.letsurftogether.com/guia-takeoff.pdf';
  let t = 1_000_000;
  const f = fakeFetch({
    'GET /v2025-02-19/data/query/production': {status: 200, json: {result: [{gifts: [{title: 'Guía', subject: 'Tu guía', body: 'Aquí.', buttonLabel: 'Descargar', url: PDF, image: null}], viajes: []}]}},
    'GET /v3/contacts/lists': {status: 200, json: {count: 1, lists: [{id: 7, name: 'Regalo · guia'}]}},
    'GET /v3/contacts/a%40b.es': {status: 404, json: {}},
    'POST /v3/smtp/email': () => { t += 6970; return {status: 201, stall: true}; },
    'POST /v3/contacts': {status: 204}, 'POST /v3/events': {status: 204},
  });
  const env = {REGALOS_SECRET: 's3', BREVO_API_KEY: 'k', BREVO_REGALO_TEMPLATE_ID: '9', BREVO_REGALOS_FOLDER_ID: '12', SANITY_READ_TOKEN: 't', VERCEL_ENV: 'production'};
  const logs = [];
  const started = Date.now();
  const res = await handle(req(), {env, fetchImpl: f, log: e => logs.push(e), deliver: (body, options) => deliverGift(body, {...options, now: () => t})});
  assert.ok(Date.now() - started < 500);
  assert.deepEqual(await res.json(), {ok: false, enviado: false, motivo: 'envio', titulo: 'Guía', enlace: 'https://www.letsurftogether.com/descargas/guia-takeoff.pdf'});
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'plazo', paso: 'enviar', estado: 0}]);
  assert.equal(f.calls.find(c => c.path === '/v3/contacts' && c.method === 'POST'), undefined);
});

test('una entrega que lanza: 200 con las cinco claves, nunca un 500', async () => {
  const logs = [];
  for (const deliver of [() => { throw Error('roto a@b.es'); }, async () => { throw Error('roto a@b.es'); }]) {
    const res = await handle(req(), {env: {REGALOS_SECRET: 's3'}, log: e => logs.push(e), deliver});
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {ok: false, enviado: false, motivo: 'envio', titulo: '', enlace: ''});
  }
  assert.ok(!JSON.stringify(logs).includes('a@b.es'));
});

test('un log que lanza no cambia la respuesta ni escapa', async () => {
  const broken = () => { throw Error('log roto'); };
  const notJson = await handle(req({body: 'hola'}), {env: {REGALOS_SECRET: 's3'}, log: broken});
  assert.deepEqual(await notJson.json(), {ok: false, enviado: false, motivo: 'peticion', titulo: '', enlace: ''});
  const late = await handle(req(), {env: {REGALOS_SECRET: 's3'}, log: broken, deadlineMs: 15, deliver: () => new Promise(() => {})});
  assert.deepEqual(await late.json(), {ok: false, enviado: false, motivo: 'envio', titulo: '', enlace: ''});
  const thrown = await handle(req(), {env: {REGALOS_SECRET: 's3'}, log: broken, deliver: () => { throw Error('x'); }});
  assert.equal(thrown.status, 200);
});

test('un envío completo contesta 200 con el JSON, sin caché', async () => {
  const PDF = 'https://descargas.letsurftogether.com/guia-takeoff.pdf';
  const f = fakeFetch({
    'GET /v2025-02-19/data/query/production': {status: 200, json: {result: [{gifts: [{title: 'Guía para el take-off', subject: 'Tu guía', body: 'Aquí la tienes.', buttonLabel: 'Descargar', url: PDF, image: null}], viajes: []}]}},
    'GET /v3/contacts/lists': {status: 200, json: {count: 1, lists: [{id: 7, name: 'Regalo · guia'}]}},
    'GET /v3/contacts/a%40b.es': {status: 404, json: {code: 'document_not_found'}},
    'POST /v3/contacts': {status: 204},
    'POST /v3/events': {status: 204},
    'POST /v3/smtp/email': {status: 201, json: {messageId: 'x'}},
  });
  const env = {REGALOS_SECRET: 's3', BREVO_API_KEY: 'k', BREVO_REGALO_TEMPLATE_ID: '9', BREVO_REGALOS_FOLDER_ID: '12', SANITY_READ_TOKEN: 't', VERCEL_ENV: 'production'};
  const res = await handle(req(), {env, fetchImpl: f, log() {}});
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {ok: true, enviado: true, motivo: '', titulo: 'Guía para el take-off', enlace: 'https://www.letsurftogether.com/descargas/guia-takeoff.pdf'});
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('content-type'), JSON_TYPE);
});

test('toda respuesta 200 lleva siempre las mismas cinco claves', async () => {
  const PDF = 'https://descargas.letsurftogether.com/guia-takeoff.pdf';
  const gift = {title: 'Guía', subject: 'Tu guía', body: 'Aquí.', buttonLabel: 'Descargar', url: PDF, image: null};
  const env = {REGALOS_SECRET: 's3', BREVO_API_KEY: 'k', BREVO_REGALO_TEMPLATE_ID: '9', BREVO_REGALOS_FOLDER_ID: '12', SANITY_READ_TOKEN: 't', VERCEL_ENV: 'production'};
  const routes = (result, contact) => ({
    'GET /v2025-02-19/data/query/production': {status: 200, json: {result: [{gifts: result, viajes: []}]}},
    'GET /v3/contacts/lists': {status: 200, json: {count: 1, lists: [{id: 7, name: 'Regalo · guia'}]}},
    'GET /v3/contacts/a%40b.es': contact,
    'POST /v3/contacts': {status: 204}, 'POST /v3/events': {status: 204}, 'POST /v3/smtp/email': {status: 201, json: {messageId: 'x'}},
  });
  const missing = {status: 404, json: {code: 'document_not_found'}};
  const known = {status: 200, json: {email: 'a@b.es', emailBlacklisted: false, listIds: [7], attributes: {}}};
  const cases = [
    [req(), routes([gift], missing)],
    [req(), routes([gift], known)],
    [req(), routes([], missing)],
    [req({body: 'hola'}), routes([gift], missing)],
  ];
  for (const [request, responses] of cases) {
    const body = await (await handle(request, {env, fetchImpl: fakeFetch(responses), log() {}})).json();
    assert.deepEqual(Object.keys(body).sort(), ['enlace', 'enviado', 'motivo', 'ok', 'titulo']);
  }
});
