// The two custom-trip request pages (groups and creators). A form that sends nothing (data-am-preview)
// cannot ship on the indexable domain: a person would fill three steps, see «¡Gracias!» and the request
// would be lost.
export const CUSTOM_TRIP_ROUTES = ['/organiza-tu-viaje/', '/grupos-y-empresas/'];

// The client's Brevo forms, as their embed code had them on 2026-12-11: where each page sends, and the
// Brevo name of every answer. `required` is what Brevo refuses to receive empty; a question people may
// skip on the page still reaches Brevo, with «—» (data-empty).
export const CUSTOM_TRIP_FORMS = {
  '/grupos-y-empresas/': {
    action: 'https://2c14f719.sibforms.com/serve/MUIFAI3hGdTwPgGbJ2Bdg5txQ-Fi-Bu1d5jwr9rwhL1vJgWwvgGwXcEzv1je8btEa9qMUE8Ynt_bkrMecdOhsW4lPBnJeG0MdIPpfLWB3JGEEDIMYd9dByu9MnMG9LsJctPOn2z6ykFZal9XJnU4LMYhz9YXrJ7ocemArLSqBsyoDHwgk72FMuBBvYCVuMNziK3f0FDixUOVw4FQCA==',
    required: ['CON_QUIEN_VENDRIAS', 'CUANDO', 'CUANTAS_PERSONAS', 'NOMBRE_GRUPO', 'CUENTANOS', 'NOMBRE', 'WHATSAPP', 'WHATSAPP__COUNTRY_CODE', 'EMAIL'],
    optional: ['OPT_IN'],
  },
  '/organiza-tu-viaje/': {
    action: 'https://2c14f719.sibforms.com/serve/MUIFADdBO0azxeDstOxuG4XB2jYEmMh0VtcxmzWKuM_arW1I5-I3-Iy7dL5H91-HtBUmcSooVRe_M6MhixqdHNzVYafA4XuQmiMtzemgF4cJTE6Xz_EeIFBpE5hDvqoobh8yl1cO_NogqKqzN6zmm6p1AEREOL0I1Dqk5bIKeN7YGFK7onFui4IKdvsf4j4an-CU2y8JgjbAymkYMg==',
    required: ['QUE_DEDICAS', 'INSTAGRAM', 'SEGUIDORES', 'IDEA', 'NOMBRE', 'APELLIDOS', 'WHATSAPP', 'WHATSAPP__COUNTRY_CODE', 'EMAIL'],
    optional: ['CIUDAD', 'OPT_IN'],
  },
};

export function previewProblem(html, site) {
  return site.indexable && /<form\b[^>]*\bdata-am-preview\b/.test(html)
    ? 'Formulario en vista previa (no envía nada) en el dominio publicado'
    : '';
}
