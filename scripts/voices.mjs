// Video reviews and trip films. The clips are short vertical cuts of the videos the client sends, with their
// subtitles burned in. They live next to the PDFs (R2 bucket lst-descargas, folder videos/) and are served through
// /descargas/, so they never enter Git. The cover images are ordinary site assets in dist/assets/voces/.
//
// To add one: upload videos/<id>.mp4, add <id>.jpg (540×960) and <id>-mini.jpg (270×480), write its entry here and
// name it in HOME_VOICES or TRIP_VOICES. The quote is literal: what the person says, with […] where something is left out.
import {registrationUrl} from './brevo.mjs';
import {departuresFor, isFull} from './trip-model.mjs';

export const VIDEO_PATH = '/descargas/videos';
export const COVER_PATH = '/assets/voces';

export const voices = {
  anass: {name: 'Anass', detail: 'Vino solo', about: 'Sobre empezar de cero', quote: 'No había hecho surf en mi vida […] y hoy me he puesto de pie en todas, yo creo', seconds: 21, trip: 'Marruecos'},
  amanda: {name: 'Amanda', detail: 'De Ávila, nivel básico', about: 'Sobre venir sin conocer a nadie', quote: 'El tener a una persona que al final te va guiando te hace las cosas más fáciles', seconds: 19, trip: 'Marruecos'},
  luis: {name: 'Luis', detail: 'De Madrid, surfea desde hace 3 o 4 años', about: 'Sobre mejorar si ya surfeas', quote: 'Te dice: “Mira, sigue conmigo, yo te corrijo”. Ahí es donde está, pum, la evolución', seconds: 22, trip: 'Marruecos'},
  liberto: {name: 'Liberto', detail: 'Primera vez en un viaje en grupo', about: 'Sobre empezar de cero', quote: 'Prácticamente desde cero, y me voy sabiendo surfear. O sea, obviamente, con un nivel básico', seconds: 14, trip: 'Marruecos'},
  santi: {name: 'Santi', detail: 'De Valencia, viaja solo casi siempre', about: 'Sobre venir solo', quote: 'Conectas con personas que igual no hablarías nunca con ellas', seconds: 24, trip: 'Marruecos'},
  paula: {name: 'Paula', detail: 'Repitió a la semana siguiente', about: 'Sobre el grupo', quote: 'A la semana siguiente ya hemos vuelto a coincidir muchos de nosotros […] en otro viaje', seconds: 19, trip: 'Marruecos'},
};

export const film = {id: 'asturias-2026', name: 'Asturias, 2026', meta: 'El viaje entero en un minuto y medio', caption: 'Asturias, 2026. El viaje entero en un minuto y medio.', alt: 'Una surfista celebra de pie en una ola durante el viaje a Asturias', seconds: 84};

export const HOME_VOICES = ['anass', 'amanda', 'luis'];
// By trip page: beside «Puedes venir por tu cuenta» (in place of the written testimonial) and above the booking block.
export const TRIP_VOICES = {marruecos: {group: ['liberto', 'santi'], reserve: 'paula'}};

const escape = value => String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const clock = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
const badge = seconds => `<span class="vz-go" aria-hidden="true"><i><svg viewBox="0 0 12 12"><path d="M2.5 1v10l8-5z"/></svg></i>${clock(seconds)}</span>`;

// Everything the player (dist/voces.js) needs travels on the button. Without JavaScript the button is hidden.
const playButton = ({id, name, meta, group, wide, label, cta}) => `<button class="vz-play" type="button" data-voz="${VIDEO_PATH}/${id}.mp4" data-video="${id}" data-poster="${COVER_PATH}/${id}.jpg" data-group="${group}"${wide ? ' data-wide="1"' : ''} data-name="${escape(name)}" data-meta="${escape(meta)}" data-cta-label="${escape(cta.label)}" data-cta-href="${escape(cta.href)}"${cta.registration ? ` data-cta-registration="${escape(cta.registration)}"` : ''}><span class="vz-sr">${escape(label)}</span></button>`;

function voiceRow(id, group, cta) {
  const voice = voices[id];
  if (!voice) throw Error(`No existe el vídeo «${id}» en scripts/voices.mjs`);
  return `<li class="vz-row"><div class="vz-thumb"><img src="${COVER_PATH}/${id}-mini.jpg" width="270" height="480" alt="" loading="lazy" decoding="async">${badge(voice.seconds)}</div><div class="vz-copy"><p class="vz-about">${escape(voice.about)}</p><blockquote>«${escape(voice.quote)}»</blockquote><p class="vz-who"><strong>${escape(voice.name)}</strong>${escape(voice.detail)}</p></div>${playButton({id, name: voice.name, meta: voice.trip, group, cta, label: `Ver el vídeo de ${voice.name}, ${voice.seconds} segundos`})}</li>`;
}
const list = (ids, group, cta) => `<ul class="vz-list">${ids.map(id => voiceRow(id, group, cta)).join('')}</ul>`;

// The button under a video on the home leads to the trip it was filmed on, or to the list while that trip is not published.
export function renderHomeVoices(trips) {
  const trip = trips.find(t => t.slug === 'marruecos' && t.state === 'confirmed');
  const cta = trip ? {label: `Ver el viaje a ${trip.name}`, href: `/viajes/${trip.slug}/`} : {label: 'Elegir salida', href: '#viajes'};
  return `
<section class="vz vz-home" id="voces" aria-labelledby="voces-title">
<div class="hp-wrap">
<h2 class="hp-h2" id="voces-title">Lo cuentan quienes vinieron</h2>
<p class="vz-intro">Vídeos cortos de gente que vino a Marruecos.</p>
${list(HOME_VOICES, 'home', cta)}
</div>
</section>
`;
}

// First frame of the photo strip «Así se vive un viaje».
export const renderHomeFilm = () => `<figure class="vz vz-film"><div class="vz-film-frame"><img src="${COVER_PATH}/${film.id}.jpg" width="1280" height="720" alt="${escape(film.alt)}" loading="lazy" decoding="async">${badge(film.seconds)}${playButton({id: film.id, name: film.name, meta: film.meta, group: 'film', wide: true, cta: {label: 'Elegir salida', href: '#viajes'}, label: `Ver el vídeo de ${film.name}, un minuto y medio`})}</div><figcaption>${escape(film.caption)}</figcaption></figure>`;

// {group, reserve}: the two blocks of a trip page, empty when nobody has been filmed on that trip.
export function renderTripVoices(trip) {
  const chosen = trip.state === 'confirmed' ? TRIP_VOICES[trip.slug] : undefined;
  if (!chosen) return {group: '', reserve: ''};
  // With one open date the player goes straight to the form; otherwise to the booking block, which handles every case.
  const direct = !isFull(trip) && departuresFor(trip).length === 1 ? registrationUrl(trip) : '';
  const cta = direct ? {label: 'Solicitar plaza', href: direct, registration: trip.id} : {label: 'Ver cómo reservar', href: '#reservar'};
  return {
    group: `<div class="vz vz-dark">${list(chosen.group, 'trip', cta)}</div>`,
    reserve: `<div class="vz vz-one">${list([chosen.reserve], 'reserve', cta)}</div>`,
  };
}
