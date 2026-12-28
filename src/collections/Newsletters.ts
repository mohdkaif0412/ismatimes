import { APIError, type CollectionConfig } from 'payload'

import { allow, allowField, hiddenBelow } from '../access/roles'
import { audit } from '../lib/audit'

/** One newsletter. Saving it with "send" ticked puts it in line; the server then sends it slowly. */
export const Newsletters: CollectionConfig = {
  slug: 'newsletters',
  labels: { singular: 'न्यूज़लेटर', plural: 'न्यूज़लेटर' },
  defaultSort: '-createdAt',
  admin: {
    useAsTitle: 'subject',
    group: 'पाठक',
    defaultColumns: ['subject', 'status', 'sentCount', 'failedCount', 'updatedAt'],
    hidden: hiddenBelow('editor'),
  },
  access: {
    read: allow('editor'),
    create: allow('editor'),
    update: allow('editor'),
    delete: allow('admin'),
  },
  hooks: {
    beforeChange: [
      ({ data, originalDoc, operation, req, context }) => {
        if (context.newsletterSender) return data
        if (operation === 'update' && originalDoc.status !== 'draft') {
          throw new APIError('जो न्यूज़लेटर जा चुका है, उसे बदला नहीं जा सकता।', 400, undefined, true)
        }
        // Only the server moves a newsletter forward.
        data.status = data.send && req.user ? 'sending' : 'draft'
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, req }) => {
        if (doc.status !== previousDoc?.status && doc.status !== 'draft') {
          await audit(req, {
            action: doc.status === 'sending' ? 'send' : 'sent',
            collection: 'newsletters',
            id: doc.id,
            title: doc.subject,
          })
        }
        return doc
      },
    ],
  },
  fields: [
    { name: 'subject', type: 'text', label: 'संदेश का विषय', required: true, maxLength: 150 },
    { name: 'intro', type: 'textarea', label: 'शुरुआती बात', maxLength: 1000 },
    {
      name: 'stories',
      type: 'relationship',
      relationTo: 'articles',
      hasMany: true,
      required: true,
      minRows: 1,
      maxRows: 12,
      label: 'खबरें',
      filterOptions: { _status: { equals: 'published' } },
    },
    {
      name: 'language',
      type: 'select',
      label: 'किन पाठकों को',
      required: true,
      defaultValue: 'hi',
      options: [
        { value: 'hi', label: 'हिन्दी' },
        { value: 'en', label: 'English' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'send',
      type: 'checkbox',
      label: 'सेव करते ही भेज दें',
      defaultValue: false,
      admin: { position: 'sidebar', description: 'भेजने के बाद इसे रोका या बदला नहीं जा सकता।' },
    },
    {
      name: 'status',
      type: 'select',
      label: 'स्थिति',
      defaultValue: 'draft',
      options: [
        { value: 'draft', label: 'ड्राफ़्ट' },
        { value: 'sending', label: 'जा रहा है' },
        { value: 'sent', label: 'भेज दिया' },
      ],
      access: { create: () => false, update: () => false },
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'sentCount',
      type: 'number',
      label: 'कितनों को गया',
      defaultValue: 0,
      access: { create: () => false, update: () => false },
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'failedCount',
      type: 'number',
      label: 'कितनों को नहीं जा सका',
      defaultValue: 0,
      access: { create: () => false, update: () => false },
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'इन पतों पर तीन बार कोशिश हुई, या बीच में लाइन टूट गई।',
      },
    },
    {
      // Email addresses are only for admins, so this list is too.
      name: 'failedReaders',
      type: 'relationship',
      relationTo: 'subscribers',
      hasMany: true,
      label: 'किन पाठकों को नहीं जा सका',
      access: { create: () => false, update: () => false, read: allowField('admin') },
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => Boolean(data?.failedCount),
      },
    },
    {
      name: 'pausedUntil',
      type: 'date',
      label: 'ईमेल सेवा नहीं चल रही। अगली कोशिश',
      access: { create: () => false, update: () => false },
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => data?.status === 'sending' && Boolean(data?.pausedUntil),
        date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, h:mm a' },
      },
    },
    { name: 'pauses', type: 'number', defaultValue: 0, hidden: true },
    // Single addresses that were refused, and when each one is tried again.
    { name: 'retries', type: 'json', hidden: true },
    {
      // The last reader who got it, so a restart continues instead of sending twice.
      name: 'lastSubscriber',
      type: 'number',
      defaultValue: 0,
      hidden: true,
    },
  ],
}
