import type { CollectionConfig } from 'payload'

import { allow, allowField, staffAndSite, hiddenBelow } from '../access/roles'
import { slugField } from '../fields/slug'
import { auditChange, auditDelete } from '../lib/audit-hooks'
import { authorPath } from '../lib/paths'
import { redirectOnSlugChange } from '../lib/redirects'
import { refreshAfterChange, refreshAfterDelete } from '../site/refresh'
import type { Author } from '../payload-types'

export const Authors: CollectionConfig = {
  slug: 'authors',
  labels: { singular: 'लेखक', plural: 'लेखक' },
  defaultSort: 'name',
  admin: {
    useAsTitle: 'name',
    group: 'खबरें',
    defaultColumns: ['name', 'jobTitle', 'beat'],
    description: 'खबरों पर छपने वाले नाम। लॉगिन अलग है, इसलिए पुराने और अतिथि लेखक भी जोड़ सकते हैं।',
    hidden: hiddenBelow('editor'),
  },
  access: {
    read: staffAndSite,
    create: allow('editor'),
    update: allow('editor'),
    delete: allow('admin'),
  },
  hooks: {
    afterChange: [
      redirectOnSlugChange<Author>((doc) => (doc?.slug ? authorPath(doc.slug) : null)),
      auditChange('authors', 'name'),
      refreshAfterChange,
    ],
    afterDelete: [auditDelete('authors', 'name'), refreshAfterDelete],
  },
  fields: [
    { name: 'name', type: 'text', label: 'नाम (हिन्दी)', required: true, maxLength: 100 },
    { name: 'nameEnglish', type: 'text', label: 'नाम (English)', required: true, maxLength: 100 },
    { name: 'jobTitle', type: 'text', label: 'पद', maxLength: 100 },
    { name: 'photo', type: 'upload', relationTo: 'media', label: 'फ़ोटो' },
    {
      name: 'bio',
      type: 'textarea',
      label: 'परिचय',
      maxLength: 800,
      admin: { description: 'सिर्फ़ सच्ची और जाँची हुई जानकारी लिखें।' },
    },
    { name: 'beat', type: 'text', label: 'किन विषयों पर लिखते हैं', maxLength: 200 },
    {
      name: 'links',
      type: 'array',
      label: 'लिंक',
      labels: { singular: 'लिंक', plural: 'लिंक' },
      maxRows: 6,
      fields: [
        { name: 'label', type: 'text', label: 'नाम', required: true },
        {
          name: 'url',
          type: 'text',
          label: 'पता',
          required: true,
          validate: (value: unknown) =>
            (typeof value === 'string' && /^https:\/\/[^\s]+$/i.test(value)) ||
            'लिंक https:// से शुरू होना चाहिए।',
        },
      ],
    },
    slugField('nameEnglish'),
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      label: 'लॉगिन (अगर है)',
      unique: true,
      access: { read: allowField('reporter') },
      admin: {
        position: 'sidebar',
        description: 'जोड़ने पर इस व्यक्ति की नई खबरों में यह नाम अपने आप आएगा।',
      },
    },
  ],
}
