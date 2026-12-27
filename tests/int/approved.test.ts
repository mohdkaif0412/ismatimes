import { beforeAll, expect, it } from 'vitest'

import { applyLists, type Lists } from '@/import/approved'
import { newsData, storyProblems } from '@/import/compare'
import { fromCsv, toCsv } from '@/import/csv'
import { savedState } from '@/import/importer'
import type { OldPost, OldTag } from '@/import/source'
import { openNewsroom, type Newsroom } from './newsroom'

const post = (id: number, slug: string, text: string, tags: number[] = []): OldPost => ({
  id, slug, tags, categories: [3], featured_media: 0,
  date: '2026-05-01T10:00:00', modified: '2026-05-01T10:00:00',
  link: `https://ismatimes.com/${slug}/`,
  title: { rendered: `खबर ${id}` }, excerpt: { rendered: '' }, content: { rendered: text },
}) // prettier-ignore

const posts = [
  post(1, 'ek', '<p>बात एक।</p><p>रिपोर्ट: अजय कुमार पाण्डेय</p>', [11, 12, 13]),
  post(2, 'do', '<p>बात दो।</p><p>रिपोर्ट: Ajay Kumar Pandey</p>', [12]),
  post(3, 'teen', '<p>बात तीन।</p><p>प्रेषक: अजय कुमार पाण्डेय</p>'),
  post(4, 'char', '<p>बात चार।</p><p>रिपोर्ट: कोई और</p>', [13]),
]
const tags: OldTag[] = [
  { id: 11, name: 'गया समाचार', slug: 'gaya-news', count: 9 },
  { id: 12, name: 'gaya', slug: 'gaya', count: 2 },
  { id: 13, name: 'x', slug: 'x', count: 1 },
]
const lists: Lists = {
  reporters: [
    { approve: 'yes', name_hindi: 'अजय कुमार पाण्डेय', name_english: 'Ajay Kumar Pandey', spellings: 'अजय कुमार पाण्डेय | Ajay Kumar Pandey' },
    { approve: '', name_hindi: 'कोई और', name_english: 'Koi Aur', spellings: 'कोई और' },
  ],
  sections: [
    { approve: 'हाँ', old_id: '1', new_section: 'bihar', new_district: 'gaya' },
    { approve: 'no', old_id: '2', new_section: 'bihar', new_district: 'gaya' },
  ],
  tags: [
    { approve: 'yes', tag: 'गया समाचार', old_slug: 'gaya-news', keep_merge_remove: 'keep', merge_into: '' },
    { approve: 'yes', tag: 'gaya', old_slug: 'gaya', keep_merge_remove: 'merge', merge_into: 'gaya-news' },
    { approve: 'yes', tag: 'x', old_slug: 'x', keep_merge_remove: 'remove', merge_into: '' },
  ],
} // prettier-ignore

let room: Newsroom
const ids: number[] = []
beforeAll(async () => {
  room = await openNewsroom()
  for (const { id, slug } of posts) {
    const story = await room.draft('editor', { slug, section: room.india.id })
    await room.publish('editor', story.id)
    ids.push(story.id)
    const saved = await room.payload.findByID({ collection: 'articles', id: story.id, depth: 0 })
    await room.payload.create({
      collection: 'old-site',
      data: { key: `post-${id}`, article: story.id, savedHash: savedState(saved) },
    })
  }
  // A person changed story 4 after the import, so it belongs to that person now.
  await room.publish('editor', ids[3], { headline: 'बदली हुई हेडलाइन' })
}, 30_000)

it('applies only what was approved, and nothing the second time', async () => {
  expect(await applyLists(room.payload, posts, tags, lists)).toEqual({
    changed: 2,
    same: 1,
    editedHere: 1,
    notImported: 0,
  })
  const read = (id: number) => room.payload.findByID({ collection: 'articles', id, depth: 1 })
  const [one, two, three] = await Promise.all(ids.map(read))
  const names = (story: typeof one) =>
    story.authors!.map((author) => (author as { nameEnglish: string }).nameEnglish)
  expect([names(one), names(two), names(three)]).toEqual([['Ajay Kumar Pandey'], ['Ajay Kumar Pandey'], ['Desk']]) // prettier-ignore
  expect(one.section).toMatchObject({ slug: 'bihar' })
  expect(one.district).toMatchObject({ slug: 'gaya' })
  expect(two.section).toMatchObject({ slug: 'india' })
  expect(one.topics).toMatchObject([{ slug: 'gaya-news', name: 'गया समाचार' }])
  expect(two.topics).toHaveLength(1)
  expect(one._status).toBe('published')

  const { docs } = await room.payload.find({ collection: 'redirects', where: { from: { equals: '/tag/gaya/' } } }) // prettier-ignore
  expect(docs[0].to).toBe('/tag/gaya-news/')
  expect((await room.payload.count({ collection: 'authors' })).totalDocs).toBe(2)
  expect((await applyLists(room.payload, posts, tags, lists)).changed).toBe(0)
})

it('reads its own lists back, also with commas, quotes and formula signs', () => {
  const text = toCsv(['a', 'b'], [['एक, "दो"', '=1+1'], ['', 'तीन\nलाइन']]) // prettier-ignore
  expect(fromCsv(text)).toEqual([{ a: 'एक, "दो"', b: '=1+1' }, { a: '', b: 'तीन\nलाइन' }]) // prettier-ignore
  expect(fromCsv('approve,name\r\nyes,राम\r\n')).toEqual([{ approve: 'yes', name: 'राम' }])
})

it('the comparison notices what differs', () => {
  const html = (data: object) =>
    `<script type="application/ld+json">${JSON.stringify({ '@type': 'NewsArticle', ...data })}</script>`
  const answer = (data: object) => ({ status: 200, finalPath: '/ek/', steps: 0, html: html(data) })
  const good = { headline: 'खबर 1', datePublished: '2026-05-01T10:00:00+05:30' }
  expect(newsData(html(good))?.headline).toBe('खबर 1')
  expect(storyProblems(posts[0], answer(good))).toEqual([])
  expect(storyProblems(posts[0], answer({ ...good, headline: 'और' }))).toEqual(['headline differs'])
  expect(storyProblems(posts[0], answer({ ...good, datePublished: '2026-05-02' }))).toEqual(['date differs']) // prettier-ignore
  expect(storyProblems(posts[0], { ...answer(good), finalPath: '/' })).toEqual(['leads to /'])
  expect(storyProblems(posts[0], { ...answer(good), status: 404 })).toEqual(['status 404'])
})
