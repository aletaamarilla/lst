import test from 'node:test';
import assert from 'node:assert/strict';
import {BrevoError} from './gift-brevo.mjs';
import {setupBrevoForGifts, setupReport} from './gift-brevo-setup.mjs';
import {fakeFetch} from './gift-fake-fetch.mjs';

const run = f => setupBrevoForGifts({apiKey: 'k', fetchImpl: f});
const attr = name => ({name, category: 'normal', type: 'text'});
const FOLDERS = 'GET /v3/contacts/folders?limit=50&offset=0';

test('cuenta vacía: crea los tres campos y la carpeta y devuelve su id', async () => {
  const f = fakeFetch({
    'GET /v3/contacts/attributes': {json: {attributes: [attr('EMAIL')]}},
    'POST /v3/contacts/attributes/normal/ULTIMO_REGALO': {status: 201, json: {}},
    'POST /v3/contacts/attributes/normal/ORIGEN_REGALO': {status: 201, json: {}},
    'POST /v3/contacts/attributes/normal/NOMBRE_INSTAGRAM': {status: 201, json: {}},
    [FOLDERS]: {json: {count: 0, folders: []}},
    'POST /v3/contacts/folders': {status: 201, json: {id: 9}},
  });
  const out = await run(f);
  assert.deepEqual(out, {folderId: 9, created: ['ULTIMO_REGALO', 'ORIGEN_REGALO', 'NOMBRE_INSTAGRAM', 'carpeta Regalos'], missing: ['INSTAGRAM', 'OPT_IN']});
  assert.ok(f.calls.filter(c => c.path.includes('/attributes/normal/')).every(c => c.body.type === 'text'));
  assert.deepEqual(f.calls.find(c => c.path === '/v3/contacts/folders' && c.method === 'POST').body, {name: 'Regalos'});
});

test('cuenta ya preparada: ninguna llamada POST y created vacío', async () => {
  const f = fakeFetch({
    'GET /v3/contacts/attributes': {json: {attributes: ['ULTIMO_REGALO', 'ORIGEN_REGALO', 'NOMBRE_INSTAGRAM', 'INSTAGRAM', 'OPT_IN'].map(attr)}},
    [FOLDERS]: {json: {count: 1, folders: [{id: 4, name: 'Regalos'}]}},
  });
  assert.deepEqual(await run(f), {folderId: 4, created: [], missing: []});
  assert.ok(f.calls.every(c => c.method === 'GET'));
});

test('si INSTAGRAM existe no se toca', async () => {
  const f = fakeFetch({
    'GET /v3/contacts/attributes': {json: {attributes: [attr('INSTAGRAM')]}},
    'POST /v3/contacts/attributes/normal/ULTIMO_REGALO': {status: 201, json: {}},
    'POST /v3/contacts/attributes/normal/ORIGEN_REGALO': {status: 201, json: {}},
    'POST /v3/contacts/attributes/normal/NOMBRE_INSTAGRAM': {status: 201, json: {}},
    [FOLDERS]: {json: {count: 1, folders: [{id: 4, name: 'Regalos'}]}},
  });
  await run(f);
  assert.ok(f.calls.every(c => !c.path.includes('INSTAGRAM') || c.path.endsWith('NOMBRE_INSTAGRAM')));
  assert.ok(f.calls.every(c => c.method !== 'DELETE' && c.method !== 'PUT'));
});

test('la carpeta se encuentra en la segunda página', async () => {
  const page = Array.from({length: 50}, (_, i) => ({id: 100 + i, name: 'Otra ' + i}));
  const f = fakeFetch({
    'GET /v3/contacts/attributes': {json: {attributes: ['ULTIMO_REGALO', 'ORIGEN_REGALO', 'NOMBRE_INSTAGRAM'].map(attr)}},
    [FOLDERS]: {json: {count: 51, folders: page}},
    'GET /v3/contacts/folders?limit=50&offset=50': {json: {count: 51, folders: [{id: 7, name: 'Regalos'}]}},
  });
  assert.deepEqual((await run(f)).folderId, 7);
});

test('un error de Brevo rechaza con BrevoError y no crea nada', async () => {
  const f = fakeFetch({'GET /v3/contacts/attributes': {status: 401, json: {message: 'x'}}});
  await assert.rejects(run(f), e => e instanceof BrevoError && e.status === 401);
  assert.ok(f.calls.every(c => c.method === 'GET'));
});

test('un 201 sin cuerpo al crear un campo cuenta como creado', async () => {
  const f = fakeFetch({
    'GET /v3/contacts/attributes': {json: {attributes: ['ORIGEN_REGALO', 'NOMBRE_INSTAGRAM'].map(attr)}},
    'POST /v3/contacts/attributes/normal/ULTIMO_REGALO': {status: 201},
    [FOLDERS]: {json: {count: 1, folders: [{id: 4, name: 'Regalos'}]}},
  });
  assert.deepEqual((await run(f)).created, ['ULTIMO_REGALO']);
});

test('crear la carpeta sin id rechaza con BrevoError', async () => {
  const f = fakeFetch({
    'GET /v3/contacts/attributes': {json: {attributes: ['ULTIMO_REGALO', 'ORIGEN_REGALO', 'NOMBRE_INSTAGRAM'].map(attr)}},
    [FOLDERS]: {json: {count: 0, folders: []}},
    'POST /v3/contacts/folders': {status: 201},
  });
  await assert.rejects(run(f), e => e instanceof BrevoError && e.status === 201);
});

test('un 200 ilegible al leer las carpetas rechaza y no crea nada', async () => {
  const f = fakeFetch({
    'GET /v3/contacts/attributes': {json: {attributes: ['ULTIMO_REGALO', 'ORIGEN_REGALO', 'NOMBRE_INSTAGRAM'].map(attr)}},
    [FOLDERS]: {status: 200},
    'POST /v3/contacts/folders': {status: 201, json: {id: 1}},
  });
  await assert.rejects(run(f), e => e instanceof BrevoError);
  assert.ok(f.calls.every(c => c.method === 'GET'));
});

test('un 200 ilegible o sin attributes al leer los campos rechaza y no crea nada', async () => {
  for (const entry of [{status: 200}, {status: 200, json: {}}]) {
    const f = fakeFetch({'GET /v3/contacts/attributes': entry, 'POST /v3/contacts/attributes/normal/ULTIMO_REGALO': {status: 201}});
    await assert.rejects(run(f), e => e instanceof BrevoError);
    assert.ok(f.calls.every(c => c.method === 'GET'));
  }
});

test('INSTAGRAM y OPT_IN no se crean: se informa de los que faltan', async () => {
  const routes = names => ({
    'GET /v3/contacts/attributes': {json: {attributes: ['ULTIMO_REGALO', 'ORIGEN_REGALO', 'NOMBRE_INSTAGRAM', ...names].map(attr)}},
    [FOLDERS]: {json: {count: 1, folders: [{id: 4, name: 'Regalos'}]}},
  });
  for (const [names, missing] of [[[], ['INSTAGRAM', 'OPT_IN']], [['OPT_IN'], ['INSTAGRAM']], [['INSTAGRAM'], ['OPT_IN']], [['INSTAGRAM', 'OPT_IN'], []]]) {
    const f = fakeFetch(routes(names));
    assert.deepEqual(await run(f), {folderId: 4, created: [], missing});
    assert.ok(f.calls.every(c => c.method === 'GET'));
  }
});

test('el informe nombra los campos que faltan y siempre da la carpeta', () => {
  assert.deepEqual(setupReport({folderId: 4, created: [], missing: []}), ['Brevo ya estaba preparado.', 'BREVO_REGALOS_FOLDER_ID=4']);
  assert.deepEqual(setupReport({folderId: 9, created: ['ULTIMO_REGALO'], missing: ['INSTAGRAM', 'OPT_IN']}), [
    'Creado: ULTIMO_REGALO',
    'Faltan en Brevo los campos: INSTAGRAM, OPT_IN. Créalos antes de usar los regalos.',
    'BREVO_REGALOS_FOLDER_ID=9',
  ]);
});
