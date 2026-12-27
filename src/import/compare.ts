import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { parseArgs } from 'node:util'

import { env } from '../env'
import { articlePath } from '../lib/paths'
import { plainText, wordCount } from './convert'
import { toCsv } from './csv'
import { OLD_SITE, readMedia, readNewestPosts, readSitemapPaths, type OldPost } from './source'
import { describe } from './story'

const HELP = `
Opens every old address on the new website and writes a report. It changes nothing.

  --site https://…  Where the new website runs (normally SITE_URL)
  --limit 50        Only the newest 50 stories
`

export type Answer = { status: number; finalPath: string; steps: number; html: string }

/** Follows redirects by hand, so that the report can say where an old address leads. */
export async function visit(site: string, address: string): Promise<Answer> {
  let url = new URL(address, site)
  for (let steps = 0; ; steps++) {
    const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(60_000) })
    const next = response.headers.get('location')
    if (response.status >= 300 && response.status < 400 && next && steps < 5) {
      await response.body?.cancel()
      url = new URL(next, url)
      continue
    }
    const isPage = response.headers.get('content-type')?.includes('text/html')
    const html = isPage ? await response.text() : ''
    if (!isPage) await response.body?.cancel()
    return { status: response.status, finalPath: decodeURI(url.pathname), steps, html }
  }
}

type NewsData = { headline?: string; datePublished?: string; image?: string[] }
export function newsData(html: string): NewsData | null {
  for (const [, json] of html.matchAll(/<script type="application\/ld\+json">(.+?)<\/script>/gs)) {
    const data = JSON.parse(json)
    if (/Article$|BlogPosting$/.test(data['@type'])) return data
  }
  return null
}

const words = (html: string) => {
  const story = /<div[^>]*class="[^"]*\bstory\b[^"]*"[^>]*>([\s\S]*?)<\/article>/.exec(html)
  return wordCount(plainText(story?.[1] ?? ''))
}

/** Every difference between an old story and its new page, in plain words. */
export function storyProblems(post: OldPost, answer: Answer): string[] {
  if (answer.status !== 200) return [`status ${answer.status}`]
  const old = describe(post)
  const data = newsData(answer.html)
  if (!data) return ['not a story page']
  const problems = []
  if (data.headline !== old.headline) problems.push('headline differs')
  if (new Date(data.datePublished ?? 0).getTime() !== new Date(old.firstPublishedAt).getTime())
    problems.push('date differs')
  const hasPhoto = data.image?.some((url) => url.includes('/api/media/'))
  if (post.featured_media && !hasPhoto) problems.push('main photo is missing')
  if (old.slug && answer.finalPath !== articlePath({ slug: old.slug, language: old.language }))
    problems.push(`leads to ${answer.finalPath}`)
  return problems
}

/** Eight at a time: enough to be quick, and gentle on a small server. */
async function each<T, R>(items: T[], work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = []
  let next = 0
  const worker = async () => {
    for (let index = next++; index < items.length; index = next++) {
      results[index] = await work(items[index])
      if (index && index % 500 === 0) console.log(`  ${index} of ${items.length}`)
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker))
  return results
}

export async function script() {
  const { values } = parseArgs({
    args: process.argv.slice(process.argv.indexOf('compare-sites') + 1),
    options: {
      site: { type: 'string' },
      limit: { type: 'string' },
      help: { type: 'boolean' },
    },
  })
  if (values.help) {
    console.log(HELP)
    process.exit(0)
  }
  const site = values.site ?? env.SITE_URL
  if (new URL(site).host === new URL(OLD_SITE).host && !values.site) {
    throw new Error('Give the address of the new website with --site')
  }
  const posts = await readNewestPosts(values.limit ? Number(values.limit) : undefined)
  console.log(`Stories: ${posts.length}`)
  const stories = await each(posts, async (post) => {
    const address = new URL(post.link)
    // Three old stories have no address, only a number.
    if (address.search || address.pathname === '/') {
      return ['story', post.link, '', '', describe(post).headline, post.date, '', '', '', 'had no address of its own on the old site'] // prettier-ignore
    }
    const answer = await visit(site, address.pathname)
    const oldWords = wordCount(plainText(post.content.rendered))
    const data = newsData(answer.html)
    return [
      'story', decodeURI(address.pathname), answer.status, answer.finalPath, describe(post).headline, post.date,
      oldWords, words(answer.html), data?.image?.length ? 'yes' : 'no', storyProblems(post, answer).join('; '),
    ] // prettier-ignore
  })

  const photoIds = [...new Set(posts.map((post) => post.featured_media).filter(Boolean))]
  const photos = await readMedia(photoIds)
  console.log(`Main photos: ${photos.length}`)
  const pictures = await each(photos, async (photo) => {
    const answer = await visit(site, new URL(photo.source_url).pathname)
    return ['photo', new URL(photo.source_url).pathname, answer.status, answer.finalPath, '', '', '', '', '', answer.status === 200 ? '' : `status ${answer.status}`] // prettier-ignore
  })

  const lists = await readSitemapPaths()
  console.log(`Sections, pages, authors, web stories and topics: ${lists.length}`)
  const others = await each(lists, async ({ kind, path: address }) => {
    const answer = await visit(site, address)
    const isHome = answer.finalPath === '/' && address !== '/'
    const note = isHome ? 'leads to the homepage' : answer.status === 200 ? '' : `status ${answer.status}` // prettier-ignore
    return [kind, address, answer.status, answer.finalPath, '', '', '', '', '', note]
  })

  const rows = [...stories, ...pictures, ...others]
  const folder = path.resolve('import-reports')
  await mkdir(folder, { recursive: true })
  const file = path.join(folder, 'compare-sites.csv')
  const header = ['kind', 'old_address', 'status', 'leads_to', 'headline', 'date', 'words_old', 'words_new', 'photo', 'check_this'] // prettier-ignore
  await writeFile(file, toCsv(header, rows))
  for (const kind of new Set(rows.map(([name]) => name))) {
    const own = rows.filter(([name]) => name === kind)
    console.log(`${kind}: ${own.length}, without a remark ${own.filter((row) => !row[9]).length}`)
  }
  console.log(`Report: ${file}`)
  process.exit(0)
}
