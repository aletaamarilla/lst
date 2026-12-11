// One-off, repeatable: prepares the Brevo account for gifts by email. Node only.
import {pathToFileURL} from 'node:url';
import {BrevoError, brevoRequest} from './gift-brevo.mjs';

const ATTRIBUTES = ['ULTIMO_REGALO', 'ORIGEN_REGALO', 'NOMBRE_INSTAGRAM'];
const FOLDER_NAME = 'Regalos';
const PAGE = 50;

async function createAttribute(name, ctx) {
  try { await brevoRequest(`/contacts/attributes/normal/${name}`, {method: 'POST', body: {type: 'text'}}, ctx); }
  catch (error) {
    // Brevo answers 201 with an empty body; the client reports that as invalid JSON.
    if (!(error instanceof BrevoError && error.status === 201)) throw error;
  }
}

async function findFolder(ctx) {
  for (let offset = 0, count = Infinity; offset < count; offset += PAGE) {
    const {data} = await brevoRequest(`/contacts/folders?limit=${PAGE}&offset=${offset}`, {}, ctx);
    const found = (data?.folders ?? []).find(folder => folder.name === FOLDER_NAME);
    if (found) return found.id;
    count = data?.count ?? 0;
  }
  return null;
}

export async function setupBrevoForGifts({apiKey, fetchImpl = fetch}) {
  const ctx = {apiKey, fetchImpl};
  const created = [];
  const {data} = await brevoRequest('/contacts/attributes', {}, ctx);
  const present = new Set((data?.attributes ?? []).map(attribute => attribute.name));
  for (const name of ATTRIBUTES) {
    if (present.has(name)) continue;
    await createAttribute(name, ctx);
    created.push(name);
  }
  let folderId = await findFolder(ctx);
  if (folderId === null) {
    ({data: {id: folderId}} = await brevoRequest('/contacts/folders', {method: 'POST', body: {name: FOLDER_NAME}}, ctx));
    created.push(`carpeta ${FOLDER_NAME}`);
  }
  return {folderId, created};
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) { console.error('Falta la variable BREVO_API_KEY.'); process.exit(1); }
  try {
    const {folderId, created} = await setupBrevoForGifts({apiKey});
    console.log(created.length ? `Creado: ${created.join(', ')}` : 'Brevo ya estaba preparado.');
    console.log(`BREVO_REGALOS_FOLDER_ID=${folderId}`);
  } catch (error) {
    if (!(error instanceof BrevoError)) throw error;
    console.error(`Brevo respondió ${error.status}`);
    process.exit(1);
  }
}
