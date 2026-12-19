# Let's Surf Together — home y viajes

Estado operativo 24/10/2026: web estática Node en Vercel `lts-laura-moreno-ferre/lst`, salida `dist/`; Sanity `q5bj2rn2/production`. [Guía actual de edición y publicación](docs/guia-cliente.md). Canal comercial actual: solo WhatsApp; Google Forms retirado de la web, los PDF activos y Studio. Los apartados de revisiones siguientes conservan el historial; sus pendientes antiguos no describen necesariamente el estado actual.

Implementación local 25/10/2026: añadidas inscripciones Brevo en `/inscripciones/{slug}/`, con el mismo formulario para todos los destinos y categorías por fecha. Las consultas por WhatsApp se conservan. Esta integración y el campo opcional de Studio todavía requieren publicar el código; la descripción de «solo WhatsApp» anterior corresponde al despliegue previo. [Uso, validación y límites](docs/qa/2026-10-25-brevo/README.md).

Proyecto independiente de Travelhood. Web estática con la home, Conócenos, la guía de niveles y fichas de viaje publicadas desde Sanity. Mantiene los logos originales, Aura, Work Sans, Space Mono y los colores de LST (#EA5934 / #FFFAE7 / #1B1B1B), a partir del cuestionario y los materiales del cliente.

## Ejecutar y editar

Requiere Node.js 20 o posterior, sin instalar dependencias.

```sh
npm run build
npm run check
npm run dev
```

Abrir http://localhost:4175. `npm run dev` conserva una previsualización local de promociones si existe `artifacts/local-trip-preview.json` (copia privada de los borradores preparados). Regenera las cuatro vistas desde las plantillas actuales en cada petición y no escribe en `dist` ni en Sanity. Sin esa copia usa `dist`. `npm run preview` sirve exactamente `dist`, y `npm run build` sigue leyendo solo documentos publicados. El snapshot de desarrollo se identifica como `sanity-local-preview`; no debe usarse como fuente de publicación. El servidor entrega Content-Type y evita caché. La home se edita en dist/index.html. Las páginas de viaje, catálogo, niveles y tarjetas de home se generan desde Sanity publicado mediante `scripts/build.mjs` con `npm run build`. Las salidas HTML se versionan para despliegue estático. El comprobador verifica que no estén desactualizadas.

## Dominio e indexación

El build decide el dominio público y si los buscadores pueden indexar, según dos variables de entorno (ver `scripts/site-meta.mjs`):

- `SITE_URL`: dominio definitivo, por ejemplo `https://www.letsurftogether.com`. Sin ella se usa la URL de pruebas.
- `SITE_INDEXABLE=1`: abre la indexación. Exige `SITE_URL` con el dominio definitivo; el build falla si apunta a `*.vercel.app`.

Sin variables (local, previsualizaciones y el `dist` versionado) todo queda en `noindex` y `robots.txt` bloquea el rastreo. Para el lanzamiento, definir ambas solo en el entorno **Production** de Vercel y redesplegar. El build escribe `canonical`, `og:url`, `robots.txt` y `sitemap.xml`; las inscripciones y los avisos de viaje no publicado nunca se indexan, y las URLs fechadas apuntan como canónica a la ficha principal. `npm run check` comprueba que todo coincide con las variables del entorno donde se ejecuta.

Además, cada página que es su propia canónica lleva un bloque `<!-- seo:start -->…<!-- seo:end -->` generado por `scripts/structured-data.mjs`: etiquetas Open Graph que falten (imagen por defecto `assets/og-default.jpg`) y JSON-LD con `Organization`, `WebSite`, `TouristTrip` con ofertas por salida, `BreadcrumbList` y `FAQPage`. Inscripciones, URLs fechadas y avisos no lo llevan. Con la indexación abierta el build escribe además `llms.txt` (`scripts/llms.mjs`): un resumen en texto para asistentes de IA con qué es LST, los viajes publicados con fechas, niveles y precio, y las páginas de referencia. `npm run check` exige que las páginas escritas a mano no pasen de 60 caracteres de título ni de 160 de descripción. `vercel.json` redirige (301) las URLs de la web WordPress anterior y fuerza la barra final.

## Caducidad de salidas

El build cierra las salidas cuya fecha de inicio ya ha llegado (día en Madrid): desaparecen de la home, el catálogo y la inscripción, y un viaje sin fechas futuras pasa a «Próximamente» conservando su URL. `.github/workflows/daily-rebuild.yml` lanza un build de producción cada noche; requiere el secreto de repositorio `VERCEL_DEPLOY_HOOK_URL` (un deploy hook de Vercel para la rama de producción, el mismo que usa el webhook de Sanity).

## Analítica

GA4 y un informe de Data Studio propios de LST. Eventos, anuncios y panel: `docs/superpowers/specs/2026-11-22-auditoria-analitica-panel-design.md` (la sección «Cambio de rumbo» manda sobre el resto). Rutina del informe mensual: `docs/informe-mensual.md`.

- **Activación:** `GA4_MEASUREMENT_ID` (`G-…`) solo en el entorno **Production** de Vercel. Sin la variable el build no inyecta ni GA4 ni el aviso de cookies. Nada se carga de Google hasta que la visita acepta.
- **En cada evento**: `page_type`, `destination_slug` (si la página es de un viaje) y `traffic_type`. Es `external` solo en el dominio de `SITE_URL`; en cualquier otro dominio es `developer` y lleva `debug_mode`.
- **El `page_view` llega sin ellos.** GA4 convirtió la etiqueta de Google de este ID en un contenedor de Tag Manager (GTM-KWPZRLHS) cuya etiqueta se activa al iniciar la página, envía su propia vista de página e ignora lo que añade el `gtag('config')` de la web («Ignorar instancias duplicadas de configuración en la página»). Pausar esa etiqueta deja la web sin medir nada (probado el 26/11/2026 y deshecho). Por eso la vista de una ficha o de su inscripción se cuenta con `trip_page_view`, un evento propio que la web envía una vez por página y que sí lleva el viaje: `page_type=trip` en la ficha y `page_type=registration` en la inscripción. Para mirar páginas sin viaje (home, catálogo…) sirve el `page_view` de GA4 por URL o título.
- **Eventos:** `trip_page_view`, `whatsapp_click`, `registration_click`, `dates_open`, `pdf_click`, `registration_step`, `generate_lead` (solicitud aceptada), `registration_error`, `level_test_complete`, `social_click`, `partner_click`, `video_play`, `team_member_click` y `team_trip_click`.
- **Visitas del equipo:** abrir una vez en cada dispositivo `https://<dominio>/?equipo=1` y aceptar el aviso. Desde entonces ese navegador sale como `traffic_type=internal` durante un año. `?equipo=0` lo deshace. El parámetro se quita solo de la dirección, para que nadie comparta el enlace marcado al copiarla.
- **Botones:** `cta_location` sale de una tabla fija de once lugares en `dist/analytics.js` (`header`, `reserve`, `departure`, `mobile_bar`, `trip_info`, `registration`, `levels`, `help`, `faq`, `closing`, `footer`). Al añadir un botón de WhatsApp, inscripción, fechas o PDF hay que darle una entrada: `scripts/analytics-browser.test.mjs` falla si alguna página publicada tiene un botón sin clasificar, sin evento o en un lugar distinto del documentado; solo corre con `npm test`, no en el despliegue de Vercel.
- **Inscripción:** `dist/registration.js` avisa con hechos, nunca con mensajes ni datos del formulario: cada paso alcanzado por primera vez (`registration_step`, pasos 2 a 5), el envío aceptado como `generate_lead` con la salida elegida (`trip_id`: el viaje más la fecha de inicio, por ejemplo `maldivas-2027-03-21`, tomada de `data-departure-start`) y el envío fallido (estado HTTP, si Brevo señaló campos, tipo de error). Si Brevo rechaza un campo, `registration_error` lleva además `error_field` con el nombre del campo en el formulario (`EMAIL`, `WHATSAPP`, `FECHADENACIMIENTO`…), sacado de una lista cerrada en `analytics.js`; nunca lo escrito. Brevo a veces nombra el campo solo al principio de su mensaje («WHATSAPP: revisa los datos…»); el formulario lo reconoce igual, lleva a la persona a ese campo y le explica qué revisar.
- **Test de nivel:** `dist/home.js` y `dist/levels.js` avisan del nivel cuando el test da un resultado por respuestas (`level_test_complete`); elegir el nivel a mano o recuperar uno guardado no cuenta.
- **Comunidad:** los enlaces a Instagram y al grupo de WhatsApp se reconocen por su dominio y salen como `social_click`, aparte de los contactos por WhatsApp con el equipo.
- **Marcas:** cada enlace a una marca lleva `data-partner` con su identificador de Sanity (`iati`, `holafly`, `deeply`, `station_skate`) y sale como `partner_click` con `partner`. En GA4 es la dimensión personalizada «LST marca» (19/12/2026) y en Data Studio se ve en la página «Marcas colaboradoras». Una marca nueva aparece sola con su identificador.
- **Equipo:** los enlaces a la ficha de alguien llevan `data-team-member` con su identificador (la dirección de su ficha) y salen como `team_member_click` con `team_member`. El paso de «Equipo» o de una ficha a un viaje sale como `team_trip_click`, con el viaje en `destination_slug`; el Instagram de una persona, como `social_click` con `link_type=team_instagram`. En las fichas, `team_member` acompaña a todos los eventos. El primer toque en el móvil solo enseña a la persona y no cuenta. En GA4 es la dimensión personalizada «LST persona».
- **Vídeos:** `dist/voces.js` avisa cuando alguien abre un vídeo o pasa al siguiente (`video_play`, con `video`: el identificador de `scripts/voices.mjs`). Para verlo por vídeo en GA4 hay que crear la dimensión personalizada de `video`; hasta entonces solo se ve el total. El botón del reproductor que lleva al formulario cuenta como `registration_click` en `trip_info`.
- **Procedencia:** mientras la visita no elige en el aviso, `analytics.js` anota en `sessionStorage` (`lst-entry`) las etiquetas `utm_*` y el sitio externo de llegada. Si acepta en una página posterior, GA4 las recibe en `page_location` y `page_referrer`; al aceptar o rechazar, la anotación se borra (también si la elección se hizo en otra pestaña: se borra en la siguiente página).

## Estructura

- dist/index.html: home comercial. `scripts/render-home-trips.mjs` genera desde Sanity publicado los billetes de viaje, la próxima salida, las cifras, la barra móvil y los destinos del hero (regiones `home-*`).
- dist/conocenos/index.html: presentación, historia y forma de viajar de LST.
- dist/about.css: composición responsive de Conócenos, con cabecera y navegación compartidas.
- scripts/check-about.mjs: comprobaciones opcionales de navegador para Conócenos y sus entradas.
- dist/prepara-tu-viaje/index.html y dist/prepara.css: seguro, internet, neopreno y surfskate, con los descuentos de las marcas con las que colabora Lucas.
- studio/schemaTypes/partner.ts y scripts/partner-rules.mjs: ficha «Marca colaboradora» del Studio y sus reglas, compartidas con el build.
- scripts/partners.mjs: convierte las fichas publicadas en lo que necesitan las páginas. Una ficha con un error se omite con un aviso; nunca detiene la publicación de los viajes. `npm run check` exige `rel="sponsored noopener"` en cada enlace.
- scripts/render-partners.mjs: escribe las marcas entre los marcadores `partner…:start/end` de «Prepara tu viaje», las preguntas frecuentes y las condiciones.
- studio/schemaTypes/person.ts y scripts/person-rules.mjs: ficha «Persona del equipo», la lista «Quién va» de cada salida y sus reglas, compartidas con el build.
- scripts/people.mjs: convierte las fichas publicadas en lo que necesitan las páginas. Una ficha con un error se omite con un aviso; nunca detiene la publicación de los viajes.
- scripts/render-team.mjs: escribe `/equipo/`, `/equipo/<persona>/`, el bloque «Quién viene contigo» de los viajes y las regiones `team-…:start/end` de «Conócenos» y las preguntas frecuentes. El enlace «Equipo» va en el menú principal (tras «Conócenos»), en el menú sin JavaScript y en el pie. Sin nadie publicado no existen ni esas páginas ni esos enlaces.
- scripts/team-photo.mjs: encuadres de cara y de imagen para compartir.
- dist/equipo.css y dist/equipo.js: portada del equipo y fichas.
- scripts/team-cutouts.mjs y scripts/team-cutouts.swift: recortes de las personas para la portada. `npm run equipo:recortes` (solo en macOS, con las herramientas de Xcode) lee las fichas publicadas y escribe `dist/assets/equipo/recortes/`; hay que versionar el resultado. Con `-- --borradores` lee las personas de la previsualización local y escribe en `artifacts/`, que no se versiona. Sin recorte, la portada funciona igual, con el nombre sin pasar por detrás de la persona.
- scripts/voices.mjs: vídeos de viajeros y película del viaje: frases literales, en qué página sale cada uno y el botón de cada vídeo. La home los recibe entre los marcadores `home-voices` y `home-film`; la ficha, en el bloque «Puedes venir por tu cuenta» (en lugar de la opinión escrita) y encima de «Reserva tu plaza».
- dist/voces.css y dist/voces.js: estilos (desde móvil), banda de la película y reproductor a pantalla completa con mandos propios. En móvil se pasa de persona deslizando a los lados y se cierra deslizando hacia abajo. Solo se mueve la película: muda, carga al llegar a la pantalla, da vueltas mientras se ve y tiene botón de parar. Con movimiento reducido o ahorro de datos queda la foto. Ningún vídeo con sonido se descarga hasta que alguien lo toca.
- dist/assets/voces/: foto de cada persona, un fotograma entero y sin subtítulos del vídeo original: `<id>.avif` (1080×1920), `<id>-720.avif` (720×1280) y `<id>.jpg` (720×1280, para navegadores sin AVIF). La banda de la película, `asturias-plano` (1920×1080) y `asturias-plano-movil` (984×1080), va en `.avif`, `.jpg`, `-hevc.mp4` y `.mp4`.
- Vídeos con sonido: no están en Git. Van al bucket `lst-descargas`, carpeta `videos/`, y se sirven por `/descargas/videos/`. Cada persona lleva dos archivos verticales de 1080×1920: `<id>-hd-hevc.mp4`, el que reciben casi todos los móviles y ordenadores, y `<id>-hd.mp4` (H.264) para el resto. La película lleva tres: `asturias-2026-hd-hevc.mp4`, `asturias-2026-movil-hevc.mp4` (1280×720) y `asturias-2026-hd.mp4`. Cortar siempre desde el original, en dos pasadas y con la tasa que pida cada vídeo: entre 1.800 y 3.000 kbps en HEVC y entre 2.400 y 4.200 en H.264. Con menos, la piel y el pelo se ven borrosos.
- dist/niveles/index.html: guía estática de los cuatro niveles, autonomía y orientación.
- dist/levels.css: estilos de la guía; reutiliza la cabecera y los tokens compartidos.
- dist/levels.js: destacado manual del nivel, filtros de viajes e historial.
- scripts/render-level-trips.mjs: bloque de viajes de la guía generado desde Sanity publicado.
- dist/styles.css: estilos y tokens originales compartidos.
- dist/homepage.css: diseño comercial de la home (desde móvil): hero, cifras, billetes de viaje, pasos de reserva y barra fija.
- dist/home.js: palabra rotatoria del hero, filtros por nivel de los billetes y test de nivel.
- dist/mobile.css: composición de la home desde teléfono, con mejoras para pantallas mayores.
- dist/app.js: menú móvil y pestañas de nivel.
- scripts/sanity.mjs y scripts/sanity-trips.mjs: lectura y adaptación del catálogo publicado.
- dist/catalog-snapshot.json: salida generada de esa lectura; no editar como fuente de datos.
- scripts/check-sanity-browser.mjs: comprobaciones de navegador de viajes con datos aislados de prueba.
- scripts/render-trips.mjs: plantilla común para páginas independientes.
- dist/viajes/*/index.html: fichas publicadas y avisos de compatibilidad de URLs históricas.
- dist/trip.css: diseño de detalle desde móvil, barra inferior y ficha lateral de escritorio.
- dist/trip.js: galería horizontal, popup de fechas, teclado, bloqueo de scroll y retorno del foco.
- scripts/trip-model.mjs: rango fijo del viaje, salidas, precios y mensajes por fecha.
- scripts/trip-model.test.mjs: pruebas de fechas únicas/múltiples, niveles y consultas.
- dist/assets/: material documental de LST, logos sin modificar y fuentes locales.
- docs/content-inventory.json: datos comerciales, fuentes y pendientes.
- docs/asset-provenance.json: procedencia del material visual.
- docs/propuesta.md: decisiones de diseño de cada revisión.

## Rutas

- /conocenos/

- /niveles/
- /prepara-tu-viaje/
- /equipo/ y /equipo/<persona>/ (solo con personas publicadas en Sanity)

- /viajes/el-salvador/
- /viajes/asturias/
- /viajes/azores/
- /viajes/euskadi/
- /viajes/marruecos/
- /viajes/cadiz/

Todas las tarjetas de la home enlazan a la página correspondiente. «Ver viaje» y «Ver destino» navegan dentro de la web; WhatsApp queda en las páginas de detalle y en los puntos de ayuda de la home. Se han retirado los paneles de detalle de las revisiones anteriores.

## Menú «Viajes» y viajes a medida · 26/11/2026 (rama `development`)

Propuesta del cliente (PDF «Propuesta de menú y formularios»), en versión de un solo nivel:

- **Menú:** «Ver viajes» pasa a ser el botón **Viajes**, que abre *Viajes organizados* (`/viajes/`), *Organiza tu propio viaje* y *Grupos y empresas*. El marcado sale de `scripts/site-nav.mjs`: las fichas y las inscripciones lo pintan al generarse, y las páginas escritas a mano de `dist/` lo llevan ya puesto (`applyTripsMenu`, idempotente). Estilos al final de `dist/home.css` (tras editarlo, regenerar `trip-bundle.css`); comportamiento en `dist/app.js`. En el móvil el enlace corto «Ver viajes» de la cabecera sigue llevando al catálogo de un toque.
- **Páginas nuevas:** `/organiza-tu-viaje/` (creadores y especialistas) y `/grupos-y-empresas/`. Diseño en `docs/superpowers/specs/2026-11-26-viajes-a-medida-embudo-design.md`.
  - **El formulario es la portada:** en el móvil empieza en la primera pantalla, bajo el titular; tres pasos que cambian en el mismo sitio. Debajo, solo confianza (team building para empresas con `data-for`, niveles, destinos con fotos reales, dudas) y un cierre que vuelve al formulario (`data-to-form`) o a WhatsApp. `?destino=<viaje>` escribe «Nos interesa …» en «¿Algo más?».
  - **El billete:** cuatro pasos dentro de un billete sobre el mar, con su matriz escribiéndose a cada respuesta, taladros de avance, la fila de surfistas de /niveles/ y el sello «Solicitado».
  - **Archivos:** `dist/a-medida.css`, `dist/a-medida.js` (comportamiento, por atributos `data-*`) y `dist/a-medida-core.js` (lógica pura, probada en `scripts/a-medida.test.mjs`).
  - **Enlaces con respuesta marcada:** `?grupo=empresa` y `?haces=yoga` marcan el primer paso; `?destino=<viaje>` marca el destino.
  - **GA4:** su `page_type` es `custom_groups` y `custom_creators`; el «Mándanos esto por WhatsApp» del billete (`.am-whatsapp`, con las respuestas en el mensaje) cuenta como `registration`.
- **Accesos:**
  - Ficha de viaje, en «Puedes venir por tu cuenta»: enlace a grupos con el destino ya marcado.
  - Catálogo: en la ayuda y en el aviso sin resultados.
  - Pie de todas las páginas.
  - Dos preguntas en FAQs («Ir en grupo»).
  - Franja de dos puertas en la home, antes del cierre.
  - `llms.txt`.
  - `scripts/check.mjs` falla si falta alguno.
- **Formularios en vista previa:** validan cada paso y enseñan el gracias con el sello, pero **no envían nada** (lo dice el propio mensaje). Antes de publicarlos en `main` falta:
  - el correo de destino que confirme LST;
  - crear los dos formularios en Brevo y conectarlos, como la inscripción;
  - el aviso automático a quien escribe;
  - un evento propio por formulario en GA4;
  - una línea en `/privacidad/` que cubra estas consultas.

## Datos y estados comerciales

Solo El Salvador tiene una salida futura con datos verificados: 25/10–01/11/2026, siete noches, niveles II–III con autonomía y tarifa general de 1.499 € por persona en habitación compartida. Programa y dossier revisados el 09/10/2026. Disponibilidad por consultar; no se anuncian plazas restantes ni early bird sin confirmar su vigencia.

Asturias es la demo solicitada para presentar al cliente: dos salidas (06–08/11 y 20–22/11/2026), 349 € por persona, dos noches, todos los niveles y programa/inclusiones de demostración. Por petición expresa, la interfaz las presenta igual que una salida confirmada, sin etiquetas de muestra. `demoData` conserva internamente la procedencia y los campos que se sustituirán antes del lanzamiento; no son nuevas fechas comerciales verificadas.

Azores, Euskadi, Marruecos y Cádiz tienen páginas completas de destino con próximas fechas y programa pendientes; sus niveles están configurados como I–IV. Los recuerdos de viajes anteriores y sus fotos se presentan como tales. Sus servicios, alojamientos y precios anteriores no se trasladan a la nueva oferta. Para activar una salida real, actualizar el estado y todos los datos confirmados en data/trips.json y reconstruir las páginas. El sitio no se actualiza automáticamente.

## Un programa y un rango fijo por viaje

Cada viaje define un único `levels` (rango fijo de valores 1–4), requisito de autonomía, programa e inclusiones. Todas sus `departures` comparten ese rango e itinerario. Las fechas solo pueden variar en precio/promociones, disponibilidad, capacidad, pago y dossier. No se admiten niveles, requisitos ni programas propios de una salida: el adaptador rechaza esos datos para evitar mezclar ofertas.

Marruecos I–II (`/viajes/marruecos/`, 17–24 enero 2027) y Marruecos avanzado III (`/viajes/marruecos-avanzado/`, 24–31 enero 2027) son dos viajes independientes. Maldivas II–III mantiene sus dos fechas y un solo programa. La agrupación de documentos antiguos exige igualdad de rango, requisitos y contenido del programa. Los documentos con URL propia mantienen su identidad; las URLs fechadas ya publicadas siguen abriendo el viaje correspondiente, también en las inscripciones.

El detalle muestra el rango en portada, un bloque de requisitos y el programa visible antes de las inclusiones. Solo los viajes con varias fechas abren «Elegir fecha». El selector conserva precios, disponibilidad, condiciones y PDF por fecha, con alternativa nativa sin JavaScript. Galería, foco, WhatsApp e inscripciones Brevo se conservan.

[Alcance y validación de este cambio](docs/qa/2026-10-25-programa-unico/README.md). Las revisiones anteriores de este README son históricas y pueden describir modelos retirados.

## Consulta y reserva

El único canal comercial es WhatsApp, con enlaces wa.me y mensajes contextualizados. No hay formularios, campos de email, mailto, envío automático, pagos online, CRM, almacenamiento ni registro de intereses. «Consultar plaza», «Consultar destino» y «Consultar por WhatsApp» inician una conversación; no suscribe a avisos automáticos. El visitante decide si edita y envía el mensaje.

Se conserva +34 648 18 92 57, el teléfono publicado por LST, pendiente de confirmación del cliente como receptor definitivo. La plaza se confirma con el equipo según las condiciones del viaje; abrir WhatsApp no constituye una reserva. No se prometen tiempos de respuesta, un depósito universal ni condiciones de cancelación no verificadas.

## Móvil y validación

La home ofrece tarjetas más compactas, acciones de al menos 44 px y niveles distribuidos en dos columnas en teléfono. Los detalles muestran destino, fecha y nivel en la portada de la salida confirmada; el precio y la consulta se mantienen accesibles en la barra inferior. El contenido sigue en una columna, con programa y dudas desplegables, galería deslizable y fotos ampliables. La zona inferior respeta safe-area-inset-bottom. A partir de 1000 px se usa una ficha lateral de consulta.

npm test comprueba niveles por defecto, restricciones explícitas, fechas únicas y múltiples, precios y mensajes de consulta. npm run check valida las nueve páginas, enlaces locales entre páginas y anclas, imágenes y fuentes, contactos contextuales, contenido de demo y estados pendientes, noindex y sintaxis de JavaScript. La revisión 10 se comprobó en navegador a 320, 390, 768, 1024 y 1440 px, con navegación home–viaje–calendario, menú, niveles, galería, retorno del foco y dudas.

La revisión 11 se comprobó en navegador a 320, 390, 768 y 1440 px: gesto horizontal real en la galería móvil, botones y teclado, retorno del foco, apertura y cierre de varias fechas, dos enlaces de WhatsApp independientes interceptados sin contactar al equipo, niveles, posición del dossier y ausencia de desbordamiento horizontal.

La revisión 12 se comprueba a 320, 390, 768 y 1440 px: popup, foco y teclado, retorno a la posición de lectura, lista larga de fechas, consulta independiente de cada fecha, gesto horizontal de fotos, etiquetas sin flechas en móvil e inclusiones fijas. WhatsApp se intercepta durante las pruebas, sin contactar al equipo.

El efecto sobre ventas requiere medición en producción. La propuesta permanece privada y con noindex,nofollow. Esta fase inicial no añadía CMS, automatizaciones ni políticas legales, y no se trasladan datos legales privados del cuestionario.

## Revisión 13 · WhatsApp y legibilidad móvil

La navegación se despliega hasta 999 px y contiene «Consultar por WhatsApp», con el mismo teléfono y mensaje general de la cabecera. Desde 1000 px se conserva el acceso de escritorio. El botón precede al menú en el orden de teclado; Escape, la salida del foco y la navegación cierran el panel.

Los destinos pendientes de la home usan «Ver destino»; sus fichas usan «Consultar destino». Las notas, fechas, estados y condiciones de precio tienen tamaños diferenciados de 12–14 px. La barra de consulta reserva su altura real; pasa al flujo al superar el 25 % de la altura visible para permitir leer con texto ampliado. El selector conserva sus consultas por fecha y desplaza todo el panel cuando su cabecera y ayuda no dejan espacio suficiente para la lista.

La evidencia, límites, capturas antes/después y ejecución opcional del comprobador de navegador están en [el informe de revisión](docs/qa/2026-10-12-whatsapp/README.md). No se añaden dependencias al proyecto.

## Revisión 14 · experiencia y presentación de LST

La apertura conserva «Surfear juntos sabe mejor» y añade una frase sobre aprendizaje, grupo, descubrimiento y acompañamiento. «Así viajamos con LST» concreta la experiencia; «Todo empezó en Marruecos» conserva el origen de Lucas y lo enlaza con «Hoy, un equipo que viaja contigo». La firma «Nos vemos en el pico» se mantiene.

Las fichas dejan de repetir el origen. Las dos salidas con fecha usan `team.title` y `team.text` de `data/trips.json`, limitados a las funciones ya descritas en cada programa. El generador usa un texto de consulta si no hay equipo documentado; en los cuatro destinos pendientes no atribuye un equipo ni servicios al próximo viaje. No se alteran escenarios, fechas, precios, inclusiones o consultas.

Fuentes, texto final, datos de equipo pendientes y validación de esta revisión: [informe de presentación](docs/qa/2026-10-12-presentacion/README.md). El inventario conserva la trazabilidad del cuestionario y los textos específicos.

## Revisión 15 · comunidad y prueba social

La experiencia empieza por la duda de llegar por tu cuenta. Dos extractos breves aportan evidencia distinta dentro del bloque existente: Laura sobre viajar sin compañía, con su contexto de Marruecos, y Ainhoa sobre aprender mediante correcciones en vídeo. Su reseña no indica destino y solo aparece en la home. La foto de surfskate se identifica como Cádiz, 2024; el relato de cultura y paisajes se presenta como recuerdo de Laura.

La ficha de Marruecos conserva únicamente la voz correspondiente a ese destino y añade contexto histórico al extracto. Se reconstruyen las seis fichas; las otras cinco producen HTML idéntico. Datos provisionales, WhatsApp, equipo, fotografías, marca y cambios anteriores se conservan. [Selección, fuentes, texto final, capturas y validación](docs/qa/2026-10-12-comunidad/README.md). No se ha publicado ni hecho push.

## Revisión 16 · respeto al lugar y al océano

«El lugar también importa» añade un único bloque breve al cierre de la presentación de LST. Recupera el respeto al océano, a los surfistas locales y a sus costumbres como principios de marca. No modifica las fichas ni sus datos provisionales.

Las fuentes antiguas publican recogidas de plásticos, una colaboración con Universal Plastic y una aportación del 3 % por reserva. No se ha acreditado su vigencia ni ejecución en las fuentes disponibles. El inventario distingue publicación documentada de acción verificada y contiene tres textos concretos para revisión, con la confirmación necesaria para cada uno. [Texto, fuentes, pendientes y validación local](docs/qa/2026-10-12-responsabilidad/README.md).

## Revisión 17 · equilibrio visual y lectura

Se conserva la portada de la home y el orden de las siete páginas. Las fotos de grupo y aprendizaje recuperan su encuadre; Azores y Cádiz separan la imagen del título. Asturias y Euskadi ajustan únicamente su portada móvil. Tarjetas, precios y encabezados del programa admiten texto ampliado sin solaparse. Se conservan los textos revisados, datos provisionales, fuentes, logos, colores e interacciones.

`heroLayout: "group"`, `heroPositionMobile` y `heroMinHeightMobile` son campos visuales opcionales de `data/trips.json`, consumidos por el generador. No describen servicios ni cambian estados comerciales.

[Comparación antes/después, decisiones conservadas, archivos y validación local](docs/qa/2026-10-12-equilibrio/README.md). No se ha hecho commit, push, publicación ni despliegue.

## Revisión 18 · integración final independiente

Revisada la home y las seis fichas sobre la candidata anterior sin commit. No se observaron regresiones que requirieran cambios de producto. `npm run build`, `npm test` y `npm run check` pasan; se añaden pruebas actuales en Chromium, 140 vistas en los cinco anchos solicitados con pantalla baja/texto ampliado, recorridos por los seis destinos y revisión independiente de contenido. Las consultas se interceptan localmente.

[Tabla de comprobaciones, capturas, versión, alertas contrastadas y límites](docs/qa/2026-10-12-final/README.md). Se conservan los datos provisionales y el historial. El cierre de esta fase no valida un lanzamiento: datos definitivos, contenido pendiente, migración de URLs, indexación y medición quedan anotados para una fase posterior.

## Revisión 19 · cabecera fija

La cabecera de la home permanece fija en móvil y escritorio. Conserva la transparencia al inicio de la portada y muestra fondo crema, logo oscuro y acceso de WhatsApp naranja desde el primer desplazamiento. La separación de las anclas se calcula con la altura real de la cabecera para mantener visibles las secciones con texto ampliado.

Validación sobre la base `d9b7201`: build, tests y check pasan. Chromium comprobó 16 vistas entre 320 y 1440 px, incluida pantalla baja y texto al 200 %, primer scroll, anclas, menú móvil y regreso arriba. Revisión independiente del diff final sin bloqueos. No se alteran las fichas, los datos de viajes ni sus consultas.


## Revisión 20 · guía de niveles

`/niveles/` se edita directamente en `dist/niveles/index.html`. Presenta Rookies, Aprendices, Riders y Supercracks con anclas nativas, situaciones reconocibles y objetivos de trabajo; distingue técnica y autonomía y orienta a quien duda. No puntúa ni asigna niveles. Reutiliza la cabecera fija y `app.js` sin requerir pestañas en la nueva página.

El calendario y la duda de nivel en la home enlazan a la guía. Su resumen conserva las pestañas y lleva al ancla correspondiente. Las seis fichas actualizan el enlace desde `scripts/render-trips.mjs` y se reconstruyen con `npm run build`. La exploración de viajes continúa en `/#viajes`. Los datos provisionales, consultas comerciales y recursos de marca permanecen intactos.

El comprobador estático exige home, guía y las rutas derivadas de viajes, manteniendo las validaciones anteriores. `scripts/check-levels.mjs` añade navegador opcional con las mismas variables `LST_PLAYWRIGHT_MODULE`, `LST_CHROMIUM_PATH`, `LST_PREVIEW_URL` y `LST_QA_OUTPUT` de los comprobadores existentes. No añade dependencias.

[Texto final, fuentes, capturas, pruebas y revisión independiente](docs/qa/2026-10-12-niveles/README.md).


## Revisión 21 · guía de niveles como página definitiva

La guía se rediseña desde móvil: acceso a los cuatro niveles en la primera pantalla, fichas comparables con «En el agua», «Tu surf» y «Tu siguiente paso», fotografía de surf y una consulta explicada con un ejemplo. Se elimina toda navegación a las páginas antiguas; las fuentes quedan solo en la documentación interna. La técnica y la autonomía se explican por separado, sin asignar niveles ni añadir requisitos de viaje.

Se conservan los enlaces de entrada desde home y fichas, el calendario como exploración y WhatsApp como consulta. El comprobador impide introducir enlaces a contenido externo en esta guía. La evidencia anterior pertenece a la primera versión; [texto, capturas y validación de la versión actual](docs/qa/2026-10-12-niveles-redesign/README.md).


## Revisión 22 · navegación y viajes por nivel

«Niveles» aparece en las cabeceras de home, guía y seis fichas; en teléfono hay un acceso directo visible. Las anclas de nivel destacan la ficha y el índice. La selección describe qué está explorando el visitante, sin evaluar su surf ni asignarle un nivel. Se conserva el destacado nativo sin JavaScript y se respeta movimiento reducido.

Cada nivel enlaza al bloque «Viajes de surf por nivel» o a una consulta contextual por WhatsApp. `npm run build` genera el bloque entre `<!-- level-trips:start -->` y `<!-- level-trips:end -->` desde `data/trips.json`. No editar manualmente ese bloque: fechas, estados, niveles y autonomía siguen las mismas fuentes que las fichas. El resto de la guía se edita directamente en su HTML.

El filtro muestra destinos que declaran el nivel elegido, separando salidas con fecha de destinos por anunciar. El requisito adicional de autonomía queda visible. La selección se guarda únicamente en la URL y funciona al volver atrás o recargar; los enlaces de destino están en el HTML original. Para explorar todas las salidas sigue disponible el calendario de la home.

[Capturas, decisiones de SEO/conversión, pruebas y revisión de la versión actual](docs/qa/2026-10-12-niveles-conversion/README.md). Se conservan datos provisionales y noindex; sin publicación ni push.


## Revisión 23 · tarjetas y jerarquía de consulta

Las tarjetas de nivel separan identidad, descripción, situaciones y siguiente paso. WhatsApp deja de ser un enlace discreto: las cuatro tarjetas ofrecen un botón de contraste alto, icono y etiqueta explícita, junto a la exploración de viajes. El nivel elegido mantiene su destacado también al recibir foco.

Los viajes con fecha quedan visibles; los destinos pendientes pasan a «Otros destinos por anunciar», un desplegable nativo accesible con teclado y sin JavaScript. Su contador sigue el filtro elegido. La ayuda se unifica en el bloque final «¿Encaja tu nivel? Lo vemos contigo», que conserva el contexto del nivel para WhatsApp. [Capturas y validación de la versión actual](docs/qa/2026-10-12-niveles-ajustes/README.md).


## Revisión 24 · destacado breve y acciones compactas

Al activar un nivel del índice, su cabecera se destaca durante 1,1 segundos después de llegar con el scroll y recupera su aspecto habitual. El filtro de viajes conserva su contexto, sin mantener ninguna tarjeta coloreada. Los botones «Ver viajes» y «WhatsApp» comparten fila desde 320 px con áreas de pulsación de al menos 44 px; al ampliar el texto pueden apilarse para conservar legibilidad.

El desplegable «Otros destinos por anunciar» aísla sus estilos de las preguntas frecuentes: título y contador permanecen horizontales y solo gira el icono. [Capturas y comprobaciones de esta revisión](docs/qa/2026-10-13-niveles-pulido/README.md).


## Revisión 25 · tarjetas de viajes de la home

Las seis tarjetas de `/#viajes` muestran fotografía sin etiquetas, destino, fecha o «Próximamente», duración y nivel cuando corresponde. El Salvador conserva la autonomía exigida. Cada tarjeta es un único enlace nativo al detalle con acción de botón naranja y foco de teclado. Se retiran del resumen los precios, descripciones y notas de disponibilidad; permanecen en las fichas.

La home sigue editándose directamente en `dist/index.html`. `dist/home-cards.css` se carga solo allí y limita sus reglas a las tarjetas de `#viajes`; no cambia la portada, la guía con filtros ni las fichas generadas. Las filas móviles de destinos pendientes se apilan al ampliar el texto. `scripts/check-home-cards.mjs` añade validación opcional de navegador con el runtime externo ya utilizado por los otros comprobadores.

[Comparación a 390 y 1440 px, comprobaciones a 320 y 768 px, evidencia y límites](docs/qa/2026-10-13-tarjetas-home/README.md). Se conserva el trabajo previo, incluidos niveles y páginas nuevas. Sin commit, push, publicación ni despliegue.


## Revisión 26 · Conócenos

`/conocenos/` desarrolla la presentación de LST, el viaje de prueba que Lucas propuso a su comunidad en Marruecos, la forma de viajar, el acompañamiento y el respeto al lugar. Se edita directamente en `dist/conocenos/index.html`. Conserva Aura, Work Sans, Space Mono, logos y fotografía documental; usa `styles.css`, `mobile.css` y `app.js`, con estilos propios en `about.css`.

La home conserva un resumen y enlaza desde su presentación, cabecera y pie. La guía de niveles incluye Conócenos en su menú. Las seis fichas enlazan desde acompañamiento y pie; la ficha de Marruecos conserva su testimonio. La antigua referencia general a Sobre LST pasa a la ruta nueva. Los enlaces históricos de destinos se conservan.

No se identifican caras ni se publican cargos o credenciales sin respaldo. La firma de Lucas pasa al relato completo. Recogidas de plásticos, Universal Plastic y 3 % siguen pendientes de confirmación en el inventario. No cambian los datos de viajes, las consultas de WhatsApp ni `noindex,nofollow`.

[Texto final, fuentes, archivos, capturas, comprobaciones y pendientes](docs/qa/2026-10-13-conocenos/README.md). Sin publicación, despliegue ni push.


## Catálogo de viajes · 13/10/2026

`/viajes/` reúne los seis destinos con filtros inmediatos por nivel (Todos, I · Rookies, II · Aprendices, III · Riders, IV · Supercracks) y estado (Todos, Con fecha, Próximamente). Combina ambos filtros, muestra el número de destinos, permite limpiar y ofrece consulta por WhatsApp si no hay resultados. «Con fecha» no indica disponibilidad de plazas.

El HTML de la página se edita en `dist/viajes/index.html`, excepto el bloque `<!-- catalog:start -->` / `<!-- catalog:end -->`, generado por `scripts/render-catalog.mjs` desde `data/trips.json`. Usa `levelsFor` y `tripFacts` del modelo existente: no hay otra lista manual de destinos ni cálculo de disponibilidad. `dist/catalog-filter.js` contiene la lógica pura compartida con los tests; `dist/catalog.js` aplica el filtro sobre los valores resueltos del HTML. `dist/catalog.css` limita sus estilos a esta página.

`?nivel=1`, `2`, `3` o `4` preselecciona el nivel; un valor inválido equivale a Todos. Los cambios guardan nivel y estado (`estado=confirmed` / `upcoming`) en la URL para recarga e historial. Sin JavaScript, los seis destinos y sus enlaces siguen en el HTML; los controles de filtrado se ocultan.

La home conserva su calendario y añade «Ver todos los viajes». Niveles conserva su contenido, anclas, orientación y bloque de destinos; sus cuatro botones «Ver viajes» abren el catálogo con el nivel numérico correspondiente. Conócenos enlaza al catálogo. Las rutas de detalle y la lógica de selección de fechas se mantienen. Los cambios concurrentes de FAQs/navegación se conservan y se distinguen en el informe.

`npm run build`, `npm test` y `npm run check` incluyen generación, pruebas de filtrado y detección de catálogo desactualizado. `scripts/check-catalog.mjs` es una suite opcional de navegador con el runtime externo existente, sin dependencias añadidas. [Archivos, capturas, versión, casos y límites](docs/qa/2026-10-13-catalogo/README.md).


## Preguntas frecuentes · 13/10/2026

`/preguntas-frecuentes/` agrupa ocho dudas existentes en cuatro temas. La home conserva tres y enlaza a la página completa. Las condiciones que dependen del destino remiten a `/viajes/` y sus fichas; la orientación enlaza a `/niveles/` y la forma de viajar a `/conocenos/`. Las seis fichas conservan sus preguntas específicas y los datos comerciales provisionales.

La página se edita en `dist/preguntas-frecuentes/index.html`, con estilos acotados en `dist/faq.css`. Los desplegables nativos permiten abrir varias respuestas; solo carga el `app.js` compartido. La cabecera ofrece Viajes, Niveles, Conócenos y FAQs, y el logo lleva a Inicio. La experiencia y Cómo reservar siguen accesibles en home y pie. Al desactivar JavaScript se muestra navegación nativa adicional y la cabecera permanece arriba mediante `sticky`, conservando su altura en el flujo.

`scripts/check-faqs.mjs` comprueba la página y la integración en navegador usando el mismo runtime externo opcional del proyecto. `npm run check` incluye las once rutas, las entradas a FAQs, enlaces y noindex. [Preguntas finales, fuentes, archivos, capturas, resultados y pendientes](docs/qa/2026-10-13-faqs/README.md). Sin publicación, despliegue ni push.


## Sanity Studio · LTS

Studio publicado en https://lets-surf-together.sanity.studio/, con código independiente en `studio/`, conectado al proyecto **LTS** (`q5bj2rn2`), dataset **production**, organización `oCsOalTXP`. Requiere Node.js >=22.12.

```sh
npm --prefix studio ci
npm run studio:dev
```

Abrir http://localhost:3333 e iniciar sesión con una cuenta que tenga acceso al proyecto de Sanity. El esquema inicial «Viajes de surf» permite editar destino, portada, niveles, salidas, precios, inclusiones, exclusiones, preguntas frecuentes y dossier. Las salidas no tienen precios ni niveles comerciales predeterminados.

```sh
npm run studio:check
npm run studio:build
npm run studio:deploy
```

`studio:deploy` publica el Studio en Sanity Hosting y lo registra en el proyecto. La CLI utiliza la sesión local de `sanity login`; para CI, configurar `SANITY_AUTH_TOKEN` como secreto, nunca en el código ni en variables públicas. El identificador de la aplicación desplegada queda en `studio/sanity.cli.ts`.

La web se genera desde contenido publicado de Sanity. El adaptador convierte imágenes, salidas y objetos editoriales al modelo de los componentes existentes. Las ocho salidas permanecen en preparación local; no se han importado. El catálogo publicado vacío no utiliza las demostraciones como respaldo. Consulta [operación e importación](docs/sanity/2026-10-23/implementation/README.md) y [validación de esta implementación](docs/qa/2026-10-23-sanity/README.md).

Administración: https://www.sanity.io/manage/project/q5bj2rn2

## Catálogo Sanity · 23/10/2026

`npm run build` consulta una sola vez `q5bj2rn2/production` con perspectiva publicada y valida antes de sustituir `dist/`. Un error aborta conservando la salida anterior; un catálogo vacío se muestra explícitamente, conservando las URLs anteriores con un aviso de contenido no publicado. `npm run check` valida el snapshot público generado, rutas, enlaces y coherencia de las cuatro vistas.

```sh
npm test
npm run build
npm run check
npm run sanity:import
```

La última orden solo simula y valida las ocho salidas locales. La comprobación remota de colisiones requiere credencial privada con lectura de borradores; ningún borrador se crea sin `--check-remote --apply`. No se ha ejecutado esa combinación. La lectura de producción usa exclusivamente `SANITY_READ_TOKEN` si hace falta; la importación usa `SANITY_IMPORT_TOKEN`, independiente y solo disponible en el proceso de importación. Nunca usar prefijos públicos ni colocar credenciales en `dist/`, Studio o Git.

El catálogo de demostración y `build:demo` están retirados. Sanity publicado es la única fuente del build. Las pruebas de filtros, galería, fechas y estados vacíos usan fixtures aislados de QA; no pueden sustituir el catálogo de producción. Las instrucciones sobre `data/trips.json` y comprobadores antiguos en las revisiones históricas anteriores se conservan como registro, no como operación vigente.

## Regalos por Instagram

`POST /api/regalo/` (`api/regalo.mjs`) recibe, desde un paso External Request de ManyChat y con `Authorization: Bearer <REGALOS_SECRET>`, el email, el nombre, el usuario de Instagram, el identificador del regalo y la respuesta sobre novedades. Lee la ficha «Regalo» publicada en Sanity (`studio/schemaTypes/gift.ts`, reglas compartidas en `scripts/gift-rules.mjs`), envía el email con una plantilla transaccional de Brevo (`docs/emails/regalo.html`, asunto `{{ params.asunto }}`) y guarda el contacto en la lista «Regalo · <identificador>» de la carpeta «Regalos» (`scripts/gift.mjs`, `scripts/gift-brevo.mjs`), con los atributos `ULTIMO_REGALO`, `ORIGEN_REGALO`, `NOMBRE_INSTAGRAM`, `INSTAGRAM` y, solo si aceptó, `OPT_IN`, más el evento `regalo_pedido`. Con clave válida responde siempre 200 con las mismas cinco claves, `{ok, enviado, motivo, titulo, enlace}`, vacías (`false` o `""`) cuando no aplican; solo se acepta POST (405 en otro caso) y sin ella responde 401. Solo entra en la lista del regalo quien ha recibido el email (un fallo de envío o una dirección bloqueada guardan el contacto sin la lista). La entrega tiene su propio plazo de 7 s, compartido por todas las llamadas a Sanity y a Brevo, y la función uno de 8 s como respaldo: al acabarse no empieza ninguna llamada más y responde `motivo: "envio"`, con `titulo` y `enlace` si ya se leyó la ficha; si el email ya salió, sigue siendo `enviado: true`. Los registros llevan solo `regalo`, `origen`, `resultado` y, en los fallos, `paso` y `estado` (código HTTP de Brevo). Límite conocido: dos peticiones simultáneas para la misma dirección pueden enviar dos emails, y las dos primeras de un regalo nuevo pueden crear dos listas iguales (no hay un almacén compartido); probar cada regalo antes de publicar el post deja su lista creada. Y si el plazo corta un envío que Brevo ya había aceptado, a la persona se le dice que ha fallado y recibe el enlace en el chat, su dirección no entra en la lista y, si lo vuelve a pedir, el email se envía otra vez. Variables de entorno: `REGALOS_SECRET`, `BREVO_API_KEY`, `BREVO_REGALO_TEMPLATE_ID`, `BREVO_REGALOS_FOLDER_ID` y `SANITY_READ_TOKEN`; fuera de producción las listas se llaman «PRUEBA · Regalo · …». `node scripts/gift-brevo-setup.mjs` prepara los campos y la carpeta en Brevo, avisa si faltan `INSTAGRAM` u `OPT_IN` e imprime `BREVO_REGALOS_FOLDER_ID=<id>`. Las pruebas no llaman nunca a Brevo ni a Sanity. Diseño: [docs/superpowers/specs/2026-12-12-regalos-por-instagram-design.md](docs/superpowers/specs/2026-12-12-regalos-por-instagram-design.md). Guía para el cliente: [docs/guia-cliente.md](docs/guia-cliente.md).
