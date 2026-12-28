import config from '@payload-config'
import { getPayload, type Where } from 'payload'

import { isAllowed } from '@/lib/server/limit'
import { cardFields, toCard } from '@/site/cards'
import { MOST_SAVED, toSmallCard } from '@/site/small-cards'
import { readTranslations } from '@/site/translation'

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
  const find = (where: Where) =>
    payload.find({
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
  const { docs } = await find(where)
  const card = (story: (typeof docs)[number]) => toSmallCard(toCard(story, language), language)

  // A saved story is shown in the language of the page when an editor has linked its translation.
  // It keeps the number that was saved, so the reader's list and its button stay right.
  const foreign = docs.filter((story) => story.language !== language).map(({ id }) => id)
  const pairs = await readTranslations(payload, foreign)
  // With both languages saved, each stays as it is: the same story twice would look like a mistake.
  const others = [...pairs.values()].map(({ id }) => id).filter((id) => !ids.includes(id))
  const translated = others.length ? (await find({ id: { in: others } })).docs : []
  const cards = docs.map((story) => {
    const other = translated.find(({ id }) => id === pairs.get(story.id)?.id)
    return other ? { ...card(other), id: story.id } : card(story)
  })
  return answer(cards, isDistrict ? 'public, max-age=60' : 'no-store')
}
