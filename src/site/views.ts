import type { Payload } from 'payload'

import { log } from '../lib/server/log'
import type { Language } from './text'

/** One page view, already without anything about the person. */
export type View = { path: string; source: Source; device: 'phone' | 'computer' }
export type Source =
  'ai' | 'google' | 'whatsapp' | 'facebook' | 'instagram' | 'x' | 'youtube' | 'other' | 'direct'

const ROBOTS =
  /bot|crawl|spider|slurp|headless|preview|lighthouse|monitor|fetch|python|curl|wget|scan|facebookexternalhit|whatsapp\//i
export const isRobot = (agent: string | null) => !agent || agent.length < 20 || ROBOTS.test(agent)

const SOURCES: [RegExp, Source][] = [
  // Before Google: Gemini has a Google address, and Copilot one of Microsoft.
  [
    /^gemini\.google\.com$|(^|\.)(chatgpt\.com|chat\.openai\.com|perplexity\.ai|claude\.ai)$|^copilot\.(microsoft|cloud\.microsoft)(\.com)?$/,
    'ai',
  ],
  [/(^|\.)google\.|googlequicksearchbox|(^|\.)news\.google/, 'google'],
  [/whatsapp|(^|\.)wa\.me$/, 'whatsapp'],
  [/facebook|(^|\.)fb\.|messenger/, 'facebook'],
  [/instagram/, 'instagram'],
  [/^(www\.)?(x|twitter)\.com$|^t\.co$/, 'x'],
  [/youtube|youtu\.be/, 'youtube'],
]
/** Keeps only the kind of website, never the full address the reader came from. */
export function sourceOf(host: string): Source {
  if (!host) return 'direct'
  return SOURCES.find(([pattern]) => pattern.test(host.toLowerCase()))?.[1] ?? 'other'
}

type Waiting = { views: Map<string, number>; timer: NodeJS.Timeout | null }
const store = globalThis as { __views?: Waiting }
const waiting = (store.__views ??= { views: new Map<string, number>(), timer: null })
const MOST_WAITING = 10_000

/** Only remembers the view. The database is written later, so the reader never waits for it. */
export function countView(payload: Payload, view: View) {
  const key = JSON.stringify([view.path, view.source, view.device])
  if (!waiting.views.has(key) && waiting.views.size >= MOST_WAITING) return
  waiting.views.set(key, (waiting.views.get(key) ?? 0) + 1)
  waiting.timer ??= setTimeout(() => {
    waiting.timer = null
    saveViews(payload).catch((error: unknown) =>
      log('error', 'Views', 'They were not saved', { error }),
    )
  }, 10_000).unref()
}

const add = (map: Map<string, number>, key: string, count: number) =>
  map.set(key, (map.get(key) ?? 0) + count)

/** Writes all waiting views in one go. If the database is down they wait for the next try. */
export async function saveViews(payload: Payload) {
  const batch = waiting.views
  if (!batch.size) return
  waiting.views = new Map()
  const paths = new Map<string, number>()
  const kinds = new Map<string, number>()
  for (const [key, count] of batch) {
    const [path, source, device] = JSON.parse(key) as [string, Source, string]
    add(paths, path, count)
    add(kinds, `source|${source}`, count)
    add(kinds, `device|${device}`, count)
    add(kinds, `page|${pageKind(path)}`, count)
  }
  const stories = [...paths].flatMap(([path, count]) => {
    const match = /^\/(en\/)?([^/]+)\/$/.exec(path)
    return match ? [{ slug: match[2], language: match[1] ? 'en' : 'hi', count }] : []
  })
  try {
    // Addresses that are not a published story are simply not found here.
    await payload.db.pool.query(
      `with new as (select * from jsonb_to_recordset($1::jsonb) as v(slug text, language text, count int)),
       saved as (
         insert into article_views (article_id, day, views)
         select a.id, (now() at time zone 'Asia/Kolkata')::date, sum(new.count)
         from new join articles a on a.slug = new.slug and a.language::text = new.language
         where a._status = 'published' group by a.id
         on conflict (article_id, day) do update set views = article_views.views + excluded.views)
       insert into site_views (day, kind, name, views)
       select (now() at time zone 'Asia/Kolkata')::date, split_part(key, '|', 1), split_part(key, '|', 2), value::int
       from jsonb_each_text($2::jsonb)
       on conflict (day, kind, name) do update set views = site_views.views + excluded.views`,
      [JSON.stringify(stories), JSON.stringify(Object.fromEntries(kinds))],
    )
  } catch (error) {
    for (const [key, count] of batch)
      if (waiting.views.size < MOST_WAITING) add(waiting.views, key, count)
    throw error
  }
}

export function pageKind(path: string): 'home' | 'list' | 'page' {
  if (path === '/' || path === '/en/') return 'home'
  return /^\/(en\/)?(category|tag|author|search)\//.test(path) ? 'list' : 'page'
}

/** Fewer views than this say nothing yet. */
const LEAST_VIEWS = 10
export const MOST_READ = 5

/** The stories read most in the last seven days, by our own count. Empty until there are enough. */
export async function mostRead(payload: Payload, language: Language, limit = MOST_READ) {
  const { rows } = await payload.db.pool.query<{ id: number }>(
    `select a.id from article_views v join articles a on a.id = v.article_id
     where v.day > (now() at time zone 'Asia/Kolkata')::date - 7
       and a._status = 'published' and a.language::text = $1
       and a.label::text not in ('sponsored', 'press_release')
     group by a.id having sum(v.views) >= $2
     order by sum(v.views) desc, a.id desc limit $3`,
    [language, LEAST_VIEWS, limit],
  )
  return rows.length >= 3 ? rows.map((row) => row.id) : []
}
