import type { Access, CollectionConfig, Where } from 'payload'

import { allow, anyone, atLeast, hiddenBelow } from '../access/roles'
import { adPlaceOptions } from '../lib/ad-places'
import { auditChange, auditDelete } from '../lib/audit-hooks'
import { refreshAfterChange, refreshAfterDelete } from '../site/refresh'

/** Visitors get only ads that are switched on and inside their paid dates. */
const readAds: Access = ({ req }) => {
  if (atLeast(req.user, 'editor')) return true
  const now = new Date().toISOString()
  const rules: Where[] = [
    { active: { equals: true } },
    { startsAt: { less_than_equal: now } },
    { endsAt: { greater_than: now } },
  ]
  return { and: rules }
}

const day = {
  date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, h:mm a' },
} as const

/** Ads the paper sells itself. They always come before Google ads, because they pay more. */
export const Ads: CollectionConfig = {
  slug: 'ads',
  labels: { singular: 'विज्ञापन', plural: 'विज्ञापन (सीधे बेचे गए)' },
  defaultSort: '-endsAt',
  admin: {
    useAsTitle: 'advertiser',
    group: 'कमाई',
    defaultColumns: ['advertiser', 'place', 'startsAt', 'endsAt', 'active'],
    description:
      'दुकान, स्कूल या संस्था का विज्ञापन यहाँ लगाएँ। तारीख़ पूरी होते ही अपने आप हट जाएगा। हर विज्ञापन पर "विज्ञापन" लिखा रहता है।',
    hidden: hiddenBelow('admin'),
  },
  access: {
    read: readAds,
    create: allow('admin'),
    update: allow('admin'),
    delete: allow('admin'),
  },
  hooks: {
    afterChange: [auditChange('ads', 'advertiser'), refreshAfterChange],
    afterDelete: [auditDelete('ads', 'advertiser'), refreshAfterDelete],
  },
  fields: [
    {
      name: 'advertiser',
      type: 'text',
      label: 'विज्ञापन देने वाले का नाम',
      required: true,
      maxLength: 120,
    },
    {
      name: 'place',
      type: 'select',
      label: 'कहाँ दिखे',
      required: true,
      index: true,
      options: adPlaceOptions,
      admin: { description: 'एक जगह पर कई विज्ञापन हों तो बारी-बारी से दिखेंगे।' },
    },
    { name: 'image', type: 'upload', relationTo: 'media', label: 'तस्वीर', required: true },
    {
      name: 'phoneImage',
      type: 'upload',
      relationTo: 'media',
      label: 'फ़ोन के लिए अलग तस्वीर',
      admin: { description: 'चौड़ी पट्टी के लिए ज़रूर लगाएँ, नहीं तो फ़ोन पर अक्षर छोटे दिखेंगे।' },
    },
    {
      name: 'link',
      type: 'text',
      label: 'दबाने पर कहाँ जाए',
      admin: { description: 'https:// वाला पता, या फ़ोन नंबर ऐसे: tel:+911234567890' },
      validate: (value: unknown) =>
        !value ||
        (typeof value === 'string' && /^(https:\/\/[^\s]+|tel:\+\d{8,15})$/i.test(value)) ||
        'https:// वाला पता या tel:+91… लिखें।',
    },
    { name: 'startsAt', type: 'date', label: 'कब से', required: true, admin: day },
    {
      name: 'endsAt',
      type: 'date',
      label: 'कब तक',
      required: true,
      admin: day,
      validate: (value: unknown, { siblingData }: { siblingData: unknown }) => {
        if (!value) return 'आख़िरी तारीख़ चुनें।'
        const start = (siblingData as { startsAt?: string }).startsAt
        return (
          !start ||
          new Date(String(value)) > new Date(start) ||
          'आख़िरी तारीख़ शुरू की तारीख़ के बाद होनी चाहिए।'
        )
      },
    },
    { name: 'active', type: 'checkbox', label: 'चालू', defaultValue: true },
    {
      name: 'note',
      type: 'textarea',
      label: 'अपने लिए नोट (रकम, बिल नंबर)',
      access: {
        read: ({ req }) => atLeast(req.user, 'admin'),
      },
    },
  ],
}

/** Google AdSense. Used only where no sold ad is running, and only on the live website. */
export const AdSlots: CollectionConfig = {
  slug: 'ad-slots',
  labels: { singular: 'Google विज्ञापन की जगह', plural: 'Google विज्ञापन (AdSense)' },
  admin: {
    useAsTitle: 'name',
    group: 'कमाई',
    hidden: hiddenBelow('admin'),
    description: 'जहाँ आपका बेचा हुआ विज्ञापन नहीं है, वहाँ Google का विज्ञापन दिखेगा।',
  },
  access: {
    read: anyone,
    create: allow('admin'),
    update: allow('admin'),
    delete: allow('admin'),
  },
  hooks: {
    afterChange: [auditChange('ad-slots', 'name'), refreshAfterChange],
    afterDelete: [auditDelete('ad-slots', 'name'), refreshAfterDelete],
  },
  fields: [
    { name: 'name', type: 'text', label: 'नाम', required: true },
    {
      name: 'placement',
      type: 'select',
      label: 'कहाँ',
      required: true,
      unique: true,
      options: adPlaceOptions,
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
    { name: 'active', type: 'checkbox', label: 'चालू', defaultValue: false },
  ],
}
