import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { createLocalReq, getPayload, type Payload, type SanitizedConfig } from 'payload'

import { env } from '../env'
import { topicPath } from '../lib/paths'
import { addRedirect } from '../lib/redirects'
import { idOf, idsOf } from '../lib/relation'
import { cleanSlug, slugFromHeadline } from '../lib/slug'
import type { Article } from '../payload-types'
import { finishRefresh } from '../site/refresh'
import type { ArticleContext } from '../workflow/article-hooks'
import { findByline, nameKey, repeatedNames } from './byline'
import { linesOf } from './convert'
import { fromCsv } from './csv'
import { savedState } from './importer'
import { readNewestPosts, readTags, type OldPost, type OldTag } from './source'

const HELP = `
Puts the rows into action that a person approved by writing "yes" in the first column of
reporters.csv, sections.csv and tags.csv in the folder import-reports.

  --go              Save the changes. Without it you only see what would happen.
  --try-sections    Only on your own computer: act as if every row of sections.csv was approved
`
const MOST_TOPICS = 5

export type Row = Record<string, string>
export type Lists = { reporters: Row[]; sections: Row[]; tags: Row[] }
export const isApproved = (row: Row) => /^(yes|y|ok|x|1|हाँ|हां)$/i.test(row.approve?.trim() ?? '')

/** What the approved lists say about each old story. Saves nothing. */
export function planStories(posts: OldPost[], tags: OldTag[], lists: Lists) {
  const reporters = lists.reporters.filter(isApproved)
  const names = new Map<string, string>()
  for (const row of reporters) {
    for (const spelling of row.spellings.split('|')) names.set(nameKey(spelling), row.name_english)
  }
  const places = new Map(lists.sections.filter(isApproved).map((row) => [row.old_id, row]))
  // Old tag address -> address of the topic it becomes.
  const kept = new Set(
    lists.tags.filter((row) => isApproved(row) && row.keep_merge_remove === 'keep').map((r) => r.old_slug),
  ) // prettier-ignore
  const topicOf = new Map([...kept].map((slug) => [slug, slug]))
  for (const row of lists.tags) {
    if (isApproved(row) && row.keep_merge_remove === 'merge' && kept.has(row.merge_into)) {
      topicOf.set(row.old_slug, row.merge_into)
    }
  }
  const tagById = new Map(tags.map((tag) => [tag.id, tag]))
  const texts = posts.map((post) => linesOf(post.content.rendered))
  const known = repeatedNames(texts)

  const stories = posts.map((post, index) => {
    const byline = names.size ? findByline(texts[index], known) : null
    const place = places.get(String(post.id))
    const topics = post.tags
      .flatMap((id) => tagById.get(id) ?? [])
      .sort((a, b) => b.count - a.count)
      .flatMap((tag) => topicOf.get(tag.slug) ?? [])
    return {
      oldId: post.id,
      // A sender of a press release did not report it.
      authors: byline && !byline.sender ? unique(byline.names.flatMap((n) => names.get(nameKey(n)) ?? [])) : [],
      section: place?.new_section || null,
      district: place?.new_district || null,
      topics: unique(topics).slice(0, MOST_TOPICS),
    } // prettier-ignore
  })
  return { stories, reporters, topicOf }
}
const unique = <T>(items: T[]) => [...new Set(items)]

export async function applyLists(payload: Payload, posts: OldPost[], tags: OldTag[], lists: Lists) {
  const plan = planStories(posts, tags, lists)
  const req = await createLocalReq({}, payload)
  const idsBySlug = async (collection: 'sections' | 'districts' | 'topics' | 'authors') =>
    new Map(
      (await payload.find({ collection, pagination: false, depth: 0 })).docs.map((doc) => [
        doc.slug,
        doc.id,
      ]),
    )

  const authors = await idsBySlug('authors')
  const authorSlug = (name: string) => slugFromHeadline(name)
  for (const row of plan.reporters) {
    const slug = authorSlug(row.name_english)
    if (authors.has(slug)) continue
    const data = { name: row.name_hindi, nameEnglish: row.name_english, slug }
    authors.set(slug, (await payload.create({ collection: 'authors', data, req })).id)
  }

  const topics = await idsBySlug('topics')
  const tagName = new Map(lists.tags.map((row) => [row.old_slug, row.tag]))
  const decode = (slug: string) => cleanSlug(slug)
  for (const [from, to] of plan.topicOf) {
    const slug = decode(to)
    if (!topics.has(slug)) {
      const data = { name: tagName.get(to)!, slug }
      topics.set(slug, (await payload.create({ collection: 'topics', data, req })).id)
    }
    if (from !== to) await addRedirect(req, topicPath(decode(from)), topicPath(slug))
  }

  const [sections, districts] = [await idsBySlug('sections'), await idsBySlug('districts')]
  const result = { changed: 0, same: 0, editedHere: 0, notImported: 0 }
  const { docs: records } = await payload.find({
    collection: 'old-site',
    where: { key: { like: 'post-' } },
    pagination: false,
    depth: 0,
  })
  const recordByKey = new Map(records.map((record) => [record.key, record]))
  for (const story of plan.stories) {
    const record = recordByKey.get(`post-${story.oldId}`)
    const id = idOf(record?.article)
    if (!record || !id) {
      result.notImported++
      continue
    }
    const now = await payload.findByID({ collection: 'articles', id, draft: true, depth: 0, req })
    if (savedState(now) !== record.savedHash) {
      result.editedHere++
      continue
    }
    const data: Partial<Article> = {}
    const authorIds = story.authors.map((name) => authors.get(authorSlug(name))!)
    if (authorIds.length && String(authorIds) !== String(idsOf(now.authors)))
      data.authors = authorIds
    const section = story.section && sections.get(story.section)
    const district = (story.district && districts.get(story.district)) || null
    if (section && (section !== idOf(now.section) || district !== (idOf(now.district) ?? null))) {
      Object.assign(data, { section, district })
    }
    const topicIds = story.topics.map((slug) => topics.get(decode(slug))!)
    if (topicIds.length && String(topicIds) !== String(idsOf(now.topics))) data.topics = topicIds
    if (!Object.keys(data).length) {
      result.same++
      continue
    }
    const context = {
      articleImport: { firstPublishedAt: now.firstPublishedAt! },
    } satisfies ArticleContext
    await payload.update({
      collection: 'articles',
      id,
      data: { ...data, _status: 'published' },
      depth: 0,
      context,
    })
    const saved = await payload.findByID({ collection: 'articles', id, draft: true, depth: 0 })
    await payload.update({
      collection: 'old-site',
      id: record.id,
      data: { savedHash: savedState(saved) },
    })
    result.changed++
    if (result.changed % 100 === 0) console.log(`${result.changed} stories changed`)
  }
  return result
}

export async function script(config: SanitizedConfig) {
  const { values } = parseArgs({
    args: process.argv.slice(process.argv.indexOf('approved-lists') + 1),
    options: {
      go: { type: 'boolean' },
      'try-sections': { type: 'boolean' },
      help: { type: 'boolean' },
    },
  })
  if (values.help) {
    console.log(HELP)
    process.exit(0)
  }
  const read = async (name: string) =>
    fromCsv(await readFile(path.resolve('import-reports', `${name}.csv`), 'utf8'))
  const lists: Lists = {
    reporters: await read('reporters'),
    sections: await read('sections'),
    tags: await read('tags'),
  }
  if (values['try-sections']) {
    if (env.APP_ENV !== 'development') throw new Error('Only on your own computer')
    lists.sections = lists.sections.map((row) => ({ ...row, approve: 'yes' }))
    lists.reporters = []
    lists.tags = []
  }
  const count = (rows: Row[]) => rows.filter(isApproved).length
  console.log(
    `Approved: ${count(lists.reporters)} reporters, ${count(lists.sections)} sections, ${count(lists.tags)} tags.`,
  )
  if (!Object.values(lists).some(count)) {
    console.log('Nothing is approved yet. Write "yes" in the first column of the rows you accept.')
    process.exit(0)
  }
  const posts = await readNewestPosts()
  const tags = count(lists.tags) ? await readTags(1) : []
  if (!values.go) {
    const { stories } = planStories(posts, tags, lists)
    const having = (key: 'authors' | 'section' | 'topics') =>
      stories.filter((story) => story[key]?.length).length
    console.log(
      `Stories that would get a reporter: ${having('authors')}, a new section: ${having('section')}, topics: ${having('topics')}.\n` +
        'Nothing was saved. Add --go to save.',
    )
    process.exit(0)
  }
  const payload = await getPayload({ config })
  console.log(await applyLists(payload, posts, tags, lists))
  await finishRefresh()
  await payload.destroy()
  process.exit(0)
}
