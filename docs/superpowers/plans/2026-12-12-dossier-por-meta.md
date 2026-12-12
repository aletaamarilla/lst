# Dossier por email desde los formularios de Meta · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Quien rellena el formulario de Meta de un destino recibe al momento un email de Brevo con el dossier de cada salida de ese destino.

**Architecture:** La web gana un enlace fijo por salida (`/dossier/<salida>/`), páginas estáticas generadas en el build que redirigen al PDF actual. En Brevo, la integración nativa con Meta mete cada lead en la lista de su destino y una automatización por lista envía el email del destino, cuyos botones apuntan a esos enlaces fijos.

**Tech Stack:** Node (ESM, `node --test`, sin dependencias nuevas), build estático en Vercel, Brevo (MCP: plantillas y automatizaciones), Sanity como fuente de los dossiers.

**Spec:** `docs/superpowers/specs/2026-12-12-dossier-por-meta-design.md`

## Global Constraints

- Sin intermediarios: nada de Zapier, Make ni webhooks propios.
- Un email por destino; en Marruecos y Maldivas, un botón por salida, con su fecha (y nivel en Marruecos).
- Los botones enlazan `https://www.letsurftogether.com/dossier/<id de la salida>/`, nunca al PDF directamente.
- Los PDFs se sirven por `/descargas/…` (`dossierHref`), nunca por `descargas.letsurftogether.com`: los operadores españoles bloquean esas IPs en días de partido.
- Las páginas `/dossier/…` llevan `noindex,nofollow`, no entran en el sitemap ni cargan analítica.
- Un enlace antiguo nunca da 404.
- No se ejecuta `npm run build` sobre `dist/` en local (mezcla contenido vivo de Sanity y rompe tests de instantánea); los tests construyen en una carpeta temporal.
- Toda escritura en Brevo (plantillas, automatizaciones, activación, emails de prueba) se describe antes y espera el sí del usuario. Las automatizaciones se crean en borrador.
- `OPT_IN` solo se empareja con una casilla de novedades del formulario.
- Textos para la persona en español, con el tono de los emails «Solicitud grupos» y «solicitud creadores»: concretos, sin eslóganes ni cifras de grupo.

## Review Focus

- Una salida cuyo dossier propio está vacío usa el del viaje; si ninguno tiene, la página manda a la ficha del viaje (test en Task 1).
- Una salida que ya pasó o un viaje despublicado: su enlace de un email antiguo sigue respondiendo y manda a `/viajes/` (test en Task 1).
- Un nombre de archivo con caracteres que haya que escapar en HTML no rompe la página (test en Task 1).
- `NOMBRE` vacío en Brevo: el saludo queda «Hola,» y no «Hola ,» (comprobación en Task 2).
- Quien rellena otra vez el formulario no recibe un segundo email: re-entrada desactivada (comprobación en Task 3).

---

### Task 1: Enlace fijo por salida en la web

**Files:**
- Create: `scripts/dossier-pages.mjs`
- Modify: `scripts/build.mjs`
- Modify: `docs/superpowers/specs/2026-12-12-dossier-por-meta-design.md` (el enlace es por id de salida: `marruecos-2027-01-17`, `marruecos-2027-01-24`, `maldivas-2027-03-21`, `maldivas-2027-03-28`, `fuerteventura-2027-02-12`, `senegal-2027-02-28`)
- Test: `scripts/dossier-pages.test.mjs`

**Interfaces:**
- Produces: `dossierPages(trips) -> Array<{id: string, target: string}>`: una entrada por salida de cada viaje adaptado (`trip.departures[].id`); `target` es `dossierHref(departure.dossier || trip.dossier)` o, si no hay dossier, `/viajes/<trip.slug>/`.
- Produces: `redirectPage(target: string) -> string`: HTML completo con `<meta name="robots" content="noindex,nofollow">`, `<meta http-equiv="refresh" content="0; url=…">`, `<link rel="canonical">` ausente, un enlace visible «Abrir el dossier» al mismo destino y ningún script. `target` escapado.
- Produces: `DOSSIER_ROUTE = 'dossier'` (carpeta en `dist`).

- [ ] **Step 1: Write the failing tests** en `scripts/dossier-pages.test.mjs`:
  - `dossierPages uses the departure's own dossier, then the trip's, then the trip page`: con un viaje de dos salidas (una con `dossier: 'https://descargas.letsurftogether.com/a-v2.pdf'`, otra sin) y `trip.dossier = 'https://descargas.letsurftogether.com/general.pdf'`, espera `[{id:'x-1', target:'/descargas/a-v2.pdf'}, {id:'x-2', target:'/descargas/general.pdf'}]`; con un viaje sin dossier alguno, espera `target: '/viajes/<slug>/'`.
  - `redirectPage escapes the target and is not indexable`: `redirectPage('/descargas/a&b".pdf')` contiene `url=/descargas/a&amp;b&quot;.pdf`, `noindex,nofollow`, el enlace visible, y no contiene `<script`.
  - `build writes one page per departure and keeps old links alive`: como en `registration.test.mjs`, `buildSite({today:'2026-11-01', out, read: async()=>documents})` con `docs/sanity/2026-10-23/salidas.json` + `prepareDrafts`; `out/dossier/marruecos-2027-01-17/index.html` contiene `url=/descargas/`; `sitemap.xml` no contiene `/dossier/`; la página no contiene `gtag`/`googletagmanager`. Después, `buildSite({…, read: async()=>[]})` sobre el mismo `out`: la misma página existe y contiene `url=/viajes/`.

- [ ] **Step 2: Run them to verify they fail**

Run: `node --test scripts/dossier-pages.test.mjs`
Expected: FAIL (`Cannot find module './dossier-pages.mjs'`).

- [ ] **Step 3: Implement `dossierPages` and `redirectPage` in `scripts/dossier-pages.mjs`**, reutilizando `dossierHref` de `scripts/dossier-url.mjs`.

- [ ] **Step 4: Wire it into `buildSite` in `scripts/build.mjs`:** antes del bucle de metadatos, leer los nombres de carpeta existentes en `stage/dossier` y borrar la carpeta (así no pasan por `applySiteMeta`, `applyAnalytics` ni el sitemap). Después de escribir `sitemap.xml`, escribir `redirectPage(target)` para cada `dossierPages(trips)` y, para cada id anterior que ya no esté, `redirectPage('/viajes/')`.

- [ ] **Step 5: Run the new tests and the whole suite**

Run: `node --test scripts/dossier-pages.test.mjs && npm test`
Expected: PASS en todo; ningún test de instantánea cambia.

- [ ] **Step 6: Update the spec** (sección 1): el enlace es `/dossier/<id de la salida>/`, con la lista de ids de arriba; se quita la carpeta «Leads Meta» de la sección 2 (no hay herramienta para crearla y no aporta).

- [ ] **Step 7: Commit**

```bash
git add scripts/dossier-pages.mjs scripts/dossier-pages.test.mjs scripts/build.mjs docs/superpowers/specs/2026-12-12-dossier-por-meta-design.md
git commit -m "Give every departure a fixed link that opens its current dossier"
```

### Task 2: Los cuatro emails de dossier

**Files:**
- Create: `docs/emails/dossier-marruecos.html`, `docs/emails/dossier-maldivas.html`, `docs/emails/dossier-fuerteventura.html`, `docs/emails/dossier-senegal.html`
- Reference: `docs/emails/solicitud-grupos.html` (estructura, colores, cabecera y pie)

**Interfaces:**
- Consumes: los enlaces de Task 1, `https://www.letsurftogether.com/dossier/<id>/`.
- Produces: cuatro plantillas de automatización en Brevo, remitente id 1 «Lets Surf Together» `info@letsurftogether.com`, llamadas «Dossier · Marruecos», «Dossier · Maldivas», «Dossier · Fuerteventura», «Dossier · Senegal». Task 3 las busca por ese nombre.

Contenido de cada email (asunto · botones):

| Destino | Asunto | Botones (texto → id) |
|---|---|---|
| Marruecos | Tu dossier de Marruecos 🌊 | «17–24 enero · Nivel 1-2» → `marruecos-2027-01-17`; «24–31 enero · Nivel 3» → `marruecos-2027-01-24` |
| Maldivas | Tu dossier de Maldivas 🌊 | «21–28 marzo» → `maldivas-2027-03-21`; «28 marzo – 4 abril (Pascua)» → `maldivas-2027-03-28` |
| Fuerteventura | Tu dossier de Fuerteventura 🌊 | «12–16 febrero» → `fuerteventura-2027-02-12` |
| Senegal | Tu dossier de Senegal 🌊 | «28 febrero – 7 marzo» → `senegal-2027-02-28` |

Foto de cabecera: el `hero` del viaje en `dist/catalog-snapshot.json` (CDN de Sanity) con `?w=1200&fm=jpg&q=80`. Saludo: «Hola, {{ contact.NOMBRE }}:» con el valor por defecto de Brevo para que sin nombre quede «Hola:». Cuerpo: dos frases (qué contiene el dossier y que pueden responder a este email o escribir por WhatsApp). Pie: «Te escribimos porque pediste el dossier en nuestro anuncio de Instagram o Facebook.», enlace a `/privacidad/` y el enlace de baja que exija Brevo.

- [ ] **Step 1: Load the Brevo guides** `email-template-write`, `email-template-check` y `email-template-to-dnd` con `get_brevo_guide`, y sigue su orden.
- [ ] **Step 2: Write the four HTML files** según la tabla, partiendo de `solicitud-grupos.html`.
- [ ] **Step 3: Check them** con las reglas de `email-template-check`. Expected: sin fallos; el saludo sin nombre se renderiza «Hola:».
- [ ] **Step 4: Ask the user** (un solo mensaje): crear las cuatro plantillas en Brevo y a qué dirección mandar un email de prueba de cada una.
- [ ] **Step 5: Create them** con `email_editor_create_template` (tipo `automation_template`, sender id 1) y manda las pruebas con `email-test-preview`. Expected: cuatro ids devueltos; las pruebas llegan, con foto, botones y pie. Los botones darán 404 hasta que Task 4 despliegue la web: dilo.
- [ ] **Step 6: Commit**

```bash
git add docs/emails/dossier-*.html
git commit -m "Add the dossier email for each destination advertised on Meta"
```

### Task 3: Listas y automatizaciones en Brevo

**Files:** ninguno en el repositorio.

**Interfaces:**
- Consumes: plantillas «Dossier · <Destino>» (Task 2); listas id 10 «LEADS_MARRUECOS_ENERO_2027» e id 12 «LEADS MALDIVAS 2027».
- Produces: listas «LEADS FUERTEVENTURA 2027» y «LEADS SENEGAL 2027»; cuatro automatizaciones en borrador «Dossier · <Destino>».

- [ ] **Step 1: Ask the user to create the two missing lists** in Brevo (Contactos → Listas → Crear lista): el conector no tiene herramienta para crearlas. Cuando confirme, `lists_get_lists` debe mostrarlas.
- [ ] **Step 2: Build and validate** cada automatización siguiendo `automation-create`: trigger `added_to_lists` con su lista, un paso `send_email` con su plantilla, `reentry` no permitido. `automation_validate_workflow` → `valid: true`; relata cada aviso.
- [ ] **Step 3: Show the four plans and ask** (formato de la sección 5 del skill).
- [ ] **Step 4: Create them as drafts** y léelas con `automation_get_workflow`. Expected: `inactive`, trigger con su lista, plantilla correcta, sin re-entrada. Anota el límite de contactos del plan gratuito si Brevo lo indica.

### Task 4: Guía del cliente y despliegue a staging

**Files:**
- Modify: `docs/guia-cliente.md` (sección nueva «Dossier por email desde los anuncios de Meta», tras «Regalos por Instagram» si existe en la rama, si no al final)

- [ ] **Step 1: Write the guide section**: conectar Meta en Brevo (Integraciones → Meta Ads (by Brevo) → Sincronizar leads), elegir página, para cada formulario su lista y el emparejamiento (email; nombre → `NOMBRE`; apellidos → `APELLIDOS`; teléfono → `WHATSAPP`; fecha → `FECHA_DESTINOS` si existe; casilla de novedades → `OPT_IN` solo si existe), probar con la herramienta de prueba de anuncios de clientes potenciales de Meta, activar la automatización, y añadir un destino nuevo (lista, duplicar email y automatización, cambiar los botones a `/dossier/<id de la salida>/`; el id es el que aparece en la URL de inscripción de la salida). Avisos: solo entran leads nuevos, 300 envíos/día de toda la cuenta, estar en la lista no es permiso para campañas.
- [ ] **Step 2: Commit**

```bash
git add docs/guia-cliente.md
git commit -m "Explain to the client how Meta leads get their dossier by email"
```

- [ ] **Step 3: Ask the user** antes de fusionar en `development` y subirlo (staging).
- [ ] **Step 4: Verify on staging**: `https://staging.letsurftogether.com/dossier/<id>/` abre el PDF actual para los seis ids y la respuesta lleva `noindex`. Expected: seis PDFs correctos.

### Task 5: Producción y prueba de principio a fin (con el cliente)

- [ ] **Step 1: Ask the user** para llevar la rama a `main` (producción). Verifica los seis `https://www.letsurftogether.com/dossier/<id>/`.
- [ ] **Step 2: Client connects Meta** con la guía. Cuando esté, un lead de prueba por formulario con la herramienta de Meta: el contacto aparece en su lista.
- [ ] **Step 3: Ask the user** para activar las cuatro automatizaciones (`automation_update_workflow_status`). Repite un lead de prueba con otra dirección (quien ya está en la lista no vuelve a entrar y no dispara la automatización): llega el email y cada botón abre su dossier.
