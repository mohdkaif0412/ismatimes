import type { Payload } from 'payload'

import { articlePath } from '../lib/paths'
import type { Language } from './text'

type Row = { id: number; slug: string; language: Language }

/** Published stories in the other language that this one links to, or that link to it. */
async function partners(payload: Payload, id: number): Promise<Row[]> {
  const { rows } = await payload.db.pool.query<Row>(
    `select b.id, b.slug, b.language::text as language
     from articles a join articles b on (b.id = a.translation_id or b.translation_id = a.id)
     where a.id = $1 and a._status = 'published' and b._status = 'published'
       and b.slug is not null and b.language <> a.language`,
    [id],
  )
  return rows
}

/**
 * The same story in the other language. Editors link it once, from either side. Google needs both
 * pages to name each other, so an unclear pair (a story claimed by two others) gives nothing at all.
 */
export async function readTranslation(payload: Payload, id: number): Promise<string | null> {
  const mine = await partners(payload, id)
  if (mine.length !== 1) return null
  const theirs = await partners(payload, mine[0].id)
  return theirs.length === 1 && theirs[0].id === id ? articlePath(mine[0]) : null
}
