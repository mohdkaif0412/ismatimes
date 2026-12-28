import config from '@payload-config'
import { getPayload, type Where } from 'payload'

import { isAllowed } from '@/lib/server/limit'
import { cardFields, toCard } from '@/site/cards'
import { MOST_SAVED, toSmallCard } from '@/site/small-cards'

const DISTRICT_STORIES = 3

/**
 * Story cards for the two parts of the site that only the reader's phone knows about: the chosen
 * district and the saved stories. Nothing about the reader is kept here.
 */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams
  const language = query.get('language') === 'en' ? 'en' : 'hi'
  const district = query.get('district')
  const ids = (query.get('ids') ?? '')
    .split(',')
    .filter((id) => /^[1-9]\d{0,8}$/.test(id))
    .slice(0, MOST_SAVED)
    .map(Number)
  const answer = (cards: unknown[], cache = 'no-store', status = 200) =>
    Response.json({ cards }, { status, headers: { 'Cache-Control': cache } })
  if (!isAllowed('cards', request.headers, 120, 1)) return answer([], 'no-store', 429)

  const isDistrict = district !== null && /^[a-z0-9-]{1,80}$/.test(district)
  if (!isDistrict && !ids.length) return answer([])
  const where: Where = isDistrict
    ? {
        and: [
          { 'district.slug': { equals: district } },
          { language: { equals: language } },
          { label: { not_in: ['sponsored', 'press_release'] } },
        ],
      }
    : { id: { in: ids } }
  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'articles',
    // A removed story is not published any more, so it can never come out of here.
    where: { and: [{ _status: { equals: 'published' } }, where] },
    sort: '-firstPublishedAt',
    limit: isDistrict ? DISTRICT_STORIES : MOST_SAVED,
    depth: 2,
    pagination: false,
    select: cardFields,
    overrideAccess: false,
  })
  const cards = docs.map((story) => toSmallCard(toCard(story, language), language))
  return answer(cards, isDistrict ? 'public, max-age=60' : 'no-store')
}
