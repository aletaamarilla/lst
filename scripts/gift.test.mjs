import test from 'node:test';
import assert from 'node:assert/strict';
import {readGift, deliverGift} from './gift.mjs';
import {fakeFetch} from './gift-fake-fetch.mjs';

const PDF = 'https://descargas.letsurftogether.com/guia-takeoff.pdf';
const GUIA = {title: 'Guía para el take-off', subject: 'Tu guía', body: 'Aquí la tienes.', buttonLabel: 'Descargar', url: PDF, image: null};
const ENLACE = 'https://www.letsurftogether.com/descargas/guia-takeoff.pdf';
const SANITY = 'GET /v2025-02-19/data/query/production';
const ENV = {BREVO_API_KEY: 'k', BREVO_REGALO_TEMPLATE_ID: '9', BREVO_REGALOS_FOLDER_ID: '12', SANITY_READ_TOKEN: 't', VERCEL_ENV: 'production'};
const REQ = {email: 'Ana@ejemplo.com', nombre: 'Ana', instagram: 'ana_surf', regalo: 'guia', origen: 'instagram', novedades: true};
const BARE = {email: 'ana@ejemplo.com', regalo: 'guia', origen: 'instagram'};

function setup({table = {}, env = {}, gifts = [GUIA]} = {}) {
  const f = fakeFetch({
    [SANITY]: {status: 200, json: {result: gifts}},
    'GET /v3/contacts/lists': {status: 200, json: {count: 1, lists: [{id: 7, name: 'Regalo · guia'}]}},
    'POST /v3/contacts/lists': {status: 201, json: {id: 31}},
    'GET /v3/contacts/ana%40ejemplo.com': {status: 404, json: {code: 'document_not_found'}},
    'POST /v3/contacts': {status: 204},
    'POST /v3/events': {status: 204},
    'POST /v3/smtp/email': {status: 201, json: {messageId: 'x'}},
    ...table,
  });
  const logs = [];
  return {f, logs, run: body => deliverGift(body, {env: {...ENV, ...env}, fetchImpl: f, log: entry => logs.push(entry)})};
}
const post = (f, path) => f.calls.find(c => c.method === 'POST' && c.path === path);
const brevoCalls = f => f.calls.filter(c => new URL(c.url).host === 'api.brevo.com');
const noPersonalData = logs => {
  const text = JSON.stringify(logs);
  for (const secret of ['ana@ejemplo.com', 'Ana', 'ana_surf']) assert.ok(!text.includes(secret), secret);
  for (const entry of logs) assert.deepEqual(Object.keys(entry).filter(k => !['regalo', 'origen', 'resultado'].includes(k)), []);
};

test('contacto nuevo: envía, guarda y registra', async () => {
  const {f, logs, run} = setup();
  assert.deepEqual(await run(REQ), {ok: true, enviado: true, titulo: 'Guía para el take-off', enlace: ENLACE});
  const mail = post(f, '/v3/smtp/email').body;
  assert.equal(mail.templateId, 9);
  assert.deepEqual(mail.to, [{email: 'ana@ejemplo.com', name: 'Ana'}]);
  assert.equal(mail.params.saludo, 'Hola Ana,');
  assert.equal(mail.params.origen, 'Instagram');
  assert.equal(mail.params.foto, 'https://www.letsurftogether.com/assets/og-default.jpg');
  assert.deepEqual(mail.params, {asunto: 'Tu guía', titulo: 'Guía para el take-off', saludo: 'Hola Ana,', texto: 'Aquí la tienes.',
    boton: 'Descargar', enlace: ENLACE, foto: 'https://www.letsurftogether.com/assets/og-default.jpg', origen: 'Instagram'});
  assert.deepEqual(post(f, '/v3/contacts').body, {email: 'ana@ejemplo.com', updateEnabled: true, listIds: [7],
    attributes: {ULTIMO_REGALO: 'guia', ORIGEN_REGALO: 'instagram', NOMBRE_INSTAGRAM: 'Ana', INSTAGRAM: 'ana_surf', OPT_IN: true}});
  assert.deepEqual(f.calls.filter(c => c.method === 'POST').map(c => c.path), ['/v3/smtp/email', '/v3/contacts', '/v3/events']);
  assert.deepEqual(post(f, '/v3/events').body.event_properties, {regalo: 'guia', origen: 'instagram'});
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'enviado'}]);
  noPersonalData(logs);
});

test('sin nombre ni novedades: saludo genérico y atributos mínimos', async () => {
  const {f, logs, run} = setup();
  assert.deepEqual(await run(BARE), {ok: true, enviado: true, titulo: GUIA.title, enlace: ENLACE});
  const mail = post(f, '/v3/smtp/email').body;
  assert.equal(mail.params.saludo, 'Hola,');
  assert.deepEqual(mail.to, [{email: 'ana@ejemplo.com'}]);
  assert.deepEqual(post(f, '/v3/contacts').body.attributes, {ULTIMO_REGALO: 'guia', ORIGEN_REGALO: 'instagram'});
  for (const call of f.calls) assert.ok(!JSON.stringify(call.body ?? {}).includes('"NOMBRE"'));
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'enviado'}]);
  noPersonalData(logs);
});

test('la foto de la ficha sale de Sanity con ancho máximo', async () => {
  const {f, run} = setup({gifts: [{...GUIA, image: 'https://cdn.sanity.io/images/q/p/foto.jpg'}]});
  await run(BARE);
  assert.equal(post(f, '/v3/smtp/email').body.params.foto, 'https://cdn.sanity.io/images/q/p/foto.jpg?w=1200&fit=max&auto=format');
});

test('repetido: no reenvía pero sí registra el evento', async () => {
  const {f, logs, run} = setup({table: {'GET /v3/contacts/ana%40ejemplo.com': {status: 200, json: {listIds: [7]}}}});
  assert.deepEqual(await run(REQ), {ok: true, enviado: false, titulo: GUIA.title, enlace: ENLACE});
  assert.equal(post(f, '/v3/smtp/email'), undefined);
  assert.ok(post(f, '/v3/events'));
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'repetido'}]);
  noPersonalData(logs);
});

test('un contacto de otra lista recibe el regalo', async () => {
  const {f, run} = setup({table: {'GET /v3/contacts/ana%40ejemplo.com': {status: 200, json: {listIds: [3]}}}});
  assert.equal((await run(REQ)).enviado, true);
  assert.ok(post(f, '/v3/smtp/email'));
});

test('bloqueada: no envía, guarda el contacto en la lista', async () => {
  const {f, logs, run} = setup({table: {'GET /v3/contacts/ana%40ejemplo.com': {status: 200, json: {listIds: [], emailBlacklisted: true}}}});
  assert.deepEqual(await run(REQ), {ok: false, motivo: 'envio', titulo: GUIA.title, enlace: ENLACE});
  assert.equal(post(f, '/v3/smtp/email'), undefined);
  assert.deepEqual(post(f, '/v3/contacts').body.listIds, [7]);
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'bloqueada'}]);
  noPersonalData(logs);
});

test('bloqueada que ya está en la lista: sigue siendo envio, nunca repetido', async () => {
  const {f, logs, run} = setup({table: {'GET /v3/contacts/ana%40ejemplo.com': {status: 200, json: {listIds: [7], emailBlacklisted: true}}}});
  assert.deepEqual(await run(REQ), {ok: false, motivo: 'envio', titulo: GUIA.title, enlace: ENLACE});
  assert.equal(post(f, '/v3/smtp/email'), undefined);
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'bloqueada'}]);
  noPersonalData(logs);
});

test('Brevo falla al enviar: el contacto se guarda sin lista', async () => {
  const {f, logs, run} = setup({table: {'POST /v3/smtp/email': {status: 402, json: {message: 'x'}}}});
  assert.deepEqual(await run(REQ), {ok: false, motivo: 'envio', titulo: GUIA.title, enlace: ENLACE});
  const contact = post(f, '/v3/contacts').body;
  assert.ok(!('listIds' in contact));
  assert.equal(contact.email, 'ana@ejemplo.com');
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'envio'}]);
  noPersonalData(logs);
});

test('el contacto falla tras un envío correcto: la respuesta no cambia', async () => {
  const {logs, run} = setup({table: {'POST /v3/contacts': {status: 500, json: {}}}});
  assert.deepEqual(await run(REQ), {ok: true, enviado: true, titulo: GUIA.title, enlace: ENLACE});
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'contacto'}, {regalo: 'guia', origen: 'instagram', resultado: 'enviado'}]);
  noPersonalData(logs);
});

test('el evento falla: la respuesta no cambia', async () => {
  const {logs, run} = setup({table: {'POST /v3/events': {status: 500, json: {}}}});
  assert.deepEqual(await run(REQ), {ok: true, enviado: true, titulo: GUIA.title, enlace: ENLACE});
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'enviado'}]);
});

for (const [name, gifts] of [
  ['ficha inexistente', []],
  ['dos fichas con el mismo identificador', [GUIA, GUIA]],
  ['ficha sin url', [{...GUIA, url: undefined}]],
  ['ficha con url http', [{...GUIA, url: 'http://ejemplo.com/guia.pdf'}]],
  ['ficha sin título', [{...GUIA, title: ''}]],
]) {
  test(`${name}: motivo regalo y sin llamadas a Brevo`, async () => {
    const {f, logs, run} = setup({gifts});
    assert.deepEqual(await run(REQ), {ok: false, motivo: 'regalo'});
    assert.deepEqual(brevoCalls(f), []);
    assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'regalo'}]);
    noPersonalData(logs);
  });
}

test('Sanity falla al leer: motivo envio sin llamadas a Brevo', async () => {
  const {f, logs, run} = setup({table: {[SANITY]: {status: 500, json: {}}}});
  assert.deepEqual(await run(REQ), {ok: false, motivo: 'envio'});
  assert.deepEqual(brevoCalls(f), []);
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'envio'}]);
});

test('en preview la lista lleva el prefijo de pruebas', async () => {
  const {f, run} = setup({env: {VERCEL_ENV: 'preview'}, table: {'GET /v3/contacts/lists': {status: 200, json: {count: 0, lists: []}}}});
  assert.equal((await run(REQ)).enviado, true);
  assert.equal(post(f, '/v3/contacts/lists').body.name, 'PRUEBA · Regalo · guia');
  assert.deepEqual(post(f, '/v3/contacts').body.listIds, [31]);
});

test('en producción la lista no lleva prefijo', async () => {
  const {f, run} = setup({table: {'GET /v3/contacts/lists': {status: 200, json: {count: 0, lists: []}}}});
  await run(REQ);
  assert.equal(post(f, '/v3/contacts/lists').body.name, 'Regalo · guia');
});

for (const [name, env] of [
  ['falta BREVO_API_KEY', {BREVO_API_KEY: undefined}],
  ['falta la plantilla', {BREVO_REGALO_TEMPLATE_ID: undefined}],
  ['carpeta no numérica', {BREVO_REGALOS_FOLDER_ID: 'abc'}],
]) {
  test(`${name}: motivo envio con enlace y sin llamadas a Brevo`, async () => {
    const {f, logs, run} = setup({env});
    assert.deepEqual(await run(REQ), {ok: false, motivo: 'envio', titulo: GUIA.title, enlace: ENLACE});
    assert.deepEqual(brevoCalls(f), []);
    assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'envio'}]);
    noPersonalData(logs);
  });
}

test('Brevo falla al buscar la lista: envio, sin enviar ni guardar', async () => {
  const {f, logs, run} = setup({table: {'GET /v3/contacts/lists': {status: 500, json: {}}}});
  assert.deepEqual(await run(REQ), {ok: false, motivo: 'envio', titulo: GUIA.title, enlace: ENLACE});
  assert.equal(post(f, '/v3/smtp/email'), undefined);
  assert.equal(post(f, '/v3/contacts'), undefined);
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'envio'}]);
});

test('peticiones no válidas: motivo de la validación y log sin datos sin validar', async () => {
  for (const [body, motivo, entry] of [
    [{...REQ, email: 'nope'}, 'email', {regalo: 'guia', origen: 'instagram', resultado: 'email'}],
    [{...REQ, origen: 'otro'}, 'peticion', {regalo: 'guia', resultado: 'peticion'}],
    [{...REQ, regalo: 'Ana@ejemplo.com'}, 'regalo', {origen: 'instagram', resultado: 'regalo'}],
    [null, 'peticion', {resultado: 'peticion'}],
  ]) {
    const {f, logs, run} = setup();
    assert.deepEqual(await run(body), {ok: false, motivo});
    assert.equal(f.calls.length, 0);
    assert.deepEqual(logs, [entry]);
    noPersonalData(logs);
  }
});

test('readGift pide la ficha publicada por identificador', async () => {
  const {f} = setup();
  assert.deepEqual(await readGift('guia', {env: ENV, fetchImpl: f}), GUIA);
  const url = new URL(f.calls[0].url);
  assert.equal(url.searchParams.get('$slug'), '"guia"');
  assert.equal(url.searchParams.get('perspective'), 'published');
  assert.equal(f.calls[0].headers.authorization, 'Bearer t');
});
