import { ValidationError, type Field, type GlobalConfig } from 'payload'

import { allow, staffAndSite, hiddenBelow } from '../access/roles'
import { auditGlobal } from '../lib/audit-hooks'
import { idOf, idsOf } from '../lib/relation'
import { refreshAfterGlobal } from '../site/refresh'
import { HOME_BLOCKS } from './home-blocks'

const editors = { read: staffAndSite, update: allow('editor') }
const admins = { read: staffAndSite, update: allow('admin') }
/** Chooses stories by their photos. */
const picker = { components: { Field: '/components/admin/StoryPicker#StoryPicker' } }
const live = { _status: { equals: 'published' } }

const httpsLink = (value: unknown) =>
  !value ||
  (typeof value === 'string' && /^https:\/\/[^\s]+$/i.test(value)) ||
  'लिंक https:// से शुरू होना चाहिए।'

const sitePath = (value: unknown) =>
  !value ||
  (typeof value === 'string' && /^\/(?!\/)[^\s]*$/.test(value)) ||
  'इसी वेबसाइट का पता लिखें, जैसे /about-us/'

type HomeData = {
  lead?: unknown
  leadRelated?: unknown
  secondary?: unknown
  blocks?: { kind?: string; section?: unknown; picks?: unknown }[]
}

/** Finds stories chosen more than once, so no story appears twice on the homepage. */
export function repeatedPicks(home: HomeData): string[] {
  const seen = new Set<number>()
  const repeated: string[] = []
  const check = (path: string, ids: number[]) => {
    for (const id of ids) {
      if (seen.has(id) && !repeated.includes(path)) repeated.push(path)
      seen.add(id)
    }
  }
  const lead = idOf(home.lead)
  check('lead', lead ? [lead] : [])
  check('leadRelated', idsOf(home.leadRelated))
  check('secondary', idsOf(home.secondary))
  home.blocks?.forEach((block, index) => check(`blocks.${index}.picks`, idsOf(block.picks)))
  return repeated
}

export const Homepage: GlobalConfig = {
  slug: 'homepage',
  label: 'होमपेज',
  admin: {
    group: 'वेबसाइट',
    hidden: hiddenBelow('editor'),
    description: 'जो जगह खाली छोड़ेंगे, वहाँ सबसे नई खबर अपने आप आएगी।',
    components: {
      elements: { beforeDocumentControls: ['/components/admin/HomeBlocks#HomePreview'] },
    },
  },
  access: editors,
  versions: { max: 50 },
  hooks: {
    beforeValidate: [
      ({ data, originalDoc }) => {
        const repeated = repeatedPicks({ ...originalDoc, ...data })
        if (repeated.length) {
          throw new ValidationError({
            global: 'homepage',
            errors: repeated.map((path) => ({
              path,
              message: 'यह खबर होमपेज पर पहले से चुनी हुई है। एक खबर एक ही जगह रखें।',
            })),
          })
        }
        return data
      },
    ],
    afterChange: [auditGlobal, refreshAfterGlobal],
  },
  fields: [
    {
      name: 'lead',
      type: 'relationship',
      relationTo: 'articles',
      label: 'मुख्य खबर',
      filterOptions: live,
      admin: picker,
    },
    {
      name: 'leadRelated',
      type: 'relationship',
      relationTo: 'articles',
      hasMany: true,
      maxRows: 2,
      label: 'मुख्य खबर से जुड़ी 2 खबरें',
      filterOptions: live,
      admin: picker,
    },
    {
      name: 'secondary',
      type: 'relationship',
      relationTo: 'articles',
      hasMany: true,
      maxRows: 4,
      label: 'साथ की 4 खबरें',
      filterOptions: live,
      admin: picker,
    },
    {
      name: 'blocks',
      type: 'array',
      label: 'नीचे के हिस्से, इसी क्रम में',
      labels: { singular: 'हिस्सा', plural: 'हिस्से' },
      maxRows: 20,
      admin: {
        initCollapsed: true,
        components: { RowLabel: '/components/admin/HomeBlocks#BlockLabel' },
      },
      fields: [
        { name: 'kind', type: 'select', label: 'हिस्सा', required: true, options: HOME_BLOCKS },
        {
          name: 'section',
          type: 'relationship',
          relationTo: 'sections',
          label: 'कौन सा सेक्शन',
          admin: { condition: (_data, row) => row?.kind === 'section' },
          validate: (value: unknown, { siblingData }: { siblingData: unknown }) =>
            (siblingData as { kind?: string })?.kind !== 'section' || Boolean(value) || 'सेक्शन चुनें।',
        } as Field,
        {
          name: 'picks',
          type: 'relationship',
          relationTo: 'articles',
          hasMany: true,
          maxRows: 8,
          label: 'पहले दिखने वाली खबरें',
          filterOptions: live,
          admin: {
            ...picker,
            condition: (_data, row) => !['most_read', 'sign_up'].includes(row?.kind),
          },
        },
        { name: 'hidden', type: 'checkbox', label: 'अभी न दिखाएँ', defaultValue: false },
      ],
    },
  ],
}

export const BreakingNews: GlobalConfig = {
  slug: 'breaking-news',
  label: 'ब्रेकिंग न्यूज़',
  admin: { group: 'वेबसाइट', hidden: hiddenBelow('editor') },
  access: editors,
  hooks: { afterChange: [auditGlobal, refreshAfterGlobal] },
  fields: [
    { name: 'enabled', type: 'checkbox', label: 'पट्टी दिखाएँ', defaultValue: false },
    {
      name: 'text',
      type: 'text',
      label: 'ब्रेकिंग न्यूज़',
      maxLength: 140,
      validate: (value: unknown, { data }: { data: unknown }) =>
        !(data as { enabled?: boolean }).enabled || Boolean(value) || 'ब्रेकिंग न्यूज़ लिखें।',
    },
    {
      name: 'article',
      type: 'relationship',
      relationTo: 'articles',
      label: 'खबर का लिंक',
      filterOptions: live,
    },
    {
      name: 'expiresAt',
      type: 'date',
      label: 'कब अपने आप हट जाए',
      admin: { date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, h:mm a' } },
      validate: (value: unknown, { data }: { data: unknown }) =>
        !(data as { enabled?: boolean }).enabled ||
        new Date(String(value)).getTime() > Date.now() ||
        'आगे का समय चुनें, ताकि पुरानी ब्रेकिंग न्यूज़ न दिखती रहे।',
    },
  ],
}

export const Menu: GlobalConfig = {
  slug: 'menu',
  label: 'मेन्यू',
  admin: { group: 'वेबसाइट', hidden: hiddenBelow('editor') },
  access: editors,
  hooks: { afterChange: [auditGlobal, refreshAfterGlobal] },
  fields: [
    {
      name: 'items',
      type: 'array',
      label: 'मेन्यू',
      labels: { singular: 'लिंक', plural: 'लिंक' },
      maxRows: 14,
      fields: [
        { name: 'label', type: 'text', label: 'नाम', required: true, maxLength: 40 },
        {
          name: 'section',
          type: 'relationship',
          relationTo: 'sections',
          label: 'सेक्शन',
          admin: { description: 'या नीचे इसी वेबसाइट का कोई पता लिखें।' },
        },
        {
          name: 'path',
          type: 'text',
          label: 'पता',
          validate: (value: unknown, { siblingData }: { siblingData: unknown }) =>
            !value && !(siblingData as { section?: unknown }).section
              ? 'सेक्शन चुनें या पता लिखें।'
              : sitePath(value),
        },
        {
          name: 'visible',
          type: 'checkbox',
          label: 'दिखाएँ',
          defaultValue: false,
          admin: { description: 'सेक्शन में काफ़ी खबरें होने पर ही चालू करें।' },
        },
      ],
    },
  ],
}

export const Footer: GlobalConfig = {
  slug: 'footer',
  label: 'फ़ुटर',
  admin: { group: 'वेबसाइट', hidden: hiddenBelow('admin') },
  access: admins,
  hooks: { afterChange: [auditGlobal, refreshAfterGlobal] },
  fields: [
    {
      name: 'links',
      type: 'array',
      label: 'लिंक',
      labels: { singular: 'लिंक', plural: 'लिंक' },
      maxRows: 20,
      fields: [
        { name: 'label', type: 'text', label: 'नाम', required: true, maxLength: 60 },
        { name: 'path', type: 'text', label: 'पता', required: true, validate: sitePath },
      ],
    },
    { name: 'text', type: 'textarea', label: 'नीचे की लाइन', maxLength: 300 },
  ],
}

/** Readers can help the paper with money. Nothing shows until the account details are filled in. */
export const ReaderSupport: GlobalConfig = {
  slug: 'reader-support',
  label: 'पाठकों का सहयोग',
  admin: {
    group: 'कमाई',
    hidden: hiddenBelow('admin'),
    description:
      'खबर के अंत में और होमपेज पर दिखता है। UPI ID या भुगतान का लिंक भरने तक पाठकों को कुछ नहीं दिखेगा।',
  },
  access: admins,
  hooks: { afterChange: [auditGlobal, refreshAfterGlobal] },
  fields: [
    { name: 'enabled', type: 'checkbox', label: 'दिखाएँ', defaultValue: false },
    {
      name: 'upiId',
      type: 'text',
      label: 'UPI ID',
      validate: (value: unknown) =>
        !value ||
        (typeof value === 'string' && /^[\w.-]{2,100}@[a-z][a-z0-9]{1,50}$/i.test(value)) ||
        'UPI ID ऐसी होती है: name@bank',
      admin: { description: '[NEEDS INPUT] अख़बार के खाते की UPI ID। दो बार जाँच लें।' },
    },
    {
      name: 'payeeName',
      type: 'text',
      label: 'खाते का नाम',
      maxLength: 60,
      defaultValue: 'ISMA TIMES',
    },
    {
      name: 'link',
      type: 'text',
      label: 'या भुगतान पेज का लिंक (जैसे Razorpay)',
      validate: httpsLink,
    },
    {
      name: 'text',
      type: 'textarea',
      label: 'अपनी बात (हिन्दी)',
      maxLength: 300,
      admin: { description: 'खाली छोड़ें तो एक साधारण लाइन दिखेगी।' },
    },
    { name: 'textEnglish', type: 'textarea', label: 'अपनी बात (English)', maxLength: 300 },
  ],
}

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: 'साइट सेटिंग',
  admin: { group: 'सेटिंग', hidden: hiddenBelow('admin') },
  access: admins,
  hooks: { afterChange: [auditGlobal, refreshAfterGlobal] },
  fields: [
    {
      name: 'tagline',
      type: 'text',
      label: 'टैगलाइन',
      defaultValue: 'The Voice of the Oppressed and Deprived',
    },
    { name: 'email', type: 'email', label: 'ईमेल', defaultValue: 'ismatimes@gmail.com' },
    { name: 'phone', type: 'text', label: 'फ़ोन', defaultValue: '+91 98189 69055' },
    {
      name: 'whatsappChannel',
      type: 'text',
      label: 'WhatsApp चैनल का लिंक',
      validate: httpsLink,
      admin: { description: '[NEEDS INPUT] खाली रहने तक वेबसाइट पर यह हिस्सा नहीं दिखेगा।' },
    },
    {
      name: 'rniNumber',
      type: 'text',
      label: 'RNI पंजीकरण संख्या',
      admin: { description: '[NEEDS INPUT] खाली रहने तक वेबसाइट पर नहीं दिखेगी।' },
    },
    ...(
      [
        ['facebook', 'Facebook', 'https://www.facebook.com/ismatimes'],
        ['instagram', 'Instagram', 'https://www.instagram.com/ismatimes/'],
        ['x', 'X', 'https://x.com/ismatimes'],
        ['youtube', 'YouTube', 'https://www.youtube.com/@ismatimes'],
      ] as const
    ).map(([name, label, defaultValue]): Field => ({
      name,
      type: 'text',
      label,
      defaultValue,
      validate: httpsLink,
    })),
    {
      name: 'allowAiTraining',
      type: 'checkbox',
      label: 'AI कंपनियों को ट्रेनिंग के लिए खबरें पढ़ने दें',
      defaultValue: false,
      admin: {
        description:
          'OpenAI, Anthropic, Apple, Meta और Common Crawl के लिए। बंद रहे तो हम उनसे कहते हैं कि हमारी खबरों से AI न सिखाएँ। उनकी खोज (जैसे ChatGPT में सर्च) फिर भी हमारी खबरें दिखा सकती है।',
      },
    },
    {
      name: 'allowGemini',
      type: 'checkbox',
      label: 'Google के Gemini को हमारी खबरें इस्तेमाल करने दें',
      // The owner said yes on 27 December 2026.
      defaultValue: true,
      admin: {
        description:
          'चालू करने पर Gemini अपने जवाबों में हमारी खबरें दिखा सकता है, और Google उनसे अपना AI भी सिखा सकता है। दोनों साथ आते हैं। Google Search पर कोई असर नहीं पड़ता।',
      },
    },
    {
      name: 'loadTagManager',
      type: 'checkbox',
      label: 'Google Tag Manager चालू करें',
      defaultValue: false,
      admin: {
        description:
          'Google Analytics इसके बिना भी चलता है। दोनों से गिनती भेजने पर पाठक दो बार गिने जाएँगे।',
      },
    },
    {
      name: 'pibDrafts',
      type: 'checkbox',
      label: 'PIB की नई विज्ञप्तियाँ अपने आप ड्राफ़्ट में लाएँ',
      // The owner asked for it on 29 December 2026.
      defaultValue: true,
      admin: {
        description:
          'सरकार की हिन्दी और अंग्रेज़ी विज्ञप्तियाँ हर 15 मिनट में ड्राफ़्ट बनकर आती हैं। अपने आप कुछ नहीं छपता। जिस ड्राफ़्ट को 7 दिन तक कोई नहीं बदलता, वह हट जाता है।',
      },
    },
    {
      name: 'unNewsDrafts',
      type: 'checkbox',
      label: 'UN News की नई खबरें अपने आप ड्राफ़्ट में लाएँ',
      // Off since 30 December 2026: their website refuses programs like ours, and we asked them.
      defaultValue: false,
      admin: {
        description:
          'अभी बंद है: UN News की वेबसाइट हमें अपनी सूची नहीं देती। उनकी अनुमति मिलने पर ही चालू करें। हर 30 मिनट में देखा जाता है, एक दिन में ज़्यादा से ज़्यादा 20।',
      },
    },
    ...(
      [
        ['globalVoicesDrafts', 'Global Voices की नई खबरें अपने आप ड्राफ़्ट में लाएँ', true],
        ['mongabayIndiaDrafts', 'Mongabay India की नई खबरें अपने आप ड्राफ़्ट में लाएँ', true],
        ['mongabayHindiDrafts', 'Mongabay Hindi की नई खबरें अपने आप ड्राफ़्ट में लाएँ', true],
        ['rbiDrafts', 'रिज़र्व बैंक (RBI) की विज्ञप्तियाँ अपने आप ड्राफ़्ट में लाएँ', false],
      ] as const
    ).map(([name, label, defaultValue]): Field => ({
      name,
      type: 'checkbox',
      label,
      defaultValue,
      admin: {
        description:
          'हर घंटे देखा जाता है, एक दिन में ज़्यादा से ज़्यादा 10। अपने आप कुछ नहीं छपता। जिस ड्राफ़्ट को 7 दिन तक कोई नहीं बदलता, वह हट जाता है।',
      },
    })),
    { name: 'showAds', type: 'checkbox', label: 'विज्ञापन दिखाएँ', defaultValue: true },
  ],
}
