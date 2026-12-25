import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {coverPhotoSources,renderTrip} from './render-trips.mjs';

const trips=JSON.parse(await readFile('dist/catalog-snapshot.json','utf8')).trips;
const palmar=trips.find(t=>t.slug==='el-palmar');
const candidates=photo=>photo.srcset.split(', ').map(value=>{const [src,width]=value.split(' ');return {url:new URL(src),width:Number(width.slice(0,-1))};});

test('cover variants use real dimensions, high density candidates and no upscaling beyond the source',()=>{
 for(const [source,width,height] of [[palmar.hero,3000,2000],['https://cdn.sanity.io/images/a/b/test-6000x4000.jpg',6000,4000],['https://cdn.sanity.io/images/a/b/test-900x500.jpg',900,500]]){
  const photo=coverPhotoSources(source),variants=candidates(photo);
  assert.equal(photo.width,width);assert.equal(photo.height,height);
  assert.equal(variants.at(-1).width,Math.min(width,3840));
  assert(variants.every(({url,width:requested})=>requested<=width&&Number(url.searchParams.get('w'))===requested));
  assert(variants.every(({url})=>url.searchParams.get('q')==='85'&&url.searchParams.get('fit')==='max'&&url.searchParams.get('auto')==='format'));
 }
 assert(candidates(coverPhotoSources(palmar.hero)).some(({width})=>width>=2560));
});

test('existing CDN width parameters are replaced once while editorial image parameters are retained',()=>{
 const photo=coverPhotoSources('https://cdn.sanity.io/images/a/b/test-3000x2000.jpg?w=120&w=240&q=30&rect=10,20,800,600');
 for(const {url} of candidates(photo)){
  assert.equal(url.searchParams.getAll('w').length,1);assert.equal(url.searchParams.getAll('q').length,1);
  assert.equal(url.searchParams.get('rect'),'10,20,800,600');
 }
 assert.equal(new URL(coverPhotoSources('https://cdn.sanity.io/images/a/b/test-3000x2000.jpg?q=95').src).searchParams.get('q'),'95');
});

test('local and non-CDN images retain their original URL without invented derivative requests',()=>{
 for(const source of ['/assets/photo.jpg','https://example.com/photo.jpg']){
  const photo=coverPhotoSources(source);assert.equal(photo.src,source);assert.equal(photo.srcset,undefined);assert.equal(photo.sizes,undefined);
  assert.equal(photo.ratio,'3 / 2');assert.equal(photo.width/photo.height,1.5);
 }
});

test('cover controls sit outside the images and only the first photo is prioritised',()=>{
 const before=structuredClone(palmar),html=renderTrip(palmar,trips);
 const cover=html.match(/<section class="trip-cover"[\s\S]*?<\/section>/)[0];
 const images=[...cover.matchAll(/<img class="trip-cover-image"[^>]*>/g)].map(m=>m[0]);
 assert(images[0].includes('width="3000" height="2000"'));assert(images[0].includes('srcset='));assert(images[0].includes('fetchpriority="high"'));
 assert(!images[0].includes('loading="lazy"'));assert(images.slice(1).every(img=>img.includes('loading="lazy"')));
 assert(!cover.includes('data-carousel-next'));assert(!cover.includes('data-open-gallery'));
 const backgrounds=[...cover.matchAll(/<img class="cover-photo-backdrop"[^>]*>/g)].map(m=>m[0]);
 assert.equal(backgrounds.length,images.length);assert(backgrounds.every(img=>img.includes('alt="" aria-hidden="true"')&&img.includes('fetchpriority="low"')));
 assert(html.includes('class="cover-gallery-bar"'));assert(html.includes('aria-label="Fotos del viaje: siguiente"'));
 assert(!renderTrip({...palmar,hero:'',gallery:[]},trips).includes('class="cover-gallery-bar"'));
 assert.deepEqual(palmar,before);
});

const cdn=(name,width,height)=>`https://cdn.sanity.io/images/a/b/${name}-${width}x${height}.jpg`;
const mixed={...palmar,hero:cdn('hero',3000,2000),gallery:[['wave',4096,3072],['palm',3213,5712],['men',2268,4032],['sunset',4032,2268],['boat',1038,1450]].map(([name,width,height])=>[cdn(name,width,height),name,''])};
const slides=html=>[...html.matchAll(/<figure class="cover-carousel-slide"([^>]*)>[\s\S]*?<\/figure>/g)].map(m=>({attributes:m[1],html:m[0]}));

test('the cover writes a place for each photo in every kind of window, with the shape of the photo',()=>{
 const html=renderTrip(mixed,trips),cover=html.match(/<section class="trip-cover"[^>]*>/)[0];
 assert(html.includes('<div class="trip-opening-gallery" data-carousel data-mosaic>'));
 const all=slides(html);assert.equal(all.length,6);
 for(const name of ['mid','wide','short']){
  const share=Number(cover.match(new RegExp(`--${name}-share:([\\d.]+)`))[1]);
  const placed=all.map((slide,i)=>({...slide,i})).filter(({attributes})=>new RegExp(`data-in="[^"]*\\b${name}\\b`).test(attributes));
  assert(placed.length>=3);assert.equal(placed[0].i,0);
  for(const {attributes,html} of placed){
   const value=key=>Number(attributes.match(new RegExp(`--${name}-${key}:([\\d.]+)%`))[1]);
   const [,width,height]=html.match(/width="(\d+)" height="(\d+)"/).map(Number);
   assert(Math.abs(value('w')*share/value('h')/(width/height)-1)<.01);
   assert(value('x')+value('w')<=100.01&&value('y')+value('h')<=100.01);
  }
 }
});

test('each photo asks for the width of its space, and phones keep asking for the full width',()=>{
 const [hero,,,men]=slides(renderTrip(mixed,trips)).map(({html})=>html.match(/class="trip-cover-image"[^>]*sizes="([^"]*)"/)[1]);
 for(const sizes of [hero,men])assert.match(sizes,/^\(max-width: 699px\) 100vw, \(max-width: 1099px\) \d+vw, \(min-aspect-ratio: 39\/20\) \d+vw, \d+vw$/);
 assert(Number(men.match(/(\d+)vw$/)[1])<Number(hero.match(/(\d+)vw$/)[1]));
});

test('a trip with one photo keeps it filling the cover, and photos without known measures count as 3:2',()=>{
 const one=renderTrip({...mixed,gallery:[]},trips);
 assert(!one.includes('data-mosaic'));assert(!one.includes('data-in='));assert(!one.includes('-share:'));
 const local=renderTrip({...mixed,hero:'/assets/a.jpg',gallery:[['/assets/b.jpg','b',''],['/assets/c.jpg','c','']]},trips);
 assert(local.includes('data-mosaic'));assert(!/NaN|undefined%/.test(local));
});
