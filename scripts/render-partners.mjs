// Writes the brands published in Sanity into the three pages written by hand that name them. Only what sits
// between markers changes: the rest of each page stays as it is in dist/, also when a brand is hidden.
import {TOPICS, partnerAnchor, insuranceOffer} from './partners.mjs';
import {sizedPhoto} from './photo.mjs';

const escape = value => String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
// A figure and its unit stay on the same line.
const copy = value => escape(value).replace(/(\d) (GB|MB|%|€)/g, '$1&nbsp;$2');
const COUNT = ['', 'una marca', 'dos marcas', 'tres marcas', 'cuatro marcas'];

// Stickers with a similar amount of vinyl whatever the shape of the logo, inside the room the board gives them.
const stickerWidth = ({width, height}) => { const ratio = width / height; return Math.round(Math.min(Math.sqrt(4900 * ratio), 116, 70 * ratio)); };

function sticker(topic, {name, logo}, alt) {
  if (!logo) return `<span class="pt-sticker pt-sticker-${topic} pt-sticker-name">${escape(name)}</span>`;
  return `<span class="pt-sticker pt-sticker-${topic} pt-sticker-logo" style="--w:${stickerWidth(logo)}px"><img src="${escape(sizedPhoto(logo.src, 360))}" width="${logo.width}" height="${logo.height}" alt="${escape(alt)}" decoding="async"></span>`;
}

function howTo({viaLink, code}) {
  if (!code) return 'Va con el enlace, sin código.';
  return `${viaLink ? 'Con el enlace o con el código' : 'Con el código'} <code>${escape(code)}</code>`;
}

const offer = (topic, brand) => `${brand.text.split(/\n+/).map(line => line.trim()).filter(Boolean).map(line => `<p>${copy(line)}</p>`).join('')}
<div class="pt-deal">${sticker(topic, brand, '')}<div class="pt-deal-copy"><p class="pt-deal-what"><strong>${brand.discount} %</strong> <span>de descuento en ${escape(brand.name)}</span></p><p class="pt-deal-how">${howTo(brand)}</p></div>${partnerAnchor(brand, TOPICS[topic].button(brand.name), 'hp-btn')}</div>`;

function intro(partners) {
  const count = Object.keys(partners).length;
  return `Lo que conviene dejar listo antes de salir${count ? `, con descuento en ${COUNT[count]}` : ''}.`;
}

function board(partners) {
  const items = Object.entries(partners).map(([topic, brand]) => `<li><a href="#${topic}">${sticker(topic, brand, brand.name)} <strong>${TOPICS[topic].label}</strong> <span>${TOPICS[topic].note}</span></a></li>`);
  return items.length ? `<ul>${items.join('')}</ul>` : '';
}

function note(partners) {
  const count = Object.keys(partners).length;
  if (!count) return '';
  return `<aside class="pt-disclosure" aria-label="Sobre estas marcas"><div class="hp-wrap"><p>Colaboramos con ${count === 1 ? 'esta marca' : `estas ${COUNT[count]}`}. Con nuestro enlace o código pagas menos, y LST puede recibir una comisión.</p></div></aside>`;
}

function faq({seguro}) {
  if (!seguro) return '';
  const {text, link} = insuranceOffer(seguro), at = text.lastIndexOf(link);
  return ` ${escape(text.slice(0, at))}${partnerAnchor(seguro, link)}${escape(text.slice(at + link.length))}`;
}

function terms({seguro}) {
  if (!seguro) return '';
  return `Nuestros participantes tienen un ${seguro.discount} % de descuento en ${seguro.viaLink
    ? `${escape(seguro.name)} con ${partnerAnchor(seguro, 'el enlace de Let’s Surf Together')}`
    : `${partnerAnchor(seguro, seguro.name)} con el código ${escape(seguro.code)}`}. `;
}

const REGIONS = {
  '/prepara-tu-viaje/': {'partners-intro': intro, 'partners-board': board, 'partners-note': note,
    ...Object.fromEntries(Object.keys(TOPICS).map(topic => [`partner-${topic}`, partners => partners[topic] ? offer(topic, partners[topic]) : '']))},
  '/preguntas-frecuentes/': {'partner-insurance': faq},
  '/condiciones/': {'partner-insurance': terms},
};
export const PARTNER_PAGES = Object.freeze(Object.keys(REGIONS));

export function renderPartnerPage(route, html, partners) {
  let result = html;
  for (const [name, render] of Object.entries(REGIONS[route])) {
    const markers = new RegExp(`<!-- ${name}:start -->[\\s\\S]*?<!-- ${name}:end -->`);
    if (!markers.test(result)) throw Error(`Falta la zona de marcas «${name}» en ${route}`);
    result = result.replace(markers, () => `<!-- ${name}:start -->${render(partners)}<!-- ${name}:end -->`);
  }
  return result;
}
