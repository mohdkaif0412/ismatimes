import {
  commitTransaction,
  createLocalReq,
  initTransaction,
  killTransaction,
  type Payload,
  type Where,
} from 'payload'

import { PIB_SITE } from '../admin/links'
import { env } from '../env'
import { log } from '../lib/server/log'
import type { ArticleContext } from '../workflow/article-hooks'
import { LANGUAGES, readFeed, readRelease, type Language, type Release } from './read'

export type Brought = { added: number; failed: number }
type Tools = {
  feed?: (language: Language) => Promise<number[]>
  release?: (id: number, language: Language) => Promise<Release>
}

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
/** The list at PIB holds only the newest 20, so we must look often enough. */
const EVERY = 15 * MINUTE
/** Nobody wanted these drafts. The release itself stays on the website of PIB. */
const KEEP_DAYS = 7

/** A release that came by itself and that no person has changed yet. */
export const untouchedPib: Where = {
  and: [
    { workflow: { equals: 'draft' } },
    { createdBy: { exists: false } },
    { lastEditedBy: { exists: false } },
    { firstPublishedAt: { exists: false } },
    { 'sources.url': { contains: PIB_SITE } },
  ],
}

const PIB_NAME: Record<Language, string> = {
  hi: 'पत्र सूचना कार्यालय (PIB)',
  en: 'Press Information Bureau (PIB)',
}

const keyOf = (id: number) => `pib-${id}`

async function idBySlug(payload: Payload, collection: 'sections' | 'authors', slug: string) {
  const { docs } = await payload.find({
    collection,
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 0,
    pagination: false,
  })
  return docs[0]?.id
}

/** PIB asks for a clear credit, so its name stands where the name of the reporter stands. */
async function pibByline(payload: Payload) {
  const known = await idBySlug(payload, 'authors', 'pib')
  if (known) return known
  const { id } = await payload.create({
    collection: 'authors',
    data: {
      slug: 'pib',
      name: PIB_NAME.hi,
      nameEnglish: PIB_NAME.en,
      jobTitle: 'भारत सरकार',
    },
  })
  return id
}

/** Which of these were brought before? Also counts those that an editor has deleted since. */
async function knownKeys(payload: Payload, ids: number[]) {
  const { docs } = await payload.find({
    collection: 'old-site',
    where: { key: { in: ids.map(keyOf) } },
    depth: 0,
    pagination: false,
  })
  return new Set(docs.map(({ key }) => key))
}

/** Saves one release as a draft. It never publishes: a person has to do that. */
async function saveDraft(
  payload: Payload,
  release: Release,
  { author, section }: { author: number; section: number | undefined },
) {
  const req = await createLocalReq({}, payload)
  await initTransaction(req)
  try {
    const { id } = await payload.create({
      collection: 'articles',
      draft: true,
      data: {
        _status: 'draft',
        language: release.language,
        label: 'press_release',
        headline: release.headline,
        summary: release.summary,
        body: release.body,
        authors: [author],
        section,
        sources: [
          {
            name: [PIB_NAME[release.language], release.ministry].filter(Boolean).join(', '),
            url: release.url,
          },
        ],
      },
      req,
    })
    // The key exists only once in the database, so two rounds can never bring the same release.
    await payload.create({
      collection: 'old-site',
      data: { key: keyOf(release.id), article: id },
      req,
    })
    await commitTransaction(req)
  } catch (error) {
    await killTransaction(req)
    throw error
  }
}

/** Brings every new release of PIB as a draft. Safe to run again: known ones are skipped. */
export async function bringPib(
  payload: Payload,
  { feed = readFeed, release = readRelease }: Tools = {},
): Promise<Brought> {
  const errors: unknown[] = []
  const lists = await Promise.all(
    LANGUAGES.map(async (language) => {
      try {
        return { language, ids: await feed(language) }
      } catch (error) {
        errors.push(error)
        return { language, ids: [] }
      }
    }),
  )
  // When only one list works, its releases still come. The next round tries the other one again.
  if (errors.length === LANGUAGES.length) throw errors[0]
  if (errors.length) log('warn', 'PIB', 'One of the two lists was not read', { error: errors[0] })

  const known = await knownKeys(
    payload,
    lists.flatMap(({ ids }) => ids),
  )
  const isFresh = (id: number) => !known.has(keyOf(id))
  const result: Brought = { added: 0, failed: 0 }
  if (!lists.some(({ ids }) => ids.some(isFresh))) return result

  const author = await pibByline(payload)
  const section = await idBySlug(payload, 'sections', 'press-release')
  // Both languages at the same time, so that nobody at the button waits twice as long.
  await Promise.all(
    lists.map(async ({ language, ids }) => {
      // The oldest first, so that the newest ends up on top of the list.
      for (const id of ids.filter(isFresh).reverse()) {
        try {
          await saveDraft(payload, await release(id, language), { author, section })
          result.added++
        } catch (error) {
          // Another round was faster.
          if ((await knownKeys(payload, [id])).size) continue
          // The next round tries again, as long as PIB still lists it.
          result.failed++
          log('warn', 'PIB', `Release ${id} was not brought`, { error })
        }
      }
    }),
  )
  return result
}

/** Deletes releases that nobody touched for a week, so that the list of drafts stays short. */
export async function forgetUntouchedPib(payload: Payload, now = new Date()) {
  const before = new Date(now.getTime() - KEEP_DAYS * DAY).toISOString()
  const { docs } = await payload.find({
    collection: 'articles',
    draft: true,
    where: { and: [untouchedPib, { createdAt: { less_than: before } }] },
    limit: 200,
    depth: 0,
    pagination: false,
    select: { headline: true },
  })
  for (const { id } of docs) {
    await payload.delete({
      collection: 'articles',
      id,
      context: { articleTidy: true } satisfies ArticleContext,
    })
  }
  return docs.length
}

const store = globalThis as { __pib?: { next: number; running: boolean } }
const watch = (store.__pib ??= { next: 0, running: false })

/**
 * Called every minute, but looks only four times an hour. Not on your own computer and not in
 * tests: there the button above the list brings the releases.
 */
export async function watchPib(
  payload: Payload,
  now = new Date(),
  { isOn = env.APP_ENV !== 'development', ...tools }: Tools & { isOn?: boolean } = {},
) {
  if (!isOn || watch.running || now.getTime() < watch.next) return
  watch.next = now.getTime() + EVERY
  watch.running = true
  try {
    await forgetUntouchedPib(payload, now)
    const settings = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
    if (settings.pibDrafts) await bringPib(payload, tools)
  } finally {
    watch.running = false
  }
}
