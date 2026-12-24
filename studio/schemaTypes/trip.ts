import {defineArrayMember, defineField, defineType, type ConditionalPropertyCallbackContext} from 'sanity'
import {earlyBirdField} from './earlyBird'
import {sharedTripContentFields} from '../../scripts/trip-content-fields.mjs'
import {dossierProblem} from '../../scripts/dossier-url.mjs'
import {DossierLinkInput} from './dossierLink'
import {crewField} from './person'

const editorialCards = (name: string, title: string) => defineField({name, title, type: 'array', group: 'program', of: [defineArrayMember({
  name: 'visualCard', type: 'object', fields: [
    defineField({name: 'title', title: 'Título', type: 'string', validation: r => r.required()}),
    defineField({name: 'text', title: 'Descripción breve', type: 'text', rows: 2, validation: r => r.required()}),
    defineField({name: 'image', title: 'Foto', type: 'image', options: {hotspot: true}, fields: [defineField({name: 'alt', title: 'Descripción de la foto', type: 'string'})]}),
  ], preview: {select: {title: 'title', media: 'image'}},
})]})

export const trip = defineType({
  name: 'trip',
  title: 'Viajes de surf',
  type: 'document',
  groups: [
    {name: 'content', title: 'Destino', default: true},
    {name: 'departures', title: 'Fechas y nivel'},
    {name: 'program', title: 'Programa'},
  ],
  fields: [
    defineField({name: 'editorialSource', title: 'Contenido compartido del viaje', type: 'reference', to: [{type: 'trip'}], group: 'content', readOnly: true, hidden: ({document}) => !document?.editorialSource, description: 'Esta fecha comparte los textos, fotos, nivel y programa del viaje enlazado. Abre ese documento para cambiar el contenido común; aquí puedes editar las salidas y sus condiciones propias.'}),
    defineField({
      name: 'name', title: 'Nombre del destino', type: 'string', group: 'content',
      description: 'Da un nombre propio a cada viaje, por ejemplo «Marruecos» o «Marruecos avanzado». Cada viaje tiene un rango de nivel y un único programa.',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug', title: 'URL del destino', type: 'slug', group: 'content',
      description: 'Conserva la URL de los destinos ya publicados.',
      options: {source: 'name', maxLength: 96}, validation: (rule) => rule.required().custom(value => !value?.current || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.current) || 'Usa minúsculas, números y guiones'),
    }),
    defineField({name: 'place', title: 'Lugar / región', type: 'string', group: 'content'}),
    defineField({name: 'tagline', title: 'Frase de la tarjeta', type: 'string', group: 'content', description: 'Texto breve para la tarjeta de la home. Si queda vacío no se muestra una frase adicional.'}),
    defineField({name: 'seoTitle', title: 'Título para Google (opcional)', type: 'string', group: 'content', description: 'La línea azul que se lee en los resultados de Google. No cambia el nombre del viaje en la web. Si queda vacío se usa «Viaje de surf a» y el nombre. Ejemplo: «Viaje de surf a Marruecos para principiantes (nivel 1-2)».', validation: r => r.max(60).error('Máximo 60 letras: Google corta el resto')}),
    defineField({name: 'destinationDescription', title: '¿Por qué este destino?', type: 'text', rows: 3, group: 'content', description: 'Presentación breve que aparece justo después de la portada.'}),
    defineField({name: 'destinationFacts', title: 'Datos breves bajo la portada', type: 'array', group: 'content', description: 'Por ejemplo «Costa atlántica» o «Surf y cultura». No repitas el lugar.', of: [defineArrayMember({type: 'string'})]}),
    defineField({name: 'audience', title: '¿Para quién es este viaje?', type: 'object', group: 'departures', description: 'Describe solo los niveles configurados para este viaje. El requisito de autonomía se conserva debajo.', fields: [
      defineField({name: 'text', title: 'Introducción anterior', type: 'text', rows: 2, hidden: true}),
      defineField({name: 'profiles', title: 'Perfiles de nivel', type: 'array', of: [defineArrayMember({type: 'object', name: 'audienceProfile', fields: [
        defineField({name: 'title', title: 'Nivel y nombre', type: 'string', validation: r => r.required()}),
        defineField({name: 'text', title: 'Descripción breve', type: 'text', rows: 2, validation: r => r.required()}),
      ]})]}),
      defineField({name: 'objective', title: 'Objetivo anterior', type: 'text', rows: 2, hidden: true}),
    ]}),
    editorialCards('activities', 'Actividades y excursiones'),
    editorialCards('spots', 'Spots de surf'),
    defineField({name: 'spotsNote', title: 'Condiciones de los spots', type: 'text', rows: 2, group: 'program'}),
    defineField({name: 'surfPlan', title: 'Plan de surf resumido', type: 'array', group: 'program', description: 'Puntos breves del plan. El programa completo sigue disponible en un desplegable.', of: [defineArrayMember({type: 'object', name: 'surfPlanItem', fields: [
      defineField({name: 'title', title: 'Título', type: 'string', validation: r => r.required()}),
      defineField({name: 'text', title: 'Descripción', type: 'text', rows: 2, validation: r => r.required()}),
    ]})]}),
    defineField({name: 'intro', title: 'Presentación anterior', type: 'text', group: 'content', hidden: true}),
    defineField({
      name: 'hero', title: 'Foto de portada', type: 'image', group: 'content', options: {hotspot: true},
      fields: [defineField({name: 'alt', title: 'Descripción de la imagen', type: 'string', validation: (rule) => rule.required()})],
    }),
    defineField({name: 'cardImage', title: 'Foto de la tarjeta de inicio', type: 'image', group: 'content', options: {hotspot: true}, description: 'Opcional. Si queda vacía se usa la portada; no depende del nombre del destino ni de la descripción de otras fotos.', fields: [defineField({name: 'alt', title: 'Descripción de la foto', type: 'string', validation: r => r.required()})]}),
    defineField({
      name: 'state', title: 'Estado del viaje', type: 'string', group: 'departures', initialValue: 'upcoming',
      options: {list: [{title: 'Próximas fechas por anunciar', value: 'upcoming'}, {title: 'Con fechas', value: 'confirmed'}], layout: 'radio'},
      description: 'Tener fechas no confirma la disponibilidad de plazas. Verifica los datos antes de publicar.',
      validation: (rule) => rule.required(),
    }),
    defineField({name: 'availability', title: 'Disponibilidad', type: 'string', group: 'departures', initialValue: 'available', options: {list: [{title: 'Plazas disponibles', value: 'available'}, {title: 'Últimas plazas', value: 'last_places'}, {title: 'Completo', value: 'full'}, {title: 'Consultar disponibilidad', value: 'enquiry'}], layout: 'radio'}, description: 'Estado manual sin contador de plazas. Publica para actualizar la web.'}),
    defineField({
      name: 'levels', title: 'Rango de nivel del viaje', type: 'array', group: 'departures',
      description: 'Rango fijo para todas las fechas de este viaje. Si cambia el nivel o el programa, crea otro viaje con su propia URL.',
      of: [defineArrayMember({type: 'number', options: {list: [
        {title: '1 · Iniciación', value: 1}, {title: '2 · Base', value: 2},
        {title: '3 · Intermedio', value: 3}, {title: '4 · Avanzado', value: 4},
      ]}, validation: (rule) => rule.integer().min(1).max(4)})],
      validation: (rule) => rule.required().min(1).unique(),
    }),
    defineField({name: 'levelRequirement', title: 'Requisito de autonomía', type: 'string', group: 'departures', description: 'Requisito común a todas las fechas del viaje.'}),
    defineField({
      name: 'departures', title: 'Salidas', type: 'array', group: 'departures',
      description: 'Añade fechas solo si comparten el rango de nivel y exactamente el mismo programa. Puedes variar precio, disponibilidad, capacidad y dossier. Para otro nivel o itinerario, crea un viaje independiente.',
      of: [defineArrayMember({
        name: 'departure', title: 'Salida', type: 'object',
        fields: [
          defineField({name: 'start', title: 'Fecha de inicio', type: 'date', validation: (rule) => rule.required()}),
          defineField({name: 'end', title: 'Fecha de fin', type: 'date', validation: (rule) => rule.required().min(rule.valueOfField('start'))}),
          defineField({name: 'brevoValue', title: 'Valor VIAJE_SURF en Brevo (opcional)', type: 'number', description: 'ID numérico de la opción de esta fecha en el formulario Brevo. Debe existir allí antes de publicar. Las ocho salidas del formulario inicial ya están vinculadas por destino y fechas exactas. Rellena este campo para nuevas fechas o si cambia el ID.', validation: rule => rule.integer().min(1)}),
          defineField({name: 'duration', title: 'Duración (p. ej., 7 noches)', type: 'string'}),
          crewField,
          defineField({name: 'availability', title: 'Disponibilidad de esta salida (opcional)', type: 'string', options: {list: [{title: 'Plazas disponibles', value: 'available'}, {title: 'Últimas plazas', value: 'last_places'}, {title: 'Completo', value: 'full'}, {title: 'Consultar disponibilidad', value: 'enquiry'}], layout: 'radio'}, description: 'Vacío = hereda la disponibilidad general del viaje. Estado manual para esta fecha.'}),
          defineField({name: 'capacity', title: 'Capacidad de esta salida (opcional)', type: 'object', description: 'Vacío = hereda la capacidad general del viaje.', fields: [
            defineField({name: 'total', title: 'Capacidad total', type: 'number', validation: r => r.integer().min(1)}),
          ]}),
          defineField({name: 'price', title: 'Precio general por persona (€)', type: 'number', description: 'Precio sin descuento. Vacío = por confirmar. El early bird va debajo; este importe no cambia.', validation: (rule) => rule.greaterThan(0).precision(2)}),
          earlyBirdField,
          defineField({name: 'dossier', title: 'Dossier PDF solo de esta fecha (casi siempre vacío)', type: 'url', description: 'Déjalo vacío y esta fecha usará el dossier del viaje (pestaña «Programa»). Rellénalo solo si esta fecha tiene un PDF distinto. Ojo: mientras tenga algo escrito, cambiar el dossier del viaje no cambia el de esta fecha; actualiza también este campo o bórralo. Mismo formato: https://descargas.letsurftogether.com/nombre.pdf', validation: (rule) => rule.uri({scheme: ['https']}).custom((value) => dossierProblem(value) || true)}),
          defineField({name: 'dossierLink', title: 'Enlace del dossier para los emails de Brevo (no se edita)', type: 'string', readOnly: true, components: {input: DossierLinkInput}, description: 'Cópialo en el botón «Descargar dossier» del email de Brevo y no lo cambies nunca: abre siempre el PDF actual de esta fecha. Para cambiar el PDF no se toca este enlace, sino el campo de arriba o el dossier del viaje en «Programa».'}),
          defineField({name: 'payment', title: 'Señal y condiciones de esta salida', type: 'object', description: 'Opcional. Cada campo vacío hereda el valor general del viaje.', fields: [
            defineField({name: 'depositAmount', title: 'Señal fija (€)', type: 'number', validation: r => r.greaterThan(0).precision(2)}),
            defineField({name: 'terms', title: 'Condiciones de pago y cancelación', type: 'text'}),
          ]}),
          defineField({name: 'message', title: 'Mensaje de consulta por WhatsApp', type: 'text', rows: 3}),
        ],
        preview: {select: {title: 'start', subtitle: 'duration', earlyBird: 'earlyBird.until'}, prepare: ({title, subtitle, earlyBird}) => ({title, subtitle: [subtitle, earlyBird && `Early bird hasta ${earlyBird}`].filter(Boolean).join(' · ')})},
      })],
    }),
    defineField({name: 'priceNote', title: 'Condiciones de la tarifa', type: 'text', group: 'departures'}),
    defineField({name: 'notice', title: 'Aviso de disponibilidad', type: 'text', rows: 2, group: 'departures'}),
    defineField({
      name: 'includes', title: 'Incluye', type: 'array', group: 'program',
      of: [defineArrayMember({type: 'string'})],
    }),
    defineField({
      name: 'excludes', title: 'No incluye', type: 'array', group: 'program',
      of: [defineArrayMember({type: 'string'})],
    }),
    defineField({
      name: 'faqs', title: 'Preguntas frecuentes', type: 'array', group: 'program',
      of: [defineArrayMember({
        name: 'faq', title: 'Pregunta', type: 'object',
        fields: [
          defineField({name: 'question', title: 'Pregunta', type: 'string', validation: (rule) => rule.required()}),
          defineField({name: 'answer', title: 'Respuesta', type: 'text', validation: (rule) => rule.required()}),
        ],
        preview: {select: {title: 'question'}},
      })],
    }),
    defineField({name: 'dossier', title: 'Dossier PDF del viaje (para todas las fechas)', type: 'url', group: 'program', description: 'Este es el PDF que se descarga en la web y en los emails, en todas las fechas del viaje. Solo no se usa en una fecha que tenga su propio dossier en «Fechas y nivel» → «Salidas». Para cambiarlo: 1) sube el PDF nuevo al bucket lst-descargas de Cloudflare con otro nombre y sin espacios (por ejemplo marruecos-2027-01-17-v2.pdf); 2) pega aquí https://descargas.letsurftogether.com/ seguido de ese nombre exacto; 3) abre la dirección en el navegador para ver que descarga; 4) publica.', validation: (rule) => rule.uri({scheme: ['https']}).custom((value) => dossierProblem(value) || true)}),
    defineField({name: 'storyTitle', title: 'Título del programa', type: 'string', group: 'program'}),
    defineField({name: 'storyLabel', title: 'Antetítulo anterior', type: 'string', group: 'program', hidden: true}),
    defineField({name: 'storyIntro', title: 'Introducción del programa', type: 'text', group: 'program'}),
    defineField({name: 'story', title: 'Programa', type: 'array', group: 'program', of: [defineArrayMember({
      name: 'storyItem', type: 'object', fields: [
        defineField({name: 'title', title: 'Título', type: 'string', validation: r => r.required()}),
        defineField({name: 'text', title: 'Contenido', type: 'text', validation: r => r.required()}),
      ],
    })]}),
    defineField({name: 'inclusionsNote', title: 'Aclaración de inclusiones', type: 'text', group: 'program'}),
    defineField({name: 'levelText', title: 'Explicación del nivel', type: 'text', group: 'departures'}),
    defineField({name: 'levelChecks', title: 'Requisitos del nivel', type: 'array', group: 'departures', of: [defineArrayMember({type: 'string'})]}),
    defineField({name: 'gallery', title: 'Fotos del viaje', type: 'array', group: 'content', of: [defineArrayMember({
      type: 'image', options: {hotspot: true}, fields: [
        defineField({name: 'alt', title: 'Descripción de la imagen', type: 'string', validation: r => r.required()}),
        defineField({name: 'caption', title: 'Pie de foto', type: 'string'}),
      ],
    })]}),
    defineField({name: 'stay', title: 'Alojamiento', type: 'object', group: 'program', fields: [
      defineField({name: 'title', title: 'Título', type: 'string'}),
      defineField({name: 'name', title: 'Nombre', type: 'string'}),
      defineField({name: 'text', title: 'Descripción', type: 'text'}),
      defineField({name: 'note', title: 'Condiciones', type: 'text'}),
      defineField({name: 'gallery', title: 'Galería del alojamiento', type: 'array', of: [defineArrayMember({type: 'image', options: {hotspot: true}, fields: [
        defineField({name: 'alt', title: 'Descripción de la foto', type: 'string', validation: r => r.required()}),
        defineField({name: 'caption', title: 'Pie de foto', type: 'string'}),
      ]})]}),
      defineField({name: 'galleryNote', title: 'Nota sobre las fotos', type: 'string', description: 'Identifica aquí las imágenes de ejemplo hasta sustituirlas por fotografías del alojamiento real.'}),
      defineField({name: 'image', title: 'Foto', type: 'image', options: {hotspot: true}, fields: [defineField({name: 'alt', title: 'Descripción de la foto', type: 'string'})]}),
    ]}),
    defineField({name: 'testimonial', title: 'Opinión de un viajero', type: 'object', group: 'content', description: 'Opcional. Usa una opinión real y autorizada de este viaje.', fields: [
      defineField({name: 'context', title: 'Contexto', type: 'string'}),
      defineField({name: 'quote', title: 'Cita', type: 'text', validation: r => r.required()}),
      defineField({name: 'author', title: 'Nombre', type: 'string', validation: r => r.required()}),
      defineField({name: 'trip', title: 'Viaje y fecha de la experiencia', type: 'string'}),
    ]}),
    defineField({name: 'team', title: 'Acompañamiento', type: 'object', group: 'program', fields: [
      defineField({name: 'title', title: 'Título', type: 'string'}),
      defineField({name: 'text', title: 'Descripción', type: 'text'}),
      defineField({name: 'coaches', title: 'Coaches del viaje', type: 'array', description: 'Opcional. Con uno o dos coaches la ficha muestra su foto en acción, su retrato y lo que trabajan contigo. Vacío = tarjeta de acompañamiento con el título y la descripción de arriba.', validation: r => r.max(2), of: [defineArrayMember({
        name: 'coach', title: 'Coach', type: 'object', fields: [
          defineField({name: 'name', title: 'Nombre', type: 'string', validation: r => r.required()}),
          defineField({name: 'role', title: 'Qué hace en el viaje', type: 'string', description: 'Por ejemplo «Coach de surf» o «Coach de surfskate».', validation: r => r.required()}),
          defineField({name: 'text', title: 'Presentación breve', type: 'text', rows: 3, validation: r => r.required().max(240)}),
          defineField({name: 'focus', title: 'Qué trabaja contigo', type: 'array', description: 'Hasta tres frases cortas.', validation: r => r.max(3), of: [defineArrayMember({type: 'string'})]}),
          defineField({name: 'photo', title: 'Foto en acción', type: 'image', options: {hotspot: true}, validation: r => r.required(), fields: [defineField({name: 'alt', title: 'Descripción de la foto', type: 'string', validation: r => r.required()})]}),
          defineField({name: 'portrait', title: 'Retrato', type: 'image', options: {hotspot: true}, description: 'Opcional. Se muestra en un círculo sobre la foto en acción.', fields: [defineField({name: 'alt', title: 'Descripción de la foto', type: 'string'})]}),
        ],
        preview: {select: {title: 'name', subtitle: 'role', media: 'portrait'}},
      })]}),
    ]}),
    defineField({name: 'payment', title: 'Señal y condiciones', type: 'object', group: 'departures', fields: [
      defineField({name: 'depositAmount', title: 'Señal fija (€)', type: 'number', description: 'Importe manual. No se calcula desde porcentajes o tarifas.', validation: r => r.greaterThan(0).precision(2)}),
      defineField({name: 'terms', title: 'Condiciones de pago y cancelación', type: 'text', description: 'Texto editorial aprobado; aclarar contradicciones antes de publicar.'}),
    ]}),
    defineField({name: 'capacity', title: 'Capacidad y disponibilidad manual', type: 'object', group: 'departures', fields: [
      defineField({name: 'total', title: 'Capacidad total', type: 'number', validation: r => r.integer().min(1)}),
    ]}),
    defineField({name: 'editorialMigration', title: 'Migración editorial', type: 'object', hidden: true, readOnly: true, fields: [defineField({name: 'version', type: 'string'}), defineField({name: 'sourceRevision', type: 'string'})]}),
    defineField({name: 'editorialNotes', title: 'Fuentes y pendientes internos', type: 'text', group: 'program', description: 'Solo Studio; no se publica en la web.'}),
    defineField({name: 'source', title: 'Fuente de los datos', type: 'url', group: 'program', validation: r => r.uri({scheme: ['https']})}),
    defineField({name: 'checkedAt', title: 'Fecha de revisión de los datos', type: 'date', group: 'program'}),
  ].map(field => sharedTripContentFields.includes(field.name) && !('hidden' in field && field.hidden === true) ? {...field, hidden: ({document}: ConditionalPropertyCallbackContext) => !!document?.editorialSource} : field),
  preview: {select: {title: 'name', subtitle: 'place', media: 'hero'}},
})
