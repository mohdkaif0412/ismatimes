import type { Block, Field, PayloadRequest } from 'payload'

import { bilingualBlocks } from '../admin/bilingual'
import { parseEmbed } from '../lib/embeds'
import { isPibRelease } from '../workflow/rules'

const image = (name = 'image', required = true) =>
  ({ name, type: 'upload', relationTo: 'media', label: 'फ़ोटो', required }) as const

/** Needed from our own people. Old stories come in as they were, even without it. */
const neededFromStaff =
  (message: string) =>
  (value: unknown, { req, data }: { req: PayloadRequest; data?: object }) =>
    Boolean(value) || !req.user || isPibRelease(data) || message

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
      admin: { description: 'खबर की "मुख्य बातें" भी इसी से बनाएँ: 2 से 4 छोटी बातें।' },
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
  fields: [
    {
      name: 'file',
      type: 'upload',
      relationTo: 'documents',
      label: 'PDF',
      required: true,
      admin: {
        description:
          'सर्च इंजन हमारी PDF नहीं पढ़ते। इसलिए खबर में ही लिखें: दस्तावेज़ की मुख्य बातें, जारी करने वाला दफ़्तर और तारीख। असली सरकारी लिंक हो तो वह भी दें।',
      },
    },
  ],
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
    {
      name: 'upright',
      type: 'checkbox',
      label: 'खड़ा वीडियो (जैसे YouTube Shorts)',
      admin: { description: 'सिर्फ़ YouTube के लिए। Shorts का लिंक अपने आप पहचान लिया जाता है।' },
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

const QuestionsBlock: Block = {
  slug: 'questions',
  labels: { singular: 'सवाल-जवाब', plural: 'सवाल-जवाब' },
  fields: [
    {
      name: 'items',
      type: 'array',
      label: 'सवाल',
      labels: { singular: 'सवाल', plural: 'सवाल' },
      required: true,
      minRows: 1,
      maxRows: 6,
      admin: { description: 'वही सवाल लिखें जो पाठक सच में पूछते हैं। 1 से 6 सवाल।' },
      fields: [
        { name: 'question', type: 'text', label: 'सवाल', required: true, maxLength: 200 },
        {
          name: 'answer',
          type: 'textarea',
          label: 'जवाब',
          required: true,
          maxLength: 600,
          admin: { description: 'सीधा जवाब, 1 से 3 वाक्यों में। पहले वाक्य में ही मुख्य बात।' },
        },
      ],
    },
  ],
}

const points = (name: string, label: string): Field => ({
  name,
  type: 'array',
  label,
  labels: { singular: 'बात', plural: 'बातें' },
  required: true,
  minRows: 1,
  maxRows: 10,
  fields: [{ name: 'text', type: 'textarea', label: 'बात', required: true, maxLength: 400 }],
})

const ConfirmedBlock: Block = {
  slug: 'confirmed',
  labels: { singular: 'क्या पक्का है, क्या नहीं', plural: 'क्या पक्का है, क्या नहीं' },
  fields: [
    {
      name: 'asOf',
      type: 'date',
      label: 'कब तक की जानकारी',
      required: true,
      defaultValue: () => new Date().toISOString(),
      admin: {
        description: 'सूची बदलें तो यह समय भी बदलें।',
        date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, h:mm a' },
      },
    },
    points('confirmed', 'क्या पक्का है'),
    points('unconfirmed', 'क्या अभी पक्का नहीं है'),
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
  QuestionsBlock,
  ConfirmedBlock,
])
