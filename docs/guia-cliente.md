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

En «Programa» se editan los títulos y textos del plan, actividades, spots, alojamiento, inclusiones, exclusiones y acompañamiento. Los títulos del programa se muestran literalmente. El nombre y el texto del acompañamiento salen de ese viaje; sin información no se atribuye un coordinador concreto.

**Coaches del viaje:** en «Programa» → «Acompañamiento» → **Coaches del viaje** puedes añadir uno o dos coaches con su nombre, qué hacen en el viaje («Coach de surf», «Coach de surfskate»), una presentación breve, hasta tres cosas que trabajan contigo, una foto en acción y, si quieres, un retrato. Con dos coaches la ficha muestra sus fotos juntas unidas por un «+»; con uno, foto y texto lado a lado. El título y la descripción de «Acompañamiento» hacen de entradilla. Si no añades coaches, se mantiene la tarjeta de acompañamiento de siempre.

Si un documento muestra **Contenido compartido del viaje**, contiene una fecha adicional de un viaje ya agrupado. Abre el documento enlazado para editar sus textos, fotos o programa. Los controles compartidos se ocultan en la fecha adicional para evitar cambios sin efecto; sus fechas, tarifas, disponibilidad, capacidad, PDF y condiciones propias siguen siendo editables. Para añadir nuevas fechas, usa preferentemente la lista «Salidas» del viaje principal.

Las FAQs propias tienen prioridad sobre las sugerencias generales para la misma pregunta. Las condiciones de cancelación pueden mantenerse aquí o en las condiciones del viaje, según el contenido aprobado. La «Opinión de un viajero» es opcional: al retirarla desaparece de la ficha y no se recupera una cita por el nombre del destino.

En cada salida puedes indicar **Señal y condiciones de esta salida**. Cada campo vacío hereda el valor general del viaje. Si las señales difieren entre fechas, el resumen no anuncia una señal común: cada fecha conserva la suya. Capacidad es el máximo del grupo; disponibilidad es un estado manual, no un contador de reservas.

Los campos antiguos de presentación y antetítulo que la plantilla ya no utiliza quedan ocultos en Studio para no ofrecer controles sin efecto; sus datos se conservan para compatibilidad. La home general, el diseño, navegación y formularios se mantienen en código.

La ampliación del esquema debe desplegarse para editar estos campos desde el Studio alojado. La migración editorial y el orden de publicación están documentados en [Migración editorial](sanity/2026-10-31-editorial/README.md). La vista local carga su copia al iniciar: los cambios en Studio necesitan publicarse/reconstruirse o volver a preparar la copia local y reiniciar el servidor.

## Inscripciones Brevo (implementación local, pendiente de despliegue)

Cada destino tiene `/inscripciones/{slug}/`, por ejemplo `/inscripciones/el-palmar/`. Los botones «Inscribirme» de la ficha y del selector llevan al formulario común. Una salida única queda seleccionada; si hay varias, se pide elegir fecha. Los enlaces de una fecha concreta incluyen `?salida={id-de-la-salida}`; los enlaces históricos fechados también seleccionan su fecha. Si esa fecha está completa se exige una nueva elección y se avisa, sin sustituirla automáticamente.

El formulario conserva el destino de envío y los nombres/valores del HTML proporcionado por Brevo. Los campos se envían directamente a Brevo, sin claves API en la web ni guardado en el navegador. WhatsApp sigue disponible para dudas. Enviar la inscripción no cobra ni confirma la reserva.

Las ocho salidas del formulario recibido se vinculan por destino, fecha inicial y final. Para nuevas fechas, crea primero la opción de **VIAJE_SURF** en Brevo y copia su valor numérico al campo **Valor VIAJE_SURF en Brevo** de esa salida en Studio (disponible al desplegar el esquema). No uses el nombre del destino como valor ni reutilices el ID para otra fecha. La construcción rechaza IDs duplicados entre salidas disponibles. Actualiza la configuración común del formulario si cambian sus campos o su URL de envío.

Una fecha completa, un viaje por anunciar o una salida sin correspondencia en Brevo no permite inscripción y conserva la consulta al equipo. Al despublicar el viaje y reconstruir se retira el formulario también de sus rutas antiguas. La disponibilidad es editorial: un formulario ya abierto puede quedar desactualizado hasta recargar; Brevo no es un inventario de reservas.

La recepción en la cuenta del cliente y las automatizaciones/listas/confirmaciones configuradas en Brevo requieren una prueba coordinada con el cliente. Las comprobaciones locales interceptan todos los envíos y no crean contactos.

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
