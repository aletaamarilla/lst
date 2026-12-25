# Mosaico de fotos: plan

**Goal:** que la portada de cada viaje reparta sus fotos según su forma, sin cortar cabezas.
**Architecture:** `scripts/cover-mosaic.mjs` calcula en el build los tres repartos; `render-trips.mjs` los escribe como variables CSS en cada foto; `dist/trip-page.css` elige el reparto por media query. Sin JavaScript nuevo en la página.
**Spec:** `docs/superpowers/specs/2026-12-25-mosaico-fotos-viajes-design.md`

## Constraints

- No commitear un build completo: `npm run build` mezcla Sanity en `dist/`. Solo `trip-page.css`, `trip-bundle.css` regenerado y las páginas de viaje rehechas con el catálogo guardado.
- Por debajo de 700 px el HTML y el CSS dan el mismo resultado que antes.

## Review Focus

- Foto sin medidas en la URL (local): cuenta como 3:2.
- Dos fotos verticales, o portada vertical: hay mosaico, no error.
- Panorámicas o tiras muy estrechas: se dejan fuera antes que hacer un hueco diminuto.
- Veinte fotos: el cálculo no puede frenar el build.
- Foto que no sale en un reparto: oculta ahí, pero sigue en la galería y en el móvil.

## Task 1: reparto (`scripts/cover-mosaic.mjs`, `scripts/cover-mosaic.test.mjs`)

- [x] `coverMosaic(ratios, {target, max, minHeight})` → `{share, tiles: [{photo, x, y, w, h}]}` o `null` con menos de dos fotos o sin reparto posible. `x`, `y`, `w`, `h` son fracciones de la portada.
- [x] Tests: cada hueco conserva la proporción de su foto (±0,5 %); los huecos cubren la portada sin solaparse; la portada es la primera columna entera; las siete galerías publicadas dan 0 fotos con más de un 10 % de recorte en ventanas normales; casos de Review Focus.

## Task 2: página (`scripts/render-trips.mjs`, `dist/trip-page.css`, `dist/trip-bundle.css`)

- [x] `data-mosaic` en `.trip-opening-gallery`; `--mid-s/--wide-s/--short-s` en `.trip-cover`; por foto, `--{mid,wide,short}-{x,y,w,h}` y `data-in="mid wide short"`.
- [x] `sizes` de cada foto según el ancho de su hueco.
- [x] CSS: sustituir «PORTADA EN MOSAICO» y poner la sombra en `.trip-heading-row::before`.
- [x] Test en `scripts/trip-cover-images.test.mjs`; `check-dialogs.mjs` desliza la portada solo por debajo de 700 px.

## Task 3: comprobar y enseñar

- [x] `npm test`, `check-dialogs.mjs`, capturas de los ocho viajes en 390, 768, 1024, 1366×650, 1470×800, 1920×950 y 2560×1300.
- [x] Medir en el navegador el recorte real de cada foto y el contraste del título.
- [ ] Push a `development` y revisar staging. `main` espera al visto bueno.
