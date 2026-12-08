// The custom-trip ticket's pure logic (dist/a-medida-core.js), shared by the two request pages,
// and the guards that keep its preview from passing for a real request.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {destinationForTrip, presetFromUrl, clampCount, lineup, fieldProblem, whatsappText, joinList} from '../dist/a-medida-core.js';

test('the ticket writes several answers the way a person says them', () => {
  assert.equal(joinList([], 'o'), '');
  assert.equal(joinList(['Senegal'], 'o'), 'Senegal');
  assert.equal(joinList(['Senegal', 'Maldivas'], 'o'), 'Senegal o Maldivas');
  assert.equal(joinList(['España', 'Senegal', 'Maldivas'], 'o'), 'España, Senegal o Maldivas');
  assert.equal(joinList(['España', 'Senegal'], ''), 'España, Senegal');
});
import {CUSTOM_TRIP_ROUTES, previewProblem} from './custom-trips.mjs';

test('a form that sends nothing yet can never ship on the indexable domain', () => {
  const page = '<form class="am-ticket" method="post" data-builder data-am-preview>';
  assert.match(previewProblem(page, {indexable: true}), /vista previa/);
  assert.equal(previewProblem(page, {indexable: false}), '');
  assert.equal(previewProblem('<form class="am-ticket" method="post" action="https://example.sibforms.com/serve/1">', {indexable: true}), '');
});

test('while they are previews, both pages say so first and cannot be sent without JavaScript', async () => {
  for (const route of CUSTOM_TRIP_ROUTES) {
    const html = await readFile(`dist${route}index.html`, 'utf8');
    assert.match(html, /<form [^>]*data-am-preview/, route);
    assert.doesNotMatch(html, /<form [^>]*\baction=/, `${route}: nowhere to send it yet`);
    assert.match(html, /<button type="submit"[^>]*data-submit[^>]*\bdisabled\b/, `${route}: no POST to nowhere without JavaScript`);
    assert.match(html, /<noscript>[^]*?https:\/\/wa\.me\/34648189257[^]*?<\/noscript>/, `${route}: WhatsApp instead`);
    const done = html.match(/<div class="am-done"[^]*?<\/div>/)[0];
    assert.ok(done.indexOf('am-preview-note') < done.indexOf('<h3>'), `${route}: the preview note comes before the thanks`);
  }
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
