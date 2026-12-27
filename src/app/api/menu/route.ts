import config from '@payload-config'
import { getPayload } from 'payload'

import { cardFields, toCard } from '@/site/cards'
import { readShell, type NavLink } from '@/site/shell'

export type MenuPanel = {
  districts: NavLink[]
  stories: { href: string; headline: string; image: string | null }[]
}

/** The newest four stories of each section in the menu, for the panel that opens under it. */
export async function GET(request: Request) {
  const language = new URL(request.url).searchParams.get('language') === 'en' ? 'en' : 'hi'
  const payload = await getPayload({ config })
  const shell = await readShell(payload, language)
  const sections = shell.nav.filter(({ href }) => href.includes('/category/'))
  const panels = await Promise.all(
    sections.map(async ({ href }): Promise<[string, MenuPanel]> => {
      const slug = href.split('/').at(-2)!
      const { docs } = await payload.find({
        collection: 'articles',
        where: {
          and: [
            { _status: { equals: 'published' } },
            { language: { equals: language } },
            { 'section.slug': { equals: slug } },
          ],
        },
        sort: '-firstPublishedAt',
        limit: 4,
        depth: 1,
        pagination: false,
        select: cardFields,
        overrideAccess: false,
      })
      const stories = docs.map((story) => {
        const card = toCard(story, language)
        const image = card.picture?.webp.split(' ')[0] || null
        return { href: card.href, headline: card.headline, image }
      })
      return [
        href,
        { stories, districts: shell.districts.filter((item) => item.href.startsWith(href)) },
      ]
    }),
  )
  // Nothing is kept by browsers, so a removed story disappears here at once too.
  return Response.json(Object.fromEntries(panels.filter(([, panel]) => panel.stories.length)), {
    headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  })
}
