import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const html = await readFile('docs/emails/regalo.html', 'utf8');

test('the template uses exactly the params the function sends', () => {
  const used = [...new Set([...html.matchAll(/\{\{\s*params\.(\w+)\s*\}\}/g)].map(m => m[1]))].sort();
  assert.deepEqual(used, ['boton', 'enlace', 'foto', 'origen', 'saludo', 'texto', 'titulo']);
  assert.ok(!/unsubscribe|mirror|<script/i.test(html));
  assert.ok(html.includes('Te escribimos porque nos lo pediste en {{ params.origen }}.'));
});

test('every image has an alt attribute and nothing is loaded over http', () => {
  const imgs = html.match(/<img\b[^>]*>/g) ?? [];
  assert.ok(imgs.length >= 2);
  for (const img of imgs) assert.match(img, /\balt="/);
  assert.ok(!/(?:src|href)="http:\/\/|url\('http:\/\//i.test(html), 'sin recursos por http');
});

test('the link is both the button target and visible text', () => {
  assert.match(html, /href="\{\{ params\.enlace \}\}"/);
  assert.match(html, />\s*\{\{ params\.enlace \}\}\s*</);
});

test('the trips block reads exactly what the function sends, and only shows when there are trips', () => {
  const tags = [...html.matchAll(/\{%\s*(.*?)\s*%\}/g)].map(m => m[1]);
  assert.deepEqual(tags, ['if params.viajes', 'for viaje in params.viajes', 'endfor', 'endif']);
  const block = html.slice(html.indexOf('{% if params.viajes %}'), html.indexOf('{% endif %}'));
  const used = [...new Set([...block.matchAll(/\{\{\s*viaje\.(\w+)\s*\}\}/g)].map(m => m[1]))].sort();
  assert.deepEqual(used, ['enlace', 'fechas', 'foto', 'nombre']);
  assert.ok(!/\{\{\s*viaje\./.test(html.replace(block, '')), 'nada de viaje fuera del bloque');
  assert.ok(html.indexOf('{{ params.boton }}') < html.indexOf('{% if params.viajes %}'), 'la guía va antes que los viajes');
  assert.ok(!/regalo/i.test(block));
});
