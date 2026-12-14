# Viajes a medida: el billete que se rellena · plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rehacer `/grupos-y-empresas/` y `/organiza-tu-viaje/` como un formulario por pasos dentro de un billete de LST, y enlazarlas desde ficha, catálogo, pie, FAQs y home.

**Architecture:** Lógica pura en `dist/a-medida-core.js` (ES module, probado con `node --test`). El comportamiento del billete va en `dist/a-medida.js`, que importa ese núcleo y se apoya en atributos `data-*` del HTML. Estilos en `dist/a-medida.css`. Las páginas siguen siendo HTML escrito a mano en `dist/` (plantilla del build). Los accesos se añaden en los generadores (`render-trips.mjs`, `legal.mjs`, `llms.mjs`) y, de forma dirigida, en las páginas estáticas.

**Tech Stack:** HTML/CSS/JS sin dependencias; Node 22 (`node --test`, ESM); scripts del sitio (`check.mjs`, `site-meta`, `structured-data`, `analytics`).

**Spec:** `docs/superpowers/specs/2026-11-26-viajes-a-medida-embudo-design.md`

## Global Constraints

- Nada se confirma ni se sube: el usuario lo revisa en local (`http://localhost:4191/`). En vez del paso «Commit», cada tarea termina con `npm test` y `npm run check` en verde.
- Nunca se ejecuta `npm run build` sobre `dist/` (trae el CMS vivo). Fichas e inscripciones se regeneran con el snapshot guardado y la misma cadena que `check.mjs`: `applyAnalytics(applyStructuredData(applySiteMeta(render…)))`.
- Escala: títulos de página ≤ 84 px, de sección ≤ 56 px; controles de 2 px de borde y radio 2 px; tarjetas de radio 4 px; nunca `border-radius:999px`.
- Móvil (< 720 px): composición de cartel, sin desplazamiento lateral, nada alto sin motivo.
- Texto: palabras de surfista, nada de eslóganes ni cifras inventadas; en vista previa el envío dice «Vista previa: este formulario todavía no envía nada a LST».
- Analítica: los once lugares de `cta_location` no cambian; el WhatsApp del billete (`.am-whatsapp`) cuenta como `registration`.
- `home.css` cambiado ⇒ regenerar `dist/trip-bundle.css` con `tripBundle('dist')`.

## Review Focus

- Llegar con `?grupo=` o `?haces=` desconocidos, o con `?destino=` de un viaje sin destino propio: no se marca nada y el billete empieza en el paso 1, sin errores.
- El contador con texto vacío, 0, 1, 500 o decimales: se corrige a un entero entre 2 y 200 al salir del campo; la fila dibuja como mucho 24 surfistas y «+n».
- Volver atrás tras un error: el mensaje desaparece en cuanto la respuesta es válida y no bloquea otros pasos ya hechos.
- Sin JavaScript: todos los pasos visibles y el formulario se puede enviar con la validación nativa (sin datos en la URL: `method="post"`).
- El mensaje de WhatsApp nunca incluye correo ni teléfono, y respeta tildes y saltos de línea (codificado con `encodeURIComponent`).

---

### Task 1: Núcleo del billete (lógica pura)

**Files:**
- Create: `dist/a-medida-core.js`
- Test: `scripts/a-medida.test.mjs`

**Interfaces:**
- Produces:
  - `destinationForTrip(slug: string) -> string|null`: quita el sufijo `-AAAA-MM-DD`; `el-palmar`→`espana`, `fuerteventura`→`canarias`, `marruecos*`→`marruecos`, `senegal`→`senegal`, `maldivas*`→`maldivas`; el resto, `null`.
  - `presetFromUrl(search: string, firstParam: 'grupo'|'haces') -> {first: string|null, destination: string|null}`: solo valores `[a-z-]{1,30}`; `destino` pasa por `destinationForTrip` o se acepta si ya es una clave de destino.
  - `clampCount(raw: string|number) -> number`: entero entre 2 y 200; vacío o no numérico, 10.
  - `lineup(count: number) -> {figures: number, extra: number}`: como mucho 24 figuras.
  - `fieldProblem({type, required, value, checked, missing, min, max}) -> string`: `''` si vale. Mensajes: correo «Revisa el correo: tiene que ser como nombre@gmail.com.»; teléfono «Revisa el teléfono: solo números, sin el prefijo.»; vacío obligatorio → `missing` o «Rellena este campo.».
  - `whatsappText(intro: string, rows: [string, string][], outro: string) -> string`: líneas `Etiqueta: valor`, omitiendo valores vacíos o `—`.

- [ ] **Step 1: Write the failing tests** in `scripts/a-medida.test.mjs`. Importan `../dist/a-medida-core.js`. Asserts:
  - `destinationForTrip('maldivas-2027-03-28') === 'maldivas'`, `destinationForTrip('hossegor') === null`.
  - `presetFromUrl('?grupo=empresa&destino=fuerteventura','grupo')` da `{first:'empresa', destination:'canarias'}`; `presetFromUrl('?grupo=<script>','grupo').first === null`.
  - `clampCount('') === 10`, `clampCount('1') === 2`, `clampCount('500') === 200`, `clampCount('12.7') === 12`.
  - `lineup(30)` da `{figures:24, extra:6}`.
  - `fieldProblem({type:'email',required:true,value:'qa@example'})` contiene «Revisa el correo».
  - `whatsappText('Hola', [['Grupo','Empresa'],['Dónde','—']], '¿Propuesta?')` da `'Hola\nGrupo: Empresa\n¿Propuesta?'`.
- [ ] **Step 2:** `node --test scripts/a-medida.test.mjs` → FAIL (no existe el módulo).
- [ ] **Step 3:** Implementar `dist/a-medida-core.js` con esas firmas (ESM, sin DOM).
- [ ] **Step 4:** `node --test scripts/a-medida.test.mjs` → PASS. Añadir `a-medida-core.js` y `a-medida.js` a los `node --check` de `scripts/check.mjs`.

### Task 2: Billete de Grupos y empresas (HTML, CSS, comportamiento)

**Files:**
- Rewrite: `dist/grupos-y-empresas/index.html`, `dist/a-medida.css`, `dist/a-medida.js`
- Modify: `dist/analytics.js` (PLACES), `scripts/analytics-browser.test.mjs` (PLACE_CASES)

**Interfaces:**
- Consumes: Task 1.
- Produces, contrato `data-*` que también usa Task 3:
  - `form[data-builder][data-wa-intro][data-wa-outro]` y `fieldset.am-step[data-step=n]`.
  - Botones `[data-next]`, `[data-prev]`, `[data-goto=n]` y `[type=submit]`.
  - Respuestas: `input[data-sum=clave]`. Teselas: `label.am-tile > input + .am-tile-name` y `data-key` en el `input`.
  - Resumen: `[data-sum-out=clave]`; filas `[data-sum-row=clave]`; `[data-wa="Etiqueta"]` para textos libres que van a WhatsApp.
  - Cambios según la respuesta: `[data-varies]` (JSON clave→texto), `[data-varies-placeholder]` y `[data-optional-for="clave clave"]`.
  - Contador `[data-counter]` con `[data-step-by=±1]`; `[data-lineup]`; `<symbol id="am-surfer-long|short">`.
  - Puertas `a.am-door[data-door=NOMBRE][data-value=clave]`.
  - `.am-whatsapp`, `[data-done]`, `.am-stamp`, `[data-am-bar]`, `[data-today]`.

- [ ] **Step 1:** Test en `scripts/analytics-browser.test.mjs`: añadir `['dist/grupos-y-empresas/index.html', 'a.am-whatsapp', 'registration']` a `PLACE_CASES`. Ejecutar `npm test` → FAIL (no existe el enlace).
- [ ] **Step 2:** Página según el spec: portada con puertas «¿Quiénes sois?» (6), billete con 4 pasos (`id="billete"`), «Para todos los niveles» (las cuatro `levelFigure(n)` de `scripts/surf-levels.mjs` pegadas en el HTML), team building con `learning.webp`, cierre `.hp-close` y barra móvil. Fotos de destino: tarjetas del snapshot en `?w=480&fit=max&auto=format` (El Palmar, Fuerteventura, Marruecos, Senegal, Maldivas).
- [ ] **Step 3:** `dist/a-medida.js` (ESM) con este comportamiento:
  - Pasos de uno en uno, con validación por paso usando `fieldProblem`.
  - Progreso con `aria-current="step"` y anuncio «Paso n de 4».
  - Resumen y WhatsApp actualizados en cada cambio; contador y fila de surfistas.
  - Presets de URL y puertas; textos que cambian según la respuesta.
  - Envío de vista previa: sello y `[data-done]`, con el foco ahí.
  - Barra móvil con `IntersectionObserver`.
  - Sin animaciones si el usuario pide movimiento reducido.
- [ ] **Step 4:** `dist/analytics.js`: `['.am-whatsapp', 'registration']` justo después de `['.rg-whatsapp', 'registration']`.
- [ ] **Step 5:** Completar la página con la cadena del build (menú, robots, datos estructurados, analítica) y ejecutar `npm test` y `npm run check` → PASS.

### Task 3: Billete de Organiza tu propio viaje

**Files:**
- Rewrite: `dist/organiza-tu-viaje/index.html`
- Modify: `dist/a-medida.css` (solo lo propio: «Así podría ser un día»)

**Interfaces:**
- Consumes: el contrato `data-*` de Task 2 y `presetFromUrl(search,'haces')`.

- [ ] **Step 1:** Página según el spec:
  - Puertas «¿Qué haces tú?» (8).
  - Pasos: Qué haces · Tu comunidad · Tu idea · Tú. El título de la matriz dice «Viaje de surf con @cuenta».
  - «Así podría ser un día»: tres filas; la del medio usa `data-varies` según la especialidad.
  - Ejemplo de la idea con `data-varies-placeholder`.
- [ ] **Step 2:** Completar con la cadena del build. `npm test` y `npm run check` → PASS.

### Task 4: Accesos desde el resto de la web

**Files:**
- Modify:
  - Generadores: `scripts/render-trips.mjs` (bloque `group-fit`), `scripts/legal.mjs` (`siteFooter`) y `scripts/llms.mjs`.
  - Plantillas estáticas: `dist/viajes/index.html` (`.ct-help` y `#catalog-empty`), `dist/preguntas-frecuentes/index.html` (dos `<details>` en `#grupo`) y `dist/index.html` (franja antes de `.hp-close`).
  - Estilos: `dist/homepage.css` (franja de la home).
  - Comprobación: `scripts/check.mjs`.
- Regenerate: `dist/viajes/*/index.html` e `dist/inscripciones/*/index.html` de los viajes del snapshot, más los pies de todas las páginas estáticas.

- [ ] **Step 1:** Prueba en `scripts/check.mjs`. Por cada viaje publicado, su ficha enlaza a `/grupos-y-empresas/?destino=${slug}#billete`. Además, todas las páginas con `lst-footer` enlazan a `/grupos-y-empresas/` y `/organiza-tu-viaje/`. Ejecutar `npm run check` → FAIL.
- [ ] **Step 2:** Añadir los accesos:
  - Ficha: un enlace de texto en `group-fit`.
  - Pie: los dos enlaces tras «Viajes».
  - Catálogo: una frase con enlace en `.ct-help` y otra en `#catalog-empty`.
  - FAQs: «¿Organizáis viajes para grupos, empresas o colegios?» y «¿Puedo organizar un viaje con mi comunidad?».
  - Home: «¿Venís en grupo o tienes comunidad?» con dos billetes-puerta.
  - `llms.txt`: las dos páginas.
- [ ] **Step 3:** Regenerar fichas e inscripciones con el snapshot y la cadena de `check.mjs`. Reaplicar `applyStructuredData` a las FAQs y el pie a las páginas estáticas, y regenerar `trip-bundle.css` si cambió `home.css`.
- [ ] **Step 4:** Ejecutar `npm test` y `npm run check` → PASS. Después, build completo en una carpeta temporal (`node scripts/build.mjs --out=<tmp>` y `node scripts/check.mjs --dir=<tmp>`) → PASS.

### Task 5: Revisión en el navegador

- [ ] **Step 1:** En móvil (375×812) y escritorio (1024), en las dos páginas:
  - Puertas → paso 2; validación; contador y fila de surfistas; destinos con foto.
  - Matriz y WhatsApp con las respuestas; sello al enviar, sin ninguna petición POST.
  - Barra móvil; sin desplazamiento lateral; sin errores en consola.
- [ ] **Step 2:** Ver los accesos: ficha (con `?destino` marcando el destino), catálogo, pie, FAQs y home.
- [ ] **Step 3:** Dejar abierto `http://localhost:4191/grupos-y-empresas/` para el usuario.
