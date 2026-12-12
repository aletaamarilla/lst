// Node only. Never import this module from dist/ or from Studio.
const BASE = 'https://api.brevo.com/v3';
const PAGE = 50;

export class BrevoError extends Error {
  constructor(status, message) { super(message); this.name = 'BrevoError'; this.status = status; }
}

// The single place that talks to Brevo. Errors never carry response bodies, emails or keys.
// A 2xx without readable JSON is an error for GET (a read must not fail open) and "no data" for writes.
export async function brevoRequest(path, {method = 'GET', body, allow = []} = {}, {apiKey, fetchImpl = fetch}) {
  let response;
  try {
    response = await fetchImpl(`${BASE}${path}`, {method, redirect: 'error', signal: AbortSignal.timeout(6000),
      headers: {'api-key': apiKey, accept: 'application/json', ...(body === undefined ? {} : {'content-type': 'application/json'})},
      ...(body === undefined ? {} : {body: JSON.stringify(body)})});
  } catch { throw new BrevoError(0, 'No se pudo conectar con Brevo.'); }
  if (!response.ok && !allow.includes(response.status)) throw new BrevoError(response.status, `Brevo HTTP ${response.status}.`);
  if (!response.ok || response.status === 204) return {status: response.status, data: undefined};
  try { return {status: response.status, data: await response.json()}; }
  catch {
    if (method === 'GET') throw new BrevoError(response.status, 'Brevo devolvió una respuesta JSON inválida.');
    return {status: response.status, data: undefined};
  }
}

export const unexpectedAnswer = status => new BrevoError(status, 'Brevo devolvió una respuesta inesperada.');

// One page of a paginated read: {items, count}; the array may be missing only when count is 0.
export function readPage(data, key, status) {
  const count = data?.count;
  const items = data?.[key] ?? (count === 0 ? [] : null);
  if (!Array.isArray(items) || typeof count !== 'number') throw unexpectedAnswer(status);
  return {items, count};
}

export const giftListName = (slug, prefix = '') => `${prefix}Regalo · ${slug}`;

export async function findOrCreateGiftList(slug, {folderId, prefix = ''}, ctx) {
  const name = giftListName(slug, prefix);
  for (let offset = 0, count = Infinity; offset < count; offset += PAGE) {
    const {status, data} = await brevoRequest(`/contacts/lists?limit=${PAGE}&offset=${offset}&sort=desc`, {}, ctx);
    const page = readPage(data, 'lists', status);
    const found = page.items.find(list => list.name === name);
    if (found) return found.id;
    count = page.count;
  }
  const {status, data} = await brevoRequest('/contacts/lists', {method: 'POST', body: {name, folderId}}, ctx);
  if (typeof data?.id !== 'number') throw new BrevoError(status, 'Brevo no devolvió el identificador de la lista.');
  return data.id;
}

export async function readContact(email, ctx) {
  const {status, data} = await brevoRequest(`/contacts/${encodeURIComponent(email)}`, {allow: [404]}, ctx);
  if (status === 404) return {exists: false, listIds: [], blocked: false};
  if (!Array.isArray(data?.listIds)) throw unexpectedAnswer(status);
  return {exists: true, listIds: data.listIds, blocked: data?.emailBlacklisted === true};
}

export async function saveContact({email, attributes, listId}, ctx) {
  await brevoRequest('/contacts', {method: 'POST',
    body: {email, attributes, updateEnabled: true, ...(listId === null ? {} : {listIds: [listId]})}}, ctx);
}

// The only function that swallows errors: a lost event must not undo a delivered gift. {ok} or {ok: false, status}.
export async function trackGiftEvent({email, regalo, origen}, ctx) {
  try {
    await brevoRequest('/events', {method: 'POST',
      body: {event_name: 'regalo_pedido', identifiers: {email_id: email}, event_properties: {regalo, origen}}}, ctx);
    return {ok: true};
  } catch (error) { return {ok: false, status: error instanceof BrevoError ? error.status : 0}; }
}

export async function sendGiftEmail({email, nombre, templateId, params}, ctx) {
  await brevoRequest('/smtp/email', {method: 'POST',
    body: {templateId, to: [{email, ...(nombre ? {name: nombre} : {})}], params}}, ctx);
}
