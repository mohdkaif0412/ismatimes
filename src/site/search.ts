import type { Payload } from 'payload'

type Pool = Pick<Payload['db']['pool'], 'query'>
type PoolClient = Pool & { release: (failure?: Error) => void }

import { searchText } from '../lib/search-text'
import { cardFields, toCard, type Card } from './cards'
import type { Language } from './text'

export const SEARCH_PAGE = 20
export const PERIODS = { day: 1, week: 7, month: 31, year: 366 } as const
export type Period = keyof typeof PERIODS
export type Search = { text: string; section?: string; period?: Period; sort?: 'new'; page: number }
export type SearchResult = {
  cards: Card[]
  total: number
  pages: number
  /** Nothing matched exactly, so these headlines only look similar. */
  isGuess: boolean
}

/**
 * Finds published stories. Works for Hindi, English and Hindi typed in Roman letters.
 * The search list gives only the numbers. The stories are then read with a visitor's rights.
 */
export async function searchStories(
  payload: Payload,
  { text, section, period, sort, page }: Search,
  language: Language,
): Promise<SearchResult> {
  const words = searchText(text.slice(0, 100)).split(' ').filter(Boolean).slice(0, 8)
  if (!words.length) return { cards: [], total: 0, pages: 0, isGuess: false }

  const from = `from article_search s join articles a on a.id = s.article_id
    left join sections on sections.id = a.section_id
    where a._status = 'published'
      and ($2::text is null or sections.slug = $2)
      and ($3::int is null or a.first_published_at > now() - make_interval(days => $3))`
  const run = async (
    match: string,
    order: string,
    value: string,
    database: Pool = payload.db.pool,
  ) => {
    const { rows } = await database.query<{ id: number; total: number }>(
      `select a.id, count(*) over()::int as total ${from} and ${match}
       order by ${sort === 'new' ? '' : `${order}, `}a.first_published_at desc
       limit ${SEARCH_PAGE} offset $4`,
      [value, section ?? null, period ? PERIODS[period] : null, (page - 1) * SEARCH_PAGE],
    )
    return rows
  }

  /** The number for "<%" belongs to one connection. "local" forgets it when this question is over. */
  const alike = async <T>(work: (database: PoolClient) => Promise<T>) => {
    const database: PoolClient = await payload.db.pool.connect()
    let failure: Error | undefined
    try {
      await database.query('begin; set local pg_trgm.word_similarity_threshold = 0.45')
      const result = await work(database)
      await database.query('commit')
      return result
    } catch (error) {
      failure = error as Error
      throw error
    } finally {
      // After a failure the connection is closed, so nobody gets it with something left open.
      database.release(failure)
    }
  }

  // The last letters may still be missing, so longer words match from the start.
  const query = words.map((word) => (word.length > 2 ? `${word}:*` : word)).join(' & ')
  let rows = await run(
    `s.document @@ to_tsquery('simple', $1)`,
    // Good matches first, and among equals the newer story.
    `ts_rank(s.document, to_tsquery('simple', $1), 1)
       * (1 + 1 / (1 + extract(epoch from now() - a.first_published_at) / 2592000)) desc`,
    query,
  )
  let isGuess = false
  if (!rows.length && page === 1 && words.join('').length > 3) {
    rows = await alike((database) =>
      run(
        // "<%" can use the index and needs at least the number set below. The second half keeps the
        // edge as it was: more than 0.45.
        `$1 <% s.headline and word_similarity($1, s.headline) > 0.45`,
        `word_similarity($1, s.headline) desc`,
        words.join(' '),
        database,
      ),
    )
    isGuess = rows.length > 0
  }
  if (!rows.length) return { cards: [], total: 0, pages: 0, isGuess }

  const { docs } = await payload.find({
    collection: 'articles',
    where: { id: { in: rows.map((row) => row.id) } },
    limit: SEARCH_PAGE,
    depth: 2,
    pagination: false,
    select: cardFields,
    overrideAccess: false,
  })
  const cards = rows.flatMap(({ id }) => {
    const story = docs.find((doc) => doc.id === id)
    return story ? [toCard(story, language)] : []
  })
  const total = isGuess ? rows.length : rows[0].total
  return { cards, total, pages: Math.ceil(total / SEARCH_PAGE), isGuess }
}

/**
 * Cuts a headline into parts, so the page can mark the words that were searched for. Words that only
 * begin the same way are marked when no word matches completely.
 */
export function markWords(headline: string, text: string): { part: string; isMatch: boolean }[] {
  const wanted = searchText(text)
    .split(' ')
    .filter((word) => word.length > 1)
  const parts = headline.split(/(\s+)/)
  const find = (isSame: (word: string, start: string) => boolean) =>
    parts.map((part) =>
      searchText(part)
        .split(' ')
        .some((word) => word && wanted.some((start) => isSame(word, start))),
    )
  const exact = find((word, start) => word === start)
  const marks = exact.includes(true) ? exact : find((word, start) => word.startsWith(start))
  return parts.map((part, index) => ({ part, isMatch: marks[index] }))
}
