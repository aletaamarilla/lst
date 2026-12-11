// Node only. Delivers a gift requested from a chat tool: reads its page, emails it, keeps the contact.
// Send first, save after: nobody is told "already sent" when nothing went out.
import {GIFT_SITE, GIFT_ORIGINS, giftSlugProblem, giftUrlProblem, giftHref, parseGiftRequest} from './gift-rules.mjs';
import {findOrCreateGiftList, readContact, saveContact, trackGiftEvent, sendGiftEmail} from './gift-brevo.mjs';
import {querySanity} from './sanity.mjs';

const QUERY = '*[_type == "gift" && slug.current == $slug][0...2]{title, subject, body, buttonLabel, url, "image": image.asset->url}';
const REQUIRED = ['title', 'subject', 'body', 'buttonLabel', 'url'];

export async function readGift(slug, {env = process.env, fetchImpl = fetch} = {}) {
  const gifts = await querySanity(QUERY, {params: {slug}, token: env.SANITY_READ_TOKEN, fetchImpl});
  const gift = gifts.length === 1 ? gifts[0] : null;
  if (!gift || REQUIRED.some(key => typeof gift[key] !== 'string' || !gift[key].trim()) || giftUrlProblem(gift.url)) return null;
  return {title: gift.title, subject: gift.subject, body: gift.body, buttonLabel: gift.buttonLabel, url: gift.url, image: gift.image ?? null};
}

// Positive integer or null.
const integer = value => (/^[1-9]\d*$/.test(String(value ?? '').trim()) ? Number(value) : null);

// Only values the request validation accepts reach the log; anything else is left out.
function safeLogFields(body) {
  const fields = {};
  if (typeof body?.regalo === 'string' && !giftSlugProblem(body.regalo)) fields.regalo = body.regalo;
  if (body && Object.hasOwn(GIFT_ORIGINS, body.origen)) fields.origen = body.origen;
  return fields;
}

export async function deliverGift(body, {env = process.env, fetchImpl = fetch, log = () => {}} = {}) {
  const parsed = parseGiftRequest(body);
  if (!parsed.ok) {
    log({...safeLogFields(body), resultado: parsed.motivo});
    return {ok: false, motivo: parsed.motivo};
  }
  const {email, nombre, instagram, regalo, origen, novedades} = parsed.value;
  const done = (resultado, response) => { log({regalo, origen, resultado}); return response; };
  let gift = null;
  try {
    try { gift = await readGift(regalo, {env, fetchImpl}); }
    catch { return done('envio', {ok: false, motivo: 'envio'}); }
    if (!gift) return done('regalo', {ok: false, motivo: 'regalo'});
    const info = {titulo: gift.title, enlace: giftHref(gift.url)};
    const failed = () => done('envio', {ok: false, motivo: 'envio', ...info});

    const templateId = integer(env.BREVO_REGALO_TEMPLATE_ID);
    const folderId = integer(env.BREVO_REGALOS_FOLDER_ID);
    if (!env.BREVO_API_KEY || !templateId || !folderId) return failed();
    const ctx = {apiKey: env.BREVO_API_KEY, fetchImpl};

    let listId, contact;
    try {
      listId = await findOrCreateGiftList(regalo, {folderId, prefix: env.VERCEL_ENV === 'production' ? '' : 'PRUEBA · '}, ctx);
      contact = await readContact(email, ctx);
    } catch { return failed(); }

    const repeated = contact.exists && contact.listIds.includes(listId);
    let result = 'enviado';
    let sendFailed = false;
    if (repeated) result = 'repetido';
    else if (contact.blocked) result = 'bloqueada';
    else {
      try {
        await sendGiftEmail({email, nombre, templateId, params: {
          asunto: gift.subject, titulo: gift.title, saludo: nombre ? `Hola ${nombre},` : 'Hola,', texto: gift.body,
          boton: gift.buttonLabel, enlace: info.enlace,
          foto: gift.image ? `${gift.image}?w=1200&fit=max&auto=format` : `${GIFT_SITE}/assets/og-default.jpg`,
          origen: GIFT_ORIGINS[origen],
        }}, ctx);
      } catch { result = 'envio'; sendFailed = true; }
    }

    try {
      await saveContact({email, listId: sendFailed ? null : listId, attributes: {
        ULTIMO_REGALO: regalo, ORIGEN_REGALO: origen,
        ...(nombre ? {NOMBRE_INSTAGRAM: nombre} : {}), ...(instagram ? {INSTAGRAM: instagram} : {}),
        ...(novedades ? {OPT_IN: true} : {}),
      }}, ctx);
    } catch { log({regalo, origen, resultado: 'contacto'}); }
    await trackGiftEvent({email, regalo, origen}, ctx);

    if (result === 'enviado' || result === 'repetido') return done(result, {ok: true, enviado: result === 'enviado', ...info});
    return done(result, {ok: false, motivo: 'envio', ...info});
  } catch {
    // Never throws: whatever went wrong, the person gets the link-bearing failure when we know it.
    return done('envio', {ok: false, motivo: 'envio', ...(gift ? {titulo: gift.title, enlace: giftHref(gift.url)} : {})});
  }
}
