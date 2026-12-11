// The custom-trip ticket's pure logic (dist/a-medida-core.js), shared by the two request pages,
// and the guards that keep its preview from passing for a real request.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {destinationForTrip, presetFromUrl, clampCount, lineup, fieldProblem, whatsappText, joinList, brevoPhone, refusedFields} from '../dist/a-medida-core.js';

test('the ticket writes several answers the way a person says them', () => {
  assert.equal(joinList([], 'o'), '');
  assert.equal(joinList(['Senegal'], 'o'), 'Senegal');
  assert.equal(joinList(['Senegal', 'Maldivas'], 'o'), 'Senegal o Maldivas');
  assert.equal(joinList(['España', 'Senegal', 'Maldivas'], 'o'), 'España, Senegal o Maldivas');
  assert.equal(joinList(['España', 'Senegal'], ''), 'España, Senegal');
});
import {CUSTOM_TRIP_ROUTES, CUSTOM_TRIP_FORMS, previewProblem} from './custom-trips.mjs';

test('a form that sends nothing yet can never ship on the indexable domain', () => {
  const page = '<form class="am-ticket" method="post" data-builder data-am-preview>';
  assert.match(previewProblem(page, {indexable: true}), /vista previa/);
  assert.equal(previewProblem(page, {indexable: false}), '');
  assert.equal(previewProblem('<form class="am-ticket" method="post" action="https://example.sibforms.com/serve/1">', {indexable: true}), '');
});

// Every field of a form, with its attributes (single-quoted JSON included).
const fieldsOf = form => [...form.matchAll(/<(input|select|textarea)\b([^>]*)>/g)].map(([, tag, raw]) => {
  const attrs = {};
  for (const [, name, dq, sq] of raw.matchAll(/([\w-]+)(?:=(?:"([^"]*)"|'([^']*)'))?/g)) attrs[name] = dq ?? sq ?? '';
  return {tag, attrs};
});

test('each page sends to its own Brevo form, every answer under the name Brevo gives it', async () => {
  for (const route of CUSTOM_TRIP_ROUTES) {
    const brevo = CUSTOM_TRIP_FORMS[route];
    const html = await readFile(`dist${route}index.html`, 'utf8');
    const form = html.match(/<form class="am-ticket"[^]*?<\/form>/)[0];
    const start = form.match(/<form\b[^>]*>/)[0];
    assert.ok(start.includes(` action="${brevo.action}"`), `${route}: its own Brevo form`);
    assert.doesNotMatch(start, /data-am-preview/, route);
    assert.doesNotMatch(form, /am-preview-note|vista previa/i, `${route}: nothing says it is a preview`);
    const fields = fieldsOf(form);
    const named = fields.filter(f => f.attrs.name);
    const answers = new Set(named.map(f => f.attrs.name).filter(name => !['email_address_check', 'locale'].includes(name)));
    assert.deepEqual([...answers].sort(), [...brevo.required, ...brevo.optional].sort(), `${route}: the answers Brevo has, no more`);
    for (const name of brevo.required) {
      const first = named.find(f => f.attrs.name === name);
      assert.ok(first.tag === 'select' || 'required' in first.attrs || 'data-empty' in first.attrs, `${route}: ${name} never reaches Brevo empty`);
      if ('data-optional-for' in first.attrs) assert.ok('data-empty' in first.attrs, `${route}: ${name} can be skipped, so it has a stand-in`);
    }
    for (const {tag, attrs} of named) {
      const text = tag === 'textarea' || (tag === 'input' && (!attrs.type || attrs.type === 'text'));
      if (text && attrs.name !== 'email_address_check') assert.equal(attrs.maxlength, '200', `${route}: ${attrs.name} fits Brevo's 200 characters`);
    }
    assert.ok(named.some(f => f.attrs.name === 'email_address_check' && f.attrs.value === ''), `${route}: Brevo's trap for bots`);
    assert.ok(named.some(f => f.attrs.name === 'locale' && f.attrs.value === 'es'), route);
    const privacy = fields.find(f => /privacidad$/.test(f.attrs.id ?? ''));
    assert.ok('required' in privacy.attrs && !('name' in privacy.attrs), `${route}: privacy is accepted here and never sent`);
    const news = named.find(f => f.attrs.name === 'OPT_IN');
    assert.ok(!('required' in news.attrs) && !('checked' in news.attrs) && news.attrs.value === '1', `${route}: news only if ticked`);
    assert.match(form, /<button type="submit"[^>]*data-submit[^>]*\bdisabled\b/, `${route}: JavaScript sends it`);
    assert.match(form, /<noscript>[^]*?https:\/\/wa\.me\/34648189257[^]*?<\/noscript>/, `${route}: WhatsApp without JavaScript`);
    assert.match(form, /<p [^>]*data-send-error[^>]*role="alert"[^>]*hidden/, `${route}: a place to say it did not go`);
  }
});

test('the phone goes to Brevo as Brevo takes it: the prefix from the list and only the number, 6 to 19 digits in all', () => {
  const codes = ['+34', '+33', '+1', '+1684', '+351'];
  assert.deepEqual(brevoPhone('600 000 000', '+34', codes), {code: '+34', number: '600000000', ok: true});
  assert.deepEqual(brevoPhone('+33 6 12 34 56 78', '+34', codes), {code: '+33', number: '612345678', ok: true});
  assert.deepEqual(brevoPhone('0034 600-000-000', '+351', codes), {code: '+34', number: '600000000', ok: true});
  assert.deepEqual(brevoPhone('06 12 34 56 78', '+33', codes), {code: '+33', number: '612345678', ok: true});
  assert.equal(brevoPhone('123', '+34', codes).ok, false);
  assert.equal(brevoPhone('9'.repeat(18), '+34', codes).ok, false);
  assert.equal(brevoPhone('', '+34', codes).ok, false);
  assert.match(fieldProblem({type: 'tel', required: true, value: '123', code: '+34'}), /Revisa el teléfono/);
  assert.equal(fieldProblem({type: 'tel', required: true, value: '+34 600 000 000', code: '+34', codes}), '');
});

test('when Brevo refuses an answer, the form knows which one, and only by its own names', () => {
  const names = ['EMAIL', 'WHATSAPP', 'NOMBRE'];
  assert.deepEqual(refusedFields({success: false, errors: {EMAIL: 'No válido'}}, names), ['EMAIL']);
  assert.deepEqual(refusedFields({success: false, message: 'WHATSAPP: revisa los datos'}, names), ['WHATSAPP']);
  assert.deepEqual(refusedFields({errors: {WHATSAPP__COUNTRY_CODE: 'x'}}, names), ['WHATSAPP']);
  assert.deepEqual(refusedFields({message: 'OTRO_CAMPO: algo. EMAIL: no'}, names), ['EMAIL']);
  assert.deepEqual(refusedFields({message: 'Algo ha fallado'}, names), []);
  assert.deepEqual(refusedFields(null, names), []);
});

test('the answers never end up in a link: GA4 reads hrefs on outbound clicks, so WhatsApp opens from the click', async () => {
  const source = await readFile('dist/a-medida.js', 'utf8');
  assert.doesNotMatch(source, /\.href\s*=/);
  assert.match(source, /window\.open\(/);
});

test('a trip page sends its destination to the groups ticket, dated aliases included', () => {
  assert.equal(destinationForTrip('maldivas-2027-03-28'), 'maldivas');
  assert.equal(destinationForTrip('maldivas-pascua'), 'maldivas');
  assert.equal(destinationForTrip('marruecos-avanzado'), 'marruecos');
  assert.equal(destinationForTrip('el-palmar'), 'espana');
  assert.equal(destinationForTrip('fuerteventura-2027-02-12'), 'canarias');
  assert.equal(destinationForTrip('senegal'), 'senegal');
  assert.equal(destinationForTrip('hossegor'), null);
  assert.equal(destinationForTrip(''), null);
});

test('a link can preselect the first answer and a destination; anything unexpected is ignored', () => {
  assert.deepEqual(presetFromUrl('?grupo=empresa&destino=fuerteventura', 'grupo'), {first: 'empresa', destination: 'canarias'});
  assert.deepEqual(presetFromUrl('?haces=yoga', 'haces'), {first: 'yoga', destination: null});
  assert.deepEqual(presetFromUrl('?destino=maldivas', 'grupo'), {first: null, destination: 'maldivas'});
  assert.equal(presetFromUrl('?grupo=<script>', 'grupo').first, null);
  assert.equal(presetFromUrl('?grupo=' + 'a'.repeat(31), 'grupo').first, null);
  assert.equal(presetFromUrl('?destino=hossegor', 'grupo').destination, null);
  assert.equal(presetFromUrl('?haces=yoga', 'grupo').first, null, 'each page reads its own first question');
  assert.deepEqual(presetFromUrl('', 'grupo'), {first: null, destination: null});
});

test('the head count is a whole number from 2 to 200, 10 when it cannot be read', () => {
  assert.equal(clampCount(''), 10);
  assert.equal(clampCount('abc'), 10);
  assert.equal(clampCount('0'), 2);
  assert.equal(clampCount('1'), 2);
  assert.equal(clampCount('500'), 200);
  assert.equal(clampCount('12.7'), 12);
  assert.equal(clampCount(14), 14);
});

test('the line of surfers draws at most 24 figures and counts the rest', () => {
  assert.deepEqual(lineup(10), {figures: 10, extra: 0});
  assert.deepEqual(lineup(24), {figures: 24, extra: 0});
  assert.deepEqual(lineup(30), {figures: 24, extra: 6});
});

test('each answer says what is wrong with it in plain words, or nothing when it is right', () => {
  assert.match(fieldProblem({type: 'email', required: true, value: 'qa@example'}), /Revisa el correo/);
  assert.match(fieldProblem({type: 'email', required: true, value: 'qa@gmailcom'}), /Revisa el correo/);
  assert.equal(fieldProblem({type: 'email', required: true, value: 'qa@example.test'}), '');
  assert.match(fieldProblem({type: 'tel', required: true, value: '12a45'}), /Revisa el teléfono/);
  assert.equal(fieldProblem({type: 'tel', required: true, value: '600 000 000'}), '');
  assert.equal(fieldProblem({type: 'text', required: true, value: '  ', missing: 'Escribe tu nombre.'}), 'Escribe tu nombre.');
  assert.equal(fieldProblem({type: 'text', required: true, value: ''}), 'Rellena este campo.');
  assert.equal(fieldProblem({type: 'checkbox', required: true, checked: false, missing: 'Acepta la privacidad.'}), 'Acepta la privacidad.');
  assert.equal(fieldProblem({type: 'checkbox', required: true, checked: true}), '');
  assert.equal(fieldProblem({type: 'text', required: false, value: ''}), '');
});

test('the WhatsApp message lists the answers given, one per line, and skips the empty ones', () => {
  assert.equal(whatsappText('Hola', [['Grupo', 'Empresa'], ['Dónde', '—']], '¿Propuesta?'), 'Hola\nGrupo: Empresa\n¿Propuesta?');
  assert.equal(whatsappText('Hola', [['Grupo', ''], ['Cuántos', '  ']], 'Adiós'), 'Hola\nAdiós');
});

test('search engines read each landing by its own sections: the ticket asks questions, it has no headings', async () => {
  const want = {'/grupos-y-empresas/': /^Viajes de surf para grupos y empresas$/, '/organiza-tu-viaje/': /^Organiza tu propio viaje de surf$/};
  for (const route of CUSTOM_TRIP_ROUTES) {
    const html = await readFile(`dist${route}index.html`, 'utf8');
    assert.match(html.match(/<h1\b[^>]*>([^]*?)<\/h1>/)[1].replace(/<[^>]+>/g, '').trim(), want[route], `${route}: the h1 says surf and who it is for`);
    const form = html.match(/<form class="am-ticket"[^]*?<\/form>/)[0];
    assert.doesNotMatch(form, /<h[1-6]\b/, `${route}: no headings inside the ticket`);
    assert.equal((form.match(/class="am-q"/g) ?? []).length, 3, `${route}: one question per step, still focusable`);
  }
});
