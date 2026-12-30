/** Addresses of filtered story lists. The menu, the dashboard and the tabs all use the same ones. */
export type StoryFilter =
  'all' | 'mine' | 'draft' | 'pib' | 'un_news' | 'in_review' | 'scheduled' | 'published'

export const STORIES = '/admin/collections/articles'
export const NEW_STORY = `${STORIES}/create`

/** Every release that comes from PIB has its address among the sources. */
export const PIB_SITE = 'pib.gov.in/'
/** The same for every story of UN News. */
export const UN_NEWS_SITE = 'news.un.org/'

const SITES: Partial<Record<StoryFilter, string>> = { pib: PIB_SITE, un_news: UN_NEWS_SITE }

const STAGES: Record<Exclude<StoryFilter, 'all'>, string[]> = {
  mine: ['draft'],
  draft: ['draft'],
  pib: ['draft'],
  un_news: ['draft'],
  in_review: ['in_review'],
  scheduled: ['scheduled'],
  published: ['published', 'corrected'],
}

/** In this form Payload keeps its box of filters closed, so that the stories are on the screen at once. */
export function storyList(
  filter: StoryFilter,
  more: { user?: number | string; section?: string; search?: string } = {},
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
  const site = SITES[filter]
  if (site) add('sources.url', 'contains', site)
  if (more.section) add('section', 'equals', more.section)
  if (more.search) query.set('search', more.search)
  const text = query.toString()
  return text ? `${STORIES}?${text}` : STORIES
}

/** Reads the same address back, so that the right tab and menu line can be marked. */
export function readStoryList(query: URLSearchParams): {
  filter: StoryFilter | null
  section: string
} {
  let section = ''
  let isMine = false
  let site: string | undefined
  const stages: string[] = []
  for (const [key, value] of query) {
    if (key.includes('[section]')) section = value
    if (key.includes('[createdBy]')) isMine = true
    if (key.includes('[sources.url]')) site = value
    if (key.includes('[workflow]')) stages.push(value)
  }
  const found = (Object.keys(STAGES) as (keyof typeof STAGES)[]).find(
    (name) =>
      STAGES[name].join() === stages.join() && (name === 'mine') === isMine && SITES[name] === site,
  )
  return { filter: stages.length || isMine || site ? (found ?? null) : 'all', section }
}
