import {defineArrayMember, defineField, defineType} from 'sanity'
import {
  PERSON_GROUPS, PERSON_LIMITS, instagramProblem, personFullNameProblem, personHelpProblem, personLineProblem, personNameProblem, personRoleProblem, personSlugProblem, personTextProblem,
} from '../../scripts/person-rules.mjs'

const groups = Object.entries(PERSON_GROUPS).map(([value, {label}]) => ({title: label, value}))
const alt = defineField({name: 'alt', title: 'Descripción de la foto', type: 'string', description: 'Qué se ve, en una frase: «Marta bucea con la cámara bajo la superficie».', validation: (rule) => rule.required()})
const photo = (name: string, title: string, description: string) => defineField({name, title, type: 'image', group: 'photos', description, options: {hotspot: true}, fields: [alt]})

export const person = defineType({
  name: 'person', title: 'Persona del equipo', type: 'document',
  groups: [{name: 'who', title: 'Quién es', default: true}, {name: 'photos', title: 'Fotos'}],
  fields: [
    defineField({
      name: 'name', title: 'Nombre de portada', type: 'string', group: 'who',
      description: `El nombre grande, detrás de la persona. Corto, mejor sin apellido: ${PERSON_LIMITS.name} letras como máximo.`,
      validation: (rule) => rule.required().custom((value) => personNameProblem(value) || true),
    }),
    defineField({name: 'fullName', title: 'Nombre completo (opcional)', type: 'string', group: 'who', description: 'Encabeza su ficha y su sitio en los viajes. Vacío, sale el nombre de portada.', validation: (rule) => rule.custom((value) => personFullNameProblem(value) || true)}),
    defineField({
      name: 'visible', title: 'Mostrar en la web', type: 'boolean', group: 'who', initialValue: true,
      description: 'Al apagarlo y publicar, desaparecen su ficha, su cara y su sitio en los viajes. Los textos que la nombran en otros campos hay que cambiarlos a mano.',
    }),
    defineField({name: 'group', title: 'Qué hace', type: 'string', group: 'who', description: 'El grupo de la página «Equipo» en el que sale.', options: {list: groups, layout: 'radio'}, validation: (rule) => rule.required()}),
    defineField({name: 'position', title: 'Posición en su grupo', type: 'number', group: 'who', description: 'El 1 sale primero. A igual número, por orden alfabético.', validation: (rule) => rule.integer().min(1)}),
    defineField({name: 'role', title: 'Papel', type: 'string', group: 'who', description: 'Por ejemplo «Coach de surf» o «Fotógrafa acuática».', validation: (rule) => rule.required().custom((value) => personRoleProblem(value) || true)}),
    defineField({
      name: 'line', title: 'Frase', type: 'text', rows: 2, group: 'who',
      description: `Una o dos frases sobre qué hace. Es lo que sale en Google y al compartir su ficha. Máximo ${PERSON_LIMITS.line} caracteres.`,
      validation: (rule) => rule.required().custom((value) => personLineProblem(value) || true),
    }),
    defineField({
      name: 'help', title: 'En qué te ayuda', type: 'array', group: 'who', of: [defineArrayMember({type: 'string', validation: (rule) => rule.max(80)})],
      description: 'De uno a tres puntos cortos. Salen solo en su ficha; lo que hace en un viaje se escribe en ese viaje.',
      validation: (rule) => rule.required().custom((value) => personHelpProblem(value) || true),
    }),
    defineField({name: 'text', title: 'Texto', type: 'text', rows: 14, group: 'who', description: 'Su presentación. Deja una línea en blanco entre párrafos: el primero queda a la vista y el resto se abre con «Seguir leyendo».', validation: (rule) => rule.required().custom((value) => personTextProblem(value) || true)}),
    defineField({name: 'instagram', title: 'Instagram (opcional)', type: 'string', group: 'who', description: 'Solo el usuario, sin @.', validation: (rule) => rule.custom((value) => instagramProblem(value) || true)}),
    photo('cover', 'Foto de portada', 'La foto grande. Elige una con sitio por encima de la cabeza: ahí va el nombre. Pulsa el icono de recorte y coloca el círculo sobre la cara. El marco de recorte no se usa.'),
    photo('portrait', 'Retrato (opcional)', 'Para el círculo pequeño con su cara. Vacío, se saca de la foto de portada por donde esté el círculo.'),
    photo('action', 'Foto en acción (opcional)', 'La que sale en la ficha del viaje. Vacía, se usa la de portada.'),
    defineField({
      name: 'photos', title: 'Más fotos', type: 'array', group: 'photos', description: `Hasta ${PERSON_LIMITS.photos}. Si hace fotos, las suyas.`,
      of: [defineArrayMember({type: 'image', options: {hotspot: true}, fields: [alt]})], validation: (rule) => rule.max(PERSON_LIMITS.photos),
    }),
    defineField({name: 'photosTitle', title: 'Título de las fotos (opcional)', type: 'string', group: 'photos', description: 'Solo si las fotos son su trabajo: «Fotos de Marta». Vacío, sale «Marta, en fotos».', validation: (rule) => rule.max(40)}),
    defineField({
      name: 'slug', title: 'Dirección de su ficha', type: 'slug', group: 'who', description: 'Lo que va detrás de letsurftogether.com/equipo/. No la cambies después de publicar: los enlaces ya compartidos dejarían de funcionar.',
      options: {source: 'name', maxLength: 40}, validation: (rule) => rule.required().custom((value) => personSlugProblem(value?.current) || true),
    }),
  ],
  orderings: [{title: 'Como en la web', name: 'web', by: [{field: 'group', direction: 'asc'}, {field: 'position', direction: 'asc'}]}],
  preview: {
    select: {name: 'name', fullName: 'fullName', role: 'role', visible: 'visible', media: 'cover', portrait: 'portrait'},
    prepare: ({name, fullName, role, visible, media, portrait}) => ({title: fullName || name, subtitle: [role, visible === false && 'Oculta'].filter(Boolean).join(' · '), media: portrait ?? media}),
  },
})

// «Quién va», inside each departure of a trip.
export const crewField = defineField({
  name: 'crew', title: 'Quién va', type: 'array',
  description: 'Una o dos personas del equipo. Cuando hay alguien, la ficha enseña su cara y su nombre en vez de la tarjeta de acompañamiento. Vacío, la ficha queda como está.',
  validation: (rule) => rule.max(PERSON_LIMITS.crew).custom((value) => {
    const chosen = (value as {person?: {_ref?: string}}[] | undefined ?? []).map(({person}) => person?._ref).filter(Boolean)
    return new Set(chosen).size === chosen.length || 'Has elegido dos veces a la misma persona.'
  }),
  of: [defineArrayMember({
    name: 'crewMember', title: 'Persona', type: 'object',
    fields: [
      defineField({name: 'person', title: 'Persona', type: 'reference', to: [{type: 'person'}], options: {disableNew: true}, validation: (rule) => rule.required()}),
      defineField({name: 'role', title: 'Qué hace en este viaje', type: 'string', description: 'Por ejemplo «Coordina el viaje» o «Coach de surfskate».', validation: (rule) => rule.required().max(PERSON_LIMITS.crewRole)}),
      defineField({name: 'line', title: 'Frase (opcional)', type: 'text', rows: 3, description: 'Solo lo que hará en este viaje. Vacía, no sale nada en su lugar.', validation: (rule) => rule.max(PERSON_LIMITS.crewLine)}),
      defineField({name: 'points', title: 'Qué trabaja contigo (opcional)', type: 'array', description: 'Hasta tres frases cortas, solo de este viaje.', of: [defineArrayMember({type: 'string'})], validation: (rule) => rule.max(PERSON_LIMITS.crewPoints)}),
    ],
    preview: {select: {title: 'person.name', subtitle: 'role', media: 'person.cover'}},
  })],
})
