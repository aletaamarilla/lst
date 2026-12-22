// Portadas del equipo. Cada portada lleva tres capas: la foto, el nombre de la persona y, por
// delante, la persona recortada de esa misma foto. Así el nombre queda POR DETRÁS de ella, como la
// cabecera de una revista. En /equipo/ la portada va pasando por todo el equipo y la lista de
// nombres la cambia; en la ficha de cada persona es una sola portada, quieta.
const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
const nums = v => (v ? v.split(',').map(Number) : null);

// Coloca la foto para que la cara caiga donde toca y pone el nombre a la altura del pelo.
function place(scene) {
  const cw = scene.clientWidth, ch = scene.clientHeight;
  if (!cw || !ch) return;
  const d = scene.dataset;
  const name = scene.querySelector('.tm-scene-name');
  const wide = cw / ch > 1.35;
  const header = scene.closest('[data-under-header]') ? document.querySelector('.site-header')?.offsetHeight || 0 : 0;
  // Centro y alto de la cara. Si solo es una suposición (data-guess), no manda sobre el encuadre.
  const [fx, fy, fh] = nums(d.face) || [.5, .4, .25], face = 'face' in d && !('guess' in d), cut = !!scene.querySelector('.tm-scene-cut');
  let left = 0, top = 0, rw = 0, rh = 0, faceY = ch * .5, faceH = ch * .2, headW = 0, inset = false;
  if (d.w) {
    const iw = +d.w, ih = +d.h;
    const cover = Math.max(cw / iw, ch / ih);
    const want = (ch * (wide ? .24 : .2)) / (fh * ih);
    let scale = Math.min(Math.max(want, cover), cover * 1.4);
    // Una foto vertical muy cerrada, a todo el ancho de una portada apaisada, sería solo cara.
    // Entonces va más pequeña y centrada, y los lados se funden con la misma foto desenfocada.
    inset = wide && face && (fh * ih * cover) / ch > .42;
    if (inset) scale = Math.max(ch / ih, (ch * .3) / (fh * ih));
    scene.classList.toggle('is-inset', inset);
    rw = iw * scale;
    rh = ih * scale;
    const ty = wide ? .6 : .56;
    left = Math.max(Math.min(0, cw - rw), Math.min(Math.max(0, cw - rw), cw / 2 - fx * rw));
    // En ese encuadre la foto puede empezar más abajo: deja sitio al nombre encima de la cabeza.
    top = Math.min(inset ? ch : 0, Math.max(ch - rh, ty * ch - fy * rh));
    faceY = top + fy * rh;
    faceH = fh * rh;
    headW = face ? faceH * 1.5 : 0;
  }
  if (name) {
    // El nombre: tan ancho como quepa, sin pasarse de alto.
    name.style.fontSize = '100px';
    const at100 = name.getBoundingClientRect().width || 1;
    const fit = Math.min((cw * .92 * 100) / at100, ch * (wide ? .4 : .34));
    const roof = header + 10;
    let size = fit, y = ch * .46;
    if (d.w) {
      // Cuánto del alto de las letras queda detrás de la cabeza: la mitad. Si la cabeza taparía
      // casi entero un nombre corto, solo el pie de las letras, para que se siga leyendo.
      // Sin recorte no hay nada delante del nombre: va entero por encima de la cabeza.
      const over = !cut ? 0 : headW / ((at100 * fit) / 100) > .42 ? .35 : .5;
      let crown = faceY - faceH * .85;
      const need = fit * .74 * (1 - over);
      if (face && crown - roof < need) {
        // No hay sitio encima de la cabeza: baja la foto lo que se pueda sin cortar la barbilla
        // y, si aun así un nombre corto no cabe, lo encoge un poco. Si habría que encogerlo mucho,
        // se queda a su tamaño detrás de la cabeza, que asoma por los lados.
        const cap = scene.querySelector('.tm-scene-caption');
        const floor = !wide && cap ? cap.offsetTop : ch - 44;
        const shift = Math.max(0, Math.min(need - (crown - roof), inset ? ch : -top, floor - (faceY + faceH * .6)));
        top += shift;
        crown += shift;
        const small = (crown - roof) / (.74 * (1 - over));
        if (over < .5 && small < fit - 1 && small >= fit * .7) size = small;
      }
      y = crown - size * .37 * (1 - 2 * over);
    }
    const half = size * .37;
    name.style.fontSize = `${size}px`;
    name.style.top = `${Math.max(roof + half, Math.min(ch * (wide ? .78 : .72) - half, y))}px`;
  }
  if (d.w) for (const img of scene.querySelectorAll('.tm-scene-photo,.tm-scene-cut')) Object.assign(img.style, {left: `${left}px`, top: `${top}px`, width: `${rw}px`, height: `${rh}px`});
  scene.classList.add('is-placed');
}

// Las fotos y el recorte de una portada se piden la primera vez que hace falta enseñarla.
const loads = new WeakMap();
const load = scene => {
  if (!loads.has(scene)) loads.set(scene, fetchPhotos(scene));
  return loads.get(scene);
};
const fetchPhotos = scene => Promise.all([...scene.querySelectorAll('img')].map(img => {
  const {src, srcset, mask} = img.dataset;
  if (mask) { img.style.setProperty('--mask', `url(${mask})`); delete img.dataset.mask; }
  if (!src) return null;
  img.srcset = srcset;
  img.src = src;
  delete img.dataset.srcset;
  delete img.dataset.src;
  return img.decode().catch(() => {});
}));

function stage(root) {
  const scenes = [...root.querySelectorAll('.tm-scene')];
  const links = [...document.querySelectorAll('a[data-scene]')];
  const placeAll = () => scenes.forEach(place);
  new ResizeObserver(placeAll).observe(root);
  document.fonts?.ready.then(placeAll);
  load(scenes[0]);
  placeAll();
  if (scenes.length < 2) return;

  // `wanted` es la última portada pedida; `current`, la que se ve. Con la foto aún en camino no coinciden.
  let current = 0, wanted = 0, timer = null, visible = true, stopped = quiet, tapped = false;
  // Lo que retiene el pase un momento: el ratón encima de un nombre o del botón, o el foco del teclado.
  const held = new Set();
  async function show(i) {
    const scene = scenes[i];
    if (!scene || i === wanted) return;
    wanted = i;
    await load(scene);
    if (wanted !== i) return; // alguien ha pedido otra mientras cargaba
    place(scene);
    scenes.forEach((s, j) => s.classList.toggle('is-on', j === i));
    for (const a of links) {
      a.classList.toggle('is-on', a.dataset.scene === scene.dataset.slug);
    }
    current = i;
    load(scenes[(i + 1) % scenes.length]);
  }
  const play = () => {
    clearInterval(timer);
    if (!stopped && !held.size && visible && !document.hidden) timer = setInterval(() => show((current + 1) % scenes.length), 2600);
  };
  const pause = root.querySelector('.tm-pause');
  const mark = () => {
    if (!pause) return;
    pause.classList.toggle('is-stopped', stopped);
    pause.setAttribute('aria-label', stopped ? 'Seguir con el pase de fotos' : 'Parar el pase de fotos');
  };
  const hold = why => { held.add(why); clearInterval(timer); };
  const release = why => { if (held.delete(why)) play(); };
  if (pause && !quiet) {
    pause.hidden = false;
    pause.addEventListener('click', () => { stopped = !stopped; tapped = false; mark(); play(); });
  }

  // La lista de nombres manda sobre la portada: con ratón, al pasar por encima; con el dedo, el
  // primer toque enseña a la persona y el segundo (o el botón de la portada) abre su ficha.
  // Con ratón o teclado el pase solo espera mientras están ahí y luego sigue; del todo lo para el botón de
  // pausa. Cuenta el ratón que se mueve (pointermove), no el que ya estaba al abrir o al desplazar la página.
  let pressed = null;
  for (const a of links) {
    const i = scenes.findIndex(s => s.dataset.slug === a.dataset.scene);
    a.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { hold('ratón'); show(i); } });
    a.addEventListener('pointerleave', () => release('ratón'));
    a.addEventListener('pointerdown', e => { pressed = e.pointerType === 'mouse' ? null : {a, shown: i === wanted}; });
    a.addEventListener('pointercancel', () => { pressed = null; }); // el dedo estaba desplazando la página
    a.addEventListener('focus', () => { if (a.matches(':focus-visible')) { hold('foco'); show(i); } });
    a.addEventListener('blur', () => release('foco'));
    a.addEventListener('click', e => {
      if (pressed?.a === a && !pressed.shown) {
        e.preventDefault();
        if (!stopped) { stopped = tapped = true; clearInterval(timer); mark(); }
        show(i);
      }
      pressed = null;
    });
  }
  // Quien va a pulsar el botón de la portada necesita que no cambie debajo: tampoco por una foto que ya venía.
  const keep = why => { hold(why); wanted = current; };
  for (const caption of root.querySelectorAll('.tm-scene-caption')) {
    caption.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') keep('ratón'); });
    caption.addEventListener('pointerleave', () => release('ratón'));
    caption.addEventListener('focusin', () => keep('foco'));
    caption.addEventListener('focusout', () => release('foco'));
  }
  // Al volver con «atrás» desde una ficha la página sigue como se dejó: el pase empieza de nuevo.
  addEventListener('pageshow', e => {
    if (!e.persisted) return;
    held.clear();
    if (tapped) { stopped = tapped = false; mark(); }
    play();
  });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; play(); }, {threshold: .25}).observe(root);
  document.addEventListener('visibilitychange', play);
  load(scenes[1]);
  play();
}

document.querySelectorAll('.tm-stage').forEach(stage);
