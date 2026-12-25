import test from 'node:test';
import assert from 'node:assert/strict';
import {COVER_LAYOUTS, coverMosaic} from './cover-mosaic.mjs';

// Proportions (width / height) of the cover photos published on 2026-12-25, in Sanity order.
const published = {
  'el-palmar': Array(10).fill(1.5),
  hossegor: [1.5, 1.5, 1.5, 1.5, 2 / 3, 1.5],
  'maldivas-pascua': [1.5, 5712 / 3213, 2268 / 4032, 5712 / 3213, .75],
  maldivas: [1479 / 1300, 4 / 3, 3213 / 5712, 2268 / 4032, 4032 / 2268, 1038 / 1450],
  'marruecos-avanzado': [1.5, 1.5, 2 / 3, 1.5, 1.5, 4 / 3],
  marruecos: [1.5, 1.5, 2 / 3, 1.5, 1.5, 1.5, 2 / 3, 2 / 3, 2 / 3],
  senegal: [2048 / 1366, 1.8, 4 / 3],
};
const layouts = Object.entries(COVER_LAYOUTS);
const near = (a, b, tolerance = 1e-6) => assert(Math.abs(a - b) < tolerance, `${a} ≠ ${b}`);

function assertWhole({share, tiles}, ratios) {
  // Same shape as its photo: nothing to crop.
  for (const {photo, w, h} of tiles) near(w * share / h, ratios[photo], .005);
  near(tiles.reduce((area, {w, h}) => area + w * h, 0), 1);
  for (const tile of tiles) {
    assert(tile.x > -1e-9 && tile.y > -1e-9 && tile.x + tile.w < 1 + 1e-9 && tile.y + tile.h < 1 + 1e-9);
    for (const other of tiles) if (other !== tile) assert(tile.x + tile.w <= other.x + 1e-9 || other.x + other.w <= tile.x + 1e-9 || tile.y + tile.h <= other.y + 1e-9 || other.y + other.h <= tile.y + 1e-9, 'tiles overlap');
  }
  assert.equal(new Set(tiles.map(({photo}) => photo)).size, tiles.length);
}

test('every photo of the published trips gets a space with its own shape, and the cover photo opens the mosaic', () => {
  for (const [slug, ratios] of Object.entries(published)) for (const [name, layout] of layouts) {
    const mosaic = coverMosaic(ratios, layout);
    assert(mosaic, `${slug} ${name}`);
    assertWhole(mosaic, ratios);
    assert.deepEqual([mosaic.tiles[0].photo, mosaic.tiles[0].x, mosaic.tiles[0].y], [0, 0, 0]);
    near(mosaic.tiles[0].h, 1);
    assert(mosaic.tiles.length <= layout.max);
  }
});

test('on ordinary windows the height limit crops no published photo by more than 10 %', () => {
  const windows = {mid: [[768, 1024], [820, 1180], [1024, 768]], wide: [[1180, 820], [1280, 720], [1440, 789], [1470, 800], [1440, 900]], short: [[1366, 650], [1536, 730], [1920, 950], [1280, 600]]};
  for (const [slug, ratios] of Object.entries(published)) for (const [name, layout] of layouts) for (const [width, height] of windows[name]) {
    const available = width / Math.min(.64 * height, 900);
    const cropped = 1 - Math.min(1, coverMosaic(ratios, layout).share / available);
    assert(cropped <= .1, `${slug} ${name} ${width}x${height}: ${cropped}`);
  }
});

test('the two men of Maldivas get a full-height column instead of a landscape space', () => {
  const men = coverMosaic(published.maldivas, COVER_LAYOUTS.wide).tiles.find(({photo}) => photo === 3);
  near(men.h, 1);
});

test('one photo has no mosaic; two do, even when they are portraits', () => {
  assert.equal(coverMosaic([], COVER_LAYOUTS.wide), null);
  assert.equal(coverMosaic([1.5], COVER_LAYOUTS.wide), null);
  for (const pair of [[1.5, 1.5], [2 / 3, 2 / 3], [.5625, 1.78]]) for (const [, layout] of layouts) assertWhole(coverMosaic(pair, layout), pair);
});

test('a strip or a panorama never forces a tiny space', () => {
  for (const ratios of [[1.5, .2, 1.5, 1.5], [1.5, 6, 2 / 3, 1.5], [1.5, 1.5, 6, .2, 1.5, 1.5]]) for (const [, layout] of layouts) {
    const mosaic = coverMosaic(ratios, layout);
    assertWhole(mosaic, ratios);
    for (const {photo, w, h} of mosaic.tiles) {
      assert(ratios[photo] !== .2, 'the strip stays out');
      assert(h >= layout.minHeight - 1e-9 && w * mosaic.share >= .4);
    }
  }
});

test('photos keep Sanity order while they fit, the result is stable and many photos do not slow the build', () => {
  assert.deepEqual(coverMosaic(published.maldivas, COVER_LAYOUTS.wide), coverMosaic(published.maldivas, COVER_LAYOUTS.wide));
  assert.deepEqual(coverMosaic(published['el-palmar'], COVER_LAYOUTS.wide).tiles.map(({photo}) => photo), [0, 1, 2, 3, 4, 5]);
  const many = Array.from({length: 40}, (_, i) => i % 3 ? 1.5 : 2 / 3), start = performance.now();
  for (const [, layout] of layouts) assert(coverMosaic(many, layout));
  assert(performance.now() - start < 1000);
});
