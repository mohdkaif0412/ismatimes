import type { Payload } from 'payload'

import { keep } from '../lib/server/keep'
import { cardFields, toCard } from './cards'
import { readShell, type NavLink } from './shell'
import type { Language } from './text'

export type MenuPanel = {
  districts: NavLink[]
  stories: { href: string; headline: string; image: string | null }[]
}
const STORIES = 4

/** The newest four stories of each section in the menu, for the panel that opens under it. */
export const readMenu = (payload: Payload, language: Language) =>
  keep(`menu ${language}`, 60, () => makeMenu(payload, language))

async function makeMenu(payload: Payload, language: Language) {
  const shell = await readShell(payload, language)
  const links = shell.nav.filter(({ href }) => href.includes('/category/'))
  const slugOf = (href: string) => href.split('/').at(-2)!
  // One question for all sections together. It gives only the numbers of the stories.
  const { rows } = await payload.db.pool.query<{ slug: string; id: number }>(
    `select s.slug, a.id from sections s cross join lateral (
       select id, first_published_at from articles
       where section_id = s.id and _status = 'published' and language::text = $1
       order by first_published_at desc nulls last, id desc limit ${STORIES}) a
     where s.slug = any($2) order by a.first_published_at desc nulls last, a.id desc`,
    [language, links.map(({ href }) => slugOf(href))],
  )
  // The stories themselves are read with a visitor's rights.
  const { docs } = rows.length
    ? await payload.find({
        collection: 'articles',
        where: { id: { in: rows.map(({ id }) => id) } },
        depth: 1,
        pagination: false,
        select: cardFields,
        overrideAccess: false,
      })
    : { docs: [] }
  const panels = links.map(({ href }): [string, MenuPanel] => {
    const stories = rows.flatMap(({ slug, id }) => {
      const story = slug === slugOf(href) && docs.find((doc) => doc.id === id)
      if (!story) return []
      const card = toCard(story, language)
      const image = card.picture?.webp.split(' ')[0] || null
      return [{ href: card.href, headline: card.headline, image }]
    })
    const districts = shell.districts.filter((item) => item.href.startsWith(href))
    return [href, { stories, districts }]
  })
  return Object.fromEntries(panels.filter(([, panel]) => panel.stories.length))
}
