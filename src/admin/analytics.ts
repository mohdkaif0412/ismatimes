import type { Payload } from 'payload'

export const PERIODS = [7, 30, 90] as const
export type Period = (typeof PERIODS)[number]
export const readPeriod = (value: unknown): Period =>
  PERIODS.find((days) => String(days) === value) ?? 30

export type Count = { name: string; views: number }
export type TopStory = { id: number; headline: string; section: string | null; views: number }
export type Readership = {
  days: { day: string; views: number }[]
  total: number
  /** Null when we were not counting yet for the whole earlier period. */
  before: number | null
  sources: Count[]
  devices: Count[]
  sections: Count[]
  top: TopStory[]
}

const TODAY = `(now() at time zone 'Asia/Kolkata')::date`

/** Real numbers only, from our own count. Every query covers the same days, so they agree. */
export async function readReadership(payload: Payload, period: Period): Promise<Readership> {
  const ask = async <T>(sql: string) => (await payload.db.pool.query(sql, [period])).rows as T[]
  const [days, [earlier], kinds, sections, top] = await Promise.all([
    // Every view is counted once under its device, so the devices add up to all views.
    ask<Readership['days'][number]>(
      `select to_char(d, 'YYYY-MM-DD') as day, coalesce(sum(v.views), 0)::int as views
       from generate_series(${TODAY} - ($1::int - 1), ${TODAY}, interval '1 day') d
       left join site_views v on v.day = d::date and v.kind = 'device'
       group by d order by d`,
    ),
    ask<{ views: number; complete: boolean | null }>(
      `select coalesce(sum(views) filter (where day > ${TODAY} - 2 * $1::int and day <= ${TODAY} - $1::int), 0)::int as views,
              min(day) <= ${TODAY} - 2 * $1::int + 1 as complete
       from site_views where kind = 'device'`,
    ),
    ask<Count & { kind: string }>(
      `select kind, name, sum(views)::int as views from site_views
       where kind in ('source', 'device') and day > ${TODAY} - $1::int
       group by kind, name order by views desc, name`,
    ),
    ask<Count>(
      `select s.slug as name, sum(v.views)::int as views
       from article_views v join articles a on a.id = v.article_id join sections s on s.id = a.section_id
       where v.day > ${TODAY} - $1::int group by s.slug order by views desc, s.slug limit 8`,
    ),
    ask<TopStory>(
      `select a.id, a.headline, s.slug as section, sum(v.views)::int as views
       from article_views v join articles a on a.id = v.article_id left join sections s on s.id = a.section_id
       where v.day > ${TODAY} - $1::int group by a.id, s.slug order by views desc, a.id desc limit 8`,
    ),
  ])
  const only = (kind: string) =>
    kinds.filter((row) => row.kind === kind).map(({ name, views }) => ({ name, views }))
  return {
    days,
    total: days.reduce((sum, { views }) => sum + views, 0),
    before: earlier.complete ? earlier.views : null,
    sources: only('source'),
    devices: only('device'),
    sections,
    top,
  }
}

/** +12 means twelve percent more than before. Null when there is nothing fair to compare with. */
export const change = (now: number, before: number | null) =>
  before ? Math.round(((now - before) / before) * 100) : null

/** Clean steps for the axis: 0, 50, 100 instead of 0, 37, 74. */
export function axisSteps(most: number): number[] {
  const rough = Math.max(most, 4) / 4
  const size = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((times) => times * size).find((value) => value >= rough)!
  const steps = [0]
  while (steps.at(-1)! < most || steps.length < 2) steps.push(steps.at(-1)! + step)
  return steps
}
