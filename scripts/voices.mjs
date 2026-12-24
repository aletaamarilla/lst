// Video reviews and trip films. The clips are short vertical cuts of the videos the client sends, with their
// subtitles burned in. They live next to the PDFs (R2 bucket lst-descargas, folder videos/) and are served through
// /descargas/, so they never enter Git. The photographs are ordinary site assets in dist/assets/voces/.
//
// To add one: cut it from the original at 1080×1920 and upload it twice, videos/<id>-hd-hevc.mp4 (half the weight, for
// nearly every phone and computer) and videos/<id>-hd.mp4 (H.264, for the rest). Each clip needs its own bitrate, from
// 1,800 to 3,000 kbps in HEVC: below what the README says, skin and hair turn to wax. Add a whole frame without subtitles
// as <id>.avif (1080×1920), <id>-720.avif and <id>.jpg (720×1280), write its entry here and name it in HOME_VOICES or
// TRIP_VOICES. The quote is literal: what the person says, with […] where something is left out. «focus» is the part of
// the photograph that stays when the panel crops it (across, down); «focusWide», the same when it takes a phone's whole
// width, for the first one of an odd number.
//
// The film also has a silent moment that moves on the home page: asturias-plano.mp4 and, for phones, its vertical crop.
import {registrationUrl} from './brevo.mjs';
import {departuresFor, isFull} from './trip-model.mjs';

export const VIDEO_PATH = '/descargas/videos';
export const COVER_PATH = '/assets/voces';

export const voices = {
  anass: {name: 'Anass', detail: 'Vino solo', quote: 'No había hecho surf en mi vida […] y hoy me he puesto de pie en todas, yo creo', seconds: 21, focus: '50% 32%'},
  amanda: {name: 'Amanda', detail: 'De Ávila, nivel básico', quote: 'El tener a una persona que al final te va guiando te hace las cosas más fáciles', seconds: 19, focus: '40% 6%', focusWide: '50% 25%'},
  luis: {name: 'Luis', detail: 'De Madrid, surfea desde hace 3 o 4 años', quote: 'Te dice: “Mira, sigue conmigo, yo te corrijo”. Ahí es donde está, pum, la evolución', seconds: 22, focus: '46% 0%'},
  liberto: {name: 'Liberto', detail: 'Primera vez en un viaje en grupo', quote: 'Prácticamente desde cero, y me voy sabiendo surfear […] con un nivel básico', seconds: 14, focus: '56% 0%'},
  santi: {name: 'Santi', detail: 'De Valencia, viaja solo casi siempre', quote: 'Conectas con personas que igual no hablarías nunca con ellas', seconds: 24, focus: '30% 22%'},
  paula: {name: 'Paula', detail: 'Repitió a la semana siguiente', quote: 'A la semana siguiente ya hemos vuelto a coincidir muchos de nosotros […] en otro viaje', seconds: 19, focus: '34% 20%'},
};

export const film = {id: 'asturias-2026', name: 'Asturias, 2026', detail: 'El viaje entero en un minuto y medio', alt: 'Una surfista celebra de pie en una ola durante el viaje a Asturias', seconds: 84};

// On phones the first one takes the whole width. Amanda and Luis are not side by side: they share the same background.
export const HOME_VOICES = ['amanda', 'anass', 'luis'];
// By trip page: beside «Puedes venir por tu cuenta» (in place of the written testimonial) and above the booking block.
export const TRIP_VOICES = {marruecos: {group: ['liberto', 'santi'], reserve: 'paula'}};

const escape = value => String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const clock = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
const PLAY = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 1v10l8-5z"/></svg>';

// Everything the player (dist/voces.js) needs travels on the button. Without JavaScript the button is hidden.
const playData = ({id, poster, name, detail, quote, group, wide, cta}) => `data-voz="${VIDEO_PATH}/${id}-hd.mp4" data-voz-hevc="${VIDEO_PATH}/${id}-hd-hevc.mp4"${wide ? ` data-voz-hevc-movil="${VIDEO_PATH}/${id}-movil-hevc.mp4" data-wide="1"` : ''} data-video="${id}" data-poster="${COVER_PATH}/${poster}" data-group="${group}" data-name="${escape(name)}" data-detail="${escape(detail)}"${quote ? ` data-quote="«${escape(quote)}»"` : ''} data-cta-label="${escape(cta.label)}" data-cta-href="${escape(cta.href)}"${cta.registration ? ` data-cta-registration="${escape(cta.registration)}"` : ''}`;

// One person: the photograph melted into ink, the words on the ink and the whole panel to press.
// «sizes» tells the browser how wide the photograph is drawn, so phones take the small file.
function panel(id, group, cta, sizes) {
  const voice = voices[id];
  if (!voice) throw Error(`No existe el vídeo «${id}» en scripts/voices.mjs`);
  return `<li class="vz-cara" style="--foco:${voice.focus}${voice.focusWide ? `;--foco-ancho:${voice.focusWide}` : ''}"><picture><source type="image/avif" srcset="${COVER_PATH}/${id}-720.avif 720w, ${COVER_PATH}/${id}.avif 1080w" sizes="${sizes}"><img class="vz-foto" src="${COVER_PATH}/${id}.jpg" width="720" height="1280" alt="" loading="lazy" decoding="async"></picture><div class="vz-dice"><div class="vz-cabeza"><span class="vz-go" aria-hidden="true">${PLAY}</span><p class="vz-nombre">${escape(voice.name)}</p><span class="vz-tiempo" aria-hidden="true">${clock(voice.seconds)}</span></div><blockquote>«${escape(voice.quote)}»</blockquote><p class="vz-quien">${escape(voice.detail)}</p></div><button class="vz-play" type="button" ${playData({id, poster: `${id}.jpg`, name: voice.name, detail: voice.detail, quote: voice.quote, group, cta})}><span class="vz-sr">Ver el vídeo de ${escape(voice.name)}, ${voice.seconds} segundos</span></button></li>`;
}
const wall = (ids, group, cta, sizes) => `<ul class="vz-muro">${ids.map((id, place) => panel(id, group, cta, sizes(place))).join('')}</ul>`;

// The button under a video on the home leads to the trip it was filmed on, or to the list while that trip is not published.
// It says the place and not the trip's name, which in Sanity may carry the level («Marruecos nivel 1-2») and breaks the button.
export function renderHomeVoices(trips) {
  const trip = trips.find(t => t.slug === 'marruecos' && t.state === 'confirmed');
  const cta = trip ? {label: 'Ver el viaje a Marruecos', href: `/viajes/${trip.slug}/`} : {label: 'Elegir salida', href: '#viajes'};
  return `
<section class="vz vz-home" id="voces" aria-labelledby="voces-title">
<div class="hp-wrap">
<h2 class="hp-h2" id="voces-title">Lo cuentan quienes vinieron</h2>
<p class="vz-intro">Gente que vino a Marruecos, en vídeo.</p>
</div>
${wall(HOME_VOICES, 'home', cta, place => `(max-width:719px) ${place ? 50 : 100}vw, 40vw`)}
</section>
`;
}

// Opening of «Así se vive un viaje»: the film moves behind the title, melted into ink like the photograph of the cover.
const WAVE = 'M0 0H1440V10C1380 24 1320 24 1260 14S1140 2 1080 12 960 26 900 14 780 2 720 12 600 26 540 14 420 2 360 12 240 26 180 14 60 2 0 12Z';
export const renderHomeFilm = () => `
<div class="vz vz-film">
<div class="vz-plano" data-plano="${COVER_PATH}/asturias-plano" data-plano-movil="${COVER_PATH}/asturias-plano-movil" data-bucle="1.6"><picture><source media="(max-width:719px)" type="image/avif" srcset="${COVER_PATH}/asturias-plano-movil.avif" width="984" height="1080"><source media="(max-width:719px)" srcset="${COVER_PATH}/asturias-plano-movil.jpg" width="984" height="1080"><source type="image/avif" srcset="${COVER_PATH}/asturias-plano.avif"><img src="${COVER_PATH}/asturias-plano.jpg" width="1920" height="1080" alt="${escape(film.alt)}" loading="lazy" decoding="async"></picture></div>
<div class="hp-wrap vz-film-copy"><h2 class="hp-h2" id="day-title">Así se vive un viaje</h2><p>${escape(film.name.replace(',', ''))}, en un minuto y medio.</p><button class="hp-btn vz-ver" type="button" ${playData({id: film.id, poster: 'asturias-plano.avif', name: film.name, detail: film.detail, group: 'film', wide: true, cta: {label: 'Elegir salida', href: '#viajes'}})}>${PLAY}Ver el vídeo</button></div>
<svg class="vz-ola" viewBox="0 0 1440 28" preserveAspectRatio="none" aria-hidden="true"><path d="${WAVE}"/></svg>
</div>
`;

// {group, reserve}: the two blocks of a trip page, empty when nobody has been filmed on that trip.
export function renderTripVoices(trip) {
  // They stay when the group has left: they tell what the trip was like.
  const chosen = trip.state === 'confirmed' || trip.ended ? TRIP_VOICES[trip.slug] : undefined;
  if (!chosen) return {group: '', reserve: ''};
  // With one open date the player goes straight to the form; otherwise to the booking block, which handles every case.
  const direct = !isFull(trip) && departuresFor(trip).length === 1 ? registrationUrl(trip) : '';
  const cta = direct ? {label: 'Solicitar plaza', href: direct, registration: trip.id} : {label: trip.ended ? 'Avísame de la próxima' : 'Ver cómo reservar', href: '#reservar'};
  return {
    group: `<div class="vz vz-grupo">${wall(chosen.group, 'trip', cta, () => '(max-width:699px) 48vw, 380px')}</div>`,
    reserve: `<div class="vz vz-una">${wall([chosen.reserve], 'reserve', cta, () => '(max-width:699px) 40vw, 240px')}</div>`,
  };
}
