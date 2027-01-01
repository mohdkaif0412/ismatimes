import type { Payload, Where } from 'payload'

import { authorPath, topicPath } from '../lib/paths'
import type { Article, Media } from '../payload-types'
import { cardFields, toCard, toPicture, type Card, type Picture } from './cards'
import type { Language } from './text'

export type BodyNode = NonNullable<Article['body']>['root']['children'][number]
export type Shot = { picture: Picture; caption: string; credit: string }
export type LiveUpdate = {
  id: string
  time: string
  title: string
  text: string
  shot: Shot | null
  isKey: boolean
}
export type StoryAuthor = {
  name: string
  href: string
  jobTitle: string
  bio: string
  photo: Picture | null
}
export type Story = {
  card: Card
  language: Language
  headline: string
  seoTitle: string
  description: string
  lead: Shot | null
  /** Everything except live updates, which are listed separately. */
  body: BodyNode[]
  updates: LiveUpdate[]
  /** Only when an editor marked a change as important. */
  updatedAt: string | null
  authors: StoryAuthor[]
  sources: { name: string; url: string | null }[]
  corrections: { text: string; date: string | null }[]
  topics: { name: string; href: string }[]
  district: { slug: string; name: string } | null
  minutes: number
  /** The same story in the other language. */
  translation: string | null
}

const isDoc = <T extends object>(value: T | number | null | undefined): value is T =>
  typeof value === 'object' && value !== null

export function toShot(
  media: Media | number | null | undefined,
  caption?: string | null,
): Shot | null {
  const picture = toPicture(media)
  if (!picture || !isDoc(media)) return null
  return { picture, caption: caption || media.caption || '', credit: media.credit ?? '' }
}

/**
 * Most photos of the old website have no description. Then a screen reader and Google at least
 * hear which story the photo belongs to. Nothing is said about what it shows, because nobody knows.
 */
function withName(
  shot: Shot | null,
  { headline, language }: Pick<Article, 'headline' | 'language'>,
) {
  if (!shot || shot.picture.alt.trim() || !headline) return shot
  const alt = `${language === 'en' ? 'Photo for the story' : 'इस खबर की फ़ोटो'}: ${headline}`
  return { ...shot, picture: { ...shot.picture, alt } }
}

/** Where something may stand between the parts of a text: never between a heading and its words. */
export function breakBefore(body: BodyNode[], count: number): number {
  let place = Math.min(count, body.length)
  while (place > 0 && place < body.length && body[place - 1].type === 'heading') place -= 1
  return place
}

/** Cells come from Excel (tabs between them) or are typed with | between them. */
export function tableRows(text: string): string[][] {
  const lines = text.split('\n').filter((line) => line.trim())
  const mark = lines.some((line) => line.includes('\t')) ? '\t' : '|'
  const rows = lines.map((line) => {
    const cells = line.split(mark).map((cell) => cell.trim())
    // "| a | b |" is a common way to type a row. The outer marks are not cells.
    if (mark === '|' && cells.length > 2 && !cells[0] && !cells.at(-1)) return cells.slice(1, -1)
    return cells
  })
  const width = Math.max(0, ...rows.map((row) => row.length))
  return rows.map((row) => [...row, ...Array<string>(width - row.length).fill('')])
}

type LiveFields = {
  blockType: 'liveUpdate'
  id?: string
  time: string
  title: string
  text?: string | null
  image?: Media | number | null
  isKey?: boolean | null
}
const liveFields = (node: BodyNode) => {
  const fields = node.type === 'block' ? (node.fields as { blockType?: string }) : null
  return fields?.blockType === 'liveUpdate' ? (fields as LiveFields) : null
}

/** The live updates in a saved story, as they were written. */
export const liveUpdates = (article: Pick<Article, 'body'>) =>
  (article.body?.root.children ?? []).map(liveFields).filter((fields) => fields !== null)

function wordsIn(value: unknown): number {
  if (Array.isArray(value)) return value.reduce<number>((sum, item) => sum + wordsIn(item), 0)
  if (!value || typeof value !== 'object') return 0
  const node = value as { type?: string; text?: unknown; children?: unknown }
  if (node.type === 'text' && typeof node.text === 'string') {
    return node.text.split(/\s+/).filter(Boolean).length
  }
  return wordsIn(node.children)
}

/**
 * When readers last got something new: an editor's important change, or the newest live update.
 * An update that is dated in the future does not count yet. Null when nothing changed since publishing.
 */
export function lastChange(
  article: Pick<Article, 'label' | 'firstPublishedAt' | 'meaningfullyUpdatedAt'>,
  updates: { time: string }[],
  now = new Date(),
): string | null {
  const present = article.meaningfullyUpdatedAt ?? null
  if (article.label !== 'live') return present
  const newest = Math.max(
    ...updates.map(({ time }) => new Date(time).getTime()).filter((time) => time <= now.getTime()),
  )
  const shown = new Date(present ?? article.firstPublishedAt ?? 0).getTime()
  return newest > shown ? new Date(newest).toISOString() : present
}

/** A profile exists in one language only. An English page leaves out what is written in Hindi. */
export const readable = (words: string | null | undefined, language: Language) =>
  words && (language === 'hi' || !/\p{Script=Devanagari}/u.test(words)) ? words : null

/** Turns a saved story into exactly what the page shows. Also used for the newsroom preview. */
export function toStory(
  article: Article,
  /** From readTranslation: the address of the same story in the other language. */
  translation: string | null = null,
  now = new Date(),
): Story {
  const { language } = article
  const isHindi = language === 'hi'
  const name = (item: { name: string; nameEnglish?: string | null }) =>
    isHindi ? item.name : item.nameEnglish || item.name
  const nodes = article.body?.root.children ?? []
  const updates = liveUpdates(article)
    .map((fields, index) => ({
      id: `update-${fields.id ?? index}`,
      time: fields.time,
      title: fields.title,
      text: fields.text ?? '',
      shot: toShot(fields.image),
      isKey: Boolean(fields.isKey),
    }))
    .sort((a, b) => b.time.localeCompare(a.time))

  return {
    card: toCard(article, language),
    language,
    headline: article.headline ?? '',
    seoTitle: article.seoTitle || article.headline || '',
    description: article.seoDescription || article.summary || '',
    lead: withName(toShot(article.leadImage), article),
    body: nodes.filter((node) => !liveFields(node)),
    updates,
    updatedAt: lastChange(article, updates, now),
    authors: (article.authors ?? []).filter(isDoc).map((author) => ({
      name: name(author),
      href: authorPath(author.slug, language),
      jobTitle: readable(author.jobTitle, language) ?? '',
      bio: readable(author.bio, language) ?? '',
      photo: toPicture(author.photo),
    })),
    sources: (article.sources ?? []).map((source) => ({
      name: source.name,
      // The Reserve Bank wants to be asked before anybody links to its pages.
      url:
        source.url &&
        /^https?:\/\//i.test(source.url) &&
        !/^https?:\/\/([^/]+\.)?rbi\.org\.in(\/|$)/i.test(source.url)
          ? source.url
          : null,
    })),
    corrections: (article.correctionNotes ?? []).map((note) => ({
      text: note.text,
      date: note.date ?? null,
    })),
    topics: (article.topics ?? [])
      .filter(isDoc)
      .map((topic) => ({ name: name(topic), href: topicPath(topic.slug, language) })),
    district: isDoc(article.district)
      ? { slug: article.district.slug, name: name(article.district) }
      : null,
    minutes: Math.max(1, Math.round((wordsIn(nodes) + updates.length * 30) / 200)),
    translation,
  }
}

const populate = { articles: { ...cardFields, _status: true } } as const

/** A published story, or null. Visitors' rules apply, so drafts can never come out of here. */
export async function readStory(payload: Payload, language: Language, slug: string) {
  const { docs } = await payload.find({
    collection: 'articles',
    where: {
      and: [
        { slug: { equals: slug } },
        { language: { equals: language } },
        { _status: { equals: 'published' } },
      ],
    },
    limit: 1,
    depth: 2,
    pagination: false,
    populate,
    overrideAccess: false,
  })
  return docs[0] ?? null
}

/** For staff only: the newest saved version, with the rights of the person who asks. */
export const readDraft = (payload: Payload, id: number, user: unknown) =>
  payload.findByID({
    collection: 'articles',
    id,
    draft: true,
    depth: 2,
    populate,
    overrideAccess: false,
    user: user as never,
    disableErrors: true,
  })

const RELATED = 8
const NEWEST = 5

/** Related: editors' choice, then same topic, same district, same section. Then the newest of all. */
export async function readMore(payload: Payload, article: Article) {
  const { language } = article
  const used = new Set([article.id])
  const take = async (count: number, where: Where) => {
    if (count <= 0) return []
    const { docs } = await payload.find({
      collection: 'articles',
      where: {
        and: [
          { _status: { equals: 'published' } },
          { language: { equals: language } },
          { id: { not_in: [...used] } },
          where,
        ],
      },
      sort: '-firstPublishedAt',
      limit: count,
      depth: 2,
      pagination: false,
      select: cardFields,
      overrideAccess: false,
    })
    for (const doc of docs) used.add(doc.id)
    return docs.map((story) => toCard(story, language))
  }

  const related = (article.relatedStories ?? [])
    .filter(isDoc)
    .filter((story) => story._status === 'published' && story.language === language)
    .map((story) => toCard(story, language))
  for (const card of related) used.add(card.id)

  // Nobody should meet a paid story by accident under a news story.
  const unpaid: Where = { label: { not_equals: 'sponsored' } }
  const ids = (values: unknown[]) =>
    values.map((value) => (isDoc(value as object) ? (value as { id: number }).id : value))
  const topics = ids(article.topics ?? [])
  const places: Where[] = [
    ...(topics.length ? [{ topics: { in: topics } }] : []),
    ...(article.district ? [{ district: { equals: ids([article.district])[0] } }] : []),
    ...(article.section ? [{ section: { equals: ids([article.section])[0] } }] : []),
  ]
  for (const where of places) {
    related.push(...(await take(RELATED - related.length, { and: [where, unpaid] })))
  }
  const newest = await take(NEWEST, { label: { not_in: ['sponsored', 'press_release'] } })
  return { related: related.slice(0, RELATED), newest }
}

/** Where an old address leads now. Only the server can read this list. */
export async function findRedirect(payload: Payload, path: string): Promise<string | null> {
  const { docs } = await payload.find({
    collection: 'redirects',
    where: { from: { equals: path } },
    limit: 1,
    depth: 0,
    pagination: false,
  })
  return docs[0]?.to ?? null
}
