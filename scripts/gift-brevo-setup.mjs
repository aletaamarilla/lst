// One-off, repeatable: prepares the Brevo account for gifts by email. Node only.
import {pathToFileURL} from 'node:url';
import {BrevoError, brevoRequest, readPage, unexpectedAnswer} from './gift-brevo.mjs';

const ATTRIBUTES = ['ULTIMO_REGALO', 'ORIGEN_REGALO', 'NOMBRE_INSTAGRAM'];
// Written by the function but owned by the account's existing forms: checked, never created.
const EXPECTED = ['INSTAGRAM', 'OPT_IN'];
const FOLDER_NAME = 'Regalos';
const PAGE = 50;

const createAttribute = (name, ctx) =>
  brevoRequest(`/contacts/attributes/normal/${name}`, {method: 'POST', body: {type: 'text'}}, ctx);

async function findFolder(ctx) {
  for (let offset = 0, count = Infinity; offset < count; offset += PAGE) {
    const {status, data} = await brevoRequest(`/contacts/folders?limit=${PAGE}&offset=${offset}`, {}, ctx);
    const page = readPage(data, 'folders', status);
    const found = page.items.find(folder => folder.name === FOLDER_NAME);
    if (found) return found.id;
    count = page.count;
  }
  return null;
}

export async function setupBrevoForGifts({apiKey, fetchImpl = fetch}) {
  const ctx = {apiKey, fetchImpl};
  const created = [];
  const {status, data} = await brevoRequest('/contacts/attributes', {}, ctx);
  if (!Array.isArray(data?.attributes)) throw unexpectedAnswer(status);
  const present = new Set(data.attributes.map(attribute => attribute.name));
  for (const name of ATTRIBUTES) {
    if (present.has(name)) continue;
    await createAttribute(name, ctx);
    created.push(name);
  }
  let folderId = await findFolder(ctx);
  if (folderId === null) {
    const {status, data} = await brevoRequest('/contacts/folders', {method: 'POST', body: {name: FOLDER_NAME}}, ctx);
    if (typeof data?.id !== 'number') throw new BrevoError(status, 'Brevo no devolvió el identificador de la carpeta.');
    folderId = data.id;
    created.push(`carpeta ${FOLDER_NAME}`);
  }
  return {folderId, created, missing: EXPECTED.filter(name => !present.has(name))};
}

export function setupReport({folderId, created, missing}) {
  return [
    created.length ? `Creado: ${created.join(', ')}` : 'Brevo ya estaba preparado.',
    ...(missing.length ? [`Faltan en Brevo los campos: ${missing.join(', ')}. Créalos antes de usar los regalos.`] : []),
    `BREVO_REGALOS_FOLDER_ID=${folderId}`,
  ];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) { console.error('Falta la variable BREVO_API_KEY.'); process.exit(1); }
  try {
    for (const line of setupReport(await setupBrevoForGifts({apiKey}))) console.log(line);
  } catch (error) {
    if (!(error instanceof BrevoError)) throw error;
    console.error(`Brevo respondió ${error.status}`);
    process.exit(1);
  }
}
