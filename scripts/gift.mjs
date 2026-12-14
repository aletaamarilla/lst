// Node only. Delivers a gift requested from a chat tool: reads its page, emails it, keeps the contact.
// Send first, save after: nobody is told "already sent" when nothing went out.
// The clock lives here: every request of a delivery shares one deadline, and once it passes nothing new starts.
import {GIFT_SITE, GIFT_ORIGINS, giftSlugProblem, giftUrlProblem, giftHref, parseGiftRequest, greetingName} from './gift-rules.mjs';
import {BrevoError, findOrCreateGiftList, readContact, saveContact, trackGiftEvent, sendGiftEmail} from './gift-brevo.mjs';
import {querySanity} from './sanity.mjs';
import {GIFT_TRIPS_QUERY, nextTrips, madridDay} from './gift-trips.mjs';

// One request for the gift page and the trips shown under it; the array keeps querySanity's contract.
const QUERY = `[{"gifts": *[_type == "gift" && slug.current == $slug][0...2]{title, subject, body, buttonLabel, url, "image": image.asset->url}, "viajes": ${GIFT_TRIPS_QUERY}}]`;
const REQUIRED = ['title', 'subject', 'body', 'buttonLabel', 'url'];

// {gift, viajes}: gift is null when its page cannot be delivered; viajes is [] when there is nothing to show.
export async function readGiftAndTrips(slug, today, {env = process.env, fetchImpl = fetch} = {}) {
  const [page] = await querySanity(QUERY, {params: {slug}, token: env.SANITY_READ_TOKEN, fetchImpl});
  const gifts = Array.isArray(page?.gifts) ? page.gifts : [];
  const gift = gifts.length === 1 ? gifts[0] : null;
  if (!gift || REQUIRED.some(key => typeof gift[key] !== 'string' || !gift[key].trim()) || giftUrlProblem(gift.url)) return {gift: null, viajes: []};
  return {
    gift: {title: gift.title, subject: gift.subject, body: gift.body, buttonLabel: gift.buttonLabel, url: gift.url, image: gift.image ?? null},
    viajes: nextTrips(page.viajes, today),
  };
}

// Positive integer or null.
const integer = value => (/^[1-9]\d*$/.test(String(value ?? '').trim()) ? Number(value) : null);

const SEND_MS = 3000; // the email is not started with less time left than this
const EVENT_MS = 1000; // nor the event

// A log that throws never changes the answer.
export const safeLog = log => entry => { try { log(entry); } catch { /* the answer matters more than the log */ } };

// Only values the request validation accepts reach the log; anything else is left out.
function safeLogFields(body) {
  const fields = {};
  if (typeof body?.regalo === 'string' && !giftSlugProblem(body.regalo)) fields.regalo = body.regalo;
  if (typeof body?.origen === 'string' && Object.hasOwn(GIFT_ORIGINS, body.origen)) fields.origen = body.origen;
  return fields;
}

class DeadlineError extends Error {
  constructor() { super('Plazo agotado.'); this.name = 'DeadlineError'; }
}

// One deadline per delivery. A single timer aborts the shared signal when it passes, whatever is in flight
// (an answer's body included), and `within` makes a step lose to it even when the code under it ignores
// the signal; a late result is ignored. After the deadline no request starts.
function deadlineClock(fetchImpl, deadline, now) {
  const stop = new AbortController();
  let timer;
  let fire;
  const passed = new Promise((_, reject) => { fire = reject; });
  passed.catch(() => {});
  const clock = {expired: false, left: () => (clock.expired ? 0 : deadline - now())};
  const expire = () => {
    if (clock.expired) return;
    clock.expired = true;
    const error = new DeadlineError();
    stop.abort(error);
    fire(error);
  };
  // Aimed from `now` again whenever a request starts, so an injected clock is honoured; with the real one it stays put.
  const aim = () => { clearTimeout(timer); timer = setTimeout(expire, Math.max(0, clock.left())); };
  clock.within = promise => { promise.catch(() => {}); return Promise.race([promise, passed]); };
  clock.fetch = (input, options = {}) => {
    if (clock.left() <= 0) { expire(); return Promise.reject(new DeadlineError()); }
    const signal = options.signal ? AbortSignal.any([options.signal, stop.signal]) : stop.signal;
    const pending = fetchImpl(input, {...options, signal});
    aim();
    return pending;
  };
  clock.stop = () => { clearTimeout(timer); stop.abort(); };
  aim();
  return clock;
}

export async function deliverGift(body, {env = process.env, fetchImpl = fetch, log = console.log, budgetMs = 7000, now = Date.now} = {}) {
  const write = safeLog(log);
  const parsed = parseGiftRequest(body);
  if (!parsed.ok) {
    write({...safeLogFields(body), resultado: parsed.motivo});
    return {ok: false, motivo: parsed.motivo};
  }
  const {email, nombre, instagram, regalo, origen, novedades} = parsed.value;
  const clock = deadlineClock(fetchImpl, now() + budgetMs, now);
  // paso: where it happened; estado: Brevo's HTTP status (0 for network or deadline), absent when there is none.
  const note = (resultado, paso, estado) =>
    write({regalo, origen, resultado, ...(paso ? {paso} : {}), ...(estado === undefined ? {} : {estado})});
  let gift = null;
  let viajes = [];
  let step = 'ficha';
  // Sanity has no status to give; a Brevo call cut by the deadline counts as 0, like a timeout.
  const statusOf = error => (error instanceof BrevoError ? error.status : error instanceof DeadlineError && step !== 'ficha' ? 0 : undefined);
  const info = () => (gift ? {titulo: gift.title, enlace: giftHref(gift.url)} : {});
  const failed = (error, resultado = clock.expired ? 'plazo' : 'envio') => {
    note(resultado, step, statusOf(error));
    return {ok: false, motivo: 'envio', ...info()};
  };
  try {
    try { ({gift, viajes} = await clock.within(readGiftAndTrips(regalo, madridDay(now()), {env, fetchImpl: clock.fetch}))); }
    catch (error) { return failed(error); }
    if (!gift) { note('regalo'); return {ok: false, motivo: 'regalo'}; }

    step = 'config';
    const templateId = integer(env.BREVO_REGALO_TEMPLATE_ID);
    const folderId = integer(env.BREVO_REGALOS_FOLDER_ID);
    if (!env.BREVO_API_KEY || !templateId || !folderId) return failed();
    const ctx = {apiKey: env.BREVO_API_KEY, fetchImpl: clock.fetch};

    step = 'lista';
    const listId = await clock.within(findOrCreateGiftList(regalo, {folderId, prefix: env.VERCEL_ENV === 'production' ? '' : 'PRUEBA · '}, ctx));
    step = 'contacto';
    const contact = await clock.within(readContact(email, ctx));

    const repeated = contact.exists && contact.listIds.includes(listId);
    let result = 'enviado';
    let sendError = null;
    if (contact.blocked) result = 'bloqueada';
    else if (repeated) result = 'repetido';
    else {
      step = 'enviar';
      if (clock.left() < SEND_MS) return failed(undefined, 'plazo');
      const name = greetingName(nombre);
      try {
        await clock.within(sendGiftEmail({email, nombre: name, templateId, params: {
          asunto: gift.subject, titulo: gift.title, saludo: name ? `Hola ${name},` : 'Hola,', texto: gift.body,
          boton: gift.buttonLabel, enlace: giftHref(gift.url),
          foto: gift.image ? `${gift.image}?w=1200&fit=max&auto=format` : `${GIFT_SITE}/assets/og-default.jpg`,
          origen: GIFT_ORIGINS[origen],
          // Left out when there are none, so the template shows no empty block.
          ...(viajes.length ? {viajes} : {}),
        }}, ctx));
      } catch (error) {
        // Cut by the deadline: Brevo may or may not have accepted it; told as a failure, kept off the list.
        if (clock.expired) return failed(error);
        result = 'envio';
        sendError = error;
      }
    }

    // From here the answer is decided: saving and the event can only add a log entry.
    // The list means "this address was sent this gift".
    const sent = result === 'enviado' || result === 'repetido';
    try {
      await clock.within(saveContact({email, listId: sent ? listId : null, attributes: {
        ULTIMO_REGALO: regalo, ORIGEN_REGALO: origen,
        ...(nombre ? {NOMBRE_INSTAGRAM: nombre} : {}), ...(instagram ? {INSTAGRAM: instagram} : {}),
        ...(novedades ? {OPT_IN: true} : {}),
      }}, ctx));
    } catch (error) { note('contacto', 'guardar', statusOf(error)); }
    if (clock.left() >= EVENT_MS) {
      const event = await clock.within(trackGiftEvent({email, regalo, origen}, ctx)).catch(() => ({ok: false, status: 0}));
      if (!event.ok) note('evento', 'evento', event.status);
    }

    if (sent) { note(result); return {ok: true, enviado: result === 'enviado', ...info()}; }
    if (sendError) note(result, 'enviar', statusOf(sendError));
    else note(result);
    return {ok: false, motivo: 'envio', ...info()};
  } catch (error) {
    // Never throws: whatever went wrong, the person gets the link-bearing failure when we know it.
    return failed(error);
  } finally {
    clock.stop();
  }
}
