import type { Block, PayloadRequest } from 'payload'

import { bilingualBlocks } from '../admin/bilingual'
import { parseEmbed } from '../lib/embeds'

const image = (name = 'image', required = true) =>
  ({ name, type: 'upload', relationTo: 'media', label: 'फ़ोटो', required }) as const

/** Needed from our own people. Old stories come in as they were, even without it. */
const neededFromStaff =
  (message: string) =>
  (value: unknown, { req }: { req: PayloadRequest }) =>
    Boolean(value) || !req.user || message

const ImageBlock: Block = {
  slug: 'image',
  labels: { singular: 'फ़ोटो', plural: 'फ़ोटो' },
  fields: [
    image(),
    {
      name: 'caption',
      type: 'text',
      label: 'इस खबर के लिए अलग कैप्शन',
      admin: { description: 'खाली छोड़ें तो फ़ोटो का अपना कैप्शन दिखेगा।' },
    },
    {
      name: 'small',
      type: 'checkbox',
      label: 'छोटी फ़ोटो (जैसे लेखक का चेहरा)',
      defaultValue: false,
    },
  ],
}

const GalleryBlock: Block = {
  slug: 'gallery',
  labels: { singular: 'फ़ोटो गैलरी', plural: 'फ़ोटो गैलरी' },
  fields: [
    {
      name: 'images',
      type: 'upload',
      relationTo: 'media',
      hasMany: true,
      required: true,
      minRows: 2,
      maxRows: 30,
      label: 'फ़ोटो',
    },
  ],
}

const QuoteBlock: Block = {
  slug: 'quote',
  labels: { singular: 'कथन', plural: 'कथन' },
  fields: [
    { name: 'text', type: 'textarea', label: 'कथन', required: true },
    {
      name: 'speaker',
      type: 'text',
      label: 'किसने कहा',
      validate: neededFromStaff('किसने कहा, यह लिखें।'),
    },
    { name: 'speakerRole', type: 'text', label: 'पद या परिचय' },
  ],
}

const FactBoxBlock: Block = {
  slug: 'factBox',
  labels: { singular: 'तथ्य बॉक्स', plural: 'तथ्य बॉक्स' },
  fields: [
    { name: 'title', type: 'text', label: 'शीर्षक', required: true },
    {
      name: 'facts',
      type: 'array',
      label: 'तथ्य',
      labels: { singular: 'तथ्य', plural: 'तथ्य' },
      required: true,
      minRows: 1,
      fields: [{ name: 'text', type: 'textarea', label: 'तथ्य', required: true }],
    },
  ],
}

const TimelineBlock: Block = {
  slug: 'timeline',
  labels: { singular: 'घटनाक्रम', plural: 'घटनाक्रम' },
  fields: [
    { name: 'title', type: 'text', label: 'शीर्षक' },
    {
      name: 'events',
      type: 'array',
      label: 'घटनाएँ',
      labels: { singular: 'घटना', plural: 'घटनाएँ' },
      required: true,
      minRows: 1,
      fields: [
        { name: 'when', type: 'text', label: 'कब', required: true },
        { name: 'text', type: 'textarea', label: 'क्या हुआ', required: true },
      ],
    },
  ],
}

const TableBlock: Block = {
  slug: 'table',
  labels: { singular: 'तालिका', plural: 'तालिका' },
  fields: [
    {
      name: 'caption',
      type: 'text',
      label: 'तालिका का शीर्षक',
      validate: neededFromStaff('तालिका का शीर्षक लिखें।'),
    },
    {
      name: 'rows',
      type: 'textarea',
      label: 'तालिका',
      required: true,
      admin: {
        description:
          'Excel या Google Sheets से कॉपी करके यहाँ पेस्ट करें। या हर लाइन में एक पंक्ति लिखें और खानों के बीच | लगाएँ।',
      },
    },
    { name: 'hasHeader', type: 'checkbox', label: 'पहली पंक्ति शीर्षक है', defaultValue: true },
  ],
}

const DocumentBlock: Block = {
  slug: 'document',
  labels: { singular: 'दस्तावेज़ (PDF)', plural: 'दस्तावेज़ (PDF)' },
  fields: [{ name: 'file', type: 'upload', relationTo: 'documents', label: 'PDF', required: true }],
}

const EmbedBlock: Block = {
  slug: 'embed',
  labels: { singular: 'YouTube / X / Instagram / Facebook', plural: 'सोशल मीडिया पोस्ट' },
  fields: [
    {
      name: 'url',
      type: 'text',
      label: 'पोस्ट या वीडियो का लिंक',
      required: true,
      validate: (value: unknown) =>
        parseEmbed(value) !== null ||
        'YouTube, X, Instagram या Facebook की किसी एक पोस्ट या वीडियो का पूरा लिंक डालें।',
      admin: { description: 'सिर्फ़ लिंक पेस्ट करें, embed कोड नहीं।' },
    },
    { name: 'caption', type: 'text', label: 'कैप्शन' },
  ],
}

const RelatedStoryBlock: Block = {
  slug: 'relatedStory',
  labels: { singular: 'संबंधित खबर', plural: 'संबंधित खबरें' },
  fields: [
    {
      name: 'article',
      type: 'relationship',
      relationTo: 'articles',
      label: 'खबर',
      required: true,
      filterOptions: { _status: { equals: 'published' } },
    },
  ],
}

const LiveUpdateBlock: Block = {
  slug: 'liveUpdate',
  labels: { singular: 'लाइव अपडेट', plural: 'लाइव अपडेट' },
  fields: [
    {
      name: 'time',
      type: 'date',
      label: 'समय',
      required: true,
      defaultValue: () => new Date().toISOString(),
      admin: { date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, h:mm a' } },
    },
    { name: 'title', type: 'text', label: 'शीर्षक', required: true },
    { name: 'text', type: 'textarea', label: 'अपडेट' },
    image('image', false),
    { name: 'isKey', type: 'checkbox', label: 'मुख्य अपडेट' },
  ],
}

export const bodyBlocks = bilingualBlocks([
  ImageBlock,
  GalleryBlock,
  QuoteBlock,
  FactBoxBlock,
  TimelineBlock,
  TableBlock,
  DocumentBlock,
  EmbedBlock,
  RelatedStoryBlock,
  LiveUpdateBlock,
])
