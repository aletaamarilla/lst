# Viajes a medida: el billete que se rellena · diseño

Aprobado en la conversación el 26/11/2026. Rama `development`, solo en local: no se confirma ni se sube nada hasta que el usuario lo diga.

## Por qué

El cliente (LST) quiere dos vías de negocio nuevas además de las salidas con fecha: viajes diseñados con **creadores y especialistas** (yoga, respiración, nutrición, entrenamiento, foto…) para su comunidad, y viajes para **grupos y empresas** (team building, colegios, universidades, clubs, amigos, familias). Su PDF pedía un menú «Viajes» con tres opciones y dos páginas con formulario.

La primera versión (menú + dos páginas) funcionaba, pero el usuario la rechazó: «parecen páginas diseñadas con IA». Seguía el esquema de cualquier landing (portada, tarjeta partida, «Cómo funciona 1-2-3», formulario largo). Pide un **embudo de captación** con personalidad, en línea con el resto de la web, usando técnicas de diseño de formularios y captación.

## Objetivos

- Que pedir propuesta apetezca y cueste poco: la primera pregunta ya en la portada, cuatro pasos cortos, casi sin teclear.
- Que se reconozca LST: billetes, cortes perforados, sellos, las figuras a escala de /niveles/, fotos reales de viajes, palabras de surfista.
- Recoger lo que el equipo necesita para preparar la propuesta: quiénes son, cuántos, qué nivel, cuándo, dónde y cómo contactar.
- Una salida por WhatsApp para quien no quiere formularios, con lo que ya ha contestado.
- Que se llegue a estas páginas desde donde hay intención: ficha de viaje, catálogo, pie, FAQs y home.

## No objetivos

- Conectar el envío (Brevo, correo de aviso, GA4 por formulario). Sigue pendiente del correo de destino que confirme LST. Los formularios siguen en **vista previa**.
- Rediseñar otras páginas más allá de los accesos.

## Lo que lo haría fracasar aunque funcione

- Volver a la plantilla: «Cómo funciona 1-2-3», rejillas de tarjetas con iconos, eslóganes en grande, píldoras, carruseles laterales en el móvil, bloques altos en el móvil.
- Inventar datos del cliente: precios, mínimo de personas, plazos de respuesta, testimonios, cifras de clientes.
- Que el envío de la vista previa parezca real.

## Enfoques

1. **Billete por pasos en la propia web (elegido).** Lleva el diseño de LST, los datos irán a Brevo como la inscripción y GA4 podrá medir cada paso al conectarlo.
2. Typeform, Tally o Google Forms incrustado (el cliente lo dejaba abierto). Rápido y con buena experiencia, pero no parece LST, los datos quedan en otra herramienta, añade cookies de terceros y la medición se complica.
3. El formulario único de antes, restilado. Menos trabajo, pero más fricción, y no resuelve que «parece IA».

## Diseño

### Estructura de las dos páginas

1. **Portada:** foto real a sangre, título (≤ 84 px) y entradilla de dos líneas. Encima de la foto, la primera pregunta como casillas: «¿Quiénes sois?» (grupos) o «¿Qué haces tú?» (creadores). Tocar una casilla la marca en el billete y abre el paso 2.
2. **El billete** sobre una banda de mar con líneas de ola (como el menú móvil). Título de sección y una frase con lo que pone cada uno. Billete de papel con borde de 2 px, corte perforado y muescas. En la parte principal van los pasos; en la matriz, el resumen que se va escribiendo. En el móvil la matriz va arriba, en una franja compacta.
3. **Apoyo, debajo del billete:**
   - Grupos: «Para todos los niveles» con las cuatro figuras a escala de /niveles/, y team building con su foto real.
   - Creadores: «Así podría ser un día», que cambia según la especialidad elegida (tu sesión de yoga, de respiración…).
4. **Cierre** en banda de tinta con WhatsApp, como el resto de la web.
5. **Móvil:** barra fija «Pedir propuesta» cuando la portada ya no se ve y el billete tampoco.

### Pasos de Grupos y empresas

1. **Quiénes:** Empresa (team building incluido) · Colegio o instituto · Universidad · Club o asociación · Amigos · Familia · Otro.
2. **Cuántos:** contador «− 10 +» (de 2 a 200) que dibuja una fila de surfistas, hasta 24 y «+n». Debajo, «¿Quién se ha subido a una tabla?»: Nadie todavía · Algunos · Hay de todo · Todos surfean.
3. **Cuándo y dónde:**
   - Época: Primavera · Verano · Otoño · Invierno · Aún no lo sabemos.
   - Duración: Un día · Fin de semana o puente · Una semana.
   - Destinos, se pueden marcar varios, con foto real: España · Canarias · Marruecos · Senegal · Maldivas · Otro o sorprendednos (Portugal, Sri Lanka…).
4. **Vosotros:**
   - Nombre de la empresa, el centro o el grupo. La etiqueta cambia según el tipo; es opcional para amigos y familia.
   - Persona de contacto, correo y teléfono con prefijo.
   - «¿Algo más?», opcional.
   - Privacidad.
   - Botón «Pedir propuesta», con la nota «Pedir la propuesta no implica ningún pago», que sigue la frase que ya usa la home.

### Pasos de Organiza tu propio viaje

1. **Qué haces:** Creo contenido · Yoga · Respiración · Nutrición · Entrenamiento · Foto o vídeo · Escuela de surf · Otra cosa.
2. **Tu comunidad:**
   - Tu cuenta (@ o enlace; se puede poner más de una).
   - Tamaño de la comunidad, opcional: menos de 5.000 · 5.000–20.000 · 20.000–100.000 · más de 100.000.
   - Dónde vives.
3. **Tu idea:**
   - Época (igual que en grupos).
   - Destino (igual que en grupos).
   - Tu idea, obligatoria, con un ejemplo según la especialidad.
4. **Tú:** nombre, apellidos, correo, teléfono y privacidad. Botón «Enviar mi propuesta».

### Comportamiento

- **Validación:** se comprueba cada paso al pulsar «Siguiente». El mensaje sale bajo el campo y el foco va al primer error.
- **Progreso:** cuatro etiquetas de texto con subrayado naranja; los pasos ya hechos se pueden volver a abrir. Al cambiar de paso, el foco va a la pregunta y se anuncia «Paso n de 4».
- **Matriz del billete:** se actualiza con cada cambio. En creadores dice «Viaje de surf con @cuenta».
- **Envío (vista previa):** no sale nada de la página. El billete enseña el «gracias» del cliente, cae el sello «Solicitado» con la fecha de hoy y aparece la nota «Vista previa: este formulario todavía no envía nada a LST».
- **WhatsApp:** «Prefiero WhatsApp», dentro del billete, abre el chat con un mensaje que incluye las respuestas, sin correo ni teléfono. En GA4 es `whatsapp_click` con `cta_location=registration` (el formulario).
- **Enlaces con respuesta ya marcada:**
  - `?grupo=empresa` y `?haces=yoga` marcan el paso 1 y abren el 2.
  - `?destino=<viaje>` marca el destino (lo usan las fichas).
- **Sin JavaScript:** todos los pasos se ven seguidos, como un formulario normal.
- **Movimiento reducido:** sin animaciones, tampoco la del sello.

### Accesos

1. **Ficha de viaje**, en «Puedes venir por tu cuenta»: «¿Venís en grupo o con vuestra empresa? Os montamos este viaje» → `/grupos-y-empresas/?destino=<viaje>#billete`.
2. **Catálogo /viajes/:** en «Comprueba tu nivel» y en el aviso de «no hay salida para ese nivel», una salida hacia los viajes a medida.
3. **Pie de todas las páginas:** «Grupos y empresas» y «Organiza tu viaje».
4. **FAQs**, tema «Ir en grupo»: dos preguntas nuevas, una para grupos y empresas y otra para creadores y especialistas.
5. **Home:** franja corta con las dos opciones antes del cierre.
6. **`llms.txt`:** las dos páginas.

## Restricciones

- `dist/` es la plantilla del build y el build trae el CMS vivo. Por eso los cambios en `dist/` se hacen dirigidos: fichas e inscripciones se regeneran con el snapshot guardado, no con un build completo.
- `npm test` y `npm run check` en verde. Si cambia `home.css`, se regenera `trip-bundle.css`.
- Escala de la web: títulos de página ≤ 84 px y de sección ≤ 56 px; controles de 2 px y tarjetas de 4 px. Nada de píldoras. Composición de cartel en el móvil: títulos y entradillas al centro; listas y formularios, a la izquierda.

## Decisiones del constructor (mías, a revisar)

- Textos concretos dentro de este tono, tamaños y espaciados, el dibujo del surfista de la fila (a partir de la persona de /niveles/), el icono de marcado y la animación del sello.
- Fotos de destinos:
  - España: El Palmar.
  - Canarias: Fuerteventura.
  - Marruecos, Senegal y Maldivas: la foto de su tarjeta en el CMS.
  - «Otro»: sin foto.
- El contador empieza en 10.

## Pendiente de confirmar con LST

- Portugal y Sri Lanka en la lista de destinos (vienen de su texto, pero no están en el catálogo).
- El correo de destino y la conexión con Brevo, el aviso automático, un evento por formulario en GA4 y la línea de `/privacidad/` que cubra estas consultas.
