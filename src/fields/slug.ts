import type { FieldHook, TextField } from 'payload'

import { cleanSlug, slugFromHeadline } from '../lib/slug'

/** Address for sections, districts, topics and authors. Made from the English name if left empty. */
export const slugField = (source: string): TextField => ({
  name: 'slug',
  type: 'text',
  label: 'पता (slug)',
  required: true,
  unique: true,
  index: true,
  maxLength: 200,
  admin: {
    position: 'sidebar',
    description: 'वेबसाइट के पते में दिखता है, जैसे bihar। खाली छोड़ें तो अपने आप बनेगा।',
  },
  hooks: {
    beforeValidate: [
      (({ value, siblingData, data }) => {
        const typed = typeof value === 'string' ? cleanSlug(value) : ''
        if (typed) return typed
        const text = siblingData?.nameEnglish || siblingData?.[source] || data?.[source]
        return typeof text === 'string' ? slugFromHeadline(text) : value
      }) satisfies FieldHook,
    ],
  },
})
