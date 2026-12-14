import test from 'node:test';
import assert from 'node:assert/strict';
import {readGiftAndTrips, deliverGift} from './gift.mjs';
import {fakeFetch} from './gift-fake-fetch.mjs';

const PDF = 'https://descargas.letsurftogether.com/guia-takeoff.pdf';
const GUIA = {title: 'Guía para el take-off', subject: 'Tu guía', body: 'Aquí la tienes.', buttonLabel: 'Descargar', url: PDF, image: null};
const ENLACE = 'https://www.letsurftogether.com/descargas/guia-takeoff.pdf';
const SANITY = 'GET /v2025-02-19/data/query/production';
const ENV = {BREVO_API_KEY: 'k', BREVO_REGALO_TEMPLATE_ID: '9', BREVO_REGALOS_FOLDER_ID: '12', SANITY_READ_TOKEN: 't', VERCEL_ENV: 'production'};
const REQ = {email: 'Ana@ejemplo.com', nombre: 'Ana', instagram: 'ana_surf', regalo: 'guia', origen: 'instagram', novedades: true};
const BARE = {email: 'ana@ejemplo.com', regalo: 'guia', origen: 'instagram'};

function setup({table = {}, env = {}, gifts = [GUIA], viajes = [], ...options} = {}) {
  const f = fakeFetch({
    [SANITY]: {status: 200, json: {result: [{gifts, viajes}]}},
    'GET /v3/contacts/lists': {status: 200, json: {count: 1, lists: [{id: 7, name: 'Regalo · guia'}]}},
    'POST /v3/contacts/lists': {status: 201, json: {id: 31}},
    'GET /v3/contacts/ana%40ejemplo.com': {status: 404, json: {code: 'document_not_found'}},
    'POST /v3/contacts': {status: 204},
    'POST /v3/events': {status: 204},
    'POST /v3/smtp/email': {status: 201, json: {messageId: 'x'}},
    ...table,
  });
  const logs = [];
  return {f, logs, run: body => deliverGift(body, {env: {...ENV, ...env}, fetchImpl: f, log: entry => logs.push(entry), ...options})};
}
const post = (f, path) => f.calls.find(c => c.method === 'POST' && c.path === path);
const brevoCalls = f => f.calls.filter(c => new URL(c.url).host === 'api.brevo.com');
const noPersonalData = logs => {
  const text = JSON.stringify(logs);
  for (const secret of ['ana@ejemplo.com', 'Ana', 'ana_surf']) assert.ok(!text.includes(secret), secret);
  for (const entry of logs) assert.deepEqual(Object.keys(entry).filter(k => !['regalo', 'origen', 'resultado', 'paso', 'estado'].includes(k)), []);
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

test('bloqueada: no envía, guarda el contacto fuera de la lista', async () => {
  const {f, logs, run} = setup({table: {'GET /v3/contacts/ana%40ejemplo.com': {status: 200, json: {listIds: [], emailBlacklisted: true}}}});
  assert.deepEqual(await run(REQ), {ok: false, motivo: 'envio', titulo: GUIA.title, enlace: ENLACE});
  assert.equal(post(f, '/v3/smtp/email'), undefined);
  const contact = post(f, '/v3/contacts').body;
  assert.ok(!('listIds' in contact));
  assert.equal(contact.attributes.NOMBRE_INSTAGRAM, 'Ana');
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
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'envio', paso: 'enviar', estado: 402}]);
  noPersonalData(logs);
});

test('el contacto falla tras un envío correcto: la respuesta no cambia', async () => {
  const {logs, run} = setup({table: {'POST /v3/contacts': {status: 500, json: {}}}});
  assert.deepEqual(await run(REQ), {ok: true, enviado: true, titulo: GUIA.title, enlace: ENLACE});
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'contacto', paso: 'guardar', estado: 500}, {regalo: 'guia', origen: 'instagram', resultado: 'enviado'}]);
  noPersonalData(logs);
});

test('el evento falla: la respuesta no cambia y el log dice dónde', async () => {
  const {logs, run} = setup({table: {'POST /v3/events': {status: 500, json: {}}}});
  assert.deepEqual(await run(REQ), {ok: true, enviado: true, titulo: GUIA.title, enlace: ENLACE});
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'evento', paso: 'evento', estado: 500}, {regalo: 'guia', origen: 'instagram', resultado: 'enviado'}]);
  noPersonalData(logs);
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
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'envio', paso: 'ficha'}]);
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
    assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'envio', paso: 'config'}]);
    noPersonalData(logs);
  });
}

test('Brevo falla al buscar la lista: envio, sin enviar ni guardar', async () => {
  const {f, logs, run} = setup({table: {'GET /v3/contacts/lists': {status: 500, json: {}}}});
  assert.deepEqual(await run(REQ), {ok: false, motivo: 'envio', titulo: GUIA.title, enlace: ENLACE});
  assert.equal(post(f, '/v3/smtp/email'), undefined);
  assert.equal(post(f, '/v3/contacts'), undefined);
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'envio', paso: 'lista', estado: 500}]);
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

const FOTO = 'https://cdn.sanity.io/images/q5bj2rn2/production/abc-6000x4000.jpg';
const SENEGAL = {slug: 'senegal-2099-02-28', name: 'Senegal', availability: 'available', foto: FOTO, salidas: [{start: '2099-02-28', end: '2099-03-07'}]};
const SENEGAL_EMAIL = {nombre: 'Senegal', fechas: '28 feb – 7 mar 2099', enlace: 'https://www.letsurftogether.com/viajes/senegal-2099-02-28/',
  foto: `${FOTO}?w=240&h=180&fit=crop&auto=format`};

test('readGiftAndTrips pide la ficha publicada y los viajes en una sola petición', async () => {
  const {f} = setup({viajes: [SENEGAL]});
  assert.deepEqual(await readGiftAndTrips('guia', '2026-12-15', {env: ENV, fetchImpl: f}), {gift: GUIA, viajes: [SENEGAL_EMAIL]});
  assert.equal(f.calls.length, 1);
  const url = new URL(f.calls[0].url);
  assert.equal(url.searchParams.get('$slug'), '"guia"');
  assert.equal(url.searchParams.get('perspective'), 'published');
  assert.equal(f.calls[0].headers.authorization, 'Bearer t');
});

test('los próximos viajes van en el email', async () => {
  const {f, run} = setup({viajes: [SENEGAL]});
  assert.equal((await run(REQ)).enviado, true);
  assert.deepEqual(post(f, '/v3/smtp/email').body.params.viajes, [SENEGAL_EMAIL]);
});

test('un viaje que empieza hoy en España ya no va en el email', async () => {
  const hoy = {...SENEGAL, salidas: [{start: '2027-01-17', end: '2027-01-24'}]};
  const fixed = Date.parse('2027-01-16T23:30:00Z');
  const {f, run} = setup({viajes: [hoy], now: () => fixed});
  assert.equal((await run(REQ)).enviado, true);
  assert.ok(!('viajes' in post(f, '/v3/smtp/email').body.params));
});

for (const [name, viajes] of [['sin viajes', []], ['con la lista de viajes rota', 'x'], ['sin lista de viajes', null]]) {
  test(`${name}: la guía sale igual, sin el bloque de viajes`, async () => {
    const {f, logs, run} = setup({viajes});
    assert.deepEqual(await run(REQ), {ok: true, enviado: true, titulo: GUIA.title, enlace: ENLACE});
    assert.ok(!('viajes' in post(f, '/v3/smtp/email').body.params));
    assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'enviado'}]);
  });
}

test('Brevo falla al leer el contacto: envio con enlace, paso y estado', async () => {
  const {f, logs, run} = setup({table: {'GET /v3/contacts/ana%40ejemplo.com': {status: 401, json: {}}}});
  assert.deepEqual(await run(REQ), {ok: false, motivo: 'envio', titulo: GUIA.title, enlace: ENLACE});
  assert.equal(post(f, '/v3/smtp/email'), undefined);
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'envio', paso: 'contacto', estado: 401}]);
});

test('bloqueada en la primera petición y desbloqueada en la segunda: la segunda envía', async () => {
  const contact = {status: 200, json: {listIds: [], emailBlacklisted: true}};
  const {f, run} = setup({table: {
    'GET /v3/contacts/ana%40ejemplo.com': () => contact,
    'POST /v3/contacts': call => { contact.json = {listIds: call.body.listIds ?? [], emailBlacklisted: contact.json.emailBlacklisted}; return {status: 204}; },
  }});
  assert.equal((await run(REQ)).ok, false);
  contact.json = {...contact.json, emailBlacklisted: false};
  assert.deepEqual(await run(REQ), {ok: true, enviado: true, titulo: GUIA.title, enlace: ENLACE});
  assert.equal(f.calls.filter(c => c.path === '/v3/smtp/email').length, 1);
});

test('un nombre que no parece un nombre no entra en el saludo ni en el destinatario, pero se guarda', async () => {
  const nombre = 'Gana 500€ en www.sitio-malo.example/promo ahora';
  const {f, run} = setup();
  assert.equal((await run({...REQ, nombre})).enviado, true);
  const mail = post(f, '/v3/smtp/email').body;
  assert.equal(mail.params.saludo, 'Hola,');
  assert.deepEqual(mail.to, [{email: 'ana@ejemplo.com'}]);
  assert.equal(post(f, '/v3/contacts').body.attributes.NOMBRE_INSTAGRAM, nombre);
});

test('regalo en mayúsculas o con espacios llega como su identificador', async () => {
  const {f, logs, run} = setup();
  assert.equal((await run({...REQ, regalo: ' GUIA '})).enviado, true);
  assert.equal(new URL(f.calls[0].url).searchParams.get('$slug'), '"guia"');
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'enviado'}]);
});

test('origen en una lista: peticion, y el log no lo recoge', async () => {
  const {f, logs, run} = setup();
  assert.deepEqual(await run({...REQ, origen: ['instagram']}), {ok: false, motivo: 'peticion'});
  assert.equal(f.calls.length, 0);
  assert.deepEqual(logs, [{regalo: 'guia', resultado: 'peticion'}]);
});

test('un log que lanza no cambia la respuesta', async () => {
  const broken = () => { throw Error('log roto'); };
  for (const table of [{}, {'POST /v3/smtp/email': {status: 500, json: {}}}, {'POST /v3/contacts': {status: 500, json: {}}}, {'POST /v3/events': {status: 500, json: {}}}, {[SANITY]: {status: 500, json: {}}}]) {
    assert.deepEqual(await setup({table, log: broken}).run(REQ), await setup({table}).run(REQ));
  }
  assert.deepEqual(await setup({log: broken}).run({...REQ, email: 'x'}), {ok: false, motivo: 'email'});
  assert.deepEqual(await setup({log: broken, env: {BREVO_API_KEY: undefined}}).run(REQ), {ok: false, motivo: 'envio', titulo: GUIA.title, enlace: ENLACE});
});

// The clock: a fake `now` that a request moves forward, like a slow answer would.
function clock(start = 1_000_000) {
  let t = start;
  return {now: () => t, advance: ms => { t += ms; }};
}
const settle = ms => new Promise(resolve => setTimeout(resolve, ms));
const never = () => new Promise(() => {});

test('se acaba el tiempo leyendo la ficha: envio sin enlace y ninguna llamada a Brevo', async () => {
  const {f, logs, run} = setup({budgetMs: 15, table: {[SANITY]: never}});
  assert.deepEqual(await run(REQ), {ok: false, motivo: 'envio'});
  assert.deepEqual(brevoCalls(f), []);
  assert.equal(f.calls[0].signal.aborted, true);
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'plazo', paso: 'ficha'}]);
});

test('sin tiempo desde el principio: no empieza ninguna petición', async () => {
  const {f, logs, run} = setup({budgetMs: 0});
  assert.deepEqual(await run(REQ), {ok: false, motivo: 'envio'});
  assert.equal(f.calls.length, 0);
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'plazo', paso: 'ficha'}]);
});

test('la lista tarda: respuesta con enlace, nunca se envía, un único log', async () => {
  const {f, logs, run} = setup({budgetMs: 15, table: {'GET /v3/contacts/lists': never}});
  assert.deepEqual(await run(REQ), {ok: false, motivo: 'envio', titulo: GUIA.title, enlace: ENLACE});
  await settle(30);
  assert.equal(f.calls.find(c => c.path === '/v3/smtp/email'), undefined);
  assert.equal(post(f, '/v3/contacts'), undefined);
  assert.equal(f.calls.at(-1).signal.aborted, true);
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'plazo', paso: 'lista', estado: 0}]);
  noPersonalData(logs);
});

test('una respuesta que llega tarde se ignora: nada sigue después de contestar', async () => {
  const late = () => new Promise(resolve => setTimeout(resolve, 25, {status: 200, json: {count: 1, lists: [{id: 7, name: 'Regalo · guia'}]}}));
  const {f, logs, run} = setup({budgetMs: 10, table: {'GET /v3/contacts/lists': late}});
  assert.deepEqual(await run(REQ), {ok: false, motivo: 'envio', titulo: GUIA.title, enlace: ENLACE});
  const calls = f.calls.length;
  await settle(45);
  assert.equal(f.calls.length, calls);
  assert.equal(logs.length, 1);
});

test('quedan menos de 3 s antes de enviar: no se envía, envio con enlace', async () => {
  const c = clock();
  const {f, logs, run} = setup({now: c.now, table: {'GET /v3/contacts/ana%40ejemplo.com': () => { c.advance(4001); return {status: 404, json: {}}; }}});
  assert.deepEqual(await run(REQ), {ok: false, motivo: 'envio', titulo: GUIA.title, enlace: ENLACE});
  assert.equal(f.calls.find(c => c.path === '/v3/smtp/email'), undefined);
  assert.equal(post(f, '/v3/contacts'), undefined);
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'plazo', paso: 'enviar'}]);
});

test('con 3 s justos el envío sí empieza', async () => {
  const c = clock();
  const {f, run} = setup({now: c.now, table: {'GET /v3/contacts/ana%40ejemplo.com': () => { c.advance(4000); return {status: 404, json: {}}; }}});
  assert.equal((await run(REQ)).enviado, true);
  assert.ok(post(f, '/v3/smtp/email'));
});

test('el envío tarda: envio con enlace y el contacto no entra en la lista', async () => {
  const c = clock();
  const {f, logs, run} = setup({now: c.now, table: {'POST /v3/smtp/email': () => { c.advance(6985); return never(); }}});
  assert.deepEqual(await run(REQ), {ok: false, motivo: 'envio', titulo: GUIA.title, enlace: ENLACE});
  await settle(20);
  assert.ok(!f.calls.some(call => call.path === '/v3/contacts' && call.method === 'POST' && 'listIds' in call.body));
  assert.equal(post(f, '/v3/smtp/email').signal.aborted, true);
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'plazo', paso: 'enviar', estado: 0}]);
  noPersonalData(logs);
});

test('guardar el contacto tarda tras enviar: la respuesta sigue siendo enviado', async () => {
  const c = clock();
  const {f, logs, run} = setup({now: c.now, table: {'POST /v3/contacts': () => { c.advance(6985); return never(); }}});
  assert.deepEqual(await run(REQ), {ok: true, enviado: true, titulo: GUIA.title, enlace: ENLACE});
  assert.equal(post(f, '/v3/events'), undefined);
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'contacto', paso: 'guardar', estado: 0}, {regalo: 'guia', origen: 'instagram', resultado: 'enviado'}]);
});

test('el evento tarda tras enviar y guardar: enviado, sin esperar más del plazo', async () => {
  const c = clock();
  const {f, logs, run} = setup({now: c.now, table: {'POST /v3/events': () => { c.advance(6985); return never(); }}});
  const started = Date.now();
  assert.deepEqual(await run(REQ), {ok: true, enviado: true, titulo: GUIA.title, enlace: ENLACE});
  assert.ok(Date.now() - started < 1000);
  assert.equal(post(f, '/v3/events').signal.aborted, true);
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'evento', paso: 'evento', estado: 0}, {regalo: 'guia', origen: 'instagram', resultado: 'enviado'}]);
});

test('queda menos de 1 s tras guardar: el evento no se intenta', async () => {
  const c = clock();
  const {f, logs, run} = setup({now: c.now, table: {'POST /v3/contacts': () => { c.advance(6001); return {status: 204}; }}});
  assert.deepEqual(await run(REQ), {ok: true, enviado: true, titulo: GUIA.title, enlace: ENLACE});
  assert.equal(post(f, '/v3/events'), undefined);
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'enviado'}]);
});

test('cada petición lleva una señal que combina la suya con el plazo', async () => {
  const {f, run} = setup();
  await run(REQ);
  for (const call of f.calls) {
    assert.ok(call.signal instanceof AbortSignal);
    assert.equal(call.redirect, 'error');
  }
});

test('al acabarse el plazo se aborta la señal de la petición en curso, antes de contestar', async () => {
  const seen = [];
  const {f, run} = setup({budgetMs: 30, table: {'GET /v3/contacts/lists': call => {
    call.signal.addEventListener('abort', () => seen.push('abortada'));
    return {status: 200, stall: true};
  }}});
  await run(REQ).then(() => seen.push('contestada'));
  assert.deepEqual(seen, ['abortada', 'contestada']);
  assert.equal(f.calls.at(-1).signal.reason?.message, 'Plazo agotado.');
});

test('el cuerpo de la lista no llega: contesta dentro del plazo, con enlace y sin enviar', async () => {
  const {f, logs, run} = setup({budgetMs: 30, table: {'GET /v3/contacts/lists': {status: 200, stall: true}}});
  const started = Date.now();
  assert.deepEqual(await run(REQ), {ok: false, motivo: 'envio', titulo: GUIA.title, enlace: ENLACE});
  assert.ok(Date.now() - started < 500);
  assert.equal(f.calls.find(c => c.path === '/v3/smtp/email'), undefined);
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'plazo', paso: 'lista', estado: 0}]);
});

test('el envío contesta 201 y su cuerpo no llega: envio con enlace, sin guardar el contacto', async () => {
  const c = clock();
  const {f, logs, run} = setup({now: c.now, table: {'POST /v3/smtp/email': () => { c.advance(6970); return {status: 201, stall: true}; }}});
  const started = Date.now();
  assert.deepEqual(await run(REQ), {ok: false, motivo: 'envio', titulo: GUIA.title, enlace: ENLACE});
  assert.ok(Date.now() - started < 500);
  await settle(20);
  assert.equal(post(f, '/v3/contacts'), undefined);
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'plazo', paso: 'enviar', estado: 0}]);
});

test('el cuerpo de Sanity no llega: envio sin enlace', async () => {
  const {f, logs, run} = setup({budgetMs: 30, table: {[SANITY]: {status: 200, stall: true}}});
  const started = Date.now();
  assert.deepEqual(await run(REQ), {ok: false, motivo: 'envio'});
  assert.ok(Date.now() - started < 500);
  assert.deepEqual(brevoCalls(f), []);
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'plazo', paso: 'ficha'}]);
});

test('el cuerpo de guardar o del evento no llega: la respuesta sigue siendo enviado', async () => {
  for (const [route, entry] of [['POST /v3/contacts', {regalo: 'guia', origen: 'instagram', resultado: 'contacto', paso: 'guardar', estado: 0}],
    ['POST /v3/events', {regalo: 'guia', origen: 'instagram', resultado: 'evento', paso: 'evento', estado: 0}]]) {
    const c = clock();
    const {logs, run} = setup({now: c.now, table: {[route]: () => { c.advance(6970); return {status: 201, stall: true}; }}});
    assert.deepEqual(await run(REQ), {ok: true, enviado: true, titulo: GUIA.title, enlace: ENLACE});
    assert.deepEqual(logs, [entry, {regalo: 'guia', origen: 'instagram', resultado: 'enviado'}]);
  }
});

test('una entrega normal no deja temporizadores pendientes', async () => {
  const timers = () => process.getActiveResourcesInfo().filter(kind => kind === 'Timeout').length;
  const before = timers();
  const {run} = setup();
  await run(REQ);
  assert.equal(timers(), before);
});
