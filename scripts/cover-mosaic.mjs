// Shares the trip cover among its photos so that each space has the shape of its photo and nobody loses their head.
//
// The cover is a row of columns of equal height. A photo of proportion r alone in a column is r wide per unit of
// height; several stacked, 1 / (1/r1 + 1/r2 + …). Their sum, `share`, is the proportion of the whole cover: with
// height = width / share nothing is cropped.

// One layout per kind of window, because the space over the fold is wider or narrower: `target` is the share sought,
// `max` the most photos and `minHeight` the lowest space, as a fraction of the cover's height. On tablets it is
// higher: the gallery button would hide the faces of a lower one.
export const COVER_LAYOUTS = {
  mid: {target: 2, max: 4, minHeight: .32},
  wide: {target: 2.9, max: 6, minHeight: .27},
  short: {target: 3.35, max: 7, minHeight: .27},
};
// Photos beyond this one are only seen in the gallery; it also keeps the search small.
const CANDIDATES = 7;
// Slimmest space worth showing, as a fraction of the cover's height.
const MIN_WIDTH = .42;
// A pair opens with a photo that is still visible under the site header.
const MIN_TOP = .4;

const orders = (photos, count) => count ? photos.flatMap((photo, i) => orders(photos.toSpliced(i, 1), count - 1).map(rest => [photo, ...rest])) : [[]];
const splits = count => count ? [1, 2, 3].filter(size => size <= count).flatMap(size => splits(count - size).map(rest => [size, ...rest])) : [[]];
const ORDERS = new Map();
const ordersOf = (available, count) => {
  const key = `${available}/${count}`;
  if (!ORDERS.has(key)) ORDERS.set(key, orders(Array.from({length: available}, (_, i) => i + 1), count));
  return ORDERS.get(key);
};

const widthOf = (column, ratios) => 1 / column.reduce((sum, photo) => sum + 1 / ratios[photo], 0);

// Portraits stand alone or share a column with one landscape photo; the slimmest always stand alone.
function fits(column, width, ratios, minHeight) {
  const portraits = column.filter(photo => ratios[photo] < 1).length;
  return width >= MIN_WIDTH
    && column.every(photo => width / ratios[photo] >= minHeight)
    && (column.length === 1 || portraits === 0 || (portraits === 1 && column.length === 2 && column.every(photo => ratios[photo] >= .6)))
    && (column.length !== 2 || width / ratios[column[0]] >= MIN_TOP);
}

const seams = (column, width, ratios) => column.slice(0, -1).map((_, i) => column.slice(0, i + 1).reduce((y, photo) => y + width / ratios[photo], 0));

// Lower is better: close to the share sought, five photos or more, uneven seams and Sanity's order.
function cost(columns, widths, ratios, target) {
  const photos = columns.flat(), share = widths.reduce((sum, width) => sum + width, 0);
  let total = Math.max(0, Math.abs(Math.log(share / target)) - .06) * 5;
  total += Math.max(0, 5 - photos.length) * .22 + Math.max(0, photos.length - 5) * .05;
  photos.forEach((photo, position) => { total += Math.abs(photo - position) * .035; });
  columns.forEach((column, i) => {
    if (!i) return;
    if (column.length === 3) total += .12;
    if (column.length === 1 && ratios[column[0]] > 1.2) total += .35; // A second big landscape competes with the cover photo.
    const next = columns[i + 1];
    if (!next) return;
    if (column.length === 1 && next.length === 1) total += .2;
    const other = seams(next, widths[i + 1], ratios);
    if (seams(column, widths[i], ratios).some(y => other.some(z => Math.abs(y - z) < .05))) total += .3;
  });
  return total;
}

// ratios: width / height of each photo, the cover photo first. Positions and sizes come back as fractions of the cover.
export function coverMosaic(ratios, {target, max, minHeight}) {
  const available = Math.min(ratios.length - 1, CANDIDATES - 1);
  let best = null;
  for (let count = 1; count <= Math.min(max - 1, available); count++) for (const order of ordersOf(available, count)) for (const sizes of splits(count)) {
    let next = 0;
    const columns = [[0], ...sizes.map(size => order.slice(next, next += size))];
    const widths = columns.map(column => widthOf(column, ratios));
    if (!columns.every((column, i) => fits(column, widths[i], ratios, minHeight))) continue;
    const total = cost(columns, widths, ratios, target);
    if (!best || total < best.total) best = {total, columns, widths};
  }
  if (!best) return null;
  const share = best.widths.reduce((sum, width) => sum + width, 0), tiles = [];
  let x = 0;
  best.columns.forEach((column, i) => {
    const w = best.widths[i] / share;
    let y = 0;
    for (const photo of column) {
      const h = best.widths[i] / ratios[photo];
      tiles.push({photo, x, y, w, h});
      y += h;
    }
    x += w;
  });
  return {share, tiles};
}
