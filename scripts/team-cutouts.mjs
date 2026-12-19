// npm run equipo:recortes — cuts out the people of the team from their cover photos, for the depth of the covers.
// Only on a Mac (it uses the subject recognition of macOS); Vercel cannot do it. Look at the result before committing it.
//   npm run equipo:recortes                  the published people → dist/assets/equipo/recortes/, for the repository
//   npm run equipo:recortes -- --borradores  the people of the local preview → artifacts/equipo-recortes/, never in the repository
import {execFile} from 'node:child_process';
import {mkdir, mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {CUTOUTS, photoId} from './people.mjs';
import {sizedPhoto} from './photo.mjs';
import {readPublishedPeople} from './sanity.mjs';

const run = promisify(execFile), here = path.dirname(fileURLToPath(import.meta.url));
const PREVIEW = 'artifacts/local-trip-preview.json';
export const DRAFT_CUTOUTS = 'artifacts/equipo-recortes';

// The command line tools of some Macs define the module SwiftBridging twice. Hiding one copy from the
// compiler is enough, and nothing of the system is touched.
async function compile(dir) {
  const source = path.join(here, 'team-cutouts.swift'), tool = path.join(dir, 'team-cutouts');
  try { await run('swiftc', ['-O', source, '-o', tool]); return tool; }
  catch (error) { if (!/SwiftBridging/.test(error.stderr ?? '')) throw Error(`No se pudo compilar el recortador: ${error.stderr ?? error.message}`); }
  const empty = path.join(dir, 'empty.modulemap'), overlay = path.join(dir, 'overlay.yaml');
  await writeFile(empty, '');
  await writeFile(overlay, JSON.stringify({version: 0, roots: [{type: 'file', name: '/Library/Developer/CommandLineTools/usr/include/swift/module.modulemap', 'external-contents': empty}]}));
  await run('swiftc', ['-O', '-vfsoverlay', overlay, '-Xcc', '-ivfsoverlay', '-Xcc', overlay, source, '-o', tool]);
  return tool;
}

// Masks for these photo files, named by the id of each photo. Returns where each person is.
export async function cutOut(files, out) {
  if (process.platform !== 'darwin') throw Error('Los recortes solo se pueden generar en un Mac.');
  const dir = await mkdtemp(path.join(os.tmpdir(), 'lst-recortes-'));
  try {
    await mkdir(out, {recursive: true});
    const {stdout, stderr} = await run(await compile(dir), [out, ...files], {maxBuffer: 1 << 24});
    if (stderr) console.warn(stderr.trim());
    const round = list => list?.map(value => Math.round(value * 1000) / 1000);
    return Object.fromEntries(Object.entries(JSON.parse(stdout)).map(([id, {face, box}]) => [id, {...(face ? {face: round(face)} : {}), ...(box ? {box: round(box)} : {})}]));
  } finally { await rm(dir, {recursive: true, force: true}); }
}

async function main(drafts) {
  const out = drafts ? DRAFT_CUTOUTS : path.join('dist', CUTOUTS), index = path.join(out, 'recortes.json');
  const people = drafts ? JSON.parse(await readFile(PREVIEW, 'utf8')).people ?? [] : await readPublishedPeople();
  const covers = new Map(people.filter(person => person.visible !== false && photoId(person.cover?.url)).map(person => [photoId(person.cover.url), person]));
  const known = JSON.parse(await readFile(index, 'utf8').catch(() => '{}')), missing = [...covers].filter(([id]) => !known[id]);
  const dir = await mkdtemp(path.join(os.tmpdir(), 'lst-portadas-'));
  try {
    const files = [];
    for (const [id, person] of missing) {
      const response = await fetch(sizedPhoto(person.cover.url, Math.min(person.cover.width, 2000)).replace('&auto=format', '&fm=jpg'), {signal: AbortSignal.timeout(60000)});
      if (!response.ok) throw Error(`No se pudo descargar la portada de ${person.name} (HTTP ${response.status}).`);
      files.push(path.join(dir, `${id}.jpg`));
      await writeFile(files.at(-1), Buffer.from(await response.arrayBuffer()));
    }
    const found = files.length ? await cutOut(files, out) : {};
    // Whoever left the team, or changed their photo, leaves no mask behind.
    const kept = Object.fromEntries(Object.entries({...known, ...found}).filter(([id]) => covers.has(id)).sort(([a], [b]) => a.localeCompare(b)));
    await mkdir(out, {recursive: true});
    for (const name of await readdir(out)) if (name.endsWith('.png') && !kept[name.slice(0, -4)]) await rm(path.join(out, name));
    await writeFile(index, `${JSON.stringify(kept, null, 2)}\n`);
    for (const [id, person] of missing) console.log(`${person.name}: ${found[id] ? path.join(out, `${id}.png`) : 'sin recorte; la portada sale sin profundidad'}`);
    console.log(`${Object.keys(kept).length} portadas con recorte de ${covers.size}. Revísalas a ojo${drafts ? '' : ' antes de subirlas'}.`);
  } finally { await rm(dir, {recursive: true, force: true}); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.some(arg => arg !== '--borradores')) throw Error('Uso: npm run equipo:recortes [-- --borradores]');
  await main(args.includes('--borradores'));
}
