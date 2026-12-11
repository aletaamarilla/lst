import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const html = await readFile('docs/emails/regalo.html', 'utf8');

test('the template uses exactly the params the function sends', () => {
  const used = [...new Set([...html.matchAll(/\{\{\s*params\.(\w+)\s*\}\}/g)].map(m => m[1]))].sort();
  assert.deepEqual(used, ['boton', 'enlace', 'foto', 'origen', 'saludo', 'texto', 'titulo']);
  assert.ok(!/\{%/.test(html), 'sin condiciones');
  assert.ok(!/unsubscribe|mirror|<script/i.test(html));
  assert.ok(html.includes('Te escribimos porque pediste este regalo en {{ params.origen }}.'));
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
