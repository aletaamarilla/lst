# Editar y publicar los viajes de LST

Studio: https://lets-surf-together.sanity.studio/ (requiere tu cuenta con acceso). Web: https://lst-sepia.vercel.app/viajes/.

1. **Cambiar un precio:** abre el viaje → «Fechas y nivel» → «Salidas» → precio por persona. Revisa condiciones de tarifa, señal y PDF para que coincidan. Pulsa **Publicar**.
2. **Marcar completo:** cambia «Disponibilidad» a **Completo** y publica. Se conserva la ficha con sus fechas/precios y se retira la solicitud de plaza. También puedes elegir **Plazas disponibles**, **Últimas plazas** o **Consultar disponibilidad**. No se usa un contador de plazas libres.
3. **Sustituir el PDF:** sube el archivo aprobado al bucket `lst-descargas` en el panel de Cloudflare (R2), con un nombre sin espacios y distinto del anterior (por ejemplo `marruecos-2027-01-17-v2.pdf`). Después, en «Programa» → **Dossier PDF del viaje (para todas las fechas)**, pega `https://descargas.letsurftogether.com/` seguido del nombre del archivo y publica. Si alguna fecha tiene relleno su propio **Dossier PDF solo de esta fecha** (en «Fechas y nivel» → «Salidas»), esa fecha sigue con su PDF: cámbialo también ahí o bórralo para que use el del viaje. Escribe el nombre exactamente como lo subiste, con las mismas mayúsculas y minúsculas, y antes de publicar abre la dirección en el navegador para ver que descarga el PDF. Studio solo acepta direcciones de ese dominio que terminen en `.pdf`, y si la web no encuentra el archivo (error 404) detiene la publicación y conserva la versión anterior; el motivo aparece en el último despliegue de Vercel. Comprueba el enlace «Descargar dossier» en la web.
4. **Nueva salida:** añade la fecha al viaje existente únicamente si comparte su rango de nivel y exactamente su programa. Si cambia el nivel o el itinerario, crea o duplica un viaje con nombre y URL propios (por ejemplo, «Marruecos avanzado»). Revisa fechas, precio, disponibilidad, programa/inclusiones/exclusiones, fotos con descripción y PDF. Las consultas siguen en WhatsApp. La integración local de inscripciones Brevo se explica debajo y requiere desplegar el código. Confirma las condiciones comerciales y publica solo cuando esté completo; mientras tanto déjalo en borrador.

5. **Early bird y otros tramos:** en «Fechas y nivel» → «Salidas», conserva el **Precio general por persona** y añade las **Tarifas reducidas / early bird**. Cada tarifa tiene su precio y un cupo (plaza inicial y final); si el PDF no concreta número, deja ambos vacíos y escribe la condición aprobada, por ejemplo «Plazas limitadas». Marca **Esta es la tarifa vigente** solo en una. Cuando se cubra el cupo, desmárcala; activa el siguiente tramo si existe o deja todas desmarcadas para usar el precio general. Publica para reconstruir la web. Es una selección manual: no cuenta reservas ni muestra plazas restantes. Marcar el viaje o la salida completo retira el descuento. Revisa también condiciones y dossier.

Publicar inicia automáticamente una reconstrucción en Vercel. La web cambia cuando el despliegue termina; no es instantáneo. Los borradores y sus ediciones no reconstruyen ni aparecen en la web. Despublicar o eliminar un viaje publicado también reconstruye y lo retira. Un cambio de URL elimina el acceso a la anterior salvo las rutas históricas conservadas; evita cambiar URLs existentes.

Si no ves un cambio, consulta el último despliegue de `lst` en Vercel y su estado **Ready**. Si falla, se conserva la última versión publicada: corrige el contenido indicado y vuelve a publicar. El enlace de reconstrucción es privado y está guardado entre Sanity y Vercel; no debe copiarse a la web. Las consultas abren WhatsApp: la plaza la confirma el equipo; no hay pagos ni inventario automático. Los PDF del bucket y las imágenes del CDN son accesibles por URL y no deben contener secretos o datos personales privados.

No hay campo de Google Forms en Studio. Los botones de cada salida y de sus PDF llevan a WhatsApp, sin enviar mensajes automáticamente.


## Contenido de cada viaje

En «Destino» puedes cambiar la descripción «¿Por qué este destino?», la **Frase de la tarjeta**, la portada y la **Foto de la tarjeta de inicio**. Sin foto de tarjeta se usa la portada; sin frase no se muestra texto adicional. La galería conserva el orden que elijas. No hace falta cambiar el nombre del destino ni las descripciones de otras fotos para elegir qué imagen aparece.

**Fotos de la página del viaje.** En ordenador y tableta, la portada enseña varias fotos a la vez y reparte el espacio sola según la forma de cada una: las verticales van en columnas altas y las horizontales, apiladas. Mezcla verticales y horizontales sin recortarlas antes. La portada va siempre primera; de las demás salen antes las primeras de la galería, así que pon ahí las mejores. Las que no caben se ven en «Ver las fotos», y en el móvil se pasan de una en una.

**Título para Google (opcional).** Es la línea que se lee en los resultados de Google; no cambia el nombre del viaje en la web. Máximo 60 letras. Si queda vacío se usa «Viaje de surf a» y el nombre. Si el título lleva un año («Semana Santa 2027»), deja de usarse cuando sale el grupo.

**Cuando sale el grupo.** Si no hay otra fecha publicada, la página del viaje sigue en la web con sus fotos, programa y vídeos, y dice «Aún no hay fecha para la próxima salida» con un botón de WhatsApp. Se quitan solos el precio, la señal, el dossier, la inscripción, quién iba y las preguntas frecuentes que llevan un día o un precio. El viaje pasa al final de la lista, en «Sin próxima fecha», y no sale en la portada. Al añadir una fecha nueva y publicar, vuelve a venderse en la misma dirección. Si el viaje no se va a repetir, despublícalo y la página se retira.

En «Programa» se editan los títulos y textos del plan, actividades, spots, alojamiento, inclusiones, exclusiones y acompañamiento. Los títulos del programa se muestran literalmente. El nombre y el texto del acompañamiento salen de ese viaje; sin información no se atribuye un coordinador concreto.

**Coaches del viaje:** en «Programa» → «Acompañamiento» → **Coaches del viaje** puedes añadir uno o dos coaches con su nombre, qué hacen en el viaje («Coach de surf», «Coach de surfskate»), una presentación breve, hasta tres cosas que trabajan contigo, una foto en acción y, si quieres, un retrato. Con dos coaches la ficha muestra sus fotos juntas unidas por un «+»; con uno, foto y texto lado a lado. El título y la descripción de «Acompañamiento» hacen de entradilla. Si no añades coaches, se mantiene la tarjeta de acompañamiento de siempre. Si la salida tiene rellena la lista **Quién va** (ver «Equipo»), esa lista manda y estos coaches no salen.

Si un documento muestra **Contenido compartido del viaje**, contiene una fecha adicional de un viaje ya agrupado. Abre el documento enlazado para editar sus textos, fotos o programa. Los controles compartidos se ocultan en la fecha adicional para evitar cambios sin efecto; sus fechas, tarifas, disponibilidad, capacidad, PDF y condiciones propias siguen siendo editables. Para añadir nuevas fechas, usa preferentemente la lista «Salidas» del viaje principal.

Las FAQs propias tienen prioridad sobre las sugerencias generales para la misma pregunta. Las condiciones de cancelación pueden mantenerse aquí o en las condiciones del viaje, según el contenido aprobado. La «Opinión de un viajero» es opcional: al retirarla desaparece de la ficha y no se recupera una cita por el nombre del destino.

**Vídeos de viajeros:** las frases con vídeo de la portada y de Marruecos no se editan en Studio; están en el código de la web. En un viaje con vídeos, estos ocupan el sitio de la «Opinión de un viajero», que deja de verse aunque siga escrita. Para añadir o quitar un vídeo, envíanos el archivo original y el permiso de la persona que sale.

En cada salida puedes indicar **Señal y condiciones de esta salida**. Cada campo vacío hereda el valor general del viaje. Si las señales difieren entre fechas, el resumen no anuncia una señal común: cada fecha conserva la suya. Capacidad es el máximo del grupo; disponibilidad es un estado manual, no un contador de reservas.

Los campos antiguos de presentación y antetítulo que la plantilla ya no utiliza quedan ocultos en Studio para no ofrecer controles sin efecto; sus datos se conservan para compatibilidad. La home general, el diseño, navegación y formularios se mantienen en código.

La ampliación del esquema debe desplegarse para editar estos campos desde el Studio alojado. La migración editorial y el orden de publicación están documentados en [Migración editorial](sanity/2026-10-31-editorial/README.md). La vista local carga su copia al iniciar: los cambios en Studio necesitan publicarse/reconstruirse o volver a preparar la copia local y reiniciar el servidor.

## Equipo

En el Studio, **Persona del equipo** tiene una ficha por persona. Al publicarla aparecen su página, su nombre en «Equipo», su cara en «Conócenos» y, si va a algún viaje, su sitio en la ficha de ese viaje.

- **Añadir a alguien:** crea la ficha, rellena **Quién es** y sube las fotos. Antes de publicar, confirma que esa persona está de acuerdo con su texto y sus fotos: la página sale en Google.
- **Foto de portada:** vertical u horizontal, nítida, de 2.000 píxeles o más y con sitio por encima de la cabeza, porque ahí va el nombre en grande. Pulsa el icono de recorte y coloca el círculo sobre la cara.
- **El nombre detrás de la persona:** ese efecto necesita un recorte de la foto que se prepara aparte. Hasta que esté, el nombre sale igual de grande pero sin pasar por detrás. Avisa al cambiar una foto de portada.
- **Frase:** una o dos frases, hasta 160 caracteres. Es lo que enseñan Google y WhatsApp al compartir su ficha.
- **En qué te ayuda:** de uno a tres puntos, en general. Lo que hará en un viaje concreto se escribe en ese viaje.
- **Quitar a alguien:** apaga **Mostrar en la web** y publica. Desaparecen su página, su cara y su sitio en los viajes. Si algún texto de un viaje la nombra, cámbialo a mano.
- **Dirección de su ficha:** no la cambies después de publicar; los enlaces compartidos dejarían de funcionar.

**Quién va a cada salida.** En el viaje, «Fechas y nivel» → «Salidas» → la fecha → **Quién va**: elige una o dos personas, escribe qué hace cada una en ese viaje («Coordina el viaje», «Coach de surfskate») y, si quieres, una frase y hasta tres puntos. Cada fecha tiene su lista. Solo salen personas con la ficha publicada y visible. Con la lista vacía, la ficha del viaje queda como hasta ahora.

Si la ficha de una persona llega con un error, la web se publica sin ella y el motivo queda en el registro del despliegue en Vercel.

## Marcas colaboradoras

En el Studio, **Marca colaboradora** tiene una ficha por marca: IATI Seguros, Holafly, Deeply y Station Skate. Al publicar un cambio se actualizan solas la página «Prepara tu viaje» y, si es la marca del seguro, también las fichas de los viajes, las preguntas frecuentes y las condiciones.

- **Cambiar un descuento, un código o un enlace:** edita el campo y publica. Escribe el descuento solo con el número.
- **Quitar una marca:** apaga **Mostrar en la web** y publica. Su apartado se queda, sin la marca. La ficha se conserva por si vuelve.
- **Cambiar una marca por otra:** apaga y publica la antigua; después crea la nueva en el mismo **Apartado**. Cada apartado muestra una sola marca y el Studio no deja publicar dos.
- **El enlace ya aplica el descuento:** enciéndelo solo si al entrar por el enlace el precio sale rebajado sin escribir un código. Si está apagado, el código es obligatorio.
- **Texto:** una a tres frases sobre la marca. El descuento, el código y el botón se añaden solos. El texto de Holafly nombra a IATI: si cambias de seguro, revísalo también.
- **Logo:** opcional, en PNG o JPG, recortado. Sin logo aparece el nombre.
- **Identificador:** es el nombre de la marca en los informes de visitas; no lo cambies.

Los apartados, sus consejos, las fotos y el diseño de la página se mantienen en código. Si una ficha llega con un error, la web se publica sin esa marca y el motivo queda en el registro del despliegue en Vercel.

## Inscripciones Brevo (implementación local, pendiente de despliegue)

Cada destino tiene `/inscripciones/{slug}/`, por ejemplo `/inscripciones/el-palmar/`. Los botones «Inscribirme» de la ficha y del selector llevan al formulario común. Una salida única queda seleccionada; si hay varias, se pide elegir fecha. Los enlaces de una fecha concreta incluyen `?salida={id-de-la-salida}`; los enlaces históricos fechados también seleccionan su fecha. Si esa fecha está completa se exige una nueva elección y se avisa, sin sustituirla automáticamente.

El formulario conserva el destino de envío y los nombres/valores del HTML proporcionado por Brevo. Los campos se envían directamente a Brevo, sin claves API en la web ni guardado en el navegador. WhatsApp sigue disponible para dudas. Enviar la inscripción no cobra ni confirma la reserva.

Las ocho salidas del formulario recibido se vinculan por destino, fecha inicial y final. Para nuevas fechas, crea primero la opción de **VIAJE_SURF** en Brevo y copia su valor numérico al campo **Valor VIAJE_SURF en Brevo** de esa salida en Studio (disponible al desplegar el esquema). No uses el nombre del destino como valor ni reutilices el ID para otra fecha. La construcción rechaza IDs duplicados entre salidas disponibles. Actualiza la configuración común del formulario si cambian sus campos o su URL de envío.

Una fecha completa, un viaje por anunciar o una salida sin correspondencia en Brevo no permite inscripción y conserva la consulta al equipo. Al despublicar el viaje y reconstruir se retira el formulario también de sus rutas antiguas. La disponibilidad es editorial: un formulario ya abierto puede quedar desactualizado hasta recargar; Brevo no es un inventario de reservas.

La recepción en la cuenta del cliente y las automatizaciones/listas/confirmaciones configuradas en Brevo requieren una prueba coordinada con el cliente. Las comprobaciones locales interceptan todos los envíos y no crean contactos.

## Regalos por Instagram

Un regalo es un PDF o un enlace (por ejemplo, un grupo de WhatsApp) que mandamos por email a quien lo pide en Instagram. Funciona así: alguien comenta una palabra en una publicación (por ejemplo «GUIA»), ManyChat le escribe por chat, le pide el email y la web le envía el regalo. Tú preparas dos cosas: la ficha del regalo en Studio y la automatización en ManyChat.

### 1. Crear un regalo en Studio

1. En Studio, crea un documento nuevo de tipo **Regalo**.
2. Rellena los campos:
   - **Nombre del regalo:** es el título del email. Ejemplo: «Guía para el take-off».
   - **Identificador:** la palabra que ManyChat enviará para este regalo, en minúsculas, sin acentos ni espacios (se admiten números y guiones). Ejemplo: `guia`. Máximo 40 caracteres. **No lo cambies después de publicarlo.**
   - **Asunto del email:** lo que verá la persona en su bandeja de entrada.
   - **Texto del email:** dos o tres frases. El saludo y el botón se añaden solos.
   - **Texto del botón:** por ejemplo «Descargar la guía» o «Entrar al grupo».
   - **Enlace del regalo:** si es un PDF, súbelo como se explica en el paso 3 «Sustituir el PDF» de esta guía (bucket `lst-descargas`) y pega aquí su dirección: debe ser `https://descargas.letsurftogether.com/` seguido del nombre del archivo y terminar en `.pdf` (Studio no la acepta si no). Si es un grupo de WhatsApp, pega el enlace de invitación. Debe empezar por `https://`.
   - **Foto (opcional):** si no pones ninguna, el email lleva la foto general de LST.
3. Pulsa **Publicar**. Hasta que no esté publicada, la ficha no entrega nada. No hace falta esperar a ningún despliegue de la web: el regalo funciona en cuanto publicas.

### 2. ManyChat, una sola vez: el flujo «Entregar regalo»

Este flujo es común a todos los regalos y lo montas una única vez. El paso «External Request» solo está disponible en los planes de pago de ManyChat.

**Antes de empezar**, crea en ManyChat, todos de una vez, estos seis campos de usuario nuevos:

- `regalo`, de tipo texto: qué regalo ha pedido la persona.
- `novedades`, de tipo texto: si quiere recibir avisos de próximos viajes.
- `motivo` y `enlace`, de tipo texto: parte de la respuesta de la web.
- `ok` y `enviado`, de tipo verdadero/falso (Boolean): el resto de la respuesta.

Así, cuando los pasos siguientes hablen de ellos, ya existen.

Crea un flujo nuevo llamado **Entregar regalo** con estos pasos, en este orden:

1. **Mensaje con botón.** Escribe un mensaje de bienvenida, por ejemplo «¡Hola! Te lo mando por email», con un botón «Quiero recibirlo». Ni el chat ni el email tienen por qué decir «regalo»: escribe lo que mandas (la guía, el enlace al grupo…).
2. **Pedir el email.** Añade una pregunta que pida el email y guarda la respuesta en el campo de email de ManyChat.
3. **Pregunta de novedades.** Escribe «¿Quieres que te avisemos de los próximos viajes?» con dos botones, «Sí» y «No». El botón «Sí» guarda `sí` en el campo `novedades`; el botón «No» guarda `no`.
4. **Vaciar los campos de la respuesta.** Añade una acción que vacíe los campos de usuario `ok`, `enviado`, `motivo` y `enlace` que creaste al principio (los rellena el paso 6). Así no queda la respuesta de una vez anterior.
5. **External Request.** Añade un paso «External Request» y rellénalo así:
   - **Método:** `POST`.
   - **URL:** `https://www.letsurftogether.com/api/regalo/` (con la barra del final).
   - **Cabecera** (header): nombre `Authorization`, valor `Bearer ` (con un espacio después) seguido de la clave que te hemos dado. Esa clave no se comparte con nadie ni se pega en ningún otro sitio.
   - **Cuerpo** (body), de tipo JSON. Pega este texto tal cual y sustituye cada valor entre `<` y `>` (incluidos los símbolos `<` y `>`, pero no las comillas) por el campo de ManyChat que indica. Para ello, en ManyChat, coloca el cursor en el valor y elige el campo en el selector de campos:

     ```json
     {"email": "<email>", "nombre": "<nombre de pila>", "instagram": "<usuario de Instagram>", "regalo": "<campo regalo>", "origen": "instagram", "novedades": "<campo novedades>"}
     ```

     - `<email>`: el email que ha escrito la persona.
     - `<nombre de pila>`: su nombre de pila.
     - `<usuario de Instagram>`: su usuario de Instagram.
     - `<campo regalo>`: el campo `regalo` que has creado.
     - `<campo novedades>`: el campo `novedades` que has creado.
     - `"origen": "instagram"` se queda como está, escrito exactamente así.
6. **Guardar la respuesta.** En la pestaña de respuesta del paso, asigna estas cuatro partes de la respuesta a los campos de usuario del mismo nombre que creaste al principio: `ok`, `enviado`, `motivo` y `enlace`.
7. **Las cuatro salidas.** Añade una condición con estas cuatro ramas, que ManyChat comprueba en este orden:
   1. `ok` es verdadero y `enviado` es verdadero: mensaje «Te lo acabo de mandar. Mira también en spam.»
   2. `ok` es verdadero y `enviado` es falso: mensaje «Ya te lo mandé a ese email. Aquí lo tienes otra vez:» seguido del enlace (el campo `enlace`).
   3. `motivo` es `email`: mensaje «Ese email no parece correcto. ¿Me lo escribes otra vez?» y vuelve al paso 2 para pedirlo de nuevo.
   4. Cualquier otro caso: si `enlace` no está vacío, entrégalo en el chat con un mensaje con ese enlace; si está vacío, escribe «Algo ha fallado. Escríbenos y te lo mandamos.»

   Si todas tus pruebas acaban en «Algo ha fallado», comprueba que la cabecera tiene la clave exactamente como te la dimos, con `Bearer ` delante.

Cuando el flujo funcione, actívalo y no lo toques más: todos los regalos pasan por aquí.

### 3. ManyChat, por cada regalo nuevo

1. Duplica la automatización de un regalo anterior (o crea una nueva con el mismo esquema).
2. Cambia la palabra que escucha, por ejemplo «GUIA».
3. Añade un paso que fije el campo `regalo` con el **Identificador** exacto de la ficha de Studio (por ejemplo `guia`).
4. Haz que la automatización salte al flujo común **Entregar regalo**.
5. Elige dónde escucha. Hay dos maneras:
   - **Palabra que solo usas para este regalo** (por ejemplo, GUIA no se usa en ningún otro). Puede escuchar «cualquier publicación o reel» y también los mensajes directos. Funciona en cualquier publicación, historia o mensaje.
   - **Palabra que se repite en otras publicaciones.** Limita el disparador a esta publicación concreta. Nunca lo pongas en «cualquier publicación» y no añadas el disparador por mensaje directo, porque un mensaje directo no dice de qué publicación viene.

### 4. Palabras repetidas y contenido nuevo

- Puedes repetir una misma palabra en varios regalos solo si cada automatización escucha en su propia publicación. Si alguna automatización con esa palabra escucha en «cualquier publicación», ManyChat ejecuta siempre la más antigua y los demás regalos no se entregan.
- Si el contenido cambia, crea una **ficha nueva con un identificador nuevo**. No edites el enlace de una ficha que ya se ha usado: quien pidió el regalo anterior recibiría «Ya te lo mandé» en vez del email nuevo.

### 5. Probarlo y retirar un regalo

- **Probarlo:** con una cuenta de Instagram personal (no con la propia cuenta de LST), comenta la palabra en la publicación, pulsa el botón, escribe tu email y responde a las preguntas. Comprueba que llega el email (mira en spam) y que el botón abre el regalo. Si lo repites con el mismo email, el chat debe decir «Ya te lo mandé a ese email»: es lo correcto. Para probar otra vez el mismo regalo con el mismo email, antes quítate en Brevo de la lista «Regalo · <identificador>». Prueba cada regalo nuevo una vez antes de publicar la publicación: así su lista queda ya creada en Brevo.
- **Las listas de regalos:** estar en una lista «Regalo · …» no es permiso para mandar campañas. Solo han dicho que sí a las novedades los contactos con `OPT_IN`.
- **Próximos viajes en el email:** debajo del botón, el email enseña los tres próximos destinos con fecha, cada uno con su foto, sus fechas y el enlace a su página. No hay que hacer nada: se leen de Studio en el momento de cada envío. No aparecen los viajes completos, los que ya han empezado ni los que no tienen fecha; si no queda ninguno, el email sale sin ese apartado.
- **Retirar un regalo:** en Studio, abre la ficha y despublícala. Desde ese momento ya no se entrega y el chat responde «Algo ha fallado. Escríbenos y te lo mandamos.» Conviene desactivar también la automatización en ManyChat.

### 6. Límite diario

Se pueden mandar hasta 300 emails al día, y son los de toda la cuenta de Brevo (formularios y confirmaciones incluidos), no solo los de regalos. Si se supera, el email no sale, pero el flujo no se rompe: la persona recibe el regalo directamente en el chat, con el enlace. Al día siguiente el envío por email vuelve a funcionar.

## Dossier por email desde los anuncios de Meta

Quien rellena el formulario de un anuncio de Meta recibe al momento un email con el dossier de cada salida de ese destino. Funciona solo con Brevo, sin Zapier ni ninguna otra herramienta: Brevo recibe el lead, lo mete en la lista del destino y una automatización envía el email.

| Destino | Lista en Brevo | Automatización y email |
|---|---|---|
| Marruecos | LEADS_MARRUECOS_ENERO_2027 | Dossier · Marruecos |
| Maldivas | LEADS MALDIVAS 2027 | Dossier · Maldivas |
| Fuerteventura | LEADS FUERTEVENTURA | Dossier · Fuerteventura |
| Senegal | LEADS SENEGAL | Dossier · Senegal |

### 1. Conectar Meta con Brevo (una vez)

1. En Brevo, abre **Integraciones** y busca **Meta Ads (by Brevo)**. Pulsa **Configurar la integración**, ponle un nombre y continúa.
2. Elige **Sincronizar leads de Meta Ads con Brevo** y entra con la cuenta personal de Facebook que gestiona los anuncios (necesitas ser administrador o gestor de la página).
3. Elige la página de Let’s Surf Together.
4. Por cada formulario: elígelo, elige su lista (la de la tabla) y empareja las preguntas:
   - Correo electrónico → email.
   - Nombre → **NOMBRE**. Apellidos → **APELLIDOS**. Teléfono → **WHATSAPP**.
   - Fecha, si el formulario la pregunta → **FECHA_DESTINOS**.
   - Casilla de «avisadme de próximos viajes», solo si el formulario la tiene → **OPT_IN**. No emparejes **OPT_IN** con ninguna otra pregunta.
5. Pulsa **Añadir formulario** para el siguiente destino y, al terminar, **Guardar y activar**.

Solo entran los leads que rellenen el formulario después de activarlo; los anteriores no se importan.

### 2. Probarlo antes de activar la automatización

1. Abre la herramienta de pruebas de anuncios de clientes potenciales de Meta (Lead Ads Testing Tool), elige la página y el formulario y envía un lead de prueba con un email tuyo.
2. En Brevo, comprueba que ese contacto aparece en la lista del destino.
3. Activa la automatización «Dossier · <destino>» (Automatizaciones → abrirla → **Activar**).
4. Envía otro lead de prueba **con otro email** y comprueba que llega el email (mira también en spam) y que cada botón abre su dossier.
5. Repite el lead del paso 4 **con ese mismo email** y comprueba que el email vuelve a llegar. Si no llega, Brevo no está contando como nueva entrada a alguien que ya estaba en la lista: avísanos antes de activar el resto.

### 3. Cómo funcionan los botones del email

Cada botón lleva a `https://www.letsurftogether.com/dossier/<salida>/`, que abre siempre el PDF que tenga esa salida en Studio. Si cambias un PDF siguiendo el paso 3 «Sustituir el PDF», el email manda el nuevo sin tocar nada en Brevo. Cuando la salida pasa o se despublica, el enlace lleva a la página de viajes.

No hace falta montar la dirección a mano: en Studio, abre el viaje, entra en «Fechas y nivel» → la salida, y copia el campo **Enlace del dossier para los emails de Brevo (no se edita)**.

### 4. Añadir un destino o una fecha nueva

**Una fecha nueva en un destino que ya tiene email:** publica la fecha en Studio, copia su enlace fijo y, en Brevo, abre la automatización del destino, entra en el paso del email y añade una línea con la fecha, otra con el nivel y un botón «Descargar dossier» con ese enlace. Guarda.

**Un destino nuevo:**

1. Crea en Brevo la lista del destino (Contactos → Listas → Crear una lista).
2. En Automatizaciones, duplica la de otro destino y cambia la lista que la inicia.
3. Dentro de su paso del email, cambia el asunto, el título, la foto, las fechas, el nivel y el enlace de cada botón (cópialo de Studio).
4. En la integración de Meta Ads, añade el formulario nuevo con su lista.
5. Prueba como en el punto 2 y activa la automatización.

### A tener en cuenta

- Estos emails cuentan dentro de los 300 envíos diarios de toda la cuenta de Brevo.
- Cada automatización guarda su propia copia del email. Para cambiar el texto, una fecha o un botón, abre la automatización, entra en el paso del email y edítalo ahí: los cambios en Plantillas no llegan a lo que ya se envía. Desde ese mismo paso puedes enviarte una prueba.
- Estar en una lista de leads no es permiso para mandar campañas: solo los contactos con **OPT_IN** han aceptado recibir novedades.
- Cada vez que alguien rellena el formulario recibe el email, aunque ya lo hubiera pedido antes.
