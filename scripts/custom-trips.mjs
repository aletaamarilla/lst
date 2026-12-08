// The two custom-trip request pages (groups and creators). While their forms send nothing (preview,
// until LST confirms where requests go), they carry data-am-preview and cannot ship on the indexable
// domain: a person would fill four steps, see «¡Gracias!» and the request would be lost.
export const CUSTOM_TRIP_ROUTES = ['/organiza-tu-viaje/', '/grupos-y-empresas/'];

export function previewProblem(html, site) {
  return site.indexable && /<form\b[^>]*\bdata-am-preview\b/.test(html)
    ? 'Formulario en vista previa (no envía nada) en el dominio publicado'
    : '';
}
