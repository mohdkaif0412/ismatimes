import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  GlobalAfterChangeHook,
} from 'payload'

import { env } from '../env'
import { articlePath, homePath } from '../lib/paths'
import { forgetKept } from '../lib/server/keep'
import { log } from '../lib/server/log'
import { refreshKey } from '../lib/server/signed'

/** "all" is for changes that show on every page, and for stories that must vanish everywhere. */
export type Change = 'all' | string[]

/**
 * The page files that show stories. Next.js marks every page with the name of its file. Its own
 * mark for a single address does not work with our final slash, so whole files are renewed. That
 * costs little: a page is made again only when somebody opens it.
 */
const PAGES = [
  '/(hi)',
  '/(hi)/[slug]',
  '/(hi)/category/[...path]',
  '/(hi)/tag/[...path]',
  '/(hi)/author/[...path]',
  '/(en)/en',
  '/(en)/en/[slug]',
  '/(en)/en/category/[...path]',
  '/(en)/en/tag/[...path]',
  '/(en)/en/author/[...path]',
]
const FEEDS = ['/feed', '/(en)/en/feed', '/sitemap.xml', '/news-sitemap.xml', '/robots.txt']

/** The two addresses where most readers meet a new or changed story. For Cloudflare. */
export const storyChange = (story: { slug: string; language: 'hi' | 'en' }): Change => [
  encodeURI(articlePath(story)),
  homePath(story.language),
]

/** Runs inside the web server only. */
export async function applyChange(change: Change) {
  // First, or the pages below would be made again from old answers.
  forgetKept()
  if (change === 'all') revalidatePath('/', 'layout')
  else for (const page of PAGES) revalidatePath(page, 'page')
  for (const feed of FEEDS) revalidatePath(feed, 'layout')
  await clearCloudflare(change)
}

/** Cloudflare keeps copies of pages near the readers. They must go at the same moment. */
async function clearCloudflare(change: Change) {
  if (!env.CLOUDFLARE_ZONE_ID) return
  const files =
    change === 'all'
      ? { purge_everything: true }
      : {
          files: [...change, '/feed/', '/en/feed/', '/news-sitemap.xml'].map(
            (path) => env.SITE_URL + path,
          ),
        }
  try {
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${env.CLOUDFLARE_ZONE_ID}/purge_cache`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(files),
        signal: AbortSignal.timeout(10_000),
      },
    )
    if (!response.ok) throw new Error(`status ${response.status}`)
  } catch (error) {
    log('error', 'Cloudflare', 'It was not cleared', { error })
  }
}

let waiting: Change = []
let timer: Promise<void> | null = null

/** Scripts and the scheduler are not inside a web request, so they ask the website to do it. */
function askWebsite(change: Change) {
  waiting = change === 'all' || waiting === 'all' ? 'all' : [...waiting, ...change]
  timer ??= new Promise<void>((resolve) => setTimeout(resolve, 300)).then(async () => {
    const body = JSON.stringify(waiting)
    waiting = []
    timer = null
    const site = process.env.PORT ? `http://127.0.0.1:${process.env.PORT}` : env.SITE_URL
    try {
      await fetch(`${site}/api/refresh`, {
        method: 'POST',
        headers: { 'x-refresh-key': refreshKey() },
        body,
        signal: AbortSignal.timeout(10_000),
      })
    } catch {
      // The website is not running. Its pages renew themselves within a minute after it starts.
    }
  })
}
/** Scripts call this before they end. */
export const finishRefresh = async () => timer ?? undefined

/** Makes the public pages show a change on the next visit. */
export function refreshSite(change: Change = 'all') {
  if (process.env.NODE_ENV === 'test') return
  try {
    // After the answer is sent, so the change is safely in the database first.
    after(() => applyChange(change))
  } catch {
    askWebsite(change)
  }
}

export const refreshAfterChange: CollectionAfterChangeHook = ({ doc }) => {
  refreshSite()
  return doc
}
export const refreshAfterDelete: CollectionAfterDeleteHook = () => refreshSite()
export const refreshAfterGlobal: GlobalAfterChangeHook = ({ doc }) => {
  refreshSite()
  return doc
}
