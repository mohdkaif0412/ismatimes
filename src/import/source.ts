import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'

/** The old WordPress site. Everything here only reads: there is no code that could write to it. */
export const OLD_SITE = 'https://ismatimes.com'

export type OldPost = {
  id: number
  date: string
  modified: string
  slug: string
  link: string
  title: { rendered: string }
  content: { rendered: string }
  excerpt: { rendered: string }
  featured_media: number
  categories: number[]
  tags: number[]
}
export type OldMedia = {
  id: number
  source_url: string
  alt_text: string
  mime_type: string
  caption: { rendered: string }
}
export type OldTag = { id: number; name: string; slug: string; count: number }

const POST_FIELDS =
  'id,date,modified,slug,link,title,content,excerpt,featured_media,categories,tags'
const PAUSE = 400
let last: Promise<unknown> = Promise.resolve()

/** One request at a time, with a pause between them, so the live site never notices. */
async function gently(url: string): Promise<Response> {
  const turn = last.then(() => new Promise((resolve) => setTimeout(resolve, PAUSE)))
  let done = () => {}
  last = turn.then(() => new Promise<void>((resolve) => (done = resolve)))
  await turn
  try {
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await fetch(url, {
          headers: { 'User-Agent': 'news-import/1.0' },
          signal: AbortSignal.timeout(60_000),
        })
        if (response.status < 500 && response.status !== 429) return response
        throw new Error(`Status ${response.status}`)
      } catch (error) {
        if (attempt === 3) throw new Error(`Could not read ${url}: ${String(error)}`)
        await new Promise((resolve) => setTimeout(resolve, attempt * 3_000))
      }
    }
  } finally {
    done()
  }
}

async function api<T>(route: string, query: Record<string, string>) {
  const url = `${OLD_SITE}/wp-json/wp/v2/${route}?${new URLSearchParams(query)}`
  const response = await gently(url)
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  return {
    items: (await response.json()) as T[],
    pages: Number(response.headers.get('x-wp-totalpages') ?? 1),
  }
}

async function byIds<T>(route: string, ids: number[], fields: string) {
  const all: T[] = []
  for (let i = 0; i < ids.length; i += 100) {
    const include = ids.slice(i, i + 100).join(',')
    all.push(...(await api<T>(route, { include, per_page: '100', _fields: fields })).items)
  }
  return all
}

export const readPosts = (ids: number[]) => byIds<OldPost>('posts', ids, POST_FIELDS)

export async function readNewestPosts(limit = Infinity) {
  const posts: OldPost[] = []
  const size = Math.min(100, limit)
  for (let page = 1, pages = 1; page <= pages && posts.length < limit; page++) {
    const result = await api<OldPost>('posts', {
      per_page: String(size),
      page: String(page),
      _fields: POST_FIELDS,
    })
    posts.push(...result.items)
    pages = result.pages
  }
  // A story published while we read can move another one to the next page, so drop doubles.
  return [...new Map(posts.map((post) => [post.id, post])).values()].slice(0, limit)
}

export const readMedia = (ids: number[]) =>
  byIds<OldMedia>('media', ids, 'id,source_url,alt_text,mime_type,caption')

export async function readTags(minimum: number) {
  const tags: OldTag[] = []
  for (let page = 1; ; page++) {
    const { items, pages } = await api<OldTag>('tags', {
      per_page: '100',
      page: String(page),
      orderby: 'count',
      order: 'desc',
      _fields: 'id,name,slug,count',
    })
    tags.push(...items.filter((tag) => tag.count >= minimum))
    if (page >= pages || items.some((tag) => tag.count < minimum)) return tags
  }
}

export async function readFileFromOldSite(url: string): Promise<Buffer> {
  if (!url.startsWith(`${OLD_SITE}/wp-content/uploads/`))
    throw new Error(`Not a site photo: ${url}`)
  const response = await gently(url)
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  return Buffer.from(await response.arrayBuffer())
}

/** Stories saved earlier as posts_*.json files, to work without the live site. */
export async function readSavedPosts(folder: string): Promise<OldPost[]> {
  const names = (await readdir(folder)).filter((name) => /^posts_\d+\.json$/.test(name))
  const files = await Promise.all(names.map((name) => readFile(path.join(folder, name), 'utf8')))
  return files.flatMap((text) => JSON.parse(text) as OldPost[]).sort((a, b) => b.id - a.id)
}

/** Every old address that is not a story: sections, pages, authors, web stories and tags. */
export async function readSitemapPaths() {
  const locations = async (url: string) =>
    [...(await (await gently(url)).text()).matchAll(/<loc>(?:<!\[CDATA\[)?\s*([^<\]\s]+)/g)].map(
      ([, address]) => address,
    )
  const paths: { kind: string; path: string }[] = []
  for (const map of await locations(`${OLD_SITE}/sitemap_index.xml`)) {
    const kind = /\/([a-z_-]+?)-sitemap\d*\.xml$/.exec(map)?.[1]
    if (!kind || kind === 'post') continue
    for (const address of await locations(map)) {
      if (/\.(jpe?g|png|webp|gif)$/i.test(address)) continue
      paths.push({ kind: kind.replace('post_', ''), path: new URL(address).pathname })
    }
  }
  return paths
}
