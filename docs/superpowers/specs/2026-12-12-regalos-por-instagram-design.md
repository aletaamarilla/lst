# Regalos por Instagram: de la palabra clave al email

Fecha: 2026-12-12 · Tamaño: proyecto (diseño completo) · Estado: pendiente de aprobación

## Intención

El cliente lanza regalos sobre la marcha (una guía en PDF, el enlace al grupo de WhatsApp) desde
publicaciones de Instagram: quien comenta o escribe una palabra (GUIA) recibe el regalo. Hoy cada
ocurrencia se monta a mano y no deja nada ordenado. Se quiere **un único camino establecido** para
que cada regalo nuevo le cueste una ficha y una palabra, y para que cada persona quede guardada en
Brevo con todo lo que ha pedido.

## Cómo está hoy

- La web es estática (`npm run build` → `dist/`, Vercel proyecto `lst`). No tiene servidor ni
  claves de Brevo: los tres formularios existentes envían directamente a `sibforms.com`
  (`scripts/brevo-config.json`, `scripts/custom-trips.mjs`).
- Sanity (`q5bj2rn2/production`) solo tiene el tipo `trip` (`studio/schemaTypes/index.ts`). El
  build lee con `SANITY_READ_TOKEN` (`scripts/sanity.mjs`). Publicar en Studio dispara un deploy
  hook de Vercel.
- Los PDFs de los viajes se suben a mano al bucket de Cloudflare y se pega su URL en Studio;
  `scripts/dossier-url.mjs` valida el host `descargas.letsurftogether.com` y la web los enlaza
  como `/descargas/…` (proxy en `vercel.json`).
- Brevo (cuenta «Lets Surf Together», plan gratuito, 300 envíos/día): remitente
  `info@letsurftogether.com` activo y dominio `letsurftogether.com` autenticado y verificado.
  Ningún campo de contacto acumula valores; `OPT_IN` (booleano) es el consentimiento de novedades.
- ManyChat: lo configura el cliente. No se ha podido ver su cuenta ni confirmar su plan.

## Objetivos

- Un regalo nuevo = una ficha en Studio + un disparador duplicado en ManyChat. Nada que tocar en
  Brevo, en el código ni en un despliegue.
- La persona recibe el regalo por email (comprueba que la dirección es real) con una sola
  plantilla para todos los regalos.
- Cada persona queda en Brevo con: email, nombre y usuario de Instagram, todos los regalos
  pedidos, el último, el origen y, solo si lo aceptó, el permiso de novedades.
- Una misma dirección recibe como mucho un email por regalo; si lo vuelve a pedir, se le da en
  el chat.
- Si el email no puede salir, la persona recibe el regalo igualmente en el chat.

## Fuera de alcance

- La página web de cada regalo y su formulario (segunda fase; usará la misma función con
  `origen: "web"` y necesitará un límite de envíos propio).
- Medir estos leads en GA4 o Meta (no pasan por la web).
- Doble confirmación del email (double opt-in).
- Subir PDFs desde Studio: se sigue el método actual del bucket de Cloudflare.

## Qué no debe pasar

- Que alguien se quede sin regalo porque falló Brevo o se agotó el límite diario.
- Pisar el `NOMBRE` de un cliente que ya existe en Brevo con su apodo de Instagram.
- Marcar `OPT_IN` sin que la persona lo haya aceptado, o quitárselo a quien ya lo tenía.
- Que cualquiera pueda llamar a la función y gastar los envíos de la cuenta.
- Emails o nombres de personas en los registros de Vercel.

## Enfoques considerados

1. **Función propia en Vercel que habla con Brevo (elegido).** ManyChat la llama con el email y
   el regalo; la función lee la ficha, guarda el contacto y pide el envío. Historial completo,
   un solo email, una sola pieza nueva. Cuesta: la web estrena servidor y claves, y exige el
   paso «External Request» de ManyChat (plan de pago).
2. **Formulario y automatizaciones de Brevo, sin servidor.** Descartado: un formulario no
   acumula regalos por contacto y cada regalo exigiría su propio email o rama en Brevo.
3. **Todo dentro de ManyChat (su canal de email).** Descartado: los contactos se quedarían en
   ManyChat, que no conecta con Brevo, donde el cliente tiene inscripciones y consentimientos.

El usuario eligió el 1 en la conversación y pidió dejar fuera la parte web por ahora.

## Diseño

### 1. Ficha «Regalo» en Studio (tipo `gift`)

| Campo | Para qué |
|---|---|
| Nombre (`title`) | Título del email: «Guía para el take-off» |
| Identificador (`slug`) | Lo que ManyChat envía: `guia`. Minúsculas, números y guiones; único |
| Asunto (`subject`) | Asunto del email |
| Texto (`body`) | Dos o tres frases, texto plano |
| Texto del botón (`buttonLabel`) | «Descargar la guía», «Entrar al grupo» |
| Enlace (`url`) | https. Si es un PDF del bucket se valida como los dossiers y se envía como `https://www.letsurftogether.com/descargas/…` |
| Foto (`image`) | Opcional; cabecera del email |

Despublicar la ficha retira el regalo. La función lee la ficha publicada en cada petición, así
que un regalo nuevo funciona al momento, sin esperar a un despliegue.

### 2. Función `POST /api/regalo/`

Entrada (JSON) y cabecera `Authorization: Bearer <REGALOS_SECRET>`:

```json
{"email": "ana@ejemplo.com", "nombre": "Ana", "instagram": "ana_surf", "regalo": "guia", "origen": "instagram", "novedades": false}
```

`nombre` es el nombre de pila que ManyChat tiene de la persona (para el saludo) e `instagram` su
usuario sin @ (para poder localizar la cuenta). Los dos son opcionales.

Pasos:

1. Sin la clave correcta responde 401 y no hace nada más.
2. Valida email, identificador (`^[a-z0-9-]{1,40}$`, tras quitar espacios y pasar a minúsculas),
   `origen` (texto; por ahora solo `instagram`) y recorta `nombre`. El saludo y el destinatario
   del email solo usan el nombre si parece un nombre (letras, espacios, apóstrofos y guiones,
   máximo 40); si no, «Hola,». En Brevo se guarda igualmente.
3. Lee la ficha publicada con ese identificador.
4. Brevo, consulta: busca la lista de ese regalo («Regalo · guia», en la carpeta «Regalos»; la
   crea la primera vez) y el contacto. De ahí salen dos datos: si ya estaba en esa lista
   (repetido) y si Brevo tiene su dirección bloqueada para envíos.
5. Brevo, envío de la plantilla única con los datos de la ficha. Se salta si es repetido o si la
   dirección está bloqueada, y no empieza si quedan menos de 3 segundos del plazo.
6. Brevo, contacto: lo crea o actualiza con `ULTIMO_REGALO`, `ORIGEN_REGALO`,
   `NOMBRE_INSTAGRAM`, `INSTAGRAM` (campo que ya existe) y, solo si `novedades` es `true`,
   `OPT_IN = true`. Nunca escribe `NOMBRE`, nunca pone `OPT_IN` a `false` y nunca desbloquea una
   dirección. La lista del regalo significa «a esta dirección se le envió este regalo»: lo añade
   solo si el email ha salido (o ya estaba, si es repetido). Si el envío falla o la dirección está
   bloqueada, guarda los datos sin la lista: así un segundo intento, o el primero tras
   desbloquearla, vuelve a enviar el email en lugar de responder «ya te lo mandé».
7. Brevo, evento `regalo_pedido` con regalo y origen, también cuando es repetido. Es un extra:
   solo se intenta si queda al menos 1 segundo del plazo y, si falla, no afecta al resto.

El envío va antes que el contacto para que un fallo al guardar no deje a la persona sin regalo;
si el email sale y el contacto no se guarda, la respuesta sigue siendo `enviado: true` y el fallo
queda en el registro.

Plazo: la entrega lleva su propio reloj de 7 segundos y la función, un segundo más (8) como
respaldo. Todas las llamadas a Sanity y a Brevo comparten ese reloj: cuando se acaba, la llamada en
curso se corta y no empieza ninguna más, de modo que nada sigue en marcha después de responder.
Si se acaba leyendo la ficha, responde `motivo: "envio"` sin enlace (no se conoce); si se acaba
después, hasta el envío incluido, responde `motivo: "envio"` con `titulo` y `enlace`, y el
contacto no entra en la lista del regalo. Si el email ya ha salido, la respuesta sigue siendo
`enviado: true` aunque guardar el contacto o el evento se queden sin tiempo. Un error inesperado
tampoco sale como 500: responde 200 con `motivo: "envio"`.

Respuesta: siempre 200 con JSON cuando la clave es válida, porque ManyChat no puede leer el
cuerpo de una respuesta que no sea 200. Toda respuesta 200 incluye siempre las cinco claves
`ok`, `enviado`, `motivo`, `titulo` y `enlace`, vacías (`false` o `""`) cuando no aplican, para que la
herramienta de chat sobrescriba sus campos en cada petición.

```json
{"ok": true, "enviado": true, "motivo": "", "titulo": "Guía para el take-off", "enlace": "https://www.letsurftogether.com/descargas/guia-takeoff.pdf"}
{"ok": true, "enviado": false, "motivo": "", "titulo": "…", "enlace": "…"}
{"ok": false, "enviado": false, "motivo": "email" | "regalo" | "envio" | "peticion", "titulo": "…" | "", "enlace": "…" | ""}
```

- `enviado: true`: el email ha salido.
- `enviado: false`: ya se le había enviado ese regalo a esa dirección; no se repite el email.
- `motivo: "envio"`: Brevo o Sanity han fallado, se acabó el plazo, no quedan envíos hoy o la
  dirección está bloqueada.
- `motivo: "peticion"`: la llamada llega mal formada (no es JSON o el origen no es válido); es
  un fallo de configuración de ManyChat, no de la persona.
- `titulo` y `enlace` van siempre que se haya leído la ficha, para que ManyChat entregue el
  regalo en el chat cuando el email no sale.

Código: el manejador en `api/regalo.mjs` y la lógica en `scripts/gift.mjs`, con `fetch` inyectable
como en `scripts/sanity.mjs`, para probarla con `node --test` sin llamar a Brevo ni a Sanity. Sin
dependencias nuevas. Los registros solo llevan identificador, origen y resultado y, en los
fallos, `paso` (`ficha`, `lista`, `contacto`, `enviar`, `guardar`, `evento` o `config`) y
`estado`, el código HTTP de Brevo (0 si no hubo respuesta o se acabó el plazo; no va cuando no
hay, como con Sanity). Nunca emails, nombres, usuarios, claves ni cuerpos de respuesta.

Variables en Vercel: `BREVO_API_KEY`, `REGALOS_SECRET`, `BREVO_REGALO_TEMPLATE_ID`,
`BREVO_REGALOS_FOLDER_ID` y la ya existente `SANITY_READ_TOKEN`. Fuera de producción las listas
se llaman «PRUEBA · Regalo · …» para no mezclar pruebas con leads reales.

### 3. Brevo (una vez)

- Tres campos de texto nuevos: `ULTIMO_REGALO`, `ORIGEN_REGALO`, `NOMBRE_INSTAGRAM`. El usuario
  de Instagram va al campo `INSTAGRAM`, que ya existe.
- Carpeta «Regalos» para las listas.
- Plantilla transaccional «Regalo»: cabecera LST, foto, título, saludo, texto, botón, enlace en
  texto y pie con el motivo del email («Te escribimos porque nos lo pediste en
  Instagram»). Ningún texto fijo dice «regalo»: lo que recibe la persona (una guía, un grupo) lo
  nombra cada ficha. Sin enlace de baja: es un email pedido por la persona, y la baja de Brevo
  bloquearía su dirección para regalos futuros. La baja de novedades va en las campañas. El
  HTML vive en el repositorio
  (`docs/emails/regalo.html`) y se sube a Brevo; usa `{{ params.* }}` sin condiciones: la función
  envía el saludo ya montado («Hola Ana,» o «Hola,») y, si la ficha no tiene foto, la foto
  general de la web (`/assets/og-default.jpg`).
- Los campos y la carpeta se crean con `scripts/gift-brevo-setup.mjs`, que se puede repetir sin
  duplicar nada y devuelve el identificador de la carpeta. También comprueba que existen
  `INSTAGRAM` y `OPT_IN` (no los crea: son de los formularios de la cuenta) y avisa si faltan.
- Clave de API creada por el cliente y pegada por él en Vercel.

### 4. ManyChat (lo monta el cliente con la guía)

- **Flujo común «Entregar regalo»:** mensaje con botón → pide el email → pregunta «¿Quieres que
  te avisemos de los próximos viajes?» (sí/no) → External Request a la función → tres salidas:
  `enviado` verdadero, «Te lo acabo de mandar, mira también en spam»; `enviado` falso, «Ya te
  lo mandé a ese email; aquí lo tienes otra vez» con `enlace`; `ok` falso, entrega `enlace` en
  el chat (o pide otro email si el motivo es `email`).
- **Un disparador por regalo:** palabra clave en comentarios (cualquier publicación o reel) y en
  mensajes → fija el campo `regalo` → salta al flujo común.

### 5. Guía del cliente

`docs/guia-cliente.md` gana una sección «Regalos»: crear la ficha, subir el PDF al bucket,
duplicar el disparador, probar con su propia cuenta y retirar un regalo.

## Comprobaciones

- Pruebas unitarias de la función: clave, validaciones, ficha inexistente, contacto nuevo y
  existente, repetido, dirección bloqueada, consentimiento, fallo del evento, fallo del envío,
  registros sin datos personales.
- Prueba de `vercel.json`: la ruta de la función responde sin redirección y no la captura
  ninguna regla existente (`trailingSlash` está activado).
- En `staging.letsurftogether.com` (rama `development`): llamada real con un email propio y
  comprobación de contacto, lista, evento y email recibido.
- En ManyChat: una palabra de prueba de principio a fin, incluido el caso de fallo.

## Límites conocidos

- Dos peticiones para la misma dirección que llegan a la vez pueden enviar dos emails, y dos
  primeras peticiones de un regalo recién creado pueden crear dos listas con el mismo nombre: no
  hay un almacén compartido sobre el que bloquear. Probar cada regalo una vez antes de publicar
  la publicación (paso de la guía) deja su lista creada y elimina el segundo caso.
- Si el plazo corta un envío que Brevo ya había aceptado, a la persona se le dice que ha fallado
  y recibe el enlace en el chat, su dirección no entra en la lista del regalo y, si lo vuelve a
  pedir, el email se envía por segunda vez.

## Por confirmar durante la implementación

- Que `/api/regalo/` (con barra final) llega a la función. La documentación de Vercel confirma
  que `api/` funciona con el preset «Other» (`export default { fetch }` o `export function POST`)
  y que con `trailingSlash: true` la ruta sin barra responde 308; falta verlo desplegado.
- Que el plan gratuito de Brevo admite eventos por API; si no, se quita el paso 7 y el historial
  queda en las listas.
- Qué devuelve Brevo al superar los 300 envíos diarios, para tratarlo como `motivo: "envio"`.

## Lo que queda en manos del cliente o del usuario

- Confirmar que ManyChat tiene el paso «External Request» (plan Pro).
- Crear la clave de API de Brevo y pegarla en Vercel, junto con `REGALOS_SECRET`.
- Montar el flujo y los disparadores en ManyChat.
