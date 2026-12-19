import {defineField, defineType} from 'sanity'
import {TOPICS, partnerCodeProblem, partnerDiscountProblem, partnerIdProblem, partnerUrlProblem} from '../../scripts/partner-rules.mjs'

const topics = Object.entries(TOPICS).map(([value, {label}]) => ({title: label, value}))

export const partner = defineType({
  name: 'partner', title: 'Marca colaboradora', type: 'document',
  fields: [
    defineField({name: 'name', title: 'Nombre', type: 'string', validation: (rule) => rule.required().max(40)}),
    defineField({
      name: 'visible', title: 'Mostrar en la web', type: 'boolean', initialValue: true,
      description: 'Al apagarlo y publicar, la marca desaparece de «Prepara tu viaje». Si es la del seguro, también de las fichas de los viajes, las preguntas frecuentes y las condiciones.',
    }),
    defineField({
      name: 'topic', title: 'Apartado de «Prepara tu viaje»', type: 'string',
      description: 'Cada apartado muestra una sola marca.',
      options: {list: topics, layout: 'radio'},
      validation: (rule) => rule.required().custom(async (topic, context) => {
        const document = context.document
        if (!topic || !document || document.visible === false) return true
        const id = document._id.replace(/^drafts\./, '')
        const other = await context.getClient({apiVersion: '2025-02-19'}).fetch<string | null>(
          '*[_type == "partner" && topic == $topic && visible != false && _id != $id && !(_id in path("drafts.**")) && !(_id in path("versions.**"))][0].name',
          {topic, id},
        )
        return other ? `En este apartado ya sale ${other}. Apaga «Mostrar en la web» en esa marca y publícala antes.` : true
      }),
    }),
    defineField({name: 'discount', title: 'Descuento (%)', type: 'number', description: 'Solo el número. Ejemplo: 5', validation: (rule) => rule.required().custom((value) => partnerDiscountProblem(value) || true)}),
    defineField({name: 'url', title: 'Enlace', type: 'url', description: 'El enlace de Lucas, completo. Si la marca no le ha dado uno, la dirección de su tienda.', validation: (rule) => rule.required().custom((value) => partnerUrlProblem(value) || true)}),
    defineField({name: 'linkDiscount', title: 'El enlace ya aplica el descuento', type: 'boolean', initialValue: false, description: 'Enciéndelo solo si al entrar por ese enlace el precio sale rebajado sin escribir ningún código.'}),
    defineField({
      name: 'code', title: 'Código', type: 'string', description: 'Tal como hay que escribirlo en la tienda. Vacío si no hay código.',
      validation: (rule) => rule.custom((value, context) => partnerCodeProblem(value, context.document?.linkDiscount === true) || true),
    }),
    defineField({name: 'text', title: 'Texto', type: 'text', rows: 5, description: 'Una a tres frases sobre la marca. El descuento, el código y el botón se añaden solos.', validation: (rule) => rule.required().max(500)}),
    defineField({name: 'logo', title: 'Logo (opcional)', type: 'image', description: 'PNG o JPG recortado, sin márgenes vacíos. Se ve como una pegatina de fondo blanco, así que un logo blanco no se vería. Sin logo sale el nombre.'}),
    defineField({
      name: 'slug', title: 'Identificador', type: 'slug', description: 'El nombre de la marca en los informes de visitas. No lo cambies después de publicarlo.',
      options: {source: 'name', maxLength: 40},
      validation: (rule) => rule.required().custom((value) => partnerIdProblem(value?.current) || true),
    }),
  ],
  preview: {
    select: {title: 'name', topic: 'topic', discount: 'discount', visible: 'visible', media: 'logo'},
    prepare: ({title, topic, discount, visible, media}) => ({
      title, media,
      subtitle: [TOPICS[topic as keyof typeof TOPICS]?.label, discount && `${discount} %`, visible === false && 'Oculta'].filter(Boolean).join(' · '),
    }),
  },
})
