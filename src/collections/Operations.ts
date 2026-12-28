import { exportEndpoint } from '../admin/export'
import {
  APIError,
  ValidationError,
  type CollectionBeforeValidateHook,
  type CollectionConfig,
} from 'payload'

import { allow, atLeast, hiddenBelow, nobody, staffAndSite } from '../access/roles'
import { pageEditor } from '../fields/editor'
import { auditChange, auditDelete } from '../lib/audit-hooks'
import { missingFacts, plainLines } from '../lib/missing-facts'
import { cleanPath } from '../lib/paths'
import { refreshAfterChange, refreshAfterDelete } from '../site/refresh'

/** The fixed trust pages. Their addresses never change, so they are a list and not free text. */
export const TRUST_PAGES = [
  { value: 'about-us', label: 'हमारे बारे में (/about-us/)' },
  { value: 'contact-us', label: 'संपर्क (/contact-us/)' },
  { value: 'team', label: 'टीम (/team/)' },
  { value: 'editorial-policy', label: 'संपादकीय नीति (/editorial-policy/)' },
  { value: 'corrections', label: 'सुधार नीति (/corrections/)' },
  { value: 'fact-check-policy', label: 'फ़ैक्ट चेक नीति (/fact-check-policy/)' },
  { value: 'ownership', label: 'स्वामित्व (/ownership/)' },
  { value: 'privacy-policy', label: 'निजता नीति (/privacy-policy/)' },
  { value: 'terms', label: 'शर्तें (/terms/)' },
  { value: 'advertise', label: 'विज्ञापन दें (/advertise/)' },
]

/** Readers must never meet a page with holes in it. Saving a draft always works. */
const refuseUnfinished: CollectionBeforeValidateHook = ({ data, originalDoc, req }) => {
  const page = { ...originalDoc, ...data }
  if (page._status !== 'published') return data
  const places = [
    ['title', missingFacts(page.title ?? '')],
    ['body', plainLines(page.body).flatMap(missingFacts)],
    ['seoDescription', missingFacts(page.seoDescription ?? '')],
    ['titleEnglish', missingFacts(page.titleEnglish ?? '')],
    ['bodyEnglish', plainLines(page.bodyEnglish).flatMap(missingFacts)],
    ['seoDescriptionEnglish', missingFacts(page.seoDescriptionEnglish ?? '')],
  ] as const
  const errors = places
    .filter(([, missing]) => missing.length)
    .map(([path, missing]) => ({
      path,
      message: `यह पेज अभी नहीं छप सकता। पहले यह जानकारी भरें: ${[...new Set(missing)].join('; ')}`,
    }))
  if (errors.length) throw new ValidationError({ collection: 'pages', errors, req })
  return data
}

export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: { singular: 'पेज', plural: 'पेज' },
  admin: {
    useAsTitle: 'title',
    group: 'वेबसाइट',
    defaultColumns: ['title', 'slug', '_status'],
    hidden: hiddenBelow('editor'),
  },
  access: {
    read: ({ req }) =>
      atLeast(req.user, 'editor') ||
      (staffAndSite({ req }) && { _status: { equals: 'published' } }),
    readVersions: allow('editor'),
    create: allow('editor'),
    update: allow('editor'),
    delete: allow('admin'),
  },
  versions: { drafts: true, maxPerDoc: 50 },
  hooks: {
    beforeValidate: [refuseUnfinished],
    afterChange: [auditChange('pages', 'title'), refreshAfterChange],
    afterDelete: [auditDelete('pages', 'title'), refreshAfterDelete],
  },
  fields: [
    { name: 'title', type: 'text', label: 'शीर्षक', required: true, maxLength: 150 },
    {
      name: 'language',
      type: 'select',
      label: 'भाषा',
      required: true,
      defaultValue: 'hi',
      options: [
        { value: 'hi', label: 'हिन्दी' },
        { value: 'en', label: 'English' },
      ],
      admin: { position: 'sidebar' },
    },
    { name: 'body', type: 'richText', label: 'पेज', editor: pageEditor, required: true },
    {
      type: 'collapsible',
      label: 'अंग्रेज़ी पेज',
      admin: {
        description: 'अंग्रेज़ी चुनने वाले पाठक यह देखते हैं। खाली रहे तो अंग्रेज़ी पेज पर ऊपर का लेख दिखता है।',
      },
      fields: [
        { name: 'titleEnglish', type: 'text', label: 'शीर्षक (अंग्रेज़ी)', maxLength: 150 },
        { name: 'bodyEnglish', type: 'richText', label: 'पेज (अंग्रेज़ी)', editor: pageEditor },
        {
          name: 'seoDescriptionEnglish',
          type: 'textarea',
          label: 'Google के लिए विवरण (अंग्रेज़ी)',
          maxLength: 300,
        },
      ],
    },
    {
      name: 'slug',
      type: 'select',
      label: 'कौन सा पेज',
      required: true,
      unique: true,
      options: TRUST_PAGES,
      admin: { position: 'sidebar' },
    },
    {
      name: 'seoDescription',
      type: 'textarea',
      label: 'Google के लिए विवरण',
      maxLength: 300,
      admin: { position: 'sidebar' },
    },
  ],
}

export const Redirects: CollectionConfig = {
  slug: 'redirects',
  labels: { singular: 'रीडायरेक्ट (301)', plural: 'रीडायरेक्ट (301)' },
  admin: {
    useAsTitle: 'from',
    group: 'सेटिंग',
    defaultColumns: ['from', 'to', 'automatic'],
    hidden: hiddenBelow('admin'),
  },
  access: {
    read: allow('admin'),
    create: allow('admin'),
    update: allow('admin'),
    delete: allow('admin'),
  },
  hooks: {
    afterChange: [
      async ({ doc, operation, req }) =>
        doc.automatic ? doc : auditChange('redirects', 'from')({ doc, operation, req } as never),
    ],
  },
  fields: [
    {
      name: 'from',
      type: 'text',
      label: 'पुराना पता',
      required: true,
      unique: true,
      index: true,
      hooks: { beforeValidate: [({ value }) => (value ? cleanPath(String(value)) : value)] },
      validate: (value: unknown) =>
        (typeof value === 'string' && value !== '/' && !/^\/(admin|api|_next)\//.test(value)) ||
        'होमपेज, admin और api को रीडायरेक्ट नहीं किया जा सकता।',
    },
    {
      name: 'to',
      type: 'text',
      label: 'नया पता',
      required: true,
      index: true,
      hooks: { beforeValidate: [({ value }) => (value ? cleanPath(String(value)) : value)] },
      validate: (value: unknown, { siblingData }: { siblingData: unknown }) => {
        if (typeof value !== 'string' || !value) return 'नया पता लिखें।'
        // Search engines treat this as a hidden error page, and readers get lost.
        if (value === '/') return 'पुरानी खबर को होमपेज पर न भेजें।'
        return value !== (siblingData as { from?: string }).from || 'दोनों पते एक जैसे हैं।'
      },
    },
    { name: 'article', type: 'relationship', relationTo: 'articles', admin: { hidden: true } },
    {
      name: 'automatic',
      type: 'checkbox',
      label: 'अपने आप बना',
      defaultValue: false,
      admin: { readOnly: true },
    },
  ],
}

export const Subscribers: CollectionConfig = {
  slug: 'subscribers',
  labels: { singular: 'न्यूज़लेटर पाठक', plural: 'न्यूज़लेटर पाठक' },
  admin: {
    useAsTitle: 'email',
    group: 'पाठक',
    defaultColumns: ['email', 'status', 'consentAt'],
    components: { beforeListTable: ['/components/admin/ExportButton#ExportButton'] },
    hidden: hiddenBelow('admin'),
  },
  // The sign-up form (step 8) writes through server code, so nobody can write from outside.
  access: { read: allow('admin'), create: nobody, update: nobody, delete: allow('admin') },
  hooks: { afterDelete: [auditDelete('subscribers', '')] },
  endpoints: [
    exportEndpoint('subscribers', [
      'email',
      'status',
      'language',
      'consentAt',
      'confirmedAt',
      'unsubscribedAt',
    ]),
  ],
  fields: [
    { name: 'email', type: 'email', label: 'ईमेल', required: true, unique: true },
    {
      name: 'status',
      type: 'select',
      label: 'स्थिति',
      required: true,
      defaultValue: 'pending',
      options: [
        { value: 'pending', label: 'पुष्टि बाकी' },
        { value: 'active', label: 'सक्रिय' },
        { value: 'unsubscribed', label: 'बंद किया' },
      ],
    },
    {
      name: 'language',
      type: 'select',
      label: 'भाषा',
      required: true,
      defaultValue: 'hi',
      options: [
        { value: 'hi', label: 'हिन्दी' },
        { value: 'en', label: 'English' },
      ],
    },
    { name: 'consentAt', type: 'date', label: 'सहमति का समय', required: true },
    { name: 'confirmedAt', type: 'date', label: 'पुष्टि का समय' },
    { name: 'unsubscribedAt', type: 'date', label: 'बंद करने का समय' },
  ],
}

export const ContactMessages: CollectionConfig = {
  slug: 'contact-messages',
  labels: { singular: 'पाठक का संदेश', plural: 'पाठकों के संदेश' },
  defaultSort: '-createdAt',
  admin: {
    useAsTitle: 'subject',
    group: 'पाठक',
    defaultColumns: ['subject', 'name', 'handled', 'createdAt'],
    components: { beforeListTable: ['/components/admin/ExportButton#ExportButton'] },
    hidden: hiddenBelow('editor'),
  },
  access: {
    read: allow('editor'),
    create: nobody,
    update: allow('editor'),
    delete: allow('admin'),
  },
  hooks: { afterDelete: [auditDelete('contact-messages', '')] },
  endpoints: [
    exportEndpoint('contact-messages', [
      'createdAt',
      'name',
      'email',
      'subject',
      'message',
      'handled',
    ]),
  ],
  fields: [
    ...(['name', 'email', 'subject'] as const).map((name) => ({
      name,
      type: 'text' as const,
      label: { name: 'नाम', email: 'ईमेल', subject: 'संदेश का विषय' }[name],
      required: true,
      access: { update: () => false },
    })),
    {
      name: 'message',
      type: 'textarea',
      label: 'संदेश',
      required: true,
      access: { update: () => false },
    },
    { name: 'handled', type: 'checkbox', label: 'जवाब दे दिया', defaultValue: false },
  ],
}

export const AuditLog: CollectionConfig = {
  slug: 'audit-log',
  labels: { singular: 'रिकॉर्ड', plural: 'काम का रिकॉर्ड' },
  defaultSort: '-createdAt',
  admin: {
    useAsTitle: 'action',
    group: 'सेटिंग',
    defaultColumns: ['createdAt', 'userName', 'action', 'targetTitle'],
    description: 'किसने, कब, क्या किया। इसे कोई बदल या मिटा नहीं सकता।',
    hidden: hiddenBelow('admin'),
  },
  access: { read: allow('admin'), create: nobody, update: nobody, delete: nobody },
  hooks: {
    // Holds even for our own server code.
    beforeChange: [
      ({ data, operation }) => {
        if (operation === 'update') throw new APIError('The audit log cannot be changed.', 403)
        return data
      },
    ],
    beforeDelete: [
      () => {
        throw new APIError('The audit log cannot be deleted.', 403)
      },
    ],
  },
  fields: [
    { name: 'action', type: 'text', label: 'काम', required: true, index: true },
    { name: 'targetCollection', type: 'text', label: 'कहाँ', required: true },
    { name: 'targetId', type: 'text', label: 'ID', index: true },
    { name: 'targetTitle', type: 'text', label: 'किस पर' },
    { name: 'user', type: 'relationship', relationTo: 'users', label: 'यूज़र' },
    { name: 'userName', type: 'text', label: 'किसने', required: true },
    { name: 'details', type: 'json', label: 'जानकारी' },
  ],
}
