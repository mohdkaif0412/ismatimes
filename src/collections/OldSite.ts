import type { CollectionConfig } from 'payload'

import { allow, nobody } from '../access/roles'

/**
 * Which old WordPress story or photo became which new one. Written only by the import.
 * It makes the import safe to repeat, and keeps old photo addresses working.
 */
export const OldSite: CollectionConfig = {
  slug: 'old-site',
  labels: { singular: 'पुरानी वेबसाइट', plural: 'पुरानी वेबसाइट' },
  admin: { hidden: true, useAsTitle: 'key' },
  access: { read: allow('admin'), create: nobody, update: nobody, delete: nobody },
  fields: [
    { name: 'key', type: 'text', required: true, unique: true, index: true },
    { name: 'oldPath', type: 'text', index: true },
    { name: 'article', type: 'relationship', relationTo: 'articles' },
    { name: 'media', type: 'relationship', relationTo: 'media' },
    { name: 'sourceHash', type: 'text' },
    { name: 'savedHash', type: 'text' },
  ],
}
