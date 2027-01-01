import type { Access, CollectionConfig, Field, FieldAccess, PayloadRequest, Where } from 'payload'

import { allow, allowField, atLeast, roleOf } from '../access/roles'
import { storyEditor } from '../fields/editor'
import { idOf } from '../lib/relation'
import {
  afterArticleChange,
  guardArticle,
  nameRefused,
  protectPublished,
  rememberSaveType,
  stillWriting,
} from '../workflow/article-hooks'
import type { Article } from '../payload-types'
import { pibEndpoint } from '../pib/endpoint'
import { bringSourceEndpoint } from '../sources/endpoint'
import { isOrigin } from '../incoming/origins'
import { workflowEndpoint } from '../workflow/endpoint'
import { canEditStory, isFromAgency, STAGE_LABELS, STAGES } from '../workflow/rules'

export const STORY_LABELS = [
  { value: 'news', label: 'समाचार' },
  { value: 'exclusive', label: 'एक्सक्लूसिव' },
  { value: 'ground_report', label: 'ग्राउंड रिपोर्ट' },
  { value: 'explainer', label: 'एक्सप्लेनर' },
  { value: 'opinion', label: 'विचार' },
  { value: 'press_release', label: 'प्रेस विज्ञप्ति' },
  { value: 'sponsored', label: 'प्रायोजित' },
  { value: 'live', label: 'लाइव' },
]

/** A limit for new stories. A few old ones are longer and must stay as they were. */
const shortForStaff =
  (limit: number) =>
  (value: unknown, { req, data }: { req: PayloadRequest; data?: Partial<Article> }) =>
    typeof value !== 'string' ||
    value.length <= limit ||
    !req.user ||
    isFromAgency(data) ||
    `ज़्यादा से ज़्यादा ${limit} अक्षर लिखें। अभी ${value.length} हैं।`

const staffOnly = allowField('reporter')
const never: FieldAccess = () => false

/** Filled in by the server. Nobody can type in it, and visitors see it only if it is public. */
const serverField = (field: Field, isPublic = false): Field =>
  ({
    ...field,
    access: { ...(!isPublic && { read: staffOnly }), create: never, update: never },
    admin: { readOnly: true, position: 'sidebar', ...field.admin },
  }) as Field

/** Visitors: published only. Reporters: also their own. Sub-editors and above: everything. */
const readStories: Access = ({ req }) => {
  if (atLeast(req.user, 'sub_editor')) return true
  const published: Where = { _status: { equals: 'published' } }
  // Our own pages may read what is published. Over the open address visitors get nothing.
  if (!roleOf(req.user)) return req.payloadAPI === 'local' && published
  return { or: [published, { createdBy: { equals: req.user!.id } }] }
}

const readVersions: Access = ({ req }) => {
  if (atLeast(req.user, 'sub_editor')) return true
  if (!roleOf(req.user)) return false
  return { 'version.createdBy': { equals: req.user!.id } }
}

/** The save hook checks again with the newest version, so this is the first of two locks. */
const updateStories: Access = async ({ req, id, data }) => {
  if (!roleOf(req.user)) return false
  if (data?._status === 'published' && !atLeast(req.user, 'editor')) return false
  if (id === undefined) {
    return atLeast(req.user, 'sub_editor') || { createdBy: { equals: req.user!.id } }
  }
  const story = await req.payload.findByID({
    collection: 'articles',
    id,
    draft: true,
    depth: 0,
    disableErrors: true,
    req,
  })
  return story ? canEditStory(req.user, story) : false
}

const dateTime = {
  date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, h:mm a' },
} as const

export const Articles: CollectionConfig = {
  slug: 'articles',
  labels: { singular: 'खबर', plural: 'खबरें' },
  defaultSort: '-updatedAt',
  disableDuplicate: true,
  admin: {
    useAsTitle: 'headline',
    group: 'खबरें',
    defaultColumns: ['headline', 'section', 'authors', 'workflow', 'updatedAt'],
    listSearchableFields: ['headline', 'slug'],
    preview: (doc) => (doc?.id ? `/preview/${doc.id}/` : null),
    livePreview: {
      url: ({ data }) => (data?.id ? `/preview/${data.id}/` : null),
      breakpoints: [
        { name: 'phone', label: 'Phone', width: 390, height: 780 },
        { name: 'computer', label: 'Computer', width: 1280, height: 860 },
      ],
    },
    components: {
      beforeListTable: ['/components/admin/StoryTabs#StoryTabs'],
      edit: { UnpublishButton: '/components/admin/Nothing#Nothing' },
    },
  },
  access: {
    read: readStories,
    readVersions,
    create: allow('reporter'),
    update: updateStories,
    delete: allow('editor'),
  },
  versions: { drafts: { autosave: { interval: 2000 } }, maxPerDoc: 100 },
  endpoints: [workflowEndpoint, pibEndpoint, bringSourceEndpoint],
  hooks: {
    beforeOperation: [rememberSaveType],
    beforeChange: [guardArticle],
    afterChange: [afterArticleChange],
    afterOperation: [nameRefused, stillWriting],
    beforeDelete: [protectPublished],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'खबर',
          fields: [
            {
              name: 'headline',
              type: 'text',
              label: 'हेडलाइन',
              validate: shortForStaff(200),
              admin: {
                components: {
                  Cell: '/components/admin/cells#HeadlineCell',
                  afterInput: ['/components/admin/EditorHelp#HeadlineCounter'],
                },
                description: 'साफ़ और सच्ची हेडलाइन। छापने के लिए ज़रूरी।',
              },
            },
            {
              name: 'shortHeadline',
              type: 'text',
              label: 'छोटी हेडलाइन',
              maxLength: 90,
              admin: { description: 'होमपेज और मोबाइल के लिए। खाली छोड़ सकते हैं।' },
            },
            {
              name: 'summary',
              type: 'textarea',
              label: 'सारांश',
              validate: shortForStaff(400),
              admin: {
                description:
                  'एक-दो वाक्यों में: कौन, क्या, कहाँ, कब। पूरा नाम और पूरी तारीख लिखें, "आज" या "उन्होंने" नहीं। छापने के लिए ज़रूरी।',
              },
            },
            {
              name: 'explainerGuide',
              type: 'ui',
              admin: {
                condition: (data) => data?.label === 'explainer',
                components: { Field: '/components/admin/ExplainerGuide#ExplainerGuide' },
              },
            },
            {
              name: 'originNote',
              type: 'ui',
              admin: {
                condition: (data) => isOrigin(data?.origin),
                components: { Field: '/components/admin/OriginNote#OriginNote' },
              },
            },
            { name: 'body', type: 'richText', label: 'पूरी खबर', editor: storyEditor },
            {
              type: 'collapsible',
              label: 'संबंधित खबरें और अनुवाद',
              admin: { initCollapsed: true },
              fields: [
                {
                  name: 'relatedStories',
                  type: 'relationship',
                  relationTo: 'articles',
                  hasMany: true,
                  maxRows: 6,
                  label: 'संबंधित खबरें',
                  filterOptions: ({ id }) => ({
                    _status: { equals: 'published' },
                    ...(id ? { id: { not_equals: id } } : {}),
                  }),
                },
                {
                  name: 'translation',
                  type: 'relationship',
                  relationTo: 'articles',
                  label: 'दूसरी भाषा में यही खबर',
                  filterOptions: ({ id, data }) => ({
                    language: { equals: data?.language === 'en' ? 'hi' : 'en' },
                    ...(id ? { id: { not_equals: id } } : {}),
                  }),
                  admin: { description: 'सिर्फ़ सही अनुवाद जोड़ें, मिलती-जुलती खबर नहीं।' },
                },
              ],
            },
          ],
        },
        {
          label: 'फ़ोटो',
          fields: [
            {
              name: 'leadImage',
              type: 'upload',
              relationTo: 'media',
              label: 'मुख्य फ़ोटो',
              admin: {
                description: 'कम से कम 1200px चौड़ी। फ़ोटो में विवरण (alt text) और क्रेडिट ज़रूर भरें।',
              },
            },
          ],
        },
        {
          label: 'SEO और शेयर',
          fields: [
            {
              name: 'seoTitle',
              type: 'text',
              label: 'Google के लिए शीर्षक',
              maxLength: 120,
              admin: { description: 'खाली छोड़ें तो हेडलाइन इस्तेमाल होगी।' },
            },
            {
              name: 'seoDescription',
              type: 'textarea',
              label: 'Google के लिए विवरण',
              maxLength: 300,
              admin: { description: 'खाली छोड़ें तो सारांश इस्तेमाल होगा।' },
            },
            {
              name: 'sharePreview',
              type: 'ui',
              admin: { components: { Field: '/components/admin/EditorHelp#SharePreview' } },
            },
          ],
        },
        {
          label: 'स्रोत और जाँच',
          fields: [
            {
              name: 'sources',
              type: 'array',
              label: 'स्रोत',
              labels: { singular: 'स्रोत', plural: 'स्रोत' },
              admin: { description: 'जानकारी कहाँ से मिली: व्यक्ति, दस्तावेज़ या लिंक।' },
              fields: [
                { name: 'name', type: 'text', label: 'नाम या विवरण', required: true },
                {
                  name: 'url',
                  type: 'text',
                  label: 'लिंक',
                  validate: (value: unknown) =>
                    !value ||
                    (typeof value === 'string' && /^https?:\/\/[^\s]+$/i.test(value)) ||
                    'लिंक https:// से शुरू होना चाहिए।',
                },
              ],
            },
            {
              name: 'permission',
              type: 'group',
              label: 'Mongabay की लिखित अनुमति',
              access: {
                read: staffOnly,
                create: allowField('admin'),
                update: allowField('admin'),
              },
              admin: {
                condition: (data) => String(data?.origin).startsWith('mongabay'),
                description:
                  'सिर्फ़ एडमिन भर सकते हैं, और सिर्फ़ इसी खबर के लिए। नाम और तारीख दोनों भरने पर खबर बदली या अनुवाद की जा सकती है।',
              },
              fields: [
                { name: 'by', type: 'text', label: 'अनुमति किसने दी (नाम)' },
                { name: 'date', type: 'date', label: 'अनुमति की तारीख' },
              ],
            },
            {
              name: 'sensitiveKinds',
              type: 'select',
              hasMany: true,
              label: 'क्या यह खबर संवेदनशील है?',
              access: { read: staffOnly },
              options: [
                { value: 'crime', label: 'अपराध' },
                { value: 'court', label: 'अदालत' },
                { value: 'communal', label: 'सांप्रदायिक' },
                { value: 'minors', label: 'नाबालिग' },
                { value: 'elections', label: 'चुनाव' },
              ],
              admin: {
                description: 'कोई भी एक चुनने पर नीचे की जाँच और दूसरे व्यक्ति की मंज़ूरी ज़रूरी हो जाती है।',
              },
            },
            {
              name: 'sensitiveChecklist',
              type: 'group',
              label: 'जाँच सूची',
              access: { read: staffOnly },
              admin: {
                condition: (data) =>
                  Array.isArray(data?.sensitiveKinds) && !!data.sensitiveKinds.length,
              },
              fields: [
                {
                  name: 'namedSource',
                  type: 'checkbox',
                  label: 'खबर में कम से कम एक नामित स्रोत है',
                },
                {
                  name: 'accusedResponse',
                  type: 'checkbox',
                  label: 'आरोपी या संबंधित पक्ष का जवाब है, या लिखा है कि जवाब माँगा गया',
                },
                {
                  name: 'identityProtected',
                  type: 'checkbox',
                  label: 'पीड़ित और नाबालिग की पहचान सुरक्षित है (नाम, फ़ोटो, पता, स्कूल)',
                },
              ],
            },
            {
              name: 'correctionNotes',
              type: 'array',
              label: 'सुधार नोट',
              labels: { singular: 'सुधार', plural: 'सुधार' },
              access: { create: allowField('editor'), update: allowField('editor') },
              admin: {
                description:
                  'छपी खबर में गलती ठीक करें तो यहाँ लिखें कि क्या बदला। पाठकों को दिखेगा और छपने के बाद बदला नहीं जा सकता।',
              },
              fields: [
                { name: 'text', type: 'textarea', label: 'क्या सुधारा गया', required: true },
                {
                  name: 'date',
                  type: 'date',
                  label: 'तारीख',
                  admin: { readOnly: true, ...dateTime },
                },
                {
                  name: 'by',
                  type: 'relationship',
                  relationTo: 'users',
                  label: 'किसने',
                  access: { read: staffOnly },
                  admin: { readOnly: true, allowCreate: false, allowEdit: false },
                },
                {
                  name: 'published',
                  type: 'checkbox',
                  label: 'छप चुका',
                  defaultValue: false,
                  admin: { readOnly: true },
                },
              ],
            },
            {
              name: 'majorUpdate',
              type: 'checkbox',
              label: 'इस बार बड़ा अपडेट है: "अपडेट किया गया" समय दिखाएँ',
              defaultValue: false,
              access: {
                read: staffOnly,
                create: allowField('editor'),
                update: allowField('editor'),
              },
              admin: { description: 'नई जानकारी जुड़ने पर ही चुनें, वर्तनी सुधारने पर नहीं।' },
            },
          ],
        },
      ],
    },
    {
      name: 'workflowPanel',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: { Field: '/components/admin/WorkflowPanel#WorkflowPanel' },
      },
    },
    {
      name: 'checklist',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: { Field: '/components/admin/EditorHelp#Checklist' },
      },
    },
    {
      name: 'label',
      type: 'select',
      label: 'लेबल',
      options: STORY_LABELS,
      admin: { position: 'sidebar' },
    },
    {
      name: 'section',
      type: 'relationship',
      relationTo: 'sections',
      label: 'सेक्शन',
      index: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'district',
      type: 'relationship',
      relationTo: 'districts',
      label: 'ज़िला',
      index: true,
      filterOptions: ({ data }) => {
        const section = idOf(data?.section)
        return section ? { section: { equals: section } } : true
      },
      admin: { position: 'sidebar', description: 'पहले सेक्शन चुनें। सिर्फ़ उसी के ज़िले दिखेंगे।' },
    },
    {
      name: 'authors',
      type: 'relationship',
      relationTo: 'authors',
      hasMany: true,
      label: 'रिपोर्टर',
      admin: { position: 'sidebar', description: 'खबर पर इन्हीं का नाम छपेगा।' },
    },
    {
      name: 'topics',
      type: 'relationship',
      relationTo: 'topics',
      hasMany: true,
      maxRows: 5,
      label: 'विषय (ज़्यादा से ज़्यादा 5)',
      admin: { position: 'sidebar', description: 'नया विषय सिर्फ़ संपादक बना सकते हैं।' },
    },
    serverField({
      name: 'workflow',
      type: 'select',
      label: 'स्थिति',
      index: true,
      defaultValue: 'draft',
      options: STAGES.map((value) => ({ value, label: STAGE_LABELS[value] })),
      // The panel above already shows it. The list of stories still has this column.
      admin: {
        condition: () => false,
        components: { Cell: '/components/admin/cells#StageCell' },
      },
    }),
    serverField({
      name: 'workflowNote',
      type: 'textarea',
      label: 'टिप्पणी',
      admin: { condition: (data) => Boolean(data?.workflowNote) },
    }),
    serverField({
      name: 'publishAt',
      type: 'date',
      label: 'छपने का समय',
      index: true,
      admin: { ...dateTime, condition: (data) => Boolean(data?.publishAt) },
    }),
    {
      name: 'language',
      type: 'select',
      label: 'भाषा',
      required: true,
      defaultValue: 'hi',
      index: true,
      options: [
        { value: 'hi', label: 'हिन्दी' },
        { value: 'en', label: 'English' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'slug',
      type: 'text',
      label: 'पता (slug)',
      unique: true,
      index: true,
      maxLength: 200,
      admin: {
        position: 'sidebar',
        description: 'खाली छोड़ें तो हेडलाइन से अपने आप बनेगा। छपने के बाद बदलने पर पुराना पता नए पर भेज देगा।',
      },
    },
    serverField(
      {
        name: 'firstPublishedAt',
        type: 'date',
        label: 'पहली बार छपी',
        index: true,
        admin: { ...dateTime, condition: (data) => Boolean(data?.firstPublishedAt) },
      },
      true,
    ),
    serverField(
      {
        name: 'meaningfullyUpdatedAt',
        type: 'date',
        label: 'अपडेट किया गया',
        admin: { ...dateTime, condition: (data) => Boolean(data?.meaningfullyUpdatedAt) },
      },
      true,
    ),
    serverField({
      name: 'createdBy',
      type: 'relationship',
      relationTo: 'users',
      label: 'किसने बनाई',
      index: true,
      admin: { allowCreate: false, allowEdit: false },
    }),
    serverField({
      name: 'lastEditedBy',
      type: 'relationship',
      relationTo: 'users',
      label: 'आख़िरी बार किसने बदली',
      admin: { allowCreate: false, allowEdit: false },
    }),
    serverField({
      name: 'approvedBy',
      type: 'relationship',
      relationTo: 'users',
      label: 'संवेदनशील खबर की मंज़ूरी',
      admin: {
        allowCreate: false,
        allowEdit: false,
        condition: (data) => Boolean(data?.approvedBy),
      },
    }),
    serverField({
      name: 'approvedAt',
      type: 'date',
      label: 'मंज़ूरी का समय',
      admin: { ...dateTime, condition: (data) => Boolean(data?.approvedBy) },
    }),
    serverField({ name: 'videoId', type: 'text', index: true, admin: { hidden: true } }, true),
    serverField({ name: 'videoUpright', type: 'checkbox', admin: { hidden: true } }, true),
    // Where a draft of others came from, and exactly what they sent. See src/incoming/changes.ts.
    serverField({ name: 'origin', type: 'text', index: true, admin: { hidden: true } }),
    serverField({ name: 'original', type: 'json', admin: { disabled: true } }),
    serverField({ name: 'approvedFingerprint', type: 'text', admin: { hidden: true } }),
    serverField({
      name: 'scheduledBy',
      type: 'relationship',
      relationTo: 'users',
      label: 'समय किसने तय किया',
      admin: {
        allowCreate: false,
        allowEdit: false,
        condition: (data) => Boolean(data?.scheduledBy),
      },
    }),
  ],
}
