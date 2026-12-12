# Dossier por email a quien rellena un formulario de Meta

Fecha: 2026-12-12 · Tamaño: cambio pequeño (diseño corto) · Estado: aprobado en la conversación

## Intención

El cliente lanza anuncios de Meta con un formulario por destino (Marruecos, Maldivas,
Fuerteventura, Senegal). Quiere que quien lo rellene reciba al momento, sin que nadie haga nada a
mano, un email con el dossier en PDF de ese destino, y que el lead quede en Brevo para seguirlo.
Sin herramientas intermedias (ni Zapier, ni Make).

## Cómo está hoy

- Brevo (cuenta «Lets Surf Together», plan gratuito, 300 envíos/día, automatizaciones activas,
  remitente `info@letsurftogether.com`) tiene dos listas vacías ya pensadas para esto:
  «LEADS_MARRUECOS_ENERO_2027» (id 10) y «LEADS MALDIVAS 2027» (id 12). No hay lista para
  Fuerteventura ni Senegal, ni email ni automatización de dossier.
- Campos de contacto útiles que ya existen: `NOMBRE`, `APELLIDOS`, `WHATSAPP`, `OPT_IN`,
  `DESTINOS` y `FECHA_DESTINOS`.
- Studio tiene un viaje por salida, cada uno con su dossier en el bucket de Cloudflare
  (`marruecos-2027-01-17`, `marruecos-2027-01-24`, `maldivas-2027-03-21`, `maldivas-pascua`,
  `fuerteventura-2027-02-12`, `senegal-2027-02-28`). Al sustituir un PDF se sube con otro nombre
  (`-v2`, `-v3`) y se cambia la URL en Studio; la web lo enlaza como `/descargas/…`.
- No se ha podido ver si Meta ya está conectado a Brevo ni qué preguntan los formularios.

## Objetivos

- Un lead de un formulario de Meta recibe en segundos el email de su destino con el dossier.
- Cada lead queda en Brevo, en la lista de su destino, con sus datos.
- Cambiar un PDF en Studio no obliga a tocar nada en Brevo.
- Añadir un destino nuevo es repetir unos pasos documentados en la guía del cliente.

## Fuera de alcance

- Mandar solo la fecha que elija la persona (ver Enfoques).
- Medir estos leads en GA4: no pasan por la web.
- Doble confirmación del email.

## Qué no debe pasar

- Que alguien se quede sin dossier porque su respuesta del formulario no encaja con un campo.
- Que el botón del email abra un dossier antiguo después de que el cliente lo haya cambiado.
- Marcar `OPT_IN` a quien no lo ha aceptado en el formulario.
- Que estas páginas de enlace aparezcan en Google.

## Enfoques considerados

1. **Conexión directa de Brevo con Meta + automatización por lista (elegido).** La integración
   «Meta Ads (by Brevo)», gratuita, mete cada lead en una lista en tiempo real; una automatización
   «entra en la lista → enviar email» manda el dossier. Sin código ni intermediarios.
2. **Que Meta avise a nuestra web (webhook propio).** Descartado: exige app de Meta en modo Live,
   revisión del permiso `leads_retrieval` y verificación de empresa; semanas y riesgo de rechazo.
3. **Zapier o Make.** Descartado por el usuario: no quiere nada intermedio.

Para los destinos con dos fechas (Marruecos y Maldivas), el usuario eligió **un solo email con los
dos dossiers**, cada botón con su fecha (y su nivel en Marruecos). La alternativa (bifurcar por la
fecha respondida, con el email de las dos como salida por defecto) triplica los emails y depende
de que la respuesta de Meta coincida exactamente con el campo de Brevo.

## Diseño

### 1. Enlace fijo por salida en la web: `/dossier/<id de la salida>/`

El build genera, para cada salida publicada, `dist/dossier/<id>/index.html`: una página mínima que
redirige al instante (`meta refresh` a 0 s) a `/descargas/<archivo>.pdf`, con el enlace visible por
si el navegador no redirige. Usa el dossier de la salida si lo tiene y si no el general del viaje,
igual que la ficha del viaje; sin ninguno, manda a `/viajes/<viaje>/`. Lleva `noindex,nofollow`, no
carga analítica y no entra en el sitemap. Los ids son los de las salidas: `marruecos-2027-01-17`,
`marruecos-2027-01-24`, `maldivas-2027-03-21`, `maldivas-2027-03-28`, `fuerteventura-2027-02-12`
y `senegal-2027-02-28`.

Cuando una salida pasa o se despublica, su página desaparece y `vercel.json` reescribe cualquier
`/dossier/…` desconocido a `/dossier/index.html`, que manda a `/viajes/`: un email antiguo nunca da
404. Vercel sirve primero los archivos reales y solo después aplica la reescritura. La comprobación
del despliegue (`scripts/check.mjs`) exige que cada página sea exactamente la de su salida. Como
cada publicación en Studio ya dispara un despliegue, el enlace sigue al PDF nuevo sin tocar Brevo.

Los emails enlazan `https://www.letsurftogether.com/dossier/<id>/`.

### 2. Brevo: listas

Una lista por destino: se reutilizan «LEADS_MARRUECOS_ENERO_2027» y «LEADS MALDIVAS 2027» y se
crean «LEADS FUERTEVENTURA 2027» y «LEADS SENEGAL 2027» con el mismo estilo de nombre.

### 3. Brevo: un email por destino (cuatro plantillas)

Con el diseño de los emails «Solicitud grupos» y «solicitud creadores» que ya están en la cuenta:
cabecera LST, foto real del destino, «Hola, {{ contact.NOMBRE }}» (o «Hola,» si no hay nombre),
dos frases, un botón por salida y pie con el motivo del email («Te escribimos porque pediste el
dossier en nuestro anuncio»). Responder al email llega a `info@`.

- Marruecos: «17–24 enero · Nivel 1-2» y «24–31 enero · Nivel 3».
- Maldivas: «21–28 marzo» y «28 marzo – 4 abril (Pascua)».
- Fuerteventura: «12–16 febrero». Senegal: «28 febrero – 7 marzo».

El HTML vive en el repositorio (`docs/emails/dossier-<destino>.html`) y se sube a Brevo.

### 4. Brevo: una automatización por destino

«Dossier · <Destino>»: empieza cuando el contacto entra en la lista del destino, envía su email
y termina. Una vez por contacto. Se crean en borrador y se activan tras la prueba.

### 5. Meta → Brevo (lo hace el cliente con su Facebook)

Integraciones → Meta Ads (by Brevo) → sincronizar leads → elegir la página → por cada formulario,
su lista y el emparejamiento de preguntas: email, nombre → `NOMBRE`, apellidos → `APELLIDOS`,
teléfono → `WHATSAPP`, fecha → `FECHA_DESTINOS` si el formulario la pregunta, y la casilla de
novedades → `OPT_IN` solo si el formulario la tiene. Solo entran los leads posteriores a la
activación.

### 6. Guía del cliente

`docs/guia-cliente.md` gana la sección «Dossier por email desde los anuncios de Meta»: conectar
Meta, emparejar campos, probar un formulario y añadir un destino nuevo (lista, duplicar email y
automatización, cambiar los botones a `/dossier/<id de la salida>/`).

## Comprobaciones

- Pruebas del build: página por salida, dossier propio de la salida, viaje sin dossier, enlace de
  una salida que ya no existe, `noindex`, sin analítica, fuera del sitemap y aceptadas por la
  comprobación del despliegue.
- En `staging.letsurftogether.com`: cada `/dossier/<slug>/` abre su PDF.
- Brevo: vista previa y email de prueba de cada plantilla a la dirección que indique el usuario;
  cada automatización leída de vuelta antes de activarla.
- De principio a fin, con la herramienta de pruebas de anuncios de clientes potenciales de Meta,
  un lead por formulario: entra en la lista y llega el email.

## Límites conocidos

- Los envíos cuentan dentro de los 300 diarios de toda la cuenta.
- Quien ya está en la lista no vuelve a recibir el email si rellena otra vez el formulario.
- Estar en una lista de leads no da permiso para campañas; solo `OPT_IN`.

## Por confirmar durante la implementación

- Límite de contactos de las automatizaciones en el plan gratuito.
- Si una automatización de Brevo exige enlace de baja en estos emails.
- Qué preguntas tienen los formularios de Meta (las ve el cliente al conectar).

## Lo que queda en manos del cliente

- Conectar Meta con Brevo y emparejar los campos de cada formulario.
- Decidir si activa las automatizaciones tras la prueba (o dar el visto bueno para hacerlo).
