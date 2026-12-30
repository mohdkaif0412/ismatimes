import type { Payload } from 'payload'

import { UN_NEWS_SITE } from '../admin/links'
import {
  bringAll,
  forgetUntouched,
  knownIds,
  readLists,
  watch,
  type Agency,
  type Brought,
} from '../incoming/bring'
import type { Language } from '../incoming/text'
import { log } from '../lib/server/log'
import { startOfDayInIndia } from '../lib/time'
import { parseStory, readFeed, readStory, type Item } from './read'

type Tools = {
  feed?: (language: Language) => Promise<Item[]>
  /** Gives the page of the story. */
  page?: (item: Item) => Promise<string>
}

const UN_NEWS: Agency = {
  id: 'un-news',
  name: 'UN News',
  site: UN_NEWS_SITE,
  label: 'news',
  section: 'world',
  byline: { name: 'संयुक्त राष्ट्र समाचार (UN News)', nameEnglish: 'UN News' },
}
/** Minutes. */
const EVERY = 30
const FIRST_TIME = 10
const A_DAY = 20
/** On the first run most of the list is old. These are remembered, but never brought. */
const SKIPPED = 'skipped'

/** How many were brought already, ever or since a moment. Also those that were deleted since. */
async function countBrought(payload: Payload, since?: Date) {
  const { totalDocs } = await payload.count({
    collection: 'old-site',
    where: {
      and: [
        { key: { contains: `${UN_NEWS.id}-` } },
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

async function skip(payload: Payload, items: Item[]) {
  for (const { id } of items) {
    const data = { key: `${UN_NEWS.id}-${id}`, sourceHash: SKIPPED }
    await payload.create({ collection: 'old-site', data }).catch(async (error: unknown) => {
      // Another round was faster.
      if (!(await knownIds(payload, UN_NEWS, [id])).size) throw error
    })
  }
}

/** Brings new stories of UN News as drafts. Safe to run again: known ones are skipped. */
export async function bringUnNews(
  payload: Payload,
  { feed = readFeed, page = readStory }: Tools = {},
  now = new Date(),
): Promise<Brought> {
  const lists = await readLists(UN_NEWS, ['en', 'hi'], feed)
  const listed = lists.flatMap(({ list }) => list).sort((a, b) => b.time - a.time)
  const known = await knownIds(
    payload,
    UN_NEWS,
    listed.map(({ id }) => id),
  )
  const fresh = listed.filter(({ id }) => !known.has(id))
  const isFirst = (await countBrought(payload)) === 0
  const most = isFirst
    ? FIRST_TIME
    : Math.max(0, A_DAY - (await countBrought(payload, startOfDayInIndia(now))))
  const chosen = fresh.slice(0, most)
  const result = await bringAll(payload, UN_NEWS, [
    // The oldest first, so that the newest ends up on top of the list.
    chosen.reverse().map((item) => ({
      id: item.id,
      read: async () => {
        if (item.text) return parseStory(item, null)
        const text = await page(item).catch((error: unknown) => {
          log('warn', UN_NEWS.name, `The page of ${item.id} was not read`, { error })
          return null
        })
        return parseStory(item, text)
      },
    })),
  ])
  if (isFirst && result.added) await skip(payload, fresh.slice(most))
  return result
}

export const forgetUntouchedUnNews = (payload: Payload, now?: Date) =>
  forgetUntouched(payload, UN_NEWS, now)

export const watchUnNews = (
  payload: Payload,
  now?: Date,
  { isOn, ...tools }: Tools & { isOn?: boolean } = {},
) =>
  watch(payload, UN_NEWS, {
    every: EVERY,
    setting: 'unNewsDrafts',
    bring: () => bringUnNews(payload, tools, now),
    now,
    isOn,
  })
