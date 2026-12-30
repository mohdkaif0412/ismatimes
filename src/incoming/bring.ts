import {
  commitTransaction,
  createLocalReq,
  initTransaction,
  killTransaction,
  type Payload,
  type Where,
} from 'payload'

import { env } from '../env'
import { log } from '../lib/server/log'
import type { Article, SiteSetting } from '../payload-types'
import type { ArticleContext } from '../workflow/article-hooks'
import type { Origin, OriginSetting } from './origins'
import type { Incoming, Language } from './text'

/**
 * What PIB and the free sources share: stories of others arrive as drafts, each one only once, and leave
 * again when nobody wants them. Nothing here ever publishes.
 */
export type Brought = { added: number; failed: number }

export type Agency = {
  /** Its keys in the record of what was brought start with this. */
  id: 'pib' | Origin
  /** The address of its name on our website, when it is not the same. */
  slug?: string
  /** Its name in the log. */
  name: string
  /** Part of the address of every one of its stories. */
  site: string
  label: Article['label']
  /** The slug of the section. */
  section: string
  /** Stands where the name of the reporter stands. */
  byline: { name: string; nameEnglish: string; jobTitle?: string }
}

/** The story belongs to somebody else, so it is remembered and never brought. */
export class LeftOut extends Error {}

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
/** Nobody wanted these drafts. The story itself stays on the website it came from. */
const KEEP_DAYS = 7

const keyOf = (agency: Agency, id: number | string) => `${agency.id}-${id}`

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

/** They ask for a clear credit, so their name stands where the name of the reporter stands. */
async function bylineOf(payload: Payload, { id: key, slug = key, byline }: Agency) {
  const known = await idBySlug(payload, 'authors', slug)
  if (known) return known
  const { id } = await payload.create({ collection: 'authors', data: { slug, ...byline } })
  return id
}

/** Which of these were brought before? Also counts those that an editor has deleted since. */
export async function knownIds<Id extends number | string>(
  payload: Payload,
  agency: Agency,
  ids: Id[],
): Promise<Set<Id>> {
  const { docs } = await payload.find({
    collection: 'old-site',
    where: { key: { in: ids.map((id) => keyOf(agency, id)) } },
    depth: 0,
    pagination: false,
  })
  const keys = new Set(docs.map(({ key }) => key))
  return new Set(ids.filter((id) => keys.has(keyOf(agency, id))))
}

/** On stories that are remembered but were never brought. */
const SKIPPED = 'skipped'

/** These never come: they are old, or belong to somebody else. */
export async function remember(payload: Payload, agency: Agency, ids: (number | string)[]) {
  for (const id of ids) {
    const data = { key: keyOf(agency, id), sourceHash: SKIPPED }
    await payload.create({ collection: 'old-site', data }).catch(async (error: unknown) => {
      // Another round was faster.
      if (!(await knownIds(payload, agency, [id])).size) throw error
    })
  }
}

/** Saves one story as a draft. It never publishes: a person has to do that. */
async function saveDraft(
  payload: Payload,
  agency: Agency,
  id: number | string,
  { source, ...story }: Incoming,
  { author, section }: { author: number; section: number | undefined },
) {
  const req = await createLocalReq({}, payload)
  await initTransaction(req)
  try {
    const { id: article } = await payload.create({
      collection: 'articles',
      draft: true,
      data: {
        _status: 'draft',
        label: agency.label,
        ...story,
        authors: [author],
        section,
        sources: [source],
      },
      // Kept with the draft, so that nobody can change it. PIB needs no rules of this kind.
      ...(agency.id !== 'pib' && {
        context: {
          articleOrigin: {
            origin: agency.id,
            original: { headline: story.headline, url: source.url, body: story.body },
          },
        } satisfies ArticleContext,
      }),
      req,
    })
    // The key exists only once in the database, so two rounds can never bring the same story.
    await payload.create({ collection: 'old-site', data: { key: keyOf(agency, id), article }, req })
    await commitTransaction(req)
  } catch (error) {
    await killTransaction(req)
    throw error
  }
}

/** Brings these stories one after the other. Every inner list goes at the same time as the others. */
export async function bringAll<Id extends number | string>(
  payload: Payload,
  agency: Agency,
  lists: { id: Id; read: () => Promise<Incoming> }[][],
): Promise<Brought> {
  const result: Brought = { added: 0, failed: 0 }
  if (!lists.some((list) => list.length)) return result
  const author = await bylineOf(payload, agency)
  const section = await idBySlug(payload, 'sections', agency.section)
  await Promise.all(
    lists.map(async (list) => {
      for (const { id, read } of list) {
        try {
          await saveDraft(payload, agency, id, await read(), { author, section })
          result.added++
        } catch (error) {
          // Another round was faster.
          if ((await knownIds(payload, agency, [id])).size) continue
          if (error instanceof LeftOut) {
            await remember(payload, agency, [id])
            continue
          }
          // The next round tries again, as long as it is still in the list.
          result.failed++
          log('warn', agency.name, `Story ${id} was not brought`, { error })
        }
      }
    }),
  )
  return result
}

/** Asks for the list of every language. When only one works, its stories still come. */
export async function readLists<List>(
  agency: Agency,
  languages: readonly Language[],
  feed: (language: Language) => Promise<List[]>,
): Promise<{ language: Language; list: List[] }[]> {
  const errors: unknown[] = []
  const lists = await Promise.all(
    languages.map(async (language) => {
      try {
        return { language, list: await feed(language) }
      } catch (error) {
        errors.push(error)
        return { language, list: [] }
      }
    }),
  )
  if (errors.length === languages.length) throw errors[0]
  if (errors.length) {
    log('warn', agency.name, 'One of the two lists was not read', { error: errors[0] })
  }
  return lists
}

/** A story that came by itself and that no person has changed yet. */
const untouched = (agency: Agency): Where => ({
  and: [
    { workflow: { equals: 'draft' } },
    { createdBy: { exists: false } },
    { lastEditedBy: { exists: false } },
    { firstPublishedAt: { exists: false } },
    { 'sources.url': { contains: agency.site } },
  ],
})

/** Deletes stories that nobody touched for a week, so that the list of drafts stays short. */
export async function forgetUntouched(payload: Payload, agency: Agency, now = new Date()) {
  const before = new Date(now.getTime() - KEEP_DAYS * DAY).toISOString()
  const { docs } = await payload.find({
    collection: 'articles',
    draft: true,
    where: { and: [untouched(agency), { createdAt: { less_than: before } }] },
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

const store = globalThis as {
  __incoming?: Partial<Record<Agency['id'], { next: number; running: boolean }>>
}
const watches = (store.__incoming ??= {})

/**
 * Called every minute, but looks only now and then. Not on your own computer and not in tests:
 * there the button above the list brings the stories.
 */
export async function watch(
  payload: Payload,
  agency: Agency,
  {
    every,
    setting,
    bring,
    now = new Date(),
    isOn = env.APP_ENV !== 'development',
  }: {
    /** Minutes. */
    every: number
    /** The switch in the site settings. */
    setting: keyof SiteSetting & ('pibDrafts' | OriginSetting)
    bring: () => Promise<unknown>
    now?: Date
    isOn?: boolean
  },
) {
  const state = (watches[agency.id] ??= { next: 0, running: false })
  if (!isOn || state.running || now.getTime() < state.next) return
  state.next = now.getTime() + every * MINUTE
  state.running = true
  try {
    await forgetUntouched(payload, agency, now)
    const settings = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
    if (settings[setting]) await bring()
  } finally {
    state.running = false
  }
}
