import type { Payload } from 'payload'

import { log } from '../lib/server/log'
import { startOfDayInIndia } from '../lib/time'
import { bringAll, knownIds, readLists, remember, watch, type Agency, type Brought } from './bring'
import type { Item } from './feed'
import type { OriginSetting, Origin } from './origins'
import type { Incoming, Language } from './text'
import { readPage } from './web'

/** One free source. Everything that is special about it stands in its own file in src/sources. */
export type Source = {
  agency: Agency & { id: Origin }
  /** Nothing outside https on this host is ever read. */
  host: string
  languages: Language[]
  /** Minutes between two looks at the list. */
  every: number
  /** How many come the very first time, and at most in one go. */
  first: number
  aDay: number
  feedOf: (language: Language) => string
  list: (text: string, language: Language) => Item[]
  /** "page" is the page of the story, or null when it could not be read or is not needed. */
  story: (item: Item, page: string | null) => Incoming
}

export { LeftOut } from './bring'

export type Tools = {
  feed?: (language: Language) => Promise<Item[]>
  /** Gives the page of the story. */
  page?: (item: Item) => Promise<string>
}

export const readSource = (source: Source) => async (language: Language) =>
  source.list(await readPage(source.feedOf(language), source.host, language), language)

/** How many were brought already, ever or since a moment. Also those that were deleted since. */
async function countBrought(payload: Payload, { id }: Agency, since?: Date) {
  const { totalDocs } = await payload.count({
    collection: 'old-site',
    where: {
      and: [
        { key: { contains: `${id}-` } },
        ...(since
          ? [
              { sourceHash: { exists: false } },
              { createdAt: { greater_than_equal: since.toISOString() } },
            ]
          : []),
      ],
    },
  })
  return totalDocs
}

/** Brings new stories of a source as drafts. Safe to run again: known ones are skipped. */
export async function bringSource(
  payload: Payload,
  source: Source,
  {
    feed = readSource(source),
    page = (item) => readPage(item.url, source.host, item.language),
  }: Tools = {},
  now = new Date(),
): Promise<Brought> {
  const { agency } = source
  const lists = await readLists(agency, source.languages, feed)
  const listed = lists.flatMap(({ list }) => list).sort((a, b) => b.time - a.time)
  const known = await knownIds(
    payload,
    agency,
    listed.map(({ id }) => id),
  )
  const unknown = listed.filter(({ id }) => !known.has(id))
  const fresh = unknown.filter(({ isOfOthers }) => !isOfOthers)
  const isFirst = (await countBrought(payload, agency)) === 0
  const left = source.aDay - (await countBrought(payload, agency, startOfDayInIndia(now)))
  const most = isFirst ? source.first : Math.max(0, Math.min(left, source.aDay))
  const chosen = fresh.slice(0, most)
  const result = await bringAll(payload, agency, [
    // The oldest first, so that the newest ends up on top of the list.
    [...chosen].reverse().map((item) => ({
      id: item.id,
      read: async () => {
        if (item.text) return source.story(item, null)
        const text = await page(item).catch((error: unknown) => {
          log('warn', agency.name, `The page of ${item.id} was not read`, { error })
          return null
        })
        return source.story(item, text)
      },
    })),
  ])
  await remember(
    payload,
    agency,
    unknown.filter(({ isOfOthers }) => isOfOthers).map(({ id }) => id),
  )
  // On the first run most of the list is old. These are remembered, but never brought.
  if (isFirst && result.added) {
    await remember(
      payload,
      agency,
      fresh.slice(most).map(({ id }) => id),
    )
  }
  return result
}

export const watchSource = (
  payload: Payload,
  source: Source,
  setting: OriginSetting,
  now?: Date,
  { isOn, ...tools }: Tools & { isOn?: boolean } = {},
) =>
  watch(payload, source.agency, {
    every: source.every,
    setting,
    bring: () => bringSource(payload, source, tools, now),
    now,
    isOn,
  })
