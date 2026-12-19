// The brands Lucas works with. Their records live in Sanity («Marca colaboradora»): the build reads them,
// this module turns them into what the pages need, and render-partners.mjs writes them.
// check.mjs stops the deployment if a link to a brand is not marked as sponsored.
import {TOPICS, partnerIdProblem, partnerUrlProblem, partnerDiscountProblem, partnerCodeProblem} from './partner-rules.mjs';

export {TOPICS};

const LOGOS = 'https://cdn.sanity.io/images/q5bj2rn2/production/';
const clean = value => String(value ?? '').trim();
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const unescape = value => value.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

function problem(doc) {
  if (!Object.hasOwn(TOPICS, doc.topic ?? '')) return 'falta el apartado';
  if (!clean(doc.name)) return 'falta el nombre';
  if (!clean(doc.text)) return 'falta el texto';
  if (doc.logo && !(clean(doc.logo.url).startsWith(LOGOS) && doc.logo.width > 0 && doc.logo.height > 0)) return 'el logo no es una imagen publicada';
  return partnerIdProblem(doc.slug?.current) || partnerDiscountProblem(doc.discount) || partnerUrlProblem(doc.url) || partnerCodeProblem(doc.code, doc.linkDiscount === true);
}

// {seguro: {...}, internet: {...}}: one visible brand per section of «Prepara tu viaje».
// Studio already refuses these mistakes. If one arrives by another way the brand is left out with a warning:
// it must never stop the trips from being published.
export function adaptPartners(docs, warn = console.warn) {
  const found = {};
  const recent = [...docs ?? []].sort((a, b) => String(b._updatedAt ?? '').localeCompare(String(a._updatedAt ?? '')));
  for (const doc of recent) {
    if (doc.visible === false) continue;
    const wrong = problem(doc);
    if (wrong) { warn(`Marca colaboradora sin publicar (${clean(doc.name) || 'sin nombre'}): ${wrong}`); continue; }
    if (found[doc.topic]) { warn(`Marca colaboradora sin publicar (${clean(doc.name)}): en «${TOPICS[doc.topic].label}» ya sale ${found[doc.topic].name}`); continue; }
    found[doc.topic] = {id: doc.slug.current, name: clean(doc.name), url: clean(doc.url), discount: doc.discount, viaLink: doc.linkDiscount === true,
      ...(clean(doc.code) ? {code: clean(doc.code)} : {}), text: clean(doc.text),
      ...(doc.logo ? {logo: {src: clean(doc.logo.url), width: doc.logo.width, height: doc.logo.height}} : {})};
  }
  return Object.fromEntries(Object.keys(TOPICS).filter(topic => found[topic]).map(topic => [topic, found[topic]]));
}

// Google asks for rel="sponsored" on affiliate links. The referrer is kept: some brands credit by it.
// data-partner is what analytics.js reports, so the address can change without losing the count.
export const partnerAnchor = (partner, text, className = '') => `<a${className ? ` class="${className}"` : ''} href="${escape(partner.url)}" target="_blank" rel="sponsored noopener" data-partner="${escape(partner.id)}">${escape(text)}</a>`;

// The sentence of the trip pages and the FAQs, and the words of it that lead to the brand.
// «Pagas menos», never «descuento»: on a trip page that word would read as the price of the trip.
export function insuranceOffer({name, discount, viaLink, code}) {
  return viaLink
    ? {text: `Con el enlace de LST pagas un ${discount} % menos en ${name}.`, link: 'el enlace de LST'}
    : {text: `Con el código ${code} pagas un ${discount} % menos en ${name}.`, link: name};
}

const hostOf = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

export function partnerProblems(html, partners = {}) {
  const brands = Object.values(partners), hosts = new Map(brands.map(brand => [hostOf(brand.url), brand]));
  return [...html.matchAll(/<a\b[^>]*>/g)].flatMap(([tag]) => {
    const attribute = name => unescape(new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? '');
    const href = attribute('href'), rel = attribute('rel').split(/\s+/), id = attribute('data-partner');
    const partner = brands.find(brand => brand.id === id) ?? hosts.get(hostOf(href));
    if (!partner) return id || rel.includes('sponsored') ? [`Link to a brand that is not published: ${href}`] : [];
    if (href !== partner.url) return [`${partner.name}: the address is not the one that carries the discount`];
    if (id !== partner.id || !rel.includes('sponsored') || !rel.includes('noopener') || attribute('target') !== '_blank') return [`${partner.name}: link not marked as sponsored, not opened apart or not counted`];
    return [];
  });
}
