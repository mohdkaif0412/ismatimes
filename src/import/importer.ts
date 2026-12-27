import { createHash } from 'node:crypto'
import {
  commitTransaction,
  createLocalReq,
  initTransaction,
  killTransaction,
  type Payload,
  type PayloadRequest,
} from 'payload'
import sharp from 'sharp'

import { articlePath, cleanPath } from '../lib/paths'
import { addRedirect } from '../lib/redirects'
import { idOf, idsOf } from '../lib/relation'
import type { Article } from '../payload-types'
import type { ArticleContext } from '../workflow/article-hooks'
import { bodyText, convertBody, photoIds, plainText, wordCount } from './convert'
import type { OldMedia, OldPost } from './source'
import { describe } from './story'

export type Outcome = 'new' | 'updated' | 'unchanged' | 'edited_here' | 'failed'
export type Line = {
  oldId: number
  outcome: Outcome
  oldAddress: string
  newAddress: string
  headline: string
  oldWords: number
  newWords: number
  photos: number
  notes: string[]
}
export type Source = {
  readMedia: (ids: number[]) => Promise<OldMedia[]>
  readFile: (url: string) => Promise<Buffer>
}
type Options = { dryRun?: boolean; onLine?: (line: Line) => void }

/** Keys in any order, empty values and row numbers do not count as a difference. */
function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key, item]) => key !== 'id' && item !== null && item !== undefined && item !== '')
        .map(([key, item]) => [key, stable(item)] as const)
        .sort(([a], [b]) => (a < b ? -1 : 1)),
    )
  }
  return value
}
const hash = (value: unknown) =>
  createHash('sha256')
    .update(JSON.stringify(stable(value)))
    .digest('hex')

/** Everything a person could have changed here after the import. */
export const savedState = (story: Article) =>
  hash({
    headline: story.headline,
    shortHeadline: story.shortHeadline,
    summary: story.summary,
    body: story.body,
    leadImage: idOf(story.leadImage),
    authors: idsOf(story.authors),
    section: idOf(story.section),
    district: idOf(story.district),
    topics: idsOf(story.topics),
    label: story.label,
    language: story.language,
    slug: story.slug,
    sources: story.sources,
    correctionNotes: story.correctionNotes?.map((note) => note.text),
    sensitiveKinds: story.sensitiveKinds,
    seoTitle: story.seoTitle,
    seoDescription: story.seoDescription,
    status: story._status,
    workflow: story.workflow,
  })

const recordFor = async (payload: Payload, key: string, req?: PayloadRequest) =>
  (
    await payload.find({
      collection: 'old-site',
      where: { key: { equals: key } },
      limit: 1,
      depth: 0,
      pagination: false,
      req,
    })
  ).docs[0]

/** Copies one photo, once. Running again finds the copy instead of making another. */
async function importPhoto(payload: Payload, photo: OldMedia, source: Source): Promise<number> {
  const key = `media-${photo.id}`
  const known = await recordFor(payload, key)
  if (known) {
    const media = idOf(known.media)
    if (media) return media
    await payload.delete({ collection: 'old-site', id: known.id })
  }
  const original = await source.readFile(photo.source_url)
  // The newsroom does not take GIF files, so the old one becomes a still picture.
  const isGif = photo.mime_type === 'image/gif'
  const data = isGif ? await sharp(original).png().toBuffer() : original
  const { pathname } = new URL(photo.source_url)
  const req = await createLocalReq({}, payload)
  await initTransaction(req)
  try {
    const media = await payload.create({
      collection: 'media',
      data: {
        alt: photo.alt_text.trim().slice(0, 250) || null,
        caption: plainText(photo.caption.rendered).slice(0, 500) || null,
      },
      file: {
        data,
        name: decodeURIComponent(pathname.split('/').pop()!),
        mimetype: isGif ? 'image/png' : photo.mime_type,
        size: data.length,
      },
      req,
    })
    await payload.create({
      collection: 'old-site',
      data: { key, oldPath: cleanPath(pathname), media: media.id },
      req,
    })
    await commitTransaction(req)
    return media.id
  } catch (error) {
    await killTransaction(req)
    throw error
  }
}

export async function importStories(
  payload: Payload,
  posts: OldPost[],
  source: Source,
  { dryRun = false, onLine }: Options = {},
): Promise<Line[]> {
  const all = async (collection: 'sections' | 'authors') =>
    (await payload.find({ collection, pagination: false, depth: 0 })).docs
  const sections = new Map((await all('sections')).map(({ slug, id }) => [slug, id]))
  const desk = (await all('authors')).find(({ slug }) => slug === 'isma-times-desk')?.id
  if (!desk) throw new Error('Run ./start.sh once first: the desk byline does not exist yet.')

  const wanted = new Set(
    posts.flatMap((post) => [post.featured_media, ...photoIds(post.content.rendered)]),
  )
  const photoInfo = new Map(
    (await source.readMedia([...wanted].filter((id): id is number => Boolean(id)))).map((item) => [
      item.id,
      item,
    ]),
  )

  const lines: Line[] = []
  for (const post of posts) {
    const facts = describe(post)
    const oldPath = new URL(post.link).pathname
    const line: Line = {
      oldId: post.id,
      outcome: 'failed',
      oldAddress: facts.slug ? cleanPath(oldPath) : post.link,
      newAddress: '',
      headline: facts.headline,
      oldWords: wordCount(plainText(post.content.rendered)),
      newWords: 0,
      photos: 0,
      notes: [],
    }
    try {
      await importStory(post, facts, line)
    } catch (error) {
      line.outcome = 'failed'
      line.notes.push(`PROBLEM: ${error instanceof Error ? error.message : String(error)}`)
    }
    lines.push(line)
    onLine?.(line)
  }
  return lines

  async function importStory(post: OldPost, facts: ReturnType<typeof describe>, line: Line) {
    const key = `post-${post.id}`
    const known = await recordFor(payload, key)
    const knownId = idOf(known?.article)
    const before = knownId
      ? await payload.findByID({ collection: 'articles', id: knownId, draft: true, depth: 0 })
      : null
    if (before?.slug)
      line.newAddress = articlePath({ slug: before.slug, language: before.language })
    if (before && known && savedState(before) !== known.savedHash) {
      line.outcome = 'edited_here'
      line.newWords = wordCount(bodyText(before.body))
      line.notes.push('Changed in the new newsroom, so the import left it alone')
      return
    }

    const photos = new Map<number, number | null>()
    const ids = [post.featured_media, ...photoIds(post.content.rendered)]
    for (const id of new Set(ids)) {
      if (!id) continue
      const info = photoInfo.get(id)
      if (!info) line.notes.push(`PROBLEM: photo ${id} is missing on the old site`)
      // In a dry run nothing is copied. A photo we do not have yet gets any number.
      const copy = async (photo: OldMedia) =>
        dryRun
          ? (idOf((await recordFor(payload, `media-${id}`))?.media) ?? -id)
          : importPhoto(payload, photo, source)
      photos.set(id, info ? await copy(info) : null)
    }
    line.photos = [...photos.values()].filter((id) => id !== null).length
    const lead = photos.get(post.featured_media) ?? null
    if (!lead) line.notes.push('No main photo on the old site')
    else if (!photoInfo.get(post.featured_media)?.alt_text.trim()) {
      line.notes.push('Main photo has no description (alt text)')
    }

    const { body, notes } = convertBody(
      post.content.rendered,
      (id) => photos.get(id) ?? null,
      post.featured_media || undefined,
    )
    line.notes.push(...notes)
    line.newWords = wordCount(bodyText(body))
    // Better to stop and look than to lose part of a story.
    if (line.notes.some((note) => note.startsWith('PROBLEM'))) return

    const { oldSlug, firstPublishedAt, section, ...plain } = facts
    const content = {
      ...plain,
      slug: facts.slug || before?.slug || undefined,
      leadImage: lead,
      body,
    }
    const data = { ...content, section: sections.get(section), authors: [desk!] }
    if (!data.section) throw new Error(`The section "${section}" does not exist`)
    const sourceHash = hash({ ...data, slug: facts.slug, firstPublishedAt })
    if (before && known?.sourceHash === sourceHash) {
      line.outcome = 'unchanged'
      return
    }
    line.outcome = before ? 'updated' : 'new'
    if (dryRun) {
      if (!line.newAddress && facts.slug) {
        line.newAddress = articlePath({ slug: facts.slug, language: facts.language })
      }
      return
    }

    // The story, its redirect and its import record are saved together or not at all.
    const context = { articleImport: { firstPublishedAt } } satisfies ArticleContext
    const req = await createLocalReq({ context }, payload)
    await initTransaction(req)
    try {
      const { id } = before
        ? await payload.update({
            collection: 'articles',
            id: before.id,
            // Names and sections approved after the first import stay as they are.
            data: { ...content, _status: 'published' },
            req,
            context,
          })
        : await payload.create({
            collection: 'articles',
            data: { ...data, _status: 'published' },
            req,
            context,
          })
      const story = await payload.findByID({ collection: 'articles', id, depth: 0, req })
      const address = articlePath({ slug: story.slug!, language: story.language })
      line.newAddress = address
      // English stories move to /en/, and one address loses a sign that is not allowed.
      if (oldSlug) await addRedirect(req, `/${oldSlug}/`, address, id)
      const record = {
        key,
        oldPath: oldSlug ? `/${oldSlug}/` : null,
        article: id,
        sourceHash,
        savedHash: savedState(story),
      }
      if (known) await payload.update({ collection: 'old-site', id: known.id, data: record, req })
      else await payload.create({ collection: 'old-site', data: record, req })
      await commitTransaction(req)
    } catch (error) {
      await killTransaction(req)
      throw error
    }
  }
}
