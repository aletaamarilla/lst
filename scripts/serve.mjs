import http from 'node:http';
import {readFile, stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {adaptTrips} from './sanity-trips.mjs';
import {renderHomeTrips} from './render-home-trips.mjs';
import {renderCatalog} from './render-catalog.mjs';
import {renderLevelTrips} from './render-level-trips.mjs';
import {renderTrip} from './render-trips.mjs';
import {renderRegistration} from './render-registration.mjs';
import {TRIP_BUNDLE, tripBundle} from './trip-styles.mjs';
import {CUTOUTS, adaptPeople, withCrew} from './people.mjs';
import {TEAM_REGIONS, applyTeamLink, renderTeamRegion, teamPages} from './render-team.mjs';
import {routeOf} from './site-meta.mjs';
import {DRAFT_CUTOUTS} from './team-cutouts.mjs';

const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.ttf':'font/ttf','.woff2':'font/woff2'};

export async function readLocalPreview(file='artifacts/local-trip-preview.json') {
  let content;
  try { content=await readFile(file,'utf8'); }
  catch(error) { if(error.code==='ENOENT')return null;throw error; }
  const data=JSON.parse(content);
  if(data.source!=='sanity-drafts-local'||!Array.isArray(data.documents))throw Error('La copia local de promociones no tiene un formato válido.');
  return adaptTrips(data.documents);
}

// The people of the same private copy, with their draft cut-outs. Null when it holds none: the published ones are shown.
export async function readLocalPeople(file='artifacts/local-trip-preview.json',cutouts=DRAFT_CUTOUTS) {
  const content=await readFile(file,'utf8').catch(error=>{if(error.code==='ENOENT')return'{}';throw error;});
  const {people}=JSON.parse(content);
  if(!people)return null;
  return adaptPeople(people,JSON.parse(await readFile(path.join(cutouts,'recortes.json'),'utf8').catch(()=>'{}')));
}

export function renderPreviewPage(relative, current, trips, partners={}, people=[]) {
  const html=renderPreview(relative,current,trips,partners,people);
  return relative.endsWith('.html')?applyTeamLink(html,people.length>0):html;
}
function renderPreview(relative, current, trips, partners, people) {
  if(TEAM_REGIONS.includes(routeOf(relative)))return renderTeamRegion(routeOf(relative),current,people,trips);
  if(relative==='catalog-snapshot.json')return JSON.stringify({source:'sanity-local-preview',trips,partners,people},null,2)+'\n';
  if(relative==='index.html')return renderHomeTrips(current,trips);
  if(relative==='viajes/index.html')return renderCatalog(current,trips);
  if(relative==='niveles/index.html')return renderLevelTrips(current,trips);
  const registrationSlug=/^inscripciones\/([^/]+)\/index\.html$/.exec(relative)?.[1];
  if(registrationSlug){
    const registrationTrip=trips.find(t=>t.slug===registrationSlug||t.aliases?.includes(registrationSlug));
    return registrationTrip?renderRegistration(registrationTrip,registrationSlug):current;
  }
  const slug=/^viajes\/([^/]+)\/index\.html$/.exec(relative)?.[1];
  const trip=slug&&trips.find(t=>t.slug===slug||t.aliases?.includes(slug));
  return trip?renderTrip(trip,trips,partners):current;
}

export function createSiteServer({root=path.resolve('dist'),previewTrips=null,previewPeople=null}={}) {
  root=path.resolve(root);
  if(previewTrips)previewTrips=withCrew(previewTrips,previewPeople??[]);
  const team=previewTrips&&previewPeople?teamPages(previewPeople,previewTrips):null;
  return http.createServer(async(req,res)=>{
    try {
      const url=new URL(req.url,'http://localhost');
      const name=decodeURIComponent(url.pathname);
      let file=path.resolve(root,'.'+name);
      const headers={'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','X-LST-Data-Source':previewTrips?'sanity-local-preview':'dist'};
      if(team?.has(name)){res.writeHead(200,{...headers,'Content-Type':types['.html']});res.end(team.get(name));return;}
      if(team&&name.startsWith(CUTOUTS)&&/^[a-z0-9-]+\.png$/i.test(path.basename(name)))file=path.resolve(DRAFT_CUTOUTS,path.basename(name));else
      if(file!==root&&!file.startsWith(root+path.sep))throw Error('Invalid path');
      if((await stat(file)).isDirectory())file=path.join(file,'index.html');
      const extension=path.extname(file);
      // Rebuilt on each request so edits to the source stylesheets show without a build.
      let content=name===`/${TRIP_BUNDLE}`?await tripBundle(root):await readFile(file);
      // Render against current templates on each request, without modifying release output.
      if(previewTrips&&(extension==='.html'||path.basename(file)==='catalog-snapshot.json')) {
        const relative=path.relative(root,file).split(path.sep).join('/');
        // The local copy holds no brands: they are the ones already in dist.
        const {partners,people}=JSON.parse(await readFile(path.join(root,'catalog-snapshot.json'),'utf8').catch(()=>'{}'));
        content=renderPreviewPage(relative,content.toString('utf8'),previewTrips,partners,previewPeople??people);
      }
      res.writeHead(200,{...headers,'Content-Type':types[extension]||'application/octet-stream'});
      res.end(content);
    } catch {
      // Same page Vercel serves for unknown routes; plain text only if it is missing.
      const page=await readFile(path.join(root,'404.html')).catch(()=>null);
      res.writeHead(404,{'Content-Type':page?'text/html; charset=utf-8':'text/plain; charset=utf-8','Cache-Control':'no-cache'});
      res.end(page??'No encontrado');
    }
  });
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const args=process.argv.slice(2);
  if(args.some(arg=>arg!=='--local-preview'))throw Error('Uso: serve.mjs [--local-preview]');
  const previewTrips=args.includes('--local-preview')?await readLocalPreview():null;
  const previewPeople=previewTrips?await readLocalPeople():null;
  createSiteServer({previewTrips,previewPeople}).listen(4175,previewTrips?'127.0.0.1':'0.0.0.0',()=>{
    console.log('Local: http://localhost:4175');
    console.log(previewTrips?'Promociones en vista local; dist y Sanity no se modifican.':'Datos de dist.');
  });
}
