# Mosaico de fotos en la portada de los viajes

Fecha: 2026-12-25 · Estado: aprobado en la conversación sobre una prueba con las fotos publicadas

## Por qué

Desde 700 px, la portada de un viaje con cinco fotos o más usaba cinco huecos fijos, todos apaisados.
Una foto vertical perdía hasta un 65 % de su altura y a la gente se le cortaba la cabeza (Maldivas en Semana Santa).

## Qué se quiere

- Cada hueco tiene la forma de su foto: las verticales ocupan una columna alta y las horizontales se apilan.
- El reparto se calcula solo para cada viaje con las fotos de Sanity. Nadie elige plantillas en Studio.
- La portada va siempre primera. Las demás siguen el orden de Sanity mientras encajen.
- La sombra del título oscurece detrás de las letras, no toda la franja.
- Vale desde dos fotos.

No cambia: el móvil (una foto por pantalla, se desliza), la galería grande al pulsar, «Ver las N fotos» ni los viajes con una sola foto.

Sería un fracaso: volver a cortar cabezas, que la portada ocupe toda la pantalla o que el título no se lea.

## Cómo se reparte

La portada se divide en columnas de la misma altura. Una columna con una foto de proporción `r` mide `r` de ancho por 1 de alto;
con varias apiladas, `1 / (1/r1 + 1/r2 + …)`. La suma `S` de las columnas es la proporción de la portada entera, así que con
alto = ancho / `S` ninguna foto se recorta. La altura se limita a entre 340 px y el 64 % de la ventana (900 px como máximo), y solo lo que
se pase de ahí se recorta, por igual en todas.

Tres repartos por viaje, porque la proporción del hueco depende de la ventana:

En tableta ningún hueco baja del 32 % de la altura, para que el botón de la galería no tape caras; en escritorio, del 27 %.

| Reparto | Cuándo | `S` buscada | Fotos |
|---|---|---|---|
| `mid` | 700–1099 px | 2,0 | hasta 4 |
| `wide` | desde 1100 px | 2,9 | hasta 6 |
| `short` | desde 1100 px y ventana el doble de ancha que de alta, o casi (39/20) | 3,35 | hasta 7 |

## Alternativas

- **Mosaico calculado (elegida).** Sin recortes y sin trabajo para quien edita.
- **Punto de enfoque de Sanity en los huecos de ahora.** Hay que marcarlo foto a foto y una vertical sigue perdiendo más de la mitad. Queda como mejora aparte para el móvil.
- **Una foto en la portada y todas en una sección más abajo.** Alarga la página y esconde las fotos.
