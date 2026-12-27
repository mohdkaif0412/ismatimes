import type { Payload, Where } from 'payload'

import { cardFields, toCard, type Card } from './cards'
import type { Language } from './text'
import { mostRead } from './views'

export const PER_PAGE = 20

export type List = { cards: Card[]; page: number; pages: number; total: number }

/** One page of a list, newest first. Null when the reader asks for a page that does not exist. */
export async function readList(
  payload: Payload,
  where: Where,
  page: number,
  language: Language,
  only?: Language,
): Promise<List | null> {
  const { docs, totalDocs, totalPages } = await payload.find({
    collection: 'articles',
    where: {
      and: [
        { _status: { equals: 'published' } },
        ...(only ? [{ language: { equals: only } }] : []),
        where,
      ],
    },
    // The id keeps the order steady when two stories have the same time.
    sort: ['-firstPublishedAt', '-id'],
    limit: PER_PAGE,
    page,
    depth: 2,
    select: cardFields,
    overrideAccess: false,
  })
  if (page > 1 && !docs.length) return null
  return {
    cards: docs.map((story) => toCard(story, language)),
    page,
    pages: totalPages,
    total: totalDocs,
  }
}

/** Newest news for the side column, without the stories that are already on the page. */
export async function readNewest(
  payload: Payload,
  language: Language,
  without: number[],
  limit = 6,
) {
  const { docs } = await payload.find({
    collection: 'articles',
    where: {
      and: [
        { _status: { equals: 'published' } },
        { language: { equals: language } },
        { label: { not_in: ['sponsored', 'press_release', 'opinion'] } },
        ...(without.length ? [{ id: { not_in: without } }] : []),
      ],
    },
    sort: '-firstPublishedAt',
    limit,
    depth: 2,
    pagination: false,
    select: cardFields,
    overrideAccess: false,
  })
  return docs.map((story) => toCard(story, language))
}

/** "bihar/gaya/page/2" -> names ["bihar", "gaya"], page 2. Null for an address that cannot exist. */
export function readListPath(parts: string[]): { names: string[]; page: number } | null {
  let names: string[]
  try {
    names = parts.map((part) => decodeURIComponent(part).normalize('NFC'))
  } catch {
    return null
  }
  let page = 1
  if (names.at(-2) === 'page') {
    const text = names.at(-1)!
    if (!/^[1-9]\d{0,4}$/.test(text)) return null
    page = Number(text)
    names = names.slice(0, -2)
  }
  return names.length ? { names, page } : null
}

/** Some sections also gather stories of their kind from other sections. */
export function sectionWhere(section: { id: number; slug: string }): Where {
  const here: Where = { section: { equals: section.id } }
  if (section.slug === 'video') return { or: [here, { videoId: { exists: true } }] }
  if (section.slug === 'opinion') return { or: [here, { label: { equals: 'opinion' } }] }
  if (section.slug === 'press-release') {
    return { or: [here, { label: { equals: 'press_release' } }] }
  }
  return here
}

export type Explainer = { card: Card; facts: string[] }

/** The story an editor chose to explain a topic, with its key points. Null unless it is published. */
export async function readExplainer(
  payload: Payload,
  id: number | null,
  language: Language,
): Promise<Explainer | null> {
  if (!id) return null
  const { docs } = await payload.find({
    collection: 'articles',
    where: { and: [{ id: { equals: id } }, { _status: { equals: 'published' } }] },
    limit: 1,
    depth: 1,
    pagination: false,
    select: { ...cardFields, body: true },
    overrideAccess: false,
  })
  const story = docs[0]
  if (!story) return null
  const blocks = (story.body?.root.children ?? []).map(
    (node) => node.fields as { blockType?: string; facts?: { text: string }[] } | undefined,
  )
  const box = blocks.find((fields) => fields?.blockType === 'factBox')
  return { card: toCard(story, language), facts: (box?.facts ?? []).slice(0, 4).map((f) => f.text) }
}

/** The most read stories as cards, in order. Empty until enough people have read something. */
export async function readPopular(payload: Payload, language: Language) {
  const ids = await mostRead(payload, language)
  if (!ids.length) return []
  const { docs } = await payload.find({
    collection: 'articles',
    where: { id: { in: ids } },
    depth: 2,
    pagination: false,
    select: cardFields,
    overrideAccess: false,
  })
  return ids.flatMap((id) => {
    const story = docs.find((doc) => doc.id === id)
    return story ? [toCard(story, language)] : []
  })
}
