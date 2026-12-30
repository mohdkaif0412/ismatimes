import { isOrigin, type Origin } from '../incoming/origins'

/** Addresses of filtered story lists. The menu, the dashboard and the tabs all use the same ones. */
export type StoryFilter =
  'all' | 'mine' | 'draft' | 'pib' | 'free' | 'in_review' | 'scheduled' | 'published'

export const STORIES = '/admin/collections/articles'
export const NEW_STORY = `${STORIES}/create`

/** Every release that comes from PIB has its address among the sources. */
export const PIB_SITE = 'pib.gov.in/'
/** The tab of UN News had this in its address. Old bookmarks still open the right list. */
const OLD_UN_NEWS = 'news.un.org/'

const STAGES: Record<Exclude<StoryFilter, 'all'>, string[]> = {
  mine: ['draft'],
  draft: ['draft'],
  pib: ['draft'],
  free: ['draft'],
  in_review: ['in_review'],
  scheduled: ['scheduled'],
  published: ['published', 'corrected'],
}

/** In this form Payload keeps its box of filters closed, so that the stories are on the screen at once. */
export function storyList(
  filter: StoryFilter,
  more: { user?: number | string; section?: string; search?: string; source?: Origin | '' } = {},
): string {
  const query = new URLSearchParams()
  let rule = 0
  const add = (field: string, operator: string, value: string) =>
    query.append(`where[and][${rule++}][${field}][${operator}]`, value)
  if (filter !== 'all') {
    const stages = STAGES[filter]
    if (stages.length === 1) add('workflow', 'equals', stages[0])
    else {
      stages.forEach((stage, index) => query.append(`where[and][0][workflow][in][${index}]`, stage))
      rule++
    }
  }
  if (filter === 'mine' && more.user !== undefined) add('createdBy', 'equals', String(more.user))
  if (filter === 'pib') add('sources.url', 'contains', PIB_SITE)
  if (filter === 'free' && more.source) add('origin', 'equals', more.source)
  else if (filter === 'free') add('origin', 'exists', 'true')
  if (more.section) add('section', 'equals', more.section)
  if (more.search) query.set('search', more.search)
  const text = query.toString()
  return text ? `${STORIES}?${text}` : STORIES
}

/** Reads the same address back, so that the right tab and menu line can be marked. */
export function readStoryList(query: URLSearchParams): {
  filter: StoryFilter | null
  section: string
  source: Origin | ''
} {
  let section = ''
  let isMine = false
  let isPib = false
  let isFree = false
  let source: Origin | '' = ''
  const stages: string[] = []
  for (const [key, value] of query) {
    if (key.includes('[section]')) section = value
    if (key.includes('[createdBy]')) isMine = true
    if (key.includes('[sources.url]')) {
      if (value === OLD_UN_NEWS) [isFree, source] = [true, 'un-news']
      else isPib = true
    }
    if (key.includes('[origin]')) {
      isFree = true
      if (isOrigin(value)) source = value
    }
    if (key.includes('[workflow]')) stages.push(value)
  }
  const found = (Object.keys(STAGES) as (keyof typeof STAGES)[]).find(
    (name) =>
      STAGES[name].join() === stages.join() &&
      (name === 'mine') === isMine &&
      (name === 'pib') === isPib &&
      (name === 'free') === isFree,
  )
  return {
    filter: stages.length || isMine || isPib || isFree ? (found ?? null) : 'all',
    section,
    source,
  }
}
