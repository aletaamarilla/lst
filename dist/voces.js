// Video reviews and trip film. Two things: the silent moment of the film that moves on the home page and the player.
// The markup comes from scripts/voices.mjs; without <dialog> or JavaScript the photographs and the quotes still read.

// HEVC weighs about half as much for the same picture; the browsers that cannot read it take the second file.
const offer = (video, ...files) => video.replaceChildren(...files.map((src, place) => Object.assign(document.createElement('source'), {src, type: place < files.length - 1 ? 'video/mp4; codecs="hvc1.1.6.L120.B0"' : 'video/mp4'})));

// The film loads when it reaches the screen and goes round while it is in view, with its own pause button. [data-bucle]
// is the second its photograph belongs to. With reduced motion or data saving on, only the photograph is shown.
const phone = matchMedia('(max-width:719px)');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;
if (!still && 'IntersectionObserver' in window) for (const shot of document.querySelectorAll('[data-plano]')) {
  const {plano, planoMovil, bucle} = shot.dataset;
  let clip = null, inView = false, paused = false;

  const load = () => {
    const name = phone.matches ? planoMovil : plano;
    clip = document.createElement('video');
    Object.assign(clip, {muted: true, playsInline: true, loop: true, preload: 'auto', disablePictureInPicture: true});
    offer(clip, `${name}-hevc.mp4`, `${name}.mp4`);
    clip.setAttribute('aria-hidden', 'true');
    clip.tabIndex = -1;
    clip.addEventListener('loadedmetadata', () => { clip.currentTime = Number(bucle); }, {once: true});
    // On the page from the start, or Safari would not play it, but unseen until there is a picture to show
    clip.addEventListener('playing', () => clip.classList.add('is-on'), {once: true});
    shot.append(clip);
  };
  const play = () => {
    if (paused || !inView || document.querySelector('.vz-dialog[open]')) return;
    if (!clip) load();
    clip.play().catch(() => {});
  };

  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) play(); else clip?.pause();
  }, {threshold: .35}).observe(shot);
  document.addEventListener('lst:video', () => clip?.pause());
  document.addEventListener('lst:video-closed', play);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'vz-pausa';
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="parar" d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/><path class="seguir" d="M7 4v16l13-8z"/></svg>';
  const label = () => { button.setAttribute('aria-pressed', String(paused)); button.setAttribute('aria-label', paused ? 'Poner en marcha la imagen' : 'Parar la imagen'); };
  button.addEventListener('click', () => { paused = !paused; label(); if (paused) clip?.pause(); else play(); });
  label();
  shot.after(button);
}

// The player takes the whole screen. The video with sound is not downloaded until someone asks for it.
const buttons = [...document.querySelectorAll('[data-voz]')];

if (buttons.length && typeof HTMLDialogElement !== 'undefined') {
  document.documentElement.classList.add('vz-ready');

  const icon = paths => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
  const dialog = document.createElement('dialog');
  dialog.className = 'vz-dialog';
  dialog.innerHTML = `
    <div class="vz-marco">
      <div class="vz-escena">
        <video playsinline preload="none"></video>
        <button class="vz-toque" type="button" tabindex="-1" aria-hidden="true"><i>${icon('<path d="M7 4v16l13-8z"/>')}</i></button>
        <p class="vz-error" role="alert" hidden>El vídeo no ha cargado. Comprueba la conexión y vuelve a abrirlo.</p>
      </div>
      <div class="vz-ficha"><p class="vz-titulo"></p><p class="vz-frase"></p><p class="vz-sub"></p></div>
      <div class="vz-mandos">
        <button class="vz-pp" type="button">${icon('<path class="si" d="M7 4v16l13-8z"/><path class="no" d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z"/>')}</button>
        <input class="vz-avance" type="range" min="0" max="1" step="0.1" value="0" aria-label="Avance del vídeo">
        <span class="vz-hora" aria-hidden="true"></span>
        <button class="vz-sonido" type="button">${icon('<path d="M3 9v6h4l5 4.5v-15L7 9z"/><path class="si" d="M15.5 8.5a5 5 0 010 7M18 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="no" d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>')}</button>
        <button class="vz-completa" type="button" aria-label="Pantalla completa">${icon('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="2.2"/>')}</button>
      </div>
      <a class="vz-cta" href="#"></a>
      <button class="vz-next" type="button"><img alt=""><span>Siguiente <strong></strong></span></button>
      <p class="vz-gira">Gira el móvil para verla más grande.</p>
      <button class="vz-close" type="button" aria-label="Cerrar el vídeo">${icon('<path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>')}</button>
    </div>`;
  document.body.append(dialog);

  const part = selector => dialog.querySelector(selector);
  const frame = part('.vz-marco'), stage = part('.vz-escena'), video = part('video'), problem = part('.vz-error'), next = part('.vz-next'), cta = part('.vz-cta');
  const toggle = part('.vz-pp'), line = part('.vz-avance'), clock = part('.vz-hora'), sound = part('.vz-sonido'), full = part('.vz-completa');
  const EASE = 'cubic-bezier(.2,.75,.15,1)';
  let current = null;

  // The people of one wall go round: after the last comes the first.
  const beside = (button, step) => {
    const group = buttons.filter(other => other.dataset.group === button.dataset.group);
    return group.length > 1 ? group[(group.indexOf(button) + step + group.length) % group.length] : null;
  };
  // The photograph already on the page, in the size this screen chose, so that it is not downloaded twice.
  const photo = button => button.closest('.vz-cara')?.querySelector('img').currentSrc || button.dataset.poster;

  // `picture` is the photograph that was pressed: the player opens out of it. With `side`, the video comes in from there.
  function show(button, picture, side = 0) {
    current = button;
    const {voz, vozHevc, vozHevcMovil, name, detail, quote, wide, video: id, ctaLabel, ctaHref, ctaRegistration} = button.dataset;
    const origin = picture && measure(picture);
    dialog.classList.toggle('is-wide', wide === '1');
    dialog.classList.add('is-loading');
    dialog.setAttribute('aria-label', `Vídeo: ${name}`);
    problem.hidden = true;
    video.poster = photo(button);
    offer(video, vozHevcMovil && matchMedia('(max-width:719px),(max-height:499px)').matches ? vozHevcMovil : vozHevc, voz);
    video.load();
    part('.vz-titulo').textContent = name;
    part('.vz-frase').textContent = quote ?? '';
    part('.vz-sub').textContent = detail;
    cta.textContent = ctaLabel;
    cta.href = ctaHref;
    // analytics.js counts this link like every other way into the form.
    if (ctaRegistration) cta.setAttribute('data-registration', ctaRegistration);
    else cta.removeAttribute('data-registration');
    const after = beside(button, 1);
    next.hidden = !after;
    if (after) { next.querySelector('img').src = photo(after); next.querySelector('strong').textContent = after.dataset.name; }
    tick();
    if (!dialog.open) { dialog.showModal(); toggle.focus({preventScroll: true}); }
    if (origin) grow(origin);
    else if (side && !still) stage.animate([{translate: `${side * 100}% 0`}, {translate: '0 0'}], {duration: 300, easing: EASE});
    video.play().catch(() => {}); // Some browsers want a second tap: the big button stays there for it.
    document.dispatchEvent(new CustomEvent('lst:video', {detail: {video: id}}));
  }

  // Where a picture is drawn inside its box, following object-fit and object-position.
  function measure(picture) {
    const box = picture.getBoundingClientRect(), [x, y] = getComputedStyle(picture).objectPosition.split(' ').map(value => parseFloat(value) / 100);
    const ratio = picture.naturalWidth / picture.naturalHeight || 9 / 16, width = Math.max(box.width, box.height * ratio);
    return {box, ratio, width, left: (box.width - width) * x, top: (box.height - width / ratio) * y};
  }
  // The photograph becomes the video: the same picture goes from its place on the page to the whole screen.
  function grow(from) {
    if (still) return;
    const to = stage.getBoundingClientRect(), wide = dialog.classList.contains('is-wide'), ratio = wide ? 16 / 9 : 9 / 16;
    if (!to.width || !to.height || !from.width) return;
    const timing = {duration: 440, easing: EASE};
    for (const other of [part('.vz-ficha'), toggle, line, clock, sound, full, cta, next]) other.animate([{opacity: 0}, {opacity: 0, offset: .45}, {opacity: 1}], {duration: 560});
    dialog.animate([{backgroundColor: 'rgba(27,27,27,0)'}, {backgroundColor: 'rgb(27,27,27)'}], timing);
    // On phones the film's photograph is a vertical crop: it cannot turn into the whole picture, so that one fades in.
    if (Math.abs(from.ratio - ratio) > .02) return void stage.animate([{opacity: 0}, {opacity: 1}], timing);
    const width = Math[getComputedStyle(video).objectFit === 'contain' ? 'min' : 'max'](to.width, to.height * ratio);
    const left = (to.width - width) / 2, top = (to.height - width / ratio) / 2, scale = from.width / width, {box} = from;
    const cutLeft = left - from.left / scale, cutTop = top - from.top / scale;
    const inset = [cutTop, to.width - cutLeft - box.width / scale, to.height - cutTop - box.height / scale, cutLeft].map(side => `${side}px`).join(' ');
    const origin = {transformOrigin: '0 0'};
    stage.animate([
      {...origin, transform: `translate(${box.left + from.left - to.left - left * scale}px,${box.top + from.top - to.top - top * scale}px) scale(${scale})`, clipPath: `inset(${inset})`},
      {...origin, transform: 'none', clipPath: 'inset(0px 0px 0px 0px)'},
    ], timing);
  }

  // Controls
  const time = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
  function tick() {
    const total = Number.isFinite(video.duration) ? video.duration : 0, now = total ? video.currentTime : 0;
    line.max = total || 1;
    line.value = now;
    line.style.setProperty('--ido', `${total ? now / total * 100 : 0}%`);
    const whole = time(Math.round(total)); // The same figure as on the photograph
    line.setAttribute('aria-valuetext', `${time(now)} de ${whole}`);
    clock.textContent = total ? `${time(now)} / ${whole}` : '';
  }
  function state() {
    dialog.classList.toggle('is-paused', video.paused);
    dialog.classList.toggle('is-muted', video.muted);
    toggle.setAttribute('aria-label', video.ended ? 'Ver otra vez' : video.paused ? 'Seguir' : 'Parar');
    sound.setAttribute('aria-label', video.muted ? 'Activar el sonido' : 'Quitar el sonido');
  }
  // While it waits for the network the line breathes, so that a slow phone does not look broken.
  for (const name of ['waiting', 'stalled']) video.addEventListener(name, () => dialog.classList.toggle('is-loading', !video.paused && video.readyState < 3));
  for (const name of ['playing', 'canplay']) video.addEventListener(name, () => dialog.classList.remove('is-loading'));
  const flip = () => { if (video.paused) video.play().catch(() => {}); else video.pause(); };
  for (const name of ['timeupdate', 'loadedmetadata', 'durationchange', 'seeked']) video.addEventListener(name, tick);
  for (const name of ['play', 'playing', 'pause', 'ended', 'volumechange']) video.addEventListener(name, state);
  state();
  toggle.addEventListener('click', flip);
  part('.vz-toque').addEventListener('click', flip);
  sound.addEventListener('click', () => { video.muted = !video.muted; });
  line.addEventListener('input', () => { video.currentTime = Number(line.value); tick(); });
  // Phones turn the film sideways where they can; the iPhone only gives the whole screen to the video itself.
  full.addEventListener('click', async () => {
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (!frame.requestFullscreen) return void video.webkitEnterFullscreen?.();
    try { await frame.requestFullscreen(); await screen.orientation?.lock?.('landscape'); } catch { /* Computers have no orientation to lock */ }
  });

  // On phones everything is at hand of the thumb: sideways for the next person or the one before, down to close.
  let drag = null;
  const move = (x, y) => { stage.style.translate = `${x}px ${y}px`; };
  stage.addEventListener('pointerdown', event => {
    drag = event.pointerType === 'touch' && event.isPrimary ? {x: event.clientX, y: event.clientY, way: ''} : null;
  });
  stage.addEventListener('pointermove', event => {
    if (!drag || !event.isPrimary) return;
    const x = event.clientX - drag.x, y = event.clientY - drag.y;
    if (!drag.way && Math.hypot(x, y) > 10) drag.way = Math.abs(x) < Math.abs(y) ? 'down' : beside(current, 1) ? 'side' : 'none';
    if (drag.way === 'side') move(x, 0);
    if (drag.way === 'down') move(0, Math.max(0, y));
  });
  for (const name of ['pointerup', 'pointercancel']) stage.addEventListener(name, event => {
    if (!drag?.way) { drag = null; return; }
    const x = event.clientX - drag.x, y = event.clientY - drag.y, {way} = drag, done = name === 'pointerup', from = stage.style.translate;
    drag = null;
    stage.style.translate = '';
    if (done && way === 'down' && y > 90) shut();
    else if (done && way === 'side' && Math.abs(x) > 60) show(beside(current, x < 0 ? 1 : -1), null, x < 0 ? 1 : -1);
    else if (!still && from) stage.animate([{translate: from}, {translate: '0 0'}], {duration: 200, easing: EASE});
  });

  // The dialog's own close event can arrive late, when another video is already open: that one must not be emptied.
  function release() {
    if (dialog.open) return;
    if (document.fullscreenElement) document.exitFullscreen();
    video.replaceChildren();
    video.load();
    current?.focus({preventScroll: true});
    current = null;
    document.dispatchEvent(new CustomEvent('lst:video-closed'));
  }
  // Everything stops with the same gesture that closes, without waiting for that event.
  const shut = () => { video.pause(); dialog.close(); release(); };

  for (const button of buttons) button.addEventListener('click', () => show(button, button.closest('.vz-cara, .vz-film')?.querySelector('img')));
  next.addEventListener('click', () => show(beside(current, 1), next.querySelector('img')));
  part('.vz-close').addEventListener('click', shut);
  dialog.addEventListener('cancel', () => video.pause());
  dialog.addEventListener('close', () => { if (current) release(); }); // Closed with Esc or the phone's back gesture.
  // A file that cannot be reached or read sends the browser to the next one by itself; one that breaks while it plays does not.
  video.addEventListener('error', event => {
    if (event.target === video && video.currentSrc.includes('-hevc')) { offer(video, current.dataset.voz); video.load(); video.play().catch(() => {}); }
    else if (event.target === video || event.target === video.lastElementChild) { problem.hidden = false; dialog.classList.remove('is-loading'); }
  }, true);
  // A link to a place on this page closes the player first, or the page would move behind it.
  cta.addEventListener('click', () => { if (cta.getAttribute('href').startsWith('#')) { current = null; shut(); } });
}
