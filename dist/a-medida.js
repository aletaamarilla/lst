// El billete a medida («Grupos y empresas», «Organiza tu propio viaje»): tres pasos cortos, la fila de
// surfistas y el sello al enviar. Cada página manda las respuestas a su formulario de Brevo (action), con
// los nombres de campo de Brevo, y avisa a la medición solo de hechos: aceptada, o por qué falló.
// Un formulario con data-am-preview no envía nada (solo para pruebas; check.mjs no lo deja publicar).
import {presetFromUrl, clampCount, lineup, fieldProblem, whatsappText, joinList, brevoPhone, refusedFields} from './a-medida-core.js';

const WHATSAPP = 'https://wa.me/34648189257?text=';
const form = document.querySelector('[data-builder]');
if (form) builder(form);

function builder(form) {
  const steps = [...form.querySelectorAll('.am-step')];
  const progress = [...form.querySelectorAll('[data-goto]')];
  const live = form.querySelector('[data-step-live]');
  const section = document.getElementById('billete');
  const bar = document.querySelector('[data-am-bar]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const behavior = () => (reduce.matches ? 'auto' : 'smooth');
  let current = 1;
  let reached = 1;
  let done = false;
  let sending = false;
  let waLink = '';
  const phoneCode = form.querySelector('[name="WHATSAPP__COUNTRY_CODE"]');
  const codes = [...(phoneCode?.options ?? [])].map(option => option.value);
  form.classList.add('is-js');
  form.noValidate = true; // Our own words under each answer; without JavaScript the browser's apply.
  // The send button ships disabled: without JavaScript this preview cannot POST anybody's details anywhere.
  for (const button of form.querySelectorAll('[data-submit]')) button.disabled = false;

  const group = name => [...form.querySelectorAll(`[name="${name}"]`)];
  const isChoice = field => field.type === 'radio' || (field.type === 'checkbox' && group(field.name).length > 1);
  const tileName = field => field.closest('.am-tile')?.querySelector('.am-tile-name')?.textContent.trim() || field.value.trim();
  // The first account given, with its @; a link is shown as it is.
  const account = value => {
    const first = value.split(/[,\s]+/).find(Boolean) ?? '';
    return first.startsWith('@') || /[/.]/.test(first) ? first : `@${first}`;
  };

  // What someone answered for one key, as a list. The ticket says it in a sentence (data-say on the tile,
  // a template on the stub); WhatsApp gets the plain answer, as the person would type it.
  function answer(key, plain = false) {
    const values = [];
    for (const field of form.querySelectorAll(`[data-sum="${key}"]`)) {
      if (field.type === 'radio' || field.type === 'checkbox') {
        if (field.checked) values.push(plain ? field.value.trim() : field.dataset.say ?? tileName(field));
        continue;
      }
      // The head count starts at 10 so the row of surfers has something to draw; it is an answer once seen.
      if (field.type === 'number' && reached < Number(field.closest('.am-step')?.dataset.step ?? 1)) continue;
      const value = field.type === 'number' ? (field.value.trim() ? String(clampCount(field.value)) : '') : field.value.trim();
      if (!value) continue;
      if (field.dataset.sumFormat === 'account') values.push(account(value));
      else values.push(plain ? value + (field.dataset.sumSuffix ?? '') : value);
    }
    return values;
  }

  // Everything that depends on the answers: texts that change with the first choice, what is optional,
  // the ticket's stub, the WhatsApp message and the line of surfers.
  function refresh() {
    const key = form.querySelector('[data-drives]:checked')?.dataset.key ?? '';
    for (const node of document.querySelectorAll('[data-varies]')) {
      node.dataset.base ??= node.textContent;
      node.textContent = JSON.parse(node.dataset.varies)[key] ?? node.dataset.base;
    }
    for (const node of form.querySelectorAll('[data-varies-placeholder]')) {
      node.dataset.basePlaceholder ??= node.placeholder;
      node.placeholder = JSON.parse(node.dataset.variesPlaceholder)[key] ?? node.dataset.basePlaceholder;
    }
    // Sections meant for one kind of group (team building: companies) step aside for the others.
    for (const node of document.querySelectorAll('[data-for]')) node.hidden = Boolean(key) && !node.dataset.for.split(' ').includes(key);
    for (const field of form.querySelectorAll('[data-optional-for]')) {
      field.required = !field.dataset.optionalFor.split(' ').includes(key);
      if (field.getAttribute('aria-invalid') === 'true') check(field); // An answer that became optional is no longer wrong.
    }
    for (const out of form.querySelectorAll('[data-sum-out]')) {
      const values = answer(out.dataset.sumOut);
      const said = joinList(values, out.dataset.join ?? '');
      out.textContent = values.length ? (out.dataset.template ?? '{}').replace('{}', said) : out.dataset.empty;
      out.classList.toggle('is-empty', !values.length);
      out.closest('[data-sum-row]')?.classList.toggle('is-filled', values.length > 0);
    }
    // WhatsApp carries the plain answers, one line per question: the label sits on the question's first field.
    const labels = new Map();
    for (const field of form.querySelectorAll('[data-wa-label]')) if (!labels.has(field.dataset.sum)) labels.set(field.dataset.sum, field.dataset.waLabel);
    const rows = [...labels].map(([key, label]) => [label, joinList(answer(key, true), 'o')]);
    for (const field of form.querySelectorAll('[data-wa]')) rows.push([field.dataset.wa, field.value.trim().slice(0, 500)]);
    waLink = WHATSAPP + encodeURIComponent(whatsappText(form.dataset.waIntro, rows, form.dataset.waOutro));
    drawLineup();
  }

  const lineupBox = form.querySelector('[data-lineup]');
  const counter = form.querySelector('[data-counter] input');
  let drawn = -1;
  function drawLineup() {
    if (!lineupBox || !counter) return;
    const count = clampCount(counter.value);
    if (count === drawn) return;
    drawn = count;
    const {figures, extra} = lineup(count);
    lineupBox.innerHTML = Array.from({length: figures}, (_, i) => `<svg class="am-surfer" viewBox="0 0 70 144" focusable="false"><use href="#am-surfer-${i % 3 === 1 ? 'short' : 'long'}"/></svg>`).join('')
      + (extra ? `<span class="am-lineup-more">+${extra}</span>` : '');
  }
  for (const button of form.querySelectorAll('[data-step-by]')) button.addEventListener('click', () => {
    counter.value = clampCount(clampCount(counter.value) + Number(button.dataset.stepBy));
    counter.dispatchEvent(new Event('input', {bubbles: true}));
  });
  counter?.addEventListener('change', () => { counter.value = clampCount(counter.value); refresh(); });

  // One answer (a field, or a group of tiles): its message under it, or nothing when it is right.
  function check(field) {
    const choice = isChoice(field);
    const fields = choice ? group(field.name) : [field];
    const message = choice
      ? fieldProblem({type: 'checkbox', required: fields.some(f => f.required), checked: fields.some(f => f.checked), missing: fields[0].dataset.missing})
      : fieldProblem({type: field.type, required: field.required, value: field.value, checked: field.checked, missing: field.dataset.missing, code: phoneCode?.value, codes});
    const error = choice ? form.querySelector(`[data-error-for="${field.name}"]`) : document.getElementById(`${field.id}-error`);
    if (error) error.textContent = message;
    for (const f of fields) {
      if (message) f.setAttribute('aria-invalid', 'true');
      else f.removeAttribute('aria-invalid');
    }
    fields[0].closest('.am-tiles')?.classList.toggle('is-invalid', Boolean(message));
    return !message;
  }
  function problemsIn(step) {
    const seen = new Set();
    const wrong = [];
    for (const field of step.querySelectorAll('input, select, textarea')) {
      if (field.disabled || (isChoice(field) && seen.has(field.name))) continue;
      seen.add(field.name);
      if (!check(field)) wrong.push(field);
    }
    return wrong;
  }

  function show(n, {focus = true} = {}) {
    current = n;
    reached = Math.max(reached, n);
    form.dataset.current = String(n);
    form.toggleAttribute('data-last', n === steps.length);
    steps.forEach((step, i) => { step.hidden = i + 1 !== n; });
    progress.forEach((button, i) => {
      const step = i + 1;
      button.disabled = step > reached;
      button.classList.toggle('is-done', step < reached && step !== n);
      if (step === n) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    if (live) live.textContent = `Paso ${n} de ${steps.length}`;
    refresh(); // Reaching a step can turn a default (the head count) into an answer.
    if (!focus) return;
    const top = form.getBoundingClientRect().top;
    if (top < 0 || top > innerHeight * 0.5) form.scrollIntoView({behavior: behavior(), block: 'start'});
    steps[n - 1].querySelector('.am-q')?.focus({preventScroll: true});
  }
  function next() {
    const wrong = problemsIn(steps[current - 1]);
    if (wrong.length) return wrong[0].focus();
    show(Math.min(steps.length, current + 1));
  }
  form.querySelector('[data-next]')?.addEventListener('click', next);
  form.querySelector('[data-prev]')?.addEventListener('click', () => show(Math.max(1, current - 1)));
  for (const button of progress) button.addEventListener('click', () => show(Number(button.dataset.goto)));

  form.addEventListener('input', event => {
    refresh();
    if (event.target.getAttribute?.('aria-invalid') === 'true') check(event.target);
  });
  form.addEventListener('change', event => {
    refresh();
    const field = event.target;
    if (field.getAttribute?.('aria-invalid') === 'true' || (isChoice(field) && field.closest('.am-tiles.is-invalid'))) check(field);
  });
  // A tap on the first question moves on by itself; keyboard users (arrows, space) keep control.
  steps[0]?.addEventListener('click', event => {
    if (event.detail === 0 || !event.target.matches?.('input[type="radio"]') || current !== 1) return;
    setTimeout(() => { if (current === 1 && !done) show(2); }, reduce.matches ? 0 : 260);
  });
  // Enter in a text field goes to the next step, it does not send the request early.
  form.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || current === steps.length || !event.target.matches?.('input:not([type="radio"]):not([type="checkbox"])')) return;
    event.preventDefault();
    next();
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (sending || done) return;
    if (current < steps.length) return next();
    for (const [i, step] of steps.entries()) {
      const wrong = problemsIn(step);
      if (!wrong.length) continue;
      show(i + 1, {focus: false});
      return wrong[0].focus();
    }
    if (form.hasAttribute('data-am-preview') || !form.getAttribute('action')) return finish();
    send();
  });

  // What Brevo receives: its own field names, as its form sends them. A question people may skip goes as
  // «—» (data-empty), the head count as a whole number, the phone as the prefix and only the number.
  const phone = form.querySelector('[name="WHATSAPP"]');
  function brevoData() {
    if (phone) {
      const {code, number} = brevoPhone(phone.value, phoneCode?.value, codes);
      phone.value = number;
      // Several countries share a prefix (+34: Canarias, Ceuta y Melilla, España): the list only moves
      // when a typed prefix says another one, or «+34 ES» would turn into the first «+34» on the list.
      if (phoneCode && phoneCode.value !== code) phoneCode.value = code;
    }
    const data = new FormData(form);
    for (const field of form.querySelectorAll('[data-empty]')) if (!String(data.get(field.name) ?? '').trim()) data.set(field.name, field.dataset.empty);
    if (counter) data.set(counter.name, String(clampCount(counter.value)));
    return data;
  }

  // Brevo says yes, or names the answers it refuses, or cannot be reached. The person keeps everything
  // they wrote; nothing is sent again on its own. Its own messages talk about trip sign-ups: ours are used.
  const sendError = form.querySelector('[data-send-error]');
  const submit = form.querySelector('[data-submit]');
  const submitLabel = submit?.textContent;
  const REFUSED = {
    EMAIL: 'No hemos podido usar este correo. Revisa que esté bien escrito, como nombre@gmail.com.',
    WHATSAPP: 'Revisa el teléfono: elige el prefijo en la lista y escribe el número.',
  };
  const control = name => {
    const found = form.elements.namedItem(name);
    return found instanceof RadioNodeList ? found[0] : found;
  };
  function say(message, focus = true) {
    if (!sendError) return;
    sendError.textContent = message;
    sendError.hidden = false;
    if (focus) sendError.focus();
  }
  function refuse(name, own) {
    const field = control(name);
    const message = typeof own === 'string' && own.trim() ? own.trim() : REFUSED[name] ?? 'Revisa esta respuesta: no se ha podido enviar.';
    const error = isChoice(field) ? form.querySelector(`[data-error-for="${name}"]`) : document.getElementById(`${field.id}-error`);
    if (error) error.textContent = message;
    field.setAttribute('aria-invalid', 'true');
  }
  async function send() {
    sending = true;
    submit.disabled = true;
    submit.setAttribute('aria-busy', 'true');
    submit.textContent = 'Enviando…';
    if (sendError) sendError.hidden = true;
    // Facts for the measurement script (only heard with consent): never messages or answers.
    const failed = detail => document.dispatchEvent(new CustomEvent('lst:custom-trip-failed', {detail}));
    let status = null;
    try {
      const endpoint = new URL(form.getAttribute('action'));
      endpoint.searchParams.set('isAjax', '1');
      const response = await fetch(endpoint, {method: 'POST', body: brevoData(), credentials: 'omit', signal: AbortSignal.timeout(30000)});
      if (!response.ok) { status = response.status; throw Error('Brevo HTTP error'); }
      const result = await response.json();
      if (result?.success !== true) {
        const names = [...new Set([...form.querySelectorAll('.am-step [name]')].map(field => field.name))];
        const refused = refusedFields(result, names);
        failed(refused.length ? {fields: true, field: refused[0]} : {fields: false});
        if (!refused.length) return say('No hemos podido enviar la solicitud. Inténtalo de nuevo en unos minutos, o mándanosla por WhatsApp aquí debajo.');
        for (const name of refused) refuse(name, result.errors?.[name]);
        say('No se ha enviado: revisa la respuesta marcada y vuelve a enviarla.', false);
        const first = control(refused[0]);
        show(Number(first.closest('.am-step')?.dataset.step ?? steps.length), {focus: false});
        first.focus();
        return;
      }
      document.dispatchEvent(new CustomEvent('lst:custom-trip-accepted'));
      finish();
    } catch (problem) {
      failed(status ? {status} : {error: problem?.name});
      say('No hemos podido confirmar el envío. Comprueba tu conexión y vuelve a intentarlo, o mándanos la solicitud por WhatsApp aquí debajo.');
    } finally {
      sending = false;
      submit.removeAttribute('aria-busy');
      if (!done) {
        submit.disabled = false;
        submit.textContent = submitLabel;
      }
    }
  }

  function finish() {
    done = true;
    const today = new Intl.DateTimeFormat('es-ES', {day: 'numeric', month: 'short', year: 'numeric'}).format(new Date());
    for (const node of form.querySelectorAll('[data-today]')) node.textContent = today;
    form.classList.add('is-done');
    if (sendError) sendError.hidden = true;
    form.querySelector('.am-stamp')?.removeAttribute('hidden');
    const thanks = form.querySelector('[data-done]');
    thanks.hidden = false;
    thanks.focus({preventScroll: true});
    form.scrollIntoView({behavior: behavior(), block: 'start'});
    bar?.classList.remove('is-on');
  }

  // The answers reach WhatsApp only when the person taps. The link in the page keeps its generic message:
  // GA4 reads hrefs on outbound clicks, and the answers can carry an account, a city or free text.
  for (const link of form.querySelectorAll('.am-whatsapp')) link.addEventListener('click', event => {
    event.preventDefault();
    window.open(waLink || link.href, '_blank', 'noopener');
  });

  // The form is the first thing on the page. Buttons further down («Pedir propuesta») bring it back.
  for (const link of document.querySelectorAll('[data-to-form]')) link.addEventListener('click', event => {
    event.preventDefault();
    (section ?? form).scrollIntoView({behavior: behavior(), block: 'start'});
    steps[current - 1]?.querySelector('.am-q')?.focus({preventScroll: true});
  });

  // Links can bring an answer already marked: ?grupo=empresa, ?haces=yoga, ?destino=<viaje>.
  const preset = presetFromUrl(location.search, form.dataset.first);
  // From a trip page: the destination goes into «¿Algo más?», where the person can see it and change it.
  const PLACES = {espana: 'España', canarias: 'Canarias', marruecos: 'Marruecos', senegal: 'Senegal', maldivas: 'Maldivas'};
  const note = form.querySelector('[data-prefill-destination]');
  if (note && !note.value && PLACES[preset.destination]) note.value = `Nos interesa ${PLACES[preset.destination]}.`;
  const first = preset.first && form.querySelector(`[name="${form.dataset.firstName}"][data-key="${preset.first}"]`);
  if (first) first.checked = true;
  refresh();
  show(first ? 2 : 1, {focus: false});

  // Phones: a bar to come back to the ticket once the cover is gone, hidden while the ticket is in view.
  // Also hidden over the footer, so it never covers the legal links on a short screen.
  const hero = document.querySelector('.am-top');
  const footer = document.querySelector('.lst-footer');
  if (bar && hero && section && 'IntersectionObserver' in window) {
    const visible = new Map();
    const watch = new IntersectionObserver(entries => {
      for (const entry of entries) visible.set(entry.target, entry.isIntersecting);
      bar.classList.toggle('is-on', !done && ![hero, section, footer].some(node => visible.get(node)));
    });
    for (const node of [hero, section, footer]) if (node) watch.observe(node);
  }
}
