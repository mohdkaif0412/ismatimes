import { sql } from '@payloadcms/db-postgres'
import type { Payload, PayloadRequest } from 'payload'

import { searchText } from '../lib/search-text'
import type { Article } from '../payload-types'

/** Every word a reader sees in the story text, including photo captions, tables and quotes. */
function wordsOf(value: unknown): string {
  if (Array.isArray(value)) return value.map(wordsOf).join(' ')
  if (!value || typeof value !== 'object') return ''
  const node = value as Record<string, unknown>
  if (node.type === 'text') return typeof node.text === 'string' ? node.text : ''
  return node.type === 'block' ? wordsInFields(node.fields) : wordsOf(node.children)
}

/** The fields of a block, and the rows of its lists: facts, events, questions. */
function wordsInFields(value: unknown): string {
  if (Array.isArray(value)) return value.map(wordsInFields).join(' ')
  // Linked photos, files and stories carry their own dates. Their words belong to them.
  if (!value || typeof value !== 'object' || 'createdAt' in value) return ''
  return Object.entries(value)
    .filter(([key]) => !['id', 'blockType', 'blockName', 'url', 'time', 'asOf'].includes(key))
    .map(([, item]) => (typeof item === 'string' ? item : wordsInFields(item)))
    .join(' ')
}

/** Keeps the search list equal to what readers can open. Runs inside the same save. */
export async function updateSearch(payload: Payload, id: number, req?: PayloadRequest) {
  const session = req?.transactionID
    ? payload.db.sessions?.[String(await req.transactionID)]
    : undefined
  const db = (session as { db?: typeof payload.db.drizzle } | undefined)?.db ?? payload.db.drizzle
  const {
    docs: [story],
  } = await payload.find({
    collection: 'articles',
    where: { and: [{ id: { equals: id } }, { _status: { equals: 'published' } }] },
    depth: 1,
    limit: 1,
    pagination: false,
    req,
  })
  if (!story) {
    await db.execute(sql`delete from article_search where article_id = ${id}`)
    return
  }
  const { headline, names, body } = searchable(story)
  await db.execute(sql`
    insert into article_search (article_id, headline, document, indexed_at)
    values (${id}, ${headline},
      setweight(to_tsvector('simple', ${headline}), 'A') ||
      setweight(to_tsvector('simple', ${names}), 'B') ||
      setweight(to_tsvector('simple', ${body}), 'D'), now())
    on conflict (article_id) do update
      set headline = excluded.headline, document = excluded.document, indexed_at = now()`)
}

export function searchable(story: Article) {
  const names = [story.section, story.district, ...(story.topics ?? []), ...(story.authors ?? [])]
    .map((item) =>
      item && typeof item === 'object' ? `${item.name} ${item.nameEnglish ?? ''}` : '',
    )
    .join(' ')
  return {
    headline: searchText(story.headline ?? ''),
    names: searchText(`${story.summary ?? ''} ${names}`),
    body: searchText(wordsOf(story.body?.root)),
  }
}
