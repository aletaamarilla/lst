import {defineField, defineType} from 'sanity'
import {giftSlugProblem, giftUrlProblem} from '../../scripts/gift-rules.mjs'

export const gift = defineType({
  name: 'gift', title: 'Regalo', type: 'document',
  fields: [
    defineField({name: 'title', title: 'Nombre del regalo', type: 'string', description: 'Es el título del email. Ejemplo: Guía para el take-off', validation: (rule) => rule.required().max(80)}),
    defineField({
      name: 'slug', title: 'Identificador', type: 'slug',
      description: 'La palabra que ManyChat envía para este regalo, en minúsculas y sin acentos. Ejemplo: guia. No lo cambies después de publicarlo.',
      options: {source: 'title', maxLength: 40},
      validation: (rule) => rule.required().custom((value) => giftSlugProblem(value?.current) || true),
    }),
    defineField({name: 'subject', title: 'Asunto del email', type: 'string', validation: (rule) => rule.required().max(90)}),
    defineField({name: 'body', title: 'Texto del email', type: 'text', rows: 4, description: 'Dos o tres frases. El saludo y el botón se añaden solos.', validation: (rule) => rule.required().max(500)}),
    defineField({name: 'buttonLabel', title: 'Texto del botón', type: 'string', description: 'Ejemplos: Descargar la guía, Entrar al grupo', validation: (rule) => rule.required().max(30)}),
    defineField({name: 'url', title: 'Enlace del regalo', type: 'url', description: 'Si es un PDF, súbelo al bucket de Cloudflare como los dossiers y pega aquí su URL. Si es un grupo de WhatsApp, pega el enlace de invitación.', validation: (rule) => rule.required().custom((value) => giftUrlProblem(value) || true)}),
    defineField({name: 'image', title: 'Foto (opcional)', type: 'image', options: {hotspot: true}}),
  ],
  preview: {select: {title: 'title', subtitle: 'slug.current', media: 'image'}},
})
