// Node only. Never import this module from dist/ or from Studio.
const BASE = 'https://api.brevo.com/v3';
const PAGE = 50;

export class BrevoError extends Error {
  constructor(status, message) { super(message); this.name = 'BrevoError'; this.status = status; }
}

// The single place that talks to Brevo. Errors never carry response bodies, emails or keys.
export async function brevoRequest(path, {method = 'GET', body, allow = []} = {}, {apiKey, fetchImpl = fetch}) {
  let response;
  try {
    response = await fetchImpl(`${BASE}${path}`, {method, redirect: 'error', signal: AbortSignal.timeout(6000),
      headers: {'api-key': apiKey, accept: 'application/json', ...(body === undefined ? {} : {'content-type': 'application/json'})},
      ...(body === undefined ? {} : {body: JSON.stringify(body)})});
  } catch { throw new BrevoError(0, 'No se pudo conectar con Brevo.'); }
  if (!response.ok && !allow.includes(response.status)) throw new BrevoError(response.status, `Brevo HTTP ${response.status}.`);
  if (!response.ok || response.status === 204) return {status: response.status, data: undefined};
  // Brevo has already acted on a 2xx: an empty or unreadable body means no data, not failure.
  try { return {status: response.status, data: await response.json()}; }
  catch { return {status: response.status, data: undefined}; }
}

export const giftListName = (slug, prefix = '') => `${prefix}Regalo · ${slug}`;

export async function findOrCreateGiftList(slug, {folderId, prefix = ''}, ctx) {
  const name = giftListName(slug, prefix);
  for (let offset = 0, count = Infinity; offset < count; offset += PAGE) {
    const {data} = await brevoRequest(`/contacts/lists?limit=${PAGE}&offset=${offset}&sort=desc`, {}, ctx);
    const found = (data?.lists ?? []).find(list => list.name === name);
    if (found) return found.id;
    count = data?.count ?? 0;
  }
  const {status, data} = await brevoRequest('/contacts/lists', {method: 'POST', body: {name, folderId}}, ctx);
  if (typeof data?.id !== 'number') throw new BrevoError(status, 'Brevo no devolvió el identificador de la lista.');
  return data.id;
}

export async function readContact(email, ctx) {
  const {status, data} = await brevoRequest(`/contacts/${encodeURIComponent(email)}`, {allow: [404]}, ctx);
  if (status === 404) return {exists: false, listIds: [], blocked: false};
  return {exists: true, listIds: data?.listIds ?? [], blocked: data?.emailBlacklisted === true};
}

export async function saveContact({email, attributes, listId}, ctx) {
  await brevoRequest('/contacts', {method: 'POST',
    body: {email, attributes, updateEnabled: true, ...(listId === null ? {} : {listIds: [listId]})}}, ctx);
}

// The only function that swallows errors: a lost event must not undo a delivered gift.
export async function trackGiftEvent({email, regalo, origen}, ctx) {
  try {
    await brevoRequest('/events', {method: 'POST',
      body: {event_name: 'regalo_pedido', identifiers: {email_id: email}, event_properties: {regalo, origen}}}, ctx);
    return true;
  } catch { return false; }
}

export async function sendGiftEmail({email, nombre, templateId, params}, ctx) {
  await brevoRequest('/smtp/email', {method: 'POST',
    body: {templateId, to: [{email, ...(nombre ? {name: nombre} : {})}], params}}, ctx);
}
