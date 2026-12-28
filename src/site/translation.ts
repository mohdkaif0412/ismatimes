import type { Payload } from 'payload'

import { articlePath } from '../lib/paths'
import type { Language } from './text'

type Row = { of: number; id: number; slug: string; language: Language }

/** Published stories in the other language that these link to, or that link to them. */
async function partners(payload: Payload, ids: number[]): Promise<Row[]> {
  const { rows } = await payload.db.pool.query<Row>(
    `select a.id as of, b.id, b.slug, b.language::text as language
     from articles a join articles b on (b.id = a.translation_id or b.translation_id = a.id)
     where a.id = any($1::int[]) and a._status = 'published' and b._status = 'published'
       and b.slug is not null and b.language <> a.language`,
    [ids],
  )
  return rows
}

/**
 * The same stories in the other language, by the number of the story asked for. Editors link a pair
 * once, from either side. Google needs both pages to name each other, so an unclear pair (a story
 * claimed by two others) gives nothing at all.
 */
export async function readTranslations(payload: Payload, ids: number[]): Promise<Map<number, Row>> {
  const alone = (rows: Row[]) =>
    rows.filter(({ of }) => rows.filter((row) => row.of === of).length === 1)
  const mine = ids.length ? alone(await partners(payload, ids)) : []
  if (!mine.length) return new Map()
  const theirs = alone(
    await partners(
      payload,
      mine.map(({ id }) => id),
    ),
  )
  const isPair = (row: Row) => theirs.some(({ of, id }) => of === row.id && id === row.of)
  return new Map(mine.filter(isPair).map((row) => [row.of, row]))
}

/** The address of the same story in the other language. */
export async function readTranslation(payload: Payload, id: number): Promise<string | null> {
  const other = (await readTranslations(payload, [id])).get(id)
  return other ? articlePath(other) : null
}
