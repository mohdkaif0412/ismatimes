import { APIError, type CollectionConfig } from 'payload'

import { allow, anyone, atLeast, hiddenBelow, nobody } from '../access/roles'
import { pageEditor } from '../fields/editor'
import { auditChange, auditDelete } from '../lib/audit-hooks'
import { cleanPath } from '../lib/paths'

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
    read: ({ req }) => atLeast(req.user, 'editor') || { _status: { equals: 'published' } },
    readVersions: allow('editor'),
    create: allow('editor'),
    update: allow('editor'),
    delete: allow('admin'),
  },
  versions: { drafts: true, maxPerDoc: 50 },
  hooks: {
    afterChange: [auditChange('pages', 'title')],
    afterDelete: [auditDelete('pages', 'title')],
  },
  fields: [
    { name: 'title', type: 'text', label: 'शीर्षक', required: true, maxLength: 150 },
    { name: 'body', type: 'richText', label: 'पेज', editor: pageEditor, required: true },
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

export const AdSlots: CollectionConfig = {
  slug: 'ad-slots',
  labels: { singular: 'विज्ञापन की जगह', plural: 'विज्ञापन की जगहें' },
  admin: { useAsTitle: 'name', group: 'सेटिंग', hidden: hiddenBelow('admin') },
  access: {
    read: anyone,
    create: allow('admin'),
    update: allow('admin'),
    delete: allow('admin'),
  },
  hooks: {
    afterChange: [auditChange('ad-slots', 'name')],
    afterDelete: [auditDelete('ad-slots', 'name')],
  },
  fields: [
    { name: 'name', type: 'text', label: 'नाम', required: true },
    {
      name: 'placement',
      type: 'select',
      label: 'कहाँ',
      required: true,
      unique: true,
      options: [
        { value: 'home_middle', label: 'होमपेज के बीच' },
        { value: 'section_middle', label: 'सेक्शन पेज के बीच' },
        { value: 'article_middle', label: 'खबर के बीच' },
        { value: 'article_end', label: 'खबर के अंत में' },
      ],
    },
    {
      name: 'adsenseSlot',
      type: 'text',
      label: 'AdSense slot नंबर',
      required: true,
      admin: { description: 'सिर्फ़ अंक। यहाँ कोई कोड पेस्ट न करें।' },
      validate: (value: unknown) =>
        (typeof value === 'string' && /^\d{6,12}$/.test(value)) || 'सिर्फ़ 6 से 12 अंक लिखें।',
    },
    {
      name: 'height',
      type: 'number',
      label: 'ऊँचाई (px)',
      required: true,
      defaultValue: 280,
      min: 50,
      max: 600,
      admin: { description: 'इतनी जगह पहले से खाली रहेगी, ताकि पेज हिले नहीं।' },
    },
    { name: 'active', type: 'checkbox', label: 'चालू', defaultValue: false },
  ],
}

export const Subscribers: CollectionConfig = {
  slug: 'subscribers',
  labels: { singular: 'न्यूज़लेटर पाठक', plural: 'न्यूज़लेटर पाठक' },
  admin: {
    useAsTitle: 'email',
    group: 'पाठक',
    defaultColumns: ['email', 'status', 'consentAt'],
    hidden: hiddenBelow('admin'),
  },
  // The sign-up form (step 8) writes through server code, so nobody can write from outside.
  access: { read: allow('admin'), create: nobody, update: nobody, delete: allow('admin') },
  hooks: { afterDelete: [auditDelete('subscribers', '')] },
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
        { value: 'active', label: 'चालू' },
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
    { name: 'tokenHash', type: 'text', index: true, hidden: true },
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
    hidden: hiddenBelow('editor'),
  },
  access: { read: allow('editor'), create: nobody, update: allow('editor'), delete: allow('admin') },
  hooks: { afterDelete: [auditDelete('contact-messages', '')] },
  fields: [
    ...(['name', 'email', 'subject'] as const).map((name) => ({
      name,
      type: 'text' as const,
      label: { name: 'नाम', email: 'ईमेल', subject: 'विषय' }[name],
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
