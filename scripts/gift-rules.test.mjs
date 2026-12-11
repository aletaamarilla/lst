import test from 'node:test';
import assert from 'node:assert/strict';
import {giftSlugProblem, giftUrlProblem, giftHref, parseGiftRequest} from './gift-rules.mjs';

test('slug', () => {
  assert.equal(giftSlugProblem('guia'), '');
  assert.equal(giftSlugProblem('take-off-2'), '');
  for (const bad of ['', 'Guia', 'guía', 'a b', 'x'.repeat(41), null]) assert.notEqual(giftSlugProblem(bad), '');
});
test('url: https, y los PDF del bucket como los dossiers', () => {
  assert.equal(giftUrlProblem('https://chat.whatsapp.com/AbC123'), '');
  assert.equal(giftUrlProblem('https://descargas.letsurftogether.com/guia-takeoff.pdf'), '');
  assert.notEqual(giftUrlProblem('http://chat.whatsapp.com/AbC123'), '');
  assert.notEqual(giftUrlProblem('https://descargas.letsurftogether.com/guia'), '');
  assert.notEqual(giftUrlProblem(''), '');
});
test('href absoluto por el dominio de la web', () => {
  assert.equal(giftHref('https://descargas.letsurftogether.com/guia-takeoff.pdf'), 'https://www.letsurftogether.com/descargas/guia-takeoff.pdf');
  assert.equal(giftHref('https://chat.whatsapp.com/AbC123'), 'https://chat.whatsapp.com/AbC123');
});
test('petición válida, normalizada', () => {
  assert.deepEqual(parseGiftRequest({email: '  Ana@Ejemplo.COM ', nombre: ' Ana   María ', instagram: '@ana_surf', regalo: 'guia', origen: 'instagram', novedades: 'sí'}),
    {ok: true, value: {email: 'ana@ejemplo.com', nombre: 'Ana María', instagram: 'ana_surf', regalo: 'guia', origen: 'instagram', novedades: true}});
});
test('nombre e instagram son opcionales y se limpian', () => {
  const {value} = parseGiftRequest({email: 'a@b.es', regalo: 'guia', origen: 'instagram', nombre: '<b>Ana</b>' + 'x'.repeat(200), instagram: 'no válido!'});
  assert.equal(value.instagram, '');
  assert.ok(value.nombre.length <= 80 && !/[<>]/.test(value.nombre));
});
test('consentimiento solo con un sí explícito', () => {
  const base = {email: 'a@b.es', regalo: 'guia', origen: 'instagram'};
  for (const yes of [true, 'true', 'si', 'sí', 'SÍ', '1']) assert.equal(parseGiftRequest({...base, novedades: yes}).value.novedades, true);
  for (const no of [false, 'false', 'no', '', undefined, null, 0, 1, 'yes please']) assert.equal(parseGiftRequest({...base, novedades: no}).value.novedades, false);
});
test('motivos de rechazo', () => {
  const base = {email: 'a@b.es', regalo: 'guia', origen: 'instagram'};
  for (const email of ['', 'ana', 'ana@', 'a b@c.es', 'a@b', 'a'.repeat(250) + '@b.es']) assert.deepEqual(parseGiftRequest({...base, email}), {ok: false, motivo: 'email'});
  assert.deepEqual(parseGiftRequest({...base, regalo: 'Guía'}), {ok: false, motivo: 'regalo'});
  assert.deepEqual(parseGiftRequest({...base, origen: 'web'}), {ok: false, motivo: 'peticion'});
  for (const body of [null, 'x', [], 3]) assert.deepEqual(parseGiftRequest(body), {ok: false, motivo: 'peticion'});
});
