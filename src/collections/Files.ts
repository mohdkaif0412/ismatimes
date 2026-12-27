import { rm } from 'node:fs/promises'
import path from 'node:path'
import type {
  Access,
  CollectionAfterChangeHook,
  CollectionBeforeChangeHook,
  CollectionConfig,
  ImageSize,
  Payload,
  Where,
} from 'payload'

import { allow, atLeast, roleOf } from '../access/roles'
import { env } from '../env'
import { auditDelete } from '../lib/audit-hooks'
import { idOf } from '../lib/relation'
import { isLargeEnough, PHOTO_SHAPES, SHAPE_QUALITY } from '../lib/photo-shapes'
import { checkPdf, checkPhoto } from '../lib/upload-safety'
import type { Media as MediaFile } from '../payload-types'
import { refreshAfterChange, refreshAfterDelete } from '../site/refresh'

const widths = [480, 800, 1200] as const
const size = (width: number, format: 'avif' | 'webp', quality: number): ImageSize => ({
  name: `${format}${width}`,
  width,
  // Never makes a small photo bigger.
  withoutEnlargement: true,
  formatOptions: { format, options: { quality } },
  admin: { disableGroupBy: true, disableListColumn: true, disableListFilter: true },
})

export const IMAGE_SIZES: ImageSize[] = [
  ...widths.map((width) => size(width, 'avif', 50)),
  ...widths.map((width) => size(width, 'webp', 72)),
  {
    // For WhatsApp, Facebook and X previews. Follows the focal point.
    name: 'social',
    width: 1200,
    height: 630,
    withoutEnlargement: true,
    formatOptions: { format: 'jpeg', options: { quality: 78 } },
  },
  ...PHOTO_SHAPES.map((shape): ImageSize => ({
    ...shape,
    formatOptions: { format: 'jpeg', options: { quality: SHAPE_QUALITY } },
    admin: { disableGroupBy: true, disableListColumn: true, disableListFilter: true },
  })),
]

/** Payload also makes a shape when only one side is long enough. Those copies are not kept. */
const dropEnlarged: CollectionBeforeChangeHook = ({ data, req }) => {
  if (!req.file || !data.sizes) return data
  for (const shape of PHOTO_SHAPES) {
    if (isLargeEnough(data, shape)) continue
    data.sizes[shape.name] = {
      url: null, width: null, height: null, mimeType: null, filesize: null, filename: null,
    } // prettier-ignore
    delete req.payloadUploadSizes?.[shape.name]
  }
  return data
}

/** On this computer Payload has already written the dropped shapes to the disk, so they go here. */
const forgetEnlarged: CollectionAfterChangeHook<MediaFile> = async ({ doc, req }) => {
  if (!req.file || !doc.filename) return doc
  const { name } = path.parse(doc.filename)
  for (const shape of PHOTO_SHAPES) {
    if (doc.sizes?.[shape.name]?.filename) continue
    const copy = `${name}-${shape.width}x${shape.height}.jpg`
    await rm(path.join(env.UPLOAD_DIR, 'media', copy), { force: true })
  }
  return doc
}

/**
 * Visitors may open only the resized copies, never the original.
 * The public list of photos is closed too, because it would show photos of unpublished stories.
 */
const readPhotos: Access = ({ req, isReadingStaticFile, data }) => {
  if (isReadingStaticFile) {
    // Resized copies may be kept by phones and by Cloudflare. Anything that only the newsroom can
    // open must never be kept for others.
    const name = String((data as { filename?: string })?.filename)
    const isPublic = !roleOf(req.user) && /-\d+x\d+\.(avif|webp|jpe?g)$/.test(name)
    req.responseHeaders ??= new Headers()
    req.responseHeaders.set(
      'Cache-Control',
      isPublic ? 'public, max-age=86400, stale-while-revalidate=604800' : 'private, no-store',
    )
  }
  if (roleOf(req.user)) return true
  if (isReadingStaticFile) {
    const filename = (data as { filename?: string })?.filename
    return {
      or: IMAGE_SIZES.map(({ name }): Where => ({
        [`sizes.${name}.filename`]: { equals: filename },
      })),
    }
  }
  return req.payloadAPI === 'local'
}

const readDocuments: Access = ({ req, isReadingStaticFile }) =>
  roleOf(req.user) !== null || Boolean(isReadingStaticFile) || req.payloadAPI === 'local'

/** Is this file part of a story or profile that readers can see right now? */
async function isInUse(payload: Payload, collection: 'media' | 'documents', id: number) {
  const places =
    collection === 'media'
      ? ['$.**.image ? (@ == $id)', '$.**.images[*] ? (@ == $id)']
      : ['$.**.file ? (@ == $id)']
  const { rows } = await payload.db.pool.query(
    `select exists (
       select 1 from articles
       where _status = 'published'
         and (${collection === 'media' ? 'lead_image_id = $1 or' : ''}
           ${places.map((path) => `jsonb_path_exists(body, '${path}', jsonb_build_object('id', $1::int))`).join(' or ')})
     ) as used`,
    [id],
  )
  return rows[0].used as boolean
}

/**
 * Sub-editors manage all files. Reporters change their own, but only until an editor has
 * published them: otherwise a reporter could change a live story without review.
 */
const updateFiles =
  (collection: 'media' | 'documents'): Access =>
  async ({ req, id }) => {
    if (atLeast(req.user, 'sub_editor')) return true
    // Without an id this is a bulk change, which reporters do not need.
    if (!roleOf(req.user) || id === undefined) return false
    if (await isInUse(req.payload, collection, Number(id))) return false
    return { uploadedBy: { equals: req.user!.id } }
  }

const uploadedBy = {
  name: 'uploadedBy',
  type: 'relationship',
  relationTo: 'users',
  label: 'किसने अपलोड किया',
  index: true,
  access: {
    read: ({ req }) => roleOf(req.user) !== null,
    create: () => false,
    update: () => false,
  },
  admin: { readOnly: true, position: 'sidebar', allowCreate: false, allowEdit: false },
  hooks: {
    beforeChange: [
      ({ req, operation, value, previousValue }) =>
        operation === 'create' ? (idOf(req.user) ?? value) : previousValue,
    ],
  },
} satisfies CollectionConfig['fields'][number]

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'फ़ोटो', plural: 'फ़ोटो' },
  admin: {
    group: 'फ़ाइलें',
    useAsTitle: 'alt',
    defaultColumns: ['filename', 'alt', 'credit'],
    listSearchableFields: ['alt', 'caption', 'credit', 'filename'],
  },
  access: {
    read: readPhotos,
    create: allow('reporter'),
    update: updateFiles('media'),
    delete: allow('editor'),
  },
  hooks: {
    beforeOperation: [checkPhoto],
    beforeChange: [dropEnlarged],
    afterChange: [forgetEnlarged, refreshAfterChange],
    afterDelete: [auditDelete('media', 'alt'), refreshAfterDelete],
  },
  upload: {
    staticDir: `${env.UPLOAD_DIR}/media`,
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
    imageSizes: IMAGE_SIZES,
    adminThumbnail: 'webp480',
    focalPoint: true,
    crop: false,
    pasteURL: false,
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      label: 'फ़ोटो में क्या दिख रहा है (alt text)',
      maxLength: 250,
      admin: {
        components: { Cell: '/components/admin/cells#NeededCell' },
        description: 'जो पाठक देख नहीं सकते, उनके लिए। मुख्य फ़ोटो के लिए ज़रूरी।',
      },
    },
    { name: 'caption', type: 'textarea', label: 'कैप्शन', maxLength: 500 },
    {
      name: 'credit',
      type: 'text',
      label: 'क्रेडिट',
      maxLength: 150,
      admin: {
        components: { Cell: '/components/admin/cells#NeededCell' },
        description: 'फ़ोटोग्राफ़र या एजेंसी का नाम। मुख्य फ़ोटो के लिए ज़रूरी।',
      },
    },
    uploadedBy,
  ],
}

export const Documents: CollectionConfig = {
  slug: 'documents',
  labels: { singular: 'दस्तावेज़ (PDF)', plural: 'दस्तावेज़ (PDF)' },
  admin: { group: 'फ़ाइलें', useAsTitle: 'title', defaultColumns: ['title', 'createdAt'] },
  access: {
    read: readDocuments,
    create: allow('reporter'),
    update: updateFiles('documents'),
    delete: allow('editor'),
  },
  hooks: { beforeOperation: [checkPdf], afterDelete: [auditDelete('documents', 'title')] },
  upload: {
    staticDir: `${env.UPLOAD_DIR}/documents`,
    mimeTypes: ['application/pdf'],
    pasteURL: false,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'दस्तावेज़ का नाम',
      required: true,
      maxLength: 200,
      admin: { description: 'PDF में किसी का निजी पता, फ़ोन या पहचान हो तो पहले छिपाएँ।' },
    },
    uploadedBy,
  ],
}
