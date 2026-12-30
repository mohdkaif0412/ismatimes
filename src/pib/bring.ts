import type { Payload } from 'payload'

import { PIB_SITE } from '../admin/links'
import {
  bringAll,
  forgetUntouched,
  knownIds,
  readLists,
  watch,
  type Agency,
  type Brought,
} from '../incoming/bring'
import { LANGUAGES, type Language } from '../incoming/text'
import { readFeed, readRelease, type Release } from './read'

type Tools = {
  feed?: (language: Language) => Promise<number[]>
  release?: (id: number, language: Language) => Promise<Release>
}

const NAME: Record<Language, string> = {
  hi: 'पत्र सूचना कार्यालय (PIB)',
  en: 'Press Information Bureau (PIB)',
}
const PIB: Agency = {
  id: 'pib',
  name: 'PIB',
  site: PIB_SITE,
  label: 'press_release',
  section: 'press-release',
  byline: { name: NAME.hi, nameEnglish: NAME.en, jobTitle: 'भारत सरकार' },
}
/** Minutes. The list at PIB holds only the newest 20, so we must look often enough. */
const EVERY = 15

/** Brings every new release of PIB as a draft. Safe to run again: known ones are skipped. */
export async function bringPib(
  payload: Payload,
  { feed = readFeed, release = readRelease }: Tools = {},
): Promise<Brought> {
  const lists = await readLists(PIB, LANGUAGES, feed)
  const known = await knownIds(
    payload,
    PIB,
    lists.flatMap(({ list }) => list),
  )
  // Both languages at the same time, so that nobody at the button waits twice as long.
  return bringAll(
    payload,
    PIB,
    lists.map(({ language, list }) =>
      list
        .filter((id) => !known.has(id))
        // The oldest first, so that the newest ends up on top of the list.
        .reverse()
        .map((id) => ({
          id,
          read: async () => {
            const { headline, summary, body, ministry, url, ...found } = await release(id, language)
            return {
              language: found.language,
              headline,
              summary,
              body,
              source: { name: [NAME[found.language], ministry].filter(Boolean).join(', '), url },
            }
          },
        })),
    ),
  )
}

export const forgetUntouchedPib = (payload: Payload, now?: Date) =>
  forgetUntouched(payload, PIB, now)

export const watchPib = (
  payload: Payload,
  now?: Date,
  { isOn, ...tools }: Tools & { isOn?: boolean } = {},
) =>
  watch(payload, PIB, {
    every: EVERY,
    setting: 'pibDrafts',
    bring: () => bringPib(payload, tools),
    now,
    isOn,
  })
