# Regalos por Instagram Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que ManyChat pueda llamar a `POST /api/regalo/` con un email y el identificador de un regalo, y que la persona reciba el regalo por email y quede guardada en Brevo con su historial.

**Architecture:** Una función de Vercel (`api/regalo.mjs`) autentica la llamada y delega en lógica pura con `fetch` inyectable (`scripts/gift*.mjs`): lee la ficha `gift` publicada en Sanity, consulta y actualiza Brevo por su API y pide el envío de una plantilla transaccional única. Studio gana el tipo `gift`. Sin página web y sin dependencias nuevas.

**Tech Stack:** Node 22 (ESM, `node:test`), Vercel Functions (preset «Other», `export default { fetch }`), Sanity Studio (TypeScript), API v3 de Brevo (`https://api.brevo.com/v3`, cabecera `api-key`).

**Spec:** `docs/superpowers/specs/2026-12-12-regalos-por-instagram-design.md`

## Global Constraints

- Rama `regalos-instagram` creada desde `main`. Staging es la rama `development`; no se toca `main` sin que el usuario lo pida.
- Sin dependencias nuevas en `package.json`. Las pruebas son `scripts/*.test.mjs` y se ejecutan con `npm test`.
- Ninguna prueba llama a Brevo ni a Sanity: todas usan `fakeFetch` (tarea 3).
- Los registros solo llevan `{regalo, origen, resultado}`. Nunca email, nombre ni usuario de Instagram, ni cuerpos de respuesta, ni claves.
- Nunca se escribe el campo `NOMBRE` de Brevo, nunca `OPT_IN: false`, nunca se desbloquea una dirección.
- Con la clave válida la función responde siempre 200 con JSON. Sin ella, 401 y ninguna llamada externa.
- La dirección pública es `/api/regalo/` con barra final (`trailingSlash: true` en `vercel.json`).
- Fuera de producción (`VERCEL_ENV !== 'production'`) los nombres de lista llevan el prefijo `PRUEBA · `.
- Textos de cara al cliente en español; identificadores de código en inglés, como el resto del repositorio.
- No ejecutar `npm run build` completo (mezcla cambios vivos de Sanity en `dist/`).

## Review Focus

1. Email escrito en el chat con mayúsculas, espacios alrededor o más de 254 caracteres: se normaliza a minúsculas sin espacios, o se rechaza con `motivo: "email"`. Prueba en tarea 1.
2. `novedades` llega como texto (`"true"`, `"false"`, `"sí"`) o no llega: solo `true`, `"true"`, `"si"`, `"sí"` y `"1"` dan consentimiento. Prueba en tarea 1.
3. Ficha publicada pero incompleta (sin enlace, sin asunto) o con enlace no válido: `motivo: "regalo"`, sin llamar a Brevo. Prueba en tarea 4.
4. La cuenta de Brevo tiene más de 50 listas: la lista del regalo se encuentra en la segunda página y no se crea duplicada. Prueba en tarea 3.
5. Sanity o Brevo tardan más de 8 segundos: la función responde `{ok: false, motivo: "envio"}` dentro del plazo. Prueba en tarea 5.

---

### Task 1: Reglas compartidas del regalo

**Files:**
- Create: `scripts/gift-rules.mjs`, `scripts/gift-rules.d.mts`
- Test: `scripts/gift-rules.test.mjs`

**Interfaces:**
- Consumes: `DOSSIER_HOST`, `dossierProblem`, `dossierHref` de `scripts/dossier-url.mjs`.
- Produces (módulo puro, válido en navegador y en Node):
  - `GIFT_SITE = 'https://www.letsurftogether.com'`
  - `GIFT_ORIGINS = {instagram: 'Instagram'}` (clave que llega → texto para el email)
  - `giftSlugProblem(value): string` (`''` si es válido; patrón `^[a-z0-9-]{1,40}$`)
  - `giftUrlProblem(value): string` (`''` si es válido)
  - `giftHref(value): string` (enlace absoluto que va en el email)
  - `parseGiftRequest(body): {ok: true, value: {email, nombre, instagram, regalo, origen, novedades}} | {ok: false, motivo: 'email' | 'regalo' | 'peticion'}`

- [ ] **Step 1: Write the failing tests**

```js
test('slug', () => {
  assert.equal(giftSlugProblem('guia'), '');
  assert.equal(giftSlugProblem('take-off-2'), '');
  for (const bad of ['', 'Guia', 'guía', 'a b', 'x'.repeat(41), null]) assert.notEqual(giftSlugProblem(bad), '');
});
test('url: https, y los PDF del bucket como los dossiers', () => {
  assert.equal(giftUrlProblem('https://chat.whatsapp.com/AbC123'), '');
  assert.equal(giftUrlProblem('https://descargas.letsurftogether.com/guia-takeoff.pdf'), '');
  assert.notEqual(giftUrlProblem('http://chat.whatsapp.com/AbC123'), '');
  assert.notEqual(giftUrlProblem('https://descargas.letsurftogether.com/guia'), '');
  assert.notEqual(giftUrlProblem(''), '');
});
test('href absoluto por el dominio de la web', () => {
  assert.equal(giftHref('https://descargas.letsurftogether.com/guia-takeoff.pdf'), 'https://www.letsurftogether.com/descargas/guia-takeoff.pdf');
  assert.equal(giftHref('https://chat.whatsapp.com/AbC123'), 'https://chat.whatsapp.com/AbC123');
});
test('petición válida, normalizada', () => {
  assert.deepEqual(parseGiftRequest({email: '  Ana@Ejemplo.COM ', nombre: ' Ana   María ', instagram: '@ana_surf', regalo: 'guia', origen: 'instagram', novedades: 'sí'}),
    {ok: true, value: {email: 'ana@ejemplo.com', nombre: 'Ana María', instagram: 'ana_surf', regalo: 'guia', origen: 'instagram', novedades: true}});
});
test('nombre e instagram son opcionales y se limpian', () => {
  const {value} = parseGiftRequest({email: 'a@b.es', regalo: 'guia', origen: 'instagram', nombre: '<b>Ana</b>' + 'x'.repeat(200), instagram: 'no válido!'});
  assert.equal(value.instagram, '');
  assert.ok(value.nombre.length <= 80 && !/[<>]/.test(value.nombre));
});
test('consentimiento solo con un sí explícito', () => {
  const base = {email: 'a@b.es', regalo: 'guia', origen: 'instagram'};
  for (const yes of [true, 'true', 'si', 'sí', 'SÍ', '1']) assert.equal(parseGiftRequest({...base, novedades: yes}).value.novedades, true);
  for (const no of [false, 'false', 'no', '', undefined, null, 0, 1, 'yes please']) assert.equal(parseGiftRequest({...base, novedades: no}).value.novedades, false);
});
test('motivos de rechazo', () => {
  const base = {email: 'a@b.es', regalo: 'guia', origen: 'instagram'};
  for (const email of ['', 'ana', 'ana@', 'a b@c.es', 'a@b', 'a'.repeat(250) + '@b.es']) assert.deepEqual(parseGiftRequest({...base, email}), {ok: false, motivo: 'email'});
  assert.deepEqual(parseGiftRequest({...base, regalo: 'Guía'}), {ok: false, motivo: 'regalo'});
  assert.deepEqual(parseGiftRequest({...base, origen: 'web'}), {ok: false, motivo: 'peticion'});
  for (const body of [null, 'x', [], 3]) assert.deepEqual(parseGiftRequest(body), {ok: false, motivo: 'peticion'});
});
```

- [ ] **Step 2: Run** `node --test scripts/gift-rules.test.mjs` — Expected: FAIL (módulo inexistente).
- [ ] **Step 3: Implement `scripts/gift-rules.mjs`.** `giftUrlProblem`: vacío o no https → mensaje; host `DOSSIER_HOST` → `dossierProblem(value)`; resto `''`. `giftHref`: host `DOSSIER_HOST` → `GIFT_SITE + dossierHref(value)`; resto sin cambios. `instagram`: quita un `@` inicial y acepta `^[A-Za-z0-9._]{1,30}$`, si no `''`. `nombre`: sin caracteres de control ni `<>`, espacios colapsados, máximo 80. Orden de comprobación en `parseGiftRequest`: forma del cuerpo y `origen` (`peticion`), `regalo`, `email`. Escribe `scripts/gift-rules.d.mts` con las firmas de arriba, igual que `scripts/dossier-url.d.mts`.
- [ ] **Step 4: Run** `node --test scripts/gift-rules.test.mjs` — Expected: PASS.
- [ ] **Step 5: Commit** `git add scripts/gift-rules.* && git commit -m "Add the rules a gift request and a gift link must meet"`

### Task 2: Tipo «Regalo» en Studio

**Files:**
- Create: `studio/schemaTypes/gift.ts`
- Modify: `studio/schemaTypes/index.ts`

**Interfaces:**
- Consumes: `giftSlugProblem`, `giftUrlProblem` de `../../scripts/gift-rules.mjs`.
- Produces: documento Sanity `gift` con `title` (string), `slug` (slug, `slug.current`), `subject` (string), `body` (text), `buttonLabel` (string), `url` (url), `image` (image). La tarea 4 lo lee con esos nombres.

- [ ] **Step 1: Write `gift.ts`** con `defineType({name: 'gift', title: 'Regalo', type: 'document'})`. Todos los campos obligatorios salvo `image`. Títulos y descripciones en español, en el tono de `trip.ts`:
  - `title` «Nombre del regalo», máx. 80. Descripción: «Es el título del email. Ejemplo: Guía para el take-off».
  - `slug` «Identificador», `options: {source: 'title', maxLength: 40}`, validación `giftSlugProblem(value?.current) || true`. Descripción: «La palabra que ManyChat envía para este regalo, en minúsculas y sin acentos. Ejemplo: guia. No lo cambies después de publicarlo.»
  - `subject` «Asunto del email», máx. 90.
  - `body` «Texto del email», `rows: 4`, máx. 500. Descripción: «Dos o tres frases. El saludo y el botón se añaden solos.»
  - `buttonLabel` «Texto del botón», máx. 30. Descripción: «Ejemplos: Descargar la guía, Entrar al grupo».
  - `url` «Enlace del regalo», validación `giftUrlProblem(value) || true`. Descripción: «Si es un PDF, súbelo al bucket de Cloudflare como los dossiers y pega aquí su URL. Si es un grupo de WhatsApp, pega el enlace de invitación.»
  - `image` «Foto (opcional)», `options: {hotspot: true}`.
  - `preview: {select: {title: 'title', subtitle: 'slug.current', media: 'image'}}`.
- [ ] **Step 2: Register** `gift` en `schemaTypes` de `index.ts`, después de `trip`.
- [ ] **Step 3: Run** `npm run studio:check` — Expected: sin errores de TypeScript.
- [ ] **Step 4: Commit** `git add studio/schemaTypes && git commit -m "Add the Regalo document to Studio"`

### Task 3: Cliente de Brevo para regalos

**Files:**
- Create: `scripts/gift-brevo.mjs`, `scripts/gift-fake-fetch.mjs`
- Test: `scripts/gift-brevo.test.mjs`

**Interfaces:**
- Produces, en `scripts/gift-fake-fetch.mjs` (ayuda de pruebas, no es un test):
  - `fakeFetch(table): fetchImpl` donde `table` es `{'METHOD /ruta?query': {status, json} | (call) => {status, json}}`. La clave se compara con el método y con `pathname + search` de la URL. Registra en `fetchImpl.calls` un `{method, url, path, headers, body}` por llamada (`body` ya como objeto). Una ruta que no está en la tabla lanza un error con su clave.
- Produces, en `scripts/gift-brevo.mjs` (todas reciben `ctx = {apiKey, fetchImpl}`; lanzan `BrevoError` con `.status` cuando Brevo no responde 2xx, sin incluir el cuerpo):
  - `giftListName(slug, prefix = ''): string` → `` `${prefix}Regalo · ${slug}` ``
  - `findOrCreateGiftList(slug, {folderId, prefix}, ctx): Promise<number>`
  - `readContact(email, ctx): Promise<{exists: boolean, listIds: number[], blocked: boolean}>`
  - `saveContact({email, attributes, listId}, ctx): Promise<void>` (`listId` puede ser `null`)
  - `trackGiftEvent({email, regalo, origen}, ctx): Promise<boolean>` (nunca lanza)
  - `sendGiftEmail({email, nombre, templateId, params}, ctx): Promise<void>`

Llamadas exactas a Brevo:

| Función | Petición | Notas |
|---|---|---|
| `findOrCreateGiftList` | `GET /v3/contacts/lists?limit=50&offset=N&sort=desc` hasta encontrar el nombre o agotar `count`; si no existe, `POST /v3/contacts/lists` `{name, folderId}` → `{id}` | Compara el nombre exacto |
| `readContact` | `GET /v3/contacts/{encodeURIComponent(email)}` | 404 → `{exists: false, listIds: [], blocked: false}`; `blocked` es `emailBlacklisted === true` |
| `saveContact` | `POST /v3/contacts` `{email, attributes, updateEnabled: true}` y `listIds: [listId]` solo si no es `null` | 201 y 204 son éxito |
| `trackGiftEvent` | `POST /v3/events` `{event_name: 'regalo_pedido', identifiers: {email_id: email}, event_properties: {regalo, origen}}` | 204 → `true`; cualquier fallo → `false` |
| `sendGiftEmail` | `POST /v3/smtp/email` `{templateId, to: [{email, name?}], params}` | `name` solo si `nombre` no está vacío |

Cada petición lleva `api-key`, `accept: application/json`, `content-type: application/json` cuando hay cuerpo, `redirect: 'error'` y `signal: AbortSignal.timeout(6000)`.

- [ ] **Step 1: Write the failing tests** (uno por fila de la tabla y además):

```js
test('la lista se encuentra en la segunda página y no se duplica', async () => {
  const page = (from, n) => Array.from({length: n}, (_, i) => ({id: from + i, name: 'Otra ' + (from + i)}));
  const f = fakeFetch({
    'GET /v3/contacts/lists?limit=50&offset=0&sort=desc': {status: 200, json: {count: 51, lists: page(100, 50)}},
    'GET /v3/contacts/lists?limit=50&offset=50&sort=desc': {status: 200, json: {count: 51, lists: [{id: 7, name: 'Regalo · guia'}]}},
  });
  assert.equal(await findOrCreateGiftList('guia', {folderId: 12, prefix: ''}, {apiKey: 'k', fetchImpl: f}), 7);
  assert.ok(f.calls.every(c => c.method === 'GET'));
});
test('la lista se crea con el prefijo de pruebas cuando no existe', async () => {
  const f = fakeFetch({
    'GET /v3/contacts/lists?limit=50&offset=0&sort=desc': {status: 200, json: {count: 0, lists: []}},
    'POST /v3/contacts/lists': {status: 201, json: {id: 31}},
  });
  assert.equal(await findOrCreateGiftList('guia', {folderId: 12, prefix: 'PRUEBA · '}, {apiKey: 'k', fetchImpl: f}), 31);
  assert.deepEqual(f.calls.at(-1).body, {name: 'PRUEBA · Regalo · guia', folderId: 12});
});
test('un fallo de Brevo lanza BrevoError sin el cuerpo de la respuesta', async () => {
  const f = fakeFetch({'POST /v3/smtp/email': {status: 402, json: {message: 'secreto interno'}}});
  await assert.rejects(sendGiftEmail({email: 'a@b.es', nombre: '', templateId: 9, params: {}}, {apiKey: 'k', fetchImpl: f}),
    e => e instanceof BrevoError && e.status === 402 && !String(e.message).includes('secreto'));
});
```

- [ ] **Step 2: Run** `node --test scripts/gift-brevo.test.mjs` — Expected: FAIL.
- [ ] **Step 3: Implement** los dos módulos.
- [ ] **Step 4: Run** `node --test scripts/gift-brevo.test.mjs` — Expected: PASS.
- [ ] **Step 5: Commit** `git add scripts/gift-brevo.* scripts/gift-fake-fetch.mjs && git commit -m "Talk to Brevo about gift lists, contacts, events and emails"`

### Task 4: Entregar un regalo

**Files:**
- Create: `scripts/gift.mjs`
- Test: `scripts/gift.test.mjs`

**Interfaces:**
- Consumes: `parseGiftRequest`, `giftUrlProblem`, `giftHref`, `GIFT_SITE`, `GIFT_ORIGINS` (tarea 1); las funciones de `gift-brevo.mjs` y `fakeFetch` (tarea 3); `querySanity` de `scripts/sanity.mjs`.
- Produces:
  - `readGift(slug, {env, fetchImpl}): Promise<{title, subject, body, buttonLabel, url, image} | null>`
  - `deliverGift(body, {env = process.env, fetchImpl = fetch, log = () => {}}): Promise<object>` con las respuestas del spec.

Decisiones:
- `readGift` usa `querySanity('*[_type == "gift" && slug.current == $slug][0...2]{title, subject, body, buttonLabel, url, "image": image.asset->url}', {params: {slug}, token: env.SANITY_READ_TOKEN, fetchImpl})`. Devuelve `null` si no hay ficha, si hay dos publicadas con el mismo identificador (Studio lo impide, pero la validación solo vive en Studio), si falta `title`, `subject`, `body`, `buttonLabel` o `url`, o si `giftUrlProblem(url)` no es `''`.
- Variables: `BREVO_API_KEY`, `BREVO_REGALO_TEMPLATE_ID` y `BREVO_REGALOS_FOLDER_ID` (enteros), `VERCEL_ENV`. Si falta alguna de Brevo, se trata como fallo de envío.
- Orden: `parseGiftRequest` → `readGift` → lista y contacto → envío (se salta si repetido o bloqueada) → `saveContact` → `trackGiftEvent`.
- `repetido` = el contacto existe y `listIds` incluye la lista del regalo.
- `saveContact` recibe `listId` salvo cuando el envío ha fallado (entonces `null`). Atributos: `ULTIMO_REGALO` (identificador), `ORIGEN_REGALO` (origen), `NOMBRE_INSTAGRAM` e `INSTAGRAM` solo si no están vacíos, `OPT_IN: true` solo si `novedades`.
- Un fallo de `saveContact` después de un envío correcto no cambia la respuesta; se registra `resultado: 'contacto'`.
- `params` del email: `asunto`, `titulo`, `saludo` (`'Hola Ana,'` o `'Hola,'`), `texto`, `boton`, `enlace` (`giftHref`), `foto` (`image + '?w=1200&fit=max&auto=format'`, o `GIFT_SITE + '/assets/og-default.jpg'`), `origen` (`GIFT_ORIGINS[origen]`).
- `log` se llama una vez por petición con `{regalo, origen, resultado}`; `resultado` ∈ `enviado`, `repetido`, `bloqueada`, `envio`, `email`, `regalo`, `peticion` (más la llamada extra `contacto`).

Respuestas:

| Caso | Respuesta |
|---|---|
| Enviado | `{ok: true, enviado: true, titulo, enlace}` |
| Repetido | `{ok: true, enviado: false, titulo, enlace}` |
| Bloqueada, fallo de Brevo o configuración incompleta | `{ok: false, motivo: 'envio', titulo, enlace}` |
| Ficha inexistente o incompleta | `{ok: false, motivo: 'regalo'}` |
| Petición no válida | `{ok: false, motivo}` de `parseGiftRequest` |
| Fallo al leer Sanity | `{ok: false, motivo: 'envio'}` |

- [ ] **Step 1: Write the failing tests.** Una ayuda local `setup(overrides)` monta un `fakeFetch` con la consulta de Sanity (ficha `guia` completa con `url` del bucket), la lista `Regalo · guia` con id 7, contacto 404, y 201/204 en `POST /v3/contacts`, `/v3/events` y `/v3/smtp/email`; `env = {BREVO_API_KEY: 'k', BREVO_REGALO_TEMPLATE_ID: '9', BREVO_REGALOS_FOLDER_ID: '12', SANITY_READ_TOKEN: 't', VERCEL_ENV: 'production'}`. Pruebas:

```js
test('contacto nuevo: envía, guarda y registra', async () => {
  const {f, logs, run} = setup();
  assert.deepEqual(await run({email: 'Ana@ejemplo.com', nombre: 'Ana', instagram: 'ana_surf', regalo: 'guia', origen: 'instagram', novedades: true}),
    {ok: true, enviado: true, titulo: 'Guía para el take-off', enlace: 'https://www.letsurftogether.com/descargas/guia-takeoff.pdf'});
  const mail = f.calls.find(c => c.path === '/v3/smtp/email').body;
  assert.equal(mail.templateId, 9);
  assert.deepEqual(mail.to, [{email: 'ana@ejemplo.com', name: 'Ana'}]);
  assert.equal(mail.params.saludo, 'Hola Ana,');
  assert.equal(mail.params.origen, 'Instagram');
  assert.equal(mail.params.foto, 'https://www.letsurftogether.com/assets/og-default.jpg');
  const contact = f.calls.find(c => c.method === 'POST' && c.path === '/v3/contacts').body;
  assert.deepEqual(contact, {email: 'ana@ejemplo.com', updateEnabled: true, listIds: [7],
    attributes: {ULTIMO_REGALO: 'guia', ORIGEN_REGALO: 'instagram', NOMBRE_INSTAGRAM: 'Ana', INSTAGRAM: 'ana_surf', OPT_IN: true}});
  const order = f.calls.filter(c => c.method === 'POST').map(c => c.path);
  assert.deepEqual(order, ['/v3/smtp/email', '/v3/contacts', '/v3/events']);
  assert.deepEqual(logs, [{regalo: 'guia', origen: 'instagram', resultado: 'enviado'}]);
});
```

  Y, con el mismo estilo, una prueba por cada línea:
  - sin `nombre` ni `novedades`: `saludo === 'Hola,'`, `to` sin `name`, atributos sin `NOMBRE_INSTAGRAM`, `INSTAGRAM` ni `OPT_IN`; ningún cuerpo enviado contiene la clave `NOMBRE`;
  - repetido (contacto con `listIds: [7]`): `{ok: true, enviado: false, …}`, ninguna llamada a `/v3/smtp/email`, sí a `/v3/events`;
  - bloqueada (`emailBlacklisted: true`): `motivo: 'envio'` con `enlace`, sin email, contacto guardado con `listIds: [7]`;
  - Brevo responde 402 al enviar: `motivo: 'envio'` con `enlace`, y `POST /v3/contacts` sin `listIds`;
  - envío correcto y `POST /v3/contacts` responde 500: respuesta `enviado: true` y `logs` incluye `resultado: 'contacto'`;
  - `/v3/events` responde 500: la respuesta no cambia;
  - ficha inexistente, dos fichas con el identificador `guia`, ficha sin `url`, y ficha con `url` `http://…`: `{ok: false, motivo: 'regalo'}` y ninguna llamada a `api.brevo.com`;
  - `VERCEL_ENV: 'preview'`: la lista buscada o creada se llama `PRUEBA · Regalo · guia`;
  - falta `BREVO_API_KEY`: `motivo: 'envio'` con `enlace`;
  - `JSON.stringify(logs)` no contiene `ana@ejemplo.com`, `Ana` ni `ana_surf` en ninguno de los casos anteriores.
- [ ] **Step 2: Run** `node --test scripts/gift.test.mjs` — Expected: FAIL.
- [ ] **Step 3: Implement `scripts/gift.mjs`.**
- [ ] **Step 4: Run** `node --test scripts/gift.test.mjs` — Expected: PASS.
- [ ] **Step 5: Commit** `git add scripts/gift.mjs scripts/gift.test.mjs && git commit -m "Deliver a gift: read its page, email it and keep the contact"`

### Task 5: Función `/api/regalo/`

**Files:**
- Create: `api/regalo.mjs`
- Test: `scripts/gift-api.test.mjs`
- Modify: `scripts/vercel-rewrites.test.mjs`

**Interfaces:**
- Consumes: `deliverGift` (tarea 4), `fakeFetch` (tarea 3).
- Produces: `export async function handle(request, {env = process.env, fetchImpl = fetch, log = entry => console.log(JSON.stringify(entry)), deadlineMs = 8000}): Promise<Response>` y `export default {fetch: request => handle(request)}`.

Comportamiento:
- Método distinto de `POST` → 405.
- `Authorization` distinto de `Bearer ${env.REGALOS_SECRET}`, o `REGALOS_SECRET` vacío → 401 `{ok: false}`. Comparación en tiempo constante (`crypto.timingSafeEqual` sobre los SHA-256).
- Cuerpo de más de 4096 bytes o que no es JSON → 200 `{ok: false, motivo: 'peticion'}`.
- `deliverGift` compite con un temporizador de `deadlineMs`; si gana el temporizador → 200 `{ok: false, motivo: 'envio'}` y `log` con `resultado: 'plazo'`.
- Todas las respuestas son JSON con `Cache-Control: no-store`.

- [ ] **Step 1: Write the failing tests** en `scripts/gift-api.test.mjs`:

```js
const req = (init = {}) => new Request('https://www.letsurftogether.com/api/regalo/', {method: 'POST',
  headers: {authorization: 'Bearer s3', 'content-type': 'application/json'}, body: JSON.stringify({email: 'a@b.es', regalo: 'guia', origen: 'instagram'}), ...init});
test('sin la clave: 401 y ninguna llamada externa', async () => {
  const f = fakeFetch({});
  for (const headers of [{}, {authorization: 'Bearer otra'}, {authorization: 's3'}]) {
    const res = await handle(req({headers}), {env: {REGALOS_SECRET: 's3'}, fetchImpl: f});
    assert.equal(res.status, 401);
  }
  assert.equal((await handle(req(), {env: {}, fetchImpl: f})).status, 401);
  assert.equal(f.calls.length, 0);
});
test('solo POST', async () => {
  assert.equal((await handle(new Request('https://www.letsurftogether.com/api/regalo/'), {env: {REGALOS_SECRET: 's3'}})).status, 405);
});
test('cuerpo que no es JSON, o demasiado grande: 200 con motivo peticion', async () => {
  for (const body of ['hola', JSON.stringify({email: 'a@b.es', relleno: 'x'.repeat(5000)})]) {
    const res = await handle(req({body}), {env: {REGALOS_SECRET: 's3'}, fetchImpl: fakeFetch({}), log() {}});
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {ok: false, motivo: 'peticion'});
    assert.equal(res.headers.get('cache-control'), 'no-store');
  }
});
test('si Sanity no responde a tiempo, contesta dentro del plazo', async () => {
  const never = () => new Promise(() => {});
  const res = await handle(req(), {env: {REGALOS_SECRET: 's3', SANITY_READ_TOKEN: 't'}, fetchImpl: never, log() {}, deadlineMs: 20});
  assert.deepEqual(await res.json(), {ok: false, motivo: 'envio'});
});
```

  Y en `scripts/vercel-rewrites.test.mjs`:

```js
test('nothing in vercel.json captures the gift function, and its file exists', async () => {
  const route = '/api/regalo/';
  for (const rule of [...config.redirects, ...config.rewrites]) assert.ok(!new RegExp('^' + rule.source.replace(/:path\*/g, '.*') + '$').test(route), rule.source);
  await access('api/regalo.mjs');
});
```

- [ ] **Step 2: Run** `node --test scripts/gift-api.test.mjs scripts/vercel-rewrites.test.mjs` — Expected: FAIL.
- [ ] **Step 3: Implement `api/regalo.mjs`.**
- [ ] **Step 4: Run** `npm test` — Expected: PASS, incluidas las pruebas anteriores del repositorio.
- [ ] **Step 5: Commit** `git add api scripts/gift-api.test.mjs scripts/vercel-rewrites.test.mjs && git commit -m "Answer ManyChat at /api/regalo/ behind a shared secret"`

### Task 6: Plantilla del email

**Files:**
- Create: `docs/emails/regalo.html`
- Test: `scripts/gift-email.test.mjs`

**Interfaces:**
- Consumes: los nombres de `params` de la tarea 4: `asunto`, `titulo`, `saludo`, `texto`, `boton`, `enlace`, `foto`, `origen`. `asunto` no va en el HTML: es el asunto de la plantilla en Brevo (`{{ params.asunto }}`).

Diseño (el de la maqueta aprobada en la conversación). Sigue la construcción y el aspecto de los emails que ya existen en `docs/emails/solicitud-grupos.html` (tablas, logo de `docs/emails/imagenes/logo.png`, tipografías y pie); donde este texto y esos emails difieran en colores o cabecera, mandan los emails existentes:
- HTML de email con tablas, ancho máximo 600 px, estilos en línea, sin JavaScript ni fuentes externas. Fuente `'Work Sans', Arial, sans-serif`.
- Colores: fondo `#FFFAE7`, texto `#1B1B1B`, botón y marca `#0F4C51` con texto `#FFFAE7`, línea `rgba(27,27,27,.22)`. Botón con radio de 6 px (no píldora).
- Orden: «Let's Surf Together» en texto → `<img src="{{ params.foto }}" alt="">` a ancho completo → `{{ params.titulo }}` → `{{ params.saludo }}` → `{{ params.texto }}` → botón `{{ params.boton }}` hacia `{{ params.enlace }}` → «Si el botón no funciona, copia este enlace:» y `{{ params.enlace }}` → pie.
- Pie, texto exacto: «Te escribimos porque pediste este regalo en {{ params.origen }}.» y «Let's Surf Together · Bilbao». Sin enlace de baja y sin ninguna otra etiqueta de Brevo (`{{ unsubscribe }}`, `{{ mirror }}`).
- Sin `{% if %}` ni otras condiciones.

- [ ] **Step 1: Write the failing test**

```js
test('the template uses exactly the params the function sends', async () => {
  const html = await readFile('docs/emails/regalo.html', 'utf8');
  const used = [...new Set([...html.matchAll(/\{\{\s*params\.(\w+)\s*\}\}/g)].map(m => m[1]))].sort();
  assert.deepEqual(used, ['boton', 'enlace', 'foto', 'origen', 'saludo', 'texto', 'titulo']);
  assert.ok(!/\{%/.test(html), 'sin condiciones');
  assert.ok(!/unsubscribe|mirror|<script/i.test(html));
  assert.ok(html.includes('Te escribimos porque pediste este regalo en {{ params.origen }}.'));
});
```

- [ ] **Step 2: Run** `node --test scripts/gift-email.test.mjs` — Expected: FAIL.
- [ ] **Step 3: Write `docs/emails/regalo.html`.**
- [ ] **Step 4: Run** la prueba — Expected: PASS. Abre el archivo en el navegador a 390 y 1440 px y comprueba que no hay desbordamiento horizontal.
- [ ] **Step 5: Commit** `git add docs/emails/regalo.html scripts/gift-email.test.mjs && git commit -m "Add the single email every gift is sent with"`

### Task 7: Preparar Brevo una vez

**Files:**
- Create: `scripts/gift-brevo-setup.mjs`
- Test: `scripts/gift-brevo-setup.test.mjs`

**Interfaces:**
- Consumes: `fakeFetch`, `BrevoError`.
- Produces: `setupBrevoForGifts({apiKey, fetchImpl}): Promise<{folderId: number, created: string[]}>` y, ejecutado como programa (`node scripts/gift-brevo-setup.mjs`, con `BREVO_API_KEY` en el entorno), imprime qué ha creado y `BREVO_REGALOS_FOLDER_ID=<id>`. No imprime la clave.

Llamadas: `GET /v3/contacts/attributes` y, por cada uno de `ULTIMO_REGALO`, `ORIGEN_REGALO`, `NOMBRE_INSTAGRAM` que falte, `POST /v3/contacts/attributes/normal/{NOMBRE}` `{type: 'text'}`. `GET /v3/contacts/folders?limit=50&offset=0` y, si no hay una carpeta llamada exactamente `Regalos`, `POST /v3/contacts/folders` `{name: 'Regalos'}` → `{id}`. Antes de implementar, confirma las dos rutas de carpetas en `https://developers.brevo.com/reference/create-folder` y `…/get-folders`; si difieren, usa las de la documentación y ajusta las pruebas.

- [ ] **Step 1: Write the failing tests:** cuenta vacía → crea los tres campos y la carpeta, devuelve su id; cuenta ya preparada → ninguna llamada `POST` y `created` vacío; si `INSTAGRAM` existe no se toca.
- [ ] **Step 2: Run** `node --test scripts/gift-brevo-setup.test.mjs` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** `git add scripts/gift-brevo-setup.* && git commit -m "Prepare Brevo's fields and folder for gifts with one repeatable script"`

### Task 8: Guía del cliente

**Files:**
- Modify: `docs/guia-cliente.md` (sección nueva «Regalos por Instagram» al final), `README.md` (un párrafo que describe la función y sus variables)

- [ ] **Step 1: Write the section.** Lenguaje llano, sin jerga, con estos apartados:
  1. Crear un regalo: ficha en Studio campo por campo; cómo subir el PDF al bucket (remite al apartado de dossiers).
  2. ManyChat, una vez — flujo «Entregar regalo»: mensaje con botón; pedir email; pregunta «¿Quieres que te avisemos de los próximos viajes?» que guarda sí/no en un campo; paso External Request con método `POST`, URL `https://www.letsurftogether.com/api/regalo/` (con la barra final), cabecera `Authorization: Bearer <clave>` y este cuerpo, sustituyendo cada valor por el campo de ManyChat correspondiente:

     ```json
     {"email": "<email>", "nombre": "<nombre de pila>", "instagram": "<usuario de Instagram>", "regalo": "<campo regalo>", "origen": "instagram", "novedades": "<campo novedades>"}
     ```

     Mapear de la respuesta `ok`, `enviado`, `motivo` y `enlace` a campos, y las cuatro salidas: `enviado` verdadero → «Te lo acabo de mandar. Mira también en spam.»; `enviado` falso → «Ya te lo mandé a ese email. Aquí lo tienes otra vez:» + enlace; `motivo` = `email` → «Ese email no parece correcto. ¿Me lo escribes otra vez?» y vuelve a pedirlo; cualquier otro caso → si hay enlace lo entrega en el chat, si no «Algo ha fallado. Escríbenos y te lo mandamos.»
  3. ManyChat, por cada regalo: duplicar la automatización, cambiar la palabra, fijar el campo `regalo` con el identificador de la ficha y saltar al flujo común. Dos maneras de elegir dónde escucha:
     - Palabra única (GUIA solo para este regalo): «cualquier publicación o reel» y también por mensaje directo. Funciona en cualquier post, story o DM.
     - Palabra repetida en otros posts: limitar el disparador a esta publicación, nunca «cualquier publicación» (ManyChat ejecuta la automatización más antigua con esa palabra), y sin disparador por mensaje directo, porque un DM no dice de qué post viene.
  4. Palabras repetidas: solo con disparadores limitados cada uno a su publicación. Si alguna automatización con esa palabra escucha en «cualquier publicación», gana siempre la más antigua. Para un contenido nuevo, ficha nueva con identificador nuevo, nunca editar el enlace de una ficha ya usada: quien pidió la anterior recibiría «ya te lo mandé» en lugar del email nuevo.
  5. Probarlo con tu propia cuenta y retirar un regalo (despublicar la ficha).
  6. Límite de 300 emails al día y qué pasa al superarlo (el regalo se entrega en el chat).
- [ ] **Step 2: Commit** `git add docs/guia-cliente.md README.md && git commit -m "Explain to the client how to launch a gift from Instagram"`

### Task 9: Puesta en marcha (necesita al usuario y al cliente)

Cada paso que escribe fuera del repositorio se hace solo con el visto bueno del usuario en ese momento.

- [ ] **Step 1:** El cliente crea una clave de API en Brevo. Nadie la pega en el chat ni en el repositorio.
- [ ] **Step 2:** El usuario ejecuta `node scripts/gift-brevo-setup.mjs` con esa clave en su terminal y anota `BREVO_REGALOS_FOLDER_ID`. Si imprime «Faltan en Brevo los campos: …», parar: hay que crear esos campos en Brevo antes de seguir.
- [ ] **Step 3:** Subir `docs/emails/imagenes/logo.png` a la galería de Brevo y, en el HTML que se sube (no en el del repositorio, que conserva la ruta relativa como los demás emails), cambiar `src="imagenes/logo.png"` por su URL de Brevo. Después subir `docs/emails/regalo.html` así modificado como plantilla transaccional activa «Regalo», remitente `info@letsurftogether.com`, asunto `{{ params.asunto }}`. Antes, nombrar la cuenta («Lets Surf Together») y esperar confirmación. Anotar su id.
- [ ] **Step 4:** El usuario añade en Vercel (proyecto `lst`, entornos Production y Preview) `BREVO_API_KEY`, `REGALOS_SECRET` (aleatorio, 32 caracteres o más), `BREVO_REGALO_TEMPLATE_ID` y `BREVO_REGALOS_FOLDER_ID`. Comprobar que `SANITY_READ_TOKEN` existe en ambos.
- [ ] **Step 5:** En Brevo → Security → Authorised IPs, confirmar que las llamadas a la API no están restringidas a una lista de IPs (Vercel no tiene IPs fijas).
- [ ] **Step 6:** Desplegar Studio (`npm run studio:deploy`) y crear y publicar una ficha de prueba `prueba`.
- [ ] **Step 7:** Llevar la rama a `development` y comprobar en `https://staging.letsurftogether.com/api/regalo/`: sin clave → 401; con clave y un email propio → `enviado: true` con `titulo` y `enlace` y las cinco claves presentes, email recibido, contacto en la lista «PRUEBA · Regalo · prueba» con sus campos y el evento; segunda llamada → `enviado: false`; `/api/regalo` sin barra → 308. Comprobar también que ni el registro de la petición en Vercel ni Observability → External APIs → api.brevo.com muestran ninguna dirección de email (la lectura del contacto lleva la dirección en la ruta); anotar en el spec lo que se ve.
- [ ] **Step 8:** Resolver los «por confirmar» del spec con lo observado: si el plan gratuito rechaza `/v3/events`, quitar esa llamada y anotarlo en el spec; anotar qué estado devuelve Brevo sin envíos disponibles (los campos `paso` y `estado` del registro lo dicen). Confirmar también qué hace Brevo con una dirección bloqueada para el transaccional (rebote duro o queja): si `emailBlacklisted` es `true` para ella; si no, anotarlo en el spec como límite conocido.
- [ ] **Step 9:** Repasar la guía con ManyChat en pantalla (tipos de campo, nombre de la acción que vacía un campo, si los comentarios de la propia cuenta de empresa disparan automatizaciones) y corregir la guía donde la pantalla sea distinta. Después, el cliente monta ManyChat con la guía y prueba una palabra de principio a fin, incluido el caso de fallo (clave mal puesta a propósito).
- [ ] **Step 10:** Con todo comprobado y el visto bueno del usuario, llevar la rama a `main`.
