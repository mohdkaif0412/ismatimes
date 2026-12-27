import { getPayload, type Payload, type SanitizedConfig } from 'payload'

import { updateSearch } from './search-index'

/** Fills the search list for stories that are missing or older than their last change. */
export async function fillSearchList(payload: Payload, everything = false) {
  const { rows } = await payload.db.pool.query<{ id: number }>(
    `select a.id from articles a left join article_search s on s.article_id = a.id
     where a._status = 'published' and ($1 or s.article_id is null or s.indexed_at < a.updated_at)
     order by a.id`,
    [everything],
  )
  for (let start = 0; start < rows.length; start += 8) {
    await Promise.all(rows.slice(start, start + 8).map(({ id }) => updateSearch(payload, id)))
  }
  console.log(`Search list: ${rows.length} stories written.`)
}

export async function script(config: SanitizedConfig) {
  const payload = await getPayload({ config })
  await fillSearchList(payload, process.argv.includes('--all'))
  await payload.destroy()
  process.exit(0)
}
