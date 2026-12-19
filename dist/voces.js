// Player for the video reviews and the trip film. Nothing is downloaded until someone taps a video.
// The buttons come from scripts/voices.mjs; without <dialog> or JavaScript they stay hidden and the quote still reads.
const buttons = [...document.querySelectorAll('[data-voz]')];

if (buttons.length && typeof HTMLDialogElement !== 'undefined') {
  document.documentElement.classList.add('vz-ready');

  const dialog = document.createElement('dialog');
  dialog.className = 'vz-dialog';
  dialog.innerHTML = `
    <div class="vz-stage">
      <video playsinline controls preload="none"></video>
      <p class="vz-error" role="alert" hidden>El vídeo no ha cargado. Comprueba la conexión y vuelve a abrirlo.</p>
      <button class="vz-close" type="button" aria-label="Cerrar el vídeo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
    </div>
    <div class="vz-bar">
      <p class="vz-bar-who"><strong></strong><span></span></p>
      <button class="vz-next" type="button"></button>
      <a class="vz-cta" href="#"></a>
    </div>`;
  document.body.append(dialog);

  const part = selector => dialog.querySelector(selector);
  const video = part('video'), problem = part('.vz-error'), next = part('.vz-next'), cta = part('.vz-cta');
  let current = null;

  const following = button => {
    const group = buttons.filter(other => other.dataset.group === button.dataset.group);
    return group[group.indexOf(button) + 1];
  };

  function show(button) {
    current = button;
    const {voz, poster, name, meta, wide, video: id, ctaLabel, ctaHref, ctaRegistration} = button.dataset;
    dialog.classList.toggle('is-wide', wide === '1');
    dialog.setAttribute('aria-label', `Vídeo: ${name}`);
    problem.hidden = true;
    video.poster = poster;
    video.src = voz;
    part('.vz-bar-who strong').textContent = name;
    part('.vz-bar-who span').textContent = meta;
    cta.textContent = ctaLabel;
    cta.href = ctaHref;
    // analytics.js counts this link like every other way into the form.
    if (ctaRegistration) cta.setAttribute('data-registration', ctaRegistration);
    else cta.removeAttribute('data-registration');
    const after = following(button);
    next.hidden = !after;
    next.textContent = after ? `Siguiente: ${after.dataset.name}` : '';
    if (!dialog.open) dialog.showModal();
    video.play().catch(() => {}); // Some browsers want a second tap: the controls are there for it.
    document.dispatchEvent(new CustomEvent('lst:video', {detail: {video: id}}));
  }

  // The dialog's own close event can arrive late, when another video is already open: that one must not be emptied.
  function release() {
    if (dialog.open) return;
    video.removeAttribute('src');
    video.load();
    current?.focus({preventScroll: true});
    current = null;
  }
  // Everything stops with the same gesture that closes, without waiting for that event.
  const shut = () => { video.pause(); dialog.close(); release(); };

  for (const button of buttons) button.addEventListener('click', () => show(button));
  next.addEventListener('click', () => show(following(current)));
  part('.vz-close').addEventListener('click', shut);
  dialog.addEventListener('click', event => { if (event.target === dialog) shut(); });
  dialog.addEventListener('cancel', () => video.pause());
  dialog.addEventListener('close', () => { if (current) release(); }); // Closed with Esc or the phone's back gesture.
  video.addEventListener('error', () => { if (video.hasAttribute('src')) problem.hidden = false; });
  // A link to a place on this page closes the player first, or the page would move behind it.
  cta.addEventListener('click', () => { if (cta.getAttribute('href').startsWith('#')) { current = null; shut(); } });
}
