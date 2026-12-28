import type { CollectionConfig, Field } from 'payload'

import { allow, staffAndSite, hiddenBelow } from '../access/roles'
import { slugField } from '../fields/slug'
import { auditChange, auditDelete } from '../lib/audit-hooks'
import { districtPath, sectionPath, topicPath } from '../lib/paths'
import { addRedirect, redirectOnSlugChange } from '../lib/redirects'
import { refreshAfterChange, refreshAfterDelete } from '../site/refresh'
import type { District, Section, Topic } from '../payload-types'

const names: Field[] = [
  { name: 'name', type: 'text', label: 'नाम (हिन्दी)', required: true, maxLength: 80 },
  { name: 'nameEnglish', type: 'text', label: 'नाम (English)', required: true, maxLength: 80 },
]
const description: Field = {
  name: 'description',
  type: 'textarea',
  label: 'विवरण',
  maxLength: 300,
  admin: { description: 'पेज के ऊपर और Google में दिखेगा।' },
}
const descriptionEnglish: Field = {
  name: 'descriptionEnglish',
  type: 'textarea',
  label: 'विवरण (English)',
  maxLength: 300,
  admin: { description: 'अंग्रेज़ी पेज के ऊपर और Google में दिखेगा। खाली छोड़ सकते हैं।' },
}
const order: Field = {
  name: 'order',
  type: 'number',
  label: 'क्रम',
  defaultValue: 100,
  admin: { position: 'sidebar', description: 'छोटी संख्या पहले दिखेगी।' },
}
const access = {
  read: staffAndSite,
  create: allow('editor'),
  update: allow('editor'),
  delete: allow('admin'),
}

export const Sections: CollectionConfig = {
  slug: 'sections',
  labels: { singular: 'सेक्शन', plural: 'सेक्शन' },
  defaultSort: 'order',
  admin: {
    useAsTitle: 'name',
    group: 'खबरें',
    defaultColumns: ['name', 'slug', 'order'],
    hidden: hiddenBelow('editor'),
  },
  access,
  hooks: {
    afterChange: [
      redirectOnSlugChange<Section>((doc) => (doc?.slug ? sectionPath(doc.slug) : null)),
      // A new section address also moves the pages of its districts.
      async ({ doc, previousDoc, operation, req }) => {
        if (operation === 'update' && previousDoc.slug !== doc.slug) {
          const { docs } = await req.payload.find({
            collection: 'districts',
            where: { section: { equals: doc.id } },
            pagination: false,
            depth: 0,
            req,
          })
          for (const { slug } of docs) {
            await addRedirect(
              req,
              districtPath(previousDoc.slug, slug),
              districtPath(doc.slug, slug),
            )
          }
        }
        return doc
      },
      auditChange('sections', 'name'),
      refreshAfterChange,
    ],
    afterDelete: [auditDelete('sections', 'name'), refreshAfterDelete],
  },
  fields: [...names, description, descriptionEnglish, slugField('nameEnglish'), order],
}

export const Districts: CollectionConfig = {
  slug: 'districts',
  labels: { singular: 'ज़िला', plural: 'ज़िले' },
  defaultSort: 'order',
  admin: {
    useAsTitle: 'name',
    group: 'खबरें',
    defaultColumns: ['name', 'section', 'slug'],
    hidden: hiddenBelow('editor'),
  },
  access,
  hooks: {
    afterChange: [
      redirectOnSlugChange<District>(async (doc, req) => {
        const id = typeof doc?.section === 'object' ? doc.section?.id : doc?.section
        if (!doc?.slug || !id) return null
        const section = await req.payload.findByID({ collection: 'sections', id, depth: 0, req })
        return districtPath(section.slug, doc.slug)
      }),
      auditChange('districts', 'name'),
      refreshAfterChange,
    ],
    afterDelete: [auditDelete('districts', 'name'), refreshAfterDelete],
  },
  fields: [
    ...names,
    {
      name: 'section',
      type: 'relationship',
      relationTo: 'sections',
      label: 'सेक्शन',
      required: true,
      index: true,
    },
    description,
    descriptionEnglish,
    slugField('nameEnglish'),
    order,
  ],
}

export const Topics: CollectionConfig = {
  slug: 'topics',
  labels: { singular: 'विषय', plural: 'विषय' },
  admin: {
    useAsTitle: 'name',
    group: 'खबरें',
    defaultColumns: ['name', 'slug'],
    hidden: hiddenBelow('editor'),
  },
  access: { ...access, delete: allow('editor') },
  hooks: {
    afterChange: [
      redirectOnSlugChange<Topic>((doc) => (doc?.slug ? topicPath(doc.slug) : null)),
      auditChange('topics', 'name'),
      refreshAfterChange,
    ],
    afterDelete: [auditDelete('topics', 'name'), refreshAfterDelete],
  },
  fields: [
    names[0],
    { ...names[1], required: false } as Field,
    description,
    {
      name: 'mainExplainer',
      type: 'relationship',
      relationTo: 'articles',
      label: 'मुख्य एक्सप्लेनर',
      filterOptions: { _status: { equals: 'published' } },
      admin: {
        description: 'इस विषय को सबसे अच्छे से समझाने वाली खबर। विषय के पेज पर सबसे ऊपर दिखेगी।',
        components: { Field: '/components/admin/StoryPicker#StoryPicker' },
      },
    },
    slugField('name'),
  ],
}
