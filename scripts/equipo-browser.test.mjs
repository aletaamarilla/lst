import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

// The cover of /equipo/ passing on its own, with just enough page for dist/equipo.js and a clock we move by hand.
const source = await readFile('dist/equipo.js', 'utf8');
function element(name, data = {}) {
  const listeners = {}, classes = new Set();
  return {name, dataset: data, hidden: true, clientWidth: 0, style: {}, attributes: {}, focusVisible: false,
    classList: {toggle: (c, on = !classes.has(c)) => { on ? classes.add(c) : classes.delete(c); }, contains: c => classes.has(c), add: c => classes.add(c)},
    setAttribute(key, value) { this.attributes[key] = value; }, matches(selector) { return selector === ':focus-visible' && this.focusVisible; },
    addEventListener: (type, run) => (listeners[type] ??= []).push(run),
    fire(type, event = {}) { const e = {pointerType: 'mouse', defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...event}; for (const run of listeners[type] ?? []) run(e); return e; },
    querySelector: () => null, querySelectorAll: () => []};
}
async function open({quiet = false} = {}) {
  const slugs = ['lucas', 'sergio', 'helena', 'paula'], scenes = slugs.map(slug => element(slug, {slug})), links = slugs.map(slug => element(slug, {scene: slug}));
  const captions = slugs.map(slug => element(slug)), pause = element('pause'), root = element('root'), page = element('page'), win = element('window');
  scenes[0].classList.add('is-on');
  root.querySelectorAll = selector => selector === '.tm-scene' ? scenes : selector === '.tm-scene-caption' ? captions : [];
  root.querySelector = selector => selector === '.tm-pause' ? pause : null;
  let run = null, enter;
  const settle = () => new Promise(resolve => setImmediate(resolve));
  vm.runInNewContext(source, {
    matchMedia: () => ({matches: quiet}), addEventListener: win.addEventListener, Promise, WeakMap, Set, Object, Math,
    setInterval: callback => { run = callback; return 1; }, clearInterval: () => { run = null; },
    ResizeObserver: class { observe() {} }, IntersectionObserver: class { constructor(callback) { enter = callback; } observe() { enter([{isIntersecting: true}]); } },
    document: Object.assign(page, {hidden: false, querySelectorAll: selector => selector === '.tm-stage' ? [root] : selector === 'a[data-scene]' ? links : []}),
  });
  return {links, captions, pause, win, tick: () => run?.(), shown: () => scenes.find(scene => scene.classList.contains('is-on')).name,
    // What is on the cover after this many turns of the clock.
    async after(turns) { for (let i = 0; i < turns; i++) { run?.(); await settle(); } await settle(); return this.shown(); }};
}

test('the cover passes on its own, and brushing past a name or the button does not stop it for good', async () => {
  const page = await open();
  assert.equal(await page.after(2), 'helena');
  page.links[0].fire('pointermove');
  assert.equal(await page.after(3), 'lucas'); // Held while the mouse is on the name.
  page.links[0].fire('pointerleave');
  assert.equal(await page.after(1), 'sergio');
  page.captions[1].fire('pointermove');
  assert.equal(await page.after(2), 'sergio'); // The button must not change under someone about to press it.
  page.captions[1].fire('pointerleave');
  assert.equal(await page.after(1), 'helena');
  assert.equal(page.pause.classList.contains('is-stopped'), false);
});

test('a photo still on its way does not come in under the mouse that has just reached the button', async () => {
  const page = await open();
  page.tick();
  page.captions[0].fire('pointermove');
  assert.equal(await page.after(1), 'lucas');
  page.captions[0].fire('pointerleave');
  assert.equal(await page.after(1), 'sergio');
});

test('a mouse that was already there when the page opened, or that the page scrolls under, changes nothing', async () => {
  const page = await open();
  page.links[3].fire('pointerenter');
  page.captions[0].fire('pointerenter');
  assert.equal(await page.after(1), 'sergio');
});

test('the pause button is the one that stops it, until it is pressed again', async () => {
  const page = await open();
  page.pause.fire('click');
  page.links[2].fire('pointermove');
  page.links[2].fire('pointerleave');
  assert.equal(await page.after(3), 'helena');
  assert.equal(page.pause.classList.contains('is-stopped'), true);
  page.pause.fire('click');
  assert.equal(await page.after(1), 'paula');
});

test('the keyboard holds it only while the focus is there', async () => {
  const page = await open(), [, , helena] = page.links;
  helena.focusVisible = true;
  helena.fire('focus');
  assert.equal(await page.after(2), 'helena');
  helena.fire('blur');
  assert.equal(await page.after(1), 'paula');
});

test('with a finger, the first tap shows the person and stays; the second opens the page; coming back starts again', async () => {
  const page = await open(), tap = link => { link.fire('pointerdown', {pointerType: 'touch'}); return link.fire('click').defaultPrevented; };
  assert.equal(tap(page.links[2]), true);
  assert.equal(await page.after(3), 'helena');
  assert.equal(page.pause.classList.contains('is-stopped'), true);
  assert.equal(tap(page.links[2]), false);
  page.win.fire('pageshow', {persisted: true});
  assert.equal(await page.after(1), 'paula');
  assert.equal(page.pause.classList.contains('is-stopped'), false);
});

test('with reduced motion it never moves on its own', async () => {
  const page = await open({quiet: true});
  page.links[1].fire('pointermove');
  page.links[1].fire('pointerleave');
  page.win.fire('pageshow', {persisted: true});
  assert.equal(await page.after(3), 'sergio');
  assert.equal(page.pause.hidden, true);
});
