import test from 'node:test';
import assert from 'node:assert/strict';
import {BrevoError, brevoRequest, giftListName, findOrCreateGiftList, readContact, saveContact, trackGiftEvent, sendGiftEmail} from './gift-brevo.mjs';
import {fakeFetch} from './gift-fake-fetch.mjs';

const ctxFor = fetchImpl => ({apiKey: 'k', fetchImpl});

test('giftListName aplica el prefijo opcional', () => {
  assert.equal(giftListName('guia'), 'Regalo · guia');
  assert.equal(giftListName('guia', 'PRUEBA · '), 'PRUEBA · Regalo · guia');
});

test('la lista se encuentra en la segunda página y no se duplica', async () => {
  const page = (from, n) => Array.from({length: n}, (_, i) => ({id: from + i, name: 'Otra ' + (from + i)}));
  const f = fakeFetch({
    'GET /v3/contacts/lists?limit=50&offset=0&sort=desc': {status: 200, json: {count: 51, lists: page(100, 50)}},
    'GET /v3/contacts/lists?limit=50&offset=50&sort=desc': {status: 200, json: {count: 51, lists: [{id: 7, name: 'Regalo · guia'}]}},
  });
  assert.equal(await findOrCreateGiftList('guia', {folderId: 12, prefix: ''}, ctxFor(f)), 7);
  assert.ok(f.calls.every(c => c.method === 'GET'));
  assert.equal(f.calls[0].headers['api-key'], 'k');
  assert.equal(f.calls[0].headers.accept, 'application/json');
});

test('la lista se crea con el prefijo de pruebas cuando no existe', async () => {
  const f = fakeFetch({
    'GET /v3/contacts/lists?limit=50&offset=0&sort=desc': {status: 200, json: {count: 0, lists: []}},
    'POST /v3/contacts/lists': {status: 201, json: {id: 31}},
  });
  assert.equal(await findOrCreateGiftList('guia', {folderId: 12, prefix: 'PRUEBA · '}, ctxFor(f)), 31);
  assert.deepEqual(f.calls.at(-1).body, {name: 'PRUEBA · Regalo · guia', folderId: 12});
  assert.equal(f.calls.at(-1).headers['content-type'], 'application/json');
});

test('un nombre parecido no cuenta como la lista', async () => {
  const f = fakeFetch({
    'GET /v3/contacts/lists?limit=50&offset=0&sort=desc': {status: 200, json: {count: 1, lists: [{id: 5, name: 'Regalo · guia 2'}]}},
    'POST /v3/contacts/lists': {status: 201, json: {id: 6}},
  });
  assert.equal(await findOrCreateGiftList('guia', {folderId: 1}, ctxFor(f)), 6);
});

test('readContact lee listas y bloqueo con GET y el email codificado', async () => {
  const f = fakeFetch({'GET /v3/contacts/a%40b.es': {status: 200, json: {listIds: [3, 4], emailBlacklisted: true}}});
  assert.deepEqual(await readContact('a@b.es', ctxFor(f)), {exists: true, listIds: [3, 4], blocked: true});
  assert.equal(f.calls[0].method, 'GET');
  assert.equal(f.calls[0].path, '/v3/contacts/a%40b.es');
  assert.equal(f.calls[0].headers['api-key'], 'k');
});

test('readContact: un contacto sin bloqueo ni listas', async () => {
  const f = fakeFetch({'GET /v3/contacts/a%40b.es': {status: 200, json: {listIds: []}}});
  assert.deepEqual(await readContact('a@b.es', ctxFor(f)), {exists: true, listIds: [], blocked: false});
});

test('readContact: 404 es un contacto que no existe', async () => {
  const f = fakeFetch({'GET /v3/contacts/a%40b.es': {status: 404, json: {code: 'document_not_found'}}});
  assert.deepEqual(await readContact('a@b.es', ctxFor(f)), {exists: false, listIds: [], blocked: false});
});

test('saveContact envía updateEnabled y listIds solo si hay lista', async () => {
  const f = fakeFetch({'POST /v3/contacts': {status: 201, json: {id: 1}}});
  await saveContact({email: 'a@b.es', attributes: {NOMBRE: 'Ana'}, listId: 9}, ctxFor(f));
  assert.equal(f.calls[0].method, 'POST');
  assert.deepEqual(f.calls[0].body, {email: 'a@b.es', attributes: {NOMBRE: 'Ana'}, updateEnabled: true, listIds: [9]});
  await saveContact({email: 'a@b.es', attributes: {}, listId: null}, ctxFor(f));
  assert.deepEqual(f.calls[1].body, {email: 'a@b.es', attributes: {}, updateEnabled: true});
});

test('saveContact acepta 204', async () => {
  const f = fakeFetch({'POST /v3/contacts': {status: 204}});
  await saveContact({email: 'a@b.es', attributes: {}, listId: 2}, ctxFor(f));
  assert.equal(f.calls.length, 1);
});

test('trackGiftEvent envía el evento y devuelve ok con 204', async () => {
  const f = fakeFetch({'POST /v3/events': {status: 204}});
  assert.deepEqual(await trackGiftEvent({email: 'a@b.es', regalo: 'guia', origen: 'instagram'}, ctxFor(f)), {ok: true});
  assert.deepEqual(f.calls[0].body, {event_name: 'regalo_pedido', identifiers: {email_id: 'a@b.es'}, event_properties: {regalo: 'guia', origen: 'instagram'}});
});

test('trackGiftEvent devuelve el estado con un 500 y 0 cuando fetch lanza', async () => {
  const ev = {email: 'a@b.es', regalo: 'guia', origen: 'instagram'};
  assert.deepEqual(await trackGiftEvent(ev, ctxFor(fakeFetch({'POST /v3/events': {status: 500, json: {}}}))), {ok: false, status: 500});
  assert.deepEqual(await trackGiftEvent(ev, ctxFor(async () => { throw Error('red caída'); })), {ok: false, status: 0});
});

test('sendGiftEmail envía la plantilla y omite name si nombre está vacío', async () => {
  const f = fakeFetch({'POST /v3/smtp/email': {status: 201, json: {messageId: 'x'}}});
  await sendGiftEmail({email: 'a@b.es', nombre: 'Ana', templateId: 9, params: {LINK: 'u'}}, ctxFor(f));
  await sendGiftEmail({email: 'a@b.es', nombre: '', templateId: 9, params: {}}, ctxFor(f));
  assert.deepEqual(f.calls[0].body, {templateId: 9, to: [{email: 'a@b.es', name: 'Ana'}], params: {LINK: 'u'}});
  assert.deepEqual(f.calls[1].body, {templateId: 9, to: [{email: 'a@b.es'}], params: {}});
});

test('un fallo de Brevo lanza BrevoError sin el cuerpo de la respuesta', async () => {
  const f = fakeFetch({'POST /v3/smtp/email': {status: 402, json: {message: 'secreto interno'}}});
  await assert.rejects(sendGiftEmail({email: 'a@b.es', nombre: '', templateId: 9, params: {}}, ctxFor(f)),
    e => e instanceof BrevoError && e.status === 402 && !String(e.message).includes('secreto'));
});

test('un fallo de red o un timeout es BrevoError con status 0', async () => {
  const boom = async () => { throw Error('ECONNRESET a@b.es'); };
  await assert.rejects(brevoRequest('/contacts', {}, ctxFor(boom)),
    e => e instanceof BrevoError && e.status === 0 && !String(e.message).includes('a@b.es'));
});

test('brevoRequest no llama a json() con un 204 y respeta allow', async () => {
  const f = fakeFetch({'GET /v3/x': {status: 204}, 'GET /v3/y': {status: 409, json: {}}});
  assert.deepEqual(await brevoRequest('/x', {}, ctxFor(f)), {status: 204, data: undefined});
  assert.deepEqual(await brevoRequest('/y', {allow: [409]}, ctxFor(f)), {status: 409, data: undefined});
  const call = f.calls[0];
  assert.equal(call.url, 'https://api.brevo.com/v3/x');
});

test('fakeFetch acepta URL y una clave sin query casa con cualquier query; lo no listado lanza', async () => {
  const f = fakeFetch({'GET /v3/x': {status: 200, json: {ok: 1}}});
  const r = await f(new URL('https://api.brevo.com/v3/x?a=1'), {headers: {'API-Key': 'k'}});
  assert.deepEqual(await r.json(), {ok: 1});
  assert.equal(f.calls[0].headers['api-key'], 'k');
  await assert.rejects(f('https://api.brevo.com/v3/z'), /GET \/v3\/z/);
});

test('un 2xx con cuerpo vacío devuelve data undefined', async () => {
  const f = fakeFetch({'POST /v3/x': {status: 201}});
  assert.deepEqual(await brevoRequest('/x', {method: 'POST', body: {}}, ctxFor(f)), {status: 201, data: undefined});
});

test('sendGiftEmail se resuelve si Brevo contesta 201 sin cuerpo', async () => {
  const f = fakeFetch({'POST /v3/smtp/email': {status: 201}});
  await sendGiftEmail({email: 'a@b.es', nombre: '', templateId: 1, params: {}}, ctxFor(f));
  assert.equal(f.calls.length, 1);
});

test('findOrCreateGiftList rechaza con BrevoError si crear no devuelve id', async () => {
  const f = fakeFetch({
    'GET /v3/contacts/lists?limit=50&offset=0&sort=desc': {status: 200, json: {count: 0, lists: []}},
    'POST /v3/contacts/lists': {status: 201},
  });
  await assert.rejects(findOrCreateGiftList('guia', {folderId: 1}, ctxFor(f)), e => e instanceof BrevoError && e.status === 201);
});

test('una página de listas ilegible o sin forma rechaza y no crea nada', async () => {
  for (const entry of [{status: 200}, {status: 200, json: {}}, {status: 200, json: {lists: [], count: 'x'}}]) {
    const f = fakeFetch({'GET /v3/contacts/lists?limit=50&offset=0&sort=desc': entry, 'POST /v3/contacts/lists': {status: 201, json: {id: 1}}});
    await assert.rejects(findOrCreateGiftList('guia', {folderId: 1}, ctxFor(f)), e => e instanceof BrevoError);
    assert.ok(f.calls.every(c => c.method === 'GET'));
  }
});

test('un contacto con cuerpo ilegible o sin listIds rechaza', async () => {
  for (const entry of [{status: 200}, {status: 200, json: {emailBlacklisted: true}}]) {
    const f = fakeFetch({'GET /v3/contacts/a%40b.es': entry});
    await assert.rejects(readContact('a@b.es', ctxFor(f)), e => e instanceof BrevoError);
  }
});

test('una cuenta sin listas que omite el array con count 0 es válida', async () => {
  const f = fakeFetch({
    'GET /v3/contacts/lists?limit=50&offset=0&sort=desc': {status: 200, json: {count: 0}},
    'POST /v3/contacts/lists': {status: 201, json: {id: 2}},
  });
  assert.equal(await findOrCreateGiftList('guia', {folderId: 1}, ctxFor(f)), 2);
});

test('fakeFetch anota signal y redirect, y acepta respuestas que tardan o no llegan', async () => {
  const late = new Promise(resolve => setTimeout(resolve, 5, {status: 201, json: {id: 1}}));
  const f = fakeFetch({'GET /v3/late': () => late, 'GET /v3/never': () => new Promise(() => {})});
  const signal = AbortSignal.timeout(1000);
  const r = await f('https://api.brevo.com/v3/late', {redirect: 'error', signal});
  assert.equal(r.status, 201);
  assert.deepEqual(await r.json(), {id: 1});
  assert.equal(f.calls[0].signal, signal);
  assert.equal(f.calls[0].redirect, 'error');
  const never = await Promise.race([f('https://api.brevo.com/v3/never'), new Promise(resolve => setTimeout(resolve, 10, 'pendiente'))]);
  assert.equal(never, 'pendiente');
  assert.equal(f.calls.length, 2);
});

test('fakeFetch con stall: contesta las cabeceras y el cuerpo no llega nunca', async () => {
  const f = fakeFetch({'POST /v3/smtp/email': {status: 201, stall: true}});
  const r = await f('https://api.brevo.com/v3/smtp/email', {method: 'POST', body: '{}'});
  assert.equal(r.status, 201);
  assert.equal(r.ok, true);
  for (const read of [r.json(), r.text()]) {
    assert.equal(await Promise.race([read, new Promise(resolve => setTimeout(resolve, 10, 'pendiente'))]), 'pendiente');
  }
});
