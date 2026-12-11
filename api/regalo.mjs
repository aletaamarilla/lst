import {createHash, timingSafeEqual} from 'node:crypto';
import {deliverGift} from '../scripts/gift.mjs';

const MAX_BODY_BYTES = 4096;
const sha256 = text => createHash('sha256').update(text).digest();

function reply(status, data) {
  return new Response(JSON.stringify(data), {status, headers: {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'}});
}

function authorized(request, secret) {
  if (!secret) return false;
  return timingSafeEqual(sha256(request.headers.get('authorization') ?? ''), sha256(`Bearer ${secret}`));
}

// Every 200 answer carries the same five keys, so the chat tool overwrites its fields on every request.
const withAllKeys = result => ({ok: false, enviado: false, motivo: '', titulo: '', enlace: '', ...result});

export async function handle(request, {env = process.env, fetchImpl = fetch, log = entry => console.log(JSON.stringify(entry)), deadlineMs = 8000} = {}) {
  if (request.method !== 'POST') return reply(405, {ok: false});
  if (!authorized(request, env.REGALOS_SECRET)) return reply(401, {ok: false});

  const text = await request.text().catch(() => '');
  let body = null;
  if (Buffer.byteLength(text) <= MAX_BODY_BYTES) {
    try { body = JSON.parse(text); } catch { /* not JSON */ }
  }
  if (body === null) {
    log({resultado: 'peticion'});
    return reply(200, withAllKeys({ok: false, motivo: 'peticion'}));
  }

  let timer;
  const expired = new Promise(resolve => { timer = setTimeout(resolve, deadlineMs, null); });
  try {
    const result = await Promise.race([deliverGift(body, {env, fetchImpl, log}), expired]);
    if (result === null) {
      log({resultado: 'plazo'});
      return reply(200, withAllKeys({ok: false, motivo: 'envio'}));
    }
    return reply(200, withAllKeys(result));
  } finally {
    clearTimeout(timer);
  }
}

export default {fetch: request => handle(request)};
