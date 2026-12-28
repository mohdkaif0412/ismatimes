import sharp from 'sharp'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { GET as oldPhoto } from '@/app/wp-content/uploads/[...path]/route'
import { importStories, type Source } from '@/import/importer'
import type { OldMedia, OldPost } from '@/import/source'

import { bodyText, openNewsroom, photoFile, type Newsroom } from './newsroom'

let room: Newsroom
let downloads = 0
let photo: Buffer
const uploads = 'https://ismatimes.com/wp-content/uploads/2025/06'
const media: OldMedia[] = [
  { id: 1, source_url: `${uploads}/lead-scaled.jpg`, alt_text: '', mime_type: 'image/jpeg', caption: { rendered: '' } },
  { id: 2, source_url: `${uploads}/body.jpg`, alt_text: 'पुल', mime_type: 'image/jpeg', caption: { rendered: '<p>पुल का उद्घाटन</p>' } },
  { id: 3, source_url: `${uploads}/old.gif`, alt_text: '', mime_type: 'image/gif', caption: { rendered: '' } },
] // prettier-ignore
const source: Source = {
  readMedia: async (ids) => media.filter(({ id }) => ids.includes(id)),
  readFile: async (url) => {
    downloads++
    if (url.endsWith('.gif')) return sharp(photo).gif().toBuffer()
    return photo
  },
}
const post = (id: number, extra: Partial<OldPost> = {}): OldPost => ({
  id,
  date: '2025-06-14T23:30:00',
  modified: '2025-06-14T23:30:00',
  slug: `old-story-${id}`,
  link: `https://ismatimes.com/${extra.slug ?? `old-story-${id}`}/`,
  title: { rendered: 'पुरानी खबर &amp; फ़ोटो' },
  excerpt: { rendered: '<p>पुराना सारांश</p>' },
  content: { rendered: '<p>पहला पैराग्राफ़</p><p><img class="wp-image-2" src="b.jpg"></p>' },
  featured_media: 1,
  categories: [3],
  tags: [],
  ...extra,
})
const run = (posts: OldPost[], options = {}) => importStories(room.payload, posts, source, options)
const count = async (collection: 'articles' | 'media' | 'old-site') =>
  (await room.payload.count({ collection })).totalDocs
const bySlug = async (slug: string) =>
  (await room.payload.find({ collection: 'articles', where: { slug: { equals: slug } }, depth: 0 }))
    .docs[0]
const redirectFrom = async (from: string) =>
  (await room.payload.find({ collection: 'redirects', where: { from: { equals: from } } })).docs[0]
    ?.to

beforeAll(async () => {
  room = await openNewsroom()
  photo = (await photoFile()).data
  await room.payload.create({
    collection: 'authors',
    data: { slug: 'isma-times-desk', name: 'ISMA TIMES डेस्क', nameEnglish: 'ISMA TIMES Desk' },
  })
}, 60_000)
afterAll(() => room.payload.destroy())

it('a dry run saves nothing and downloads nothing', async () => {
  const [line] = await run([post(1)], { dryRun: true })
  expect(line).toMatchObject({
    outcome: 'new',
    newAddress: '/old-story-1/',
    oldWords: 2,
    newWords: 2,
  })
  expect([await count('articles'), await count('old-site'), downloads]).toEqual([0, 0, 0])
})

it('copies a story with its old date, even without alt text or credit', async () => {
  const [line] = await run([post(1)])
  expect(line).toMatchObject({ outcome: 'new', photos: 2 })
  const json = (await room.asVisitor((await bySlug('old-story-1')).id))!
  expect(json).toMatchObject({
    headline: 'पुरानी खबर & फ़ोटो',
    summary: 'पुराना सारांश',
    // 11:30 pm in India is 6 pm in universal time.
    firstPublishedAt: '2025-06-14T18:00:00.000Z',
    language: 'hi',
    label: 'news',
  })
  expect((json.authors![0] as { slug: string }).slug).toBe('isma-times-desk')
  expect((json.section as { slug: string }).slug).toBe('india')
  expect(json.meaningfullyUpdatedAt).toBeFalsy()
})

it('running again changes nothing and makes no copies', async () => {
  const before = [await count('articles'), await count('media'), downloads]
  expect((await run([post(1), post(1)])).map((line) => line.outcome)).toEqual([
    'unchanged',
    'unchanged',
  ])
  expect([await count('articles'), await count('media'), downloads]).toEqual(before)

  // The dry run must say the same, or the owner fears changes that will not happen.
  const [dry] = await run([post(1)], { dryRun: true })
  expect(dry.outcome).toBe('unchanged')
})

it('takes over a change on the old site, until somebody edits the story here', async () => {
  const changed = post(1, { content: { rendered: '<p>सुधरा हुआ</p>' } })
  expect((await run([changed]))[0].outcome).toBe('updated')
  const story = await bySlug('old-story-1')
  expect(JSON.stringify(story.body)).toContain('सुधरा हुआ')
  expect(story.firstPublishedAt).toBe('2025-06-14T18:00:00.000Z')

  await room.save('editor', story.id, { body: bodyText('संपादक का सुधार') })
  expect((await run([post(1)]))[0].outcome).toBe('edited_here')
  expect(JSON.stringify((await room.latest(story.id)).body)).toContain('संपादक का सुधार')
})

it('never brings back a story that an editor removed', async () => {
  await run([post(2)])
  const { id } = await bySlug('old-story-2')
  await room.step('editor', id, 'remove', { note: 'गलत' })
  expect((await run([post(2, { title: { rendered: 'नया' } })]))[0].outcome).toBe('edited_here')
  expect(await room.visitorSees(id)).toBe(false)
})

it('moves English stories to /en/ and keeps old Hindi, number and empty addresses working', async () => {
  const english = {
    title: { rendered: 'Old news' },
    content: { rendered: '<p>English text here</p>' },
  }
  const lines = await run([
    post(3, { ...english, slug: 'english-story' }),
    post(4, { slug: encodeURIComponent('गया-की-खबर').toLowerCase() }),
    post(5, { slug: '2025' }),
    post(6, { ...english, slug: encodeURIComponent('seizes-₹10-crore') }),
    post(7, { slug: '', link: 'https://ismatimes.com/' }),
  ])
  expect(lines.map((line) => line.outcome)).toEqual(Array(5).fill('new'))
  expect(lines.map((line) => line.newAddress)).toEqual([
    '/en/english-story/', '/गया-की-खबर/', '/2025/', '/en/seizes-10-crore/', '/purani-khabar-foto/',
  ]) // prettier-ignore
  expect(await redirectFrom('/english-story/')).toBe('/en/english-story/')
  expect(await redirectFrom('/seizes-₹10-crore/')).toBe('/en/seizes-10-crore/')
  expect(await redirectFrom('/2025/')).toBeUndefined()
  expect((await run([post(7, { slug: '', link: 'https://ismatimes.com/' })]))[0].outcome).toBe(
    'unchanged',
  )
})

it('a broken story is reported, leaves nothing half-saved, and does not stop the others', async () => {
  const before = [await count('articles'), await count('old-site')]
  const lines = await run([
    post(8, { featured_media: 99 }),
    post(9, { slug: 'about-us' }),
    post(10),
  ])
  expect(lines.map((line) => line.outcome)).toEqual(['failed', 'failed', 'new'])
  expect(lines[0].notes.join()).toContain('photo 99 is missing')
  expect([await count('articles'), await count('old-site')]).toEqual(before.map((n) => n + 1))
})

it('old photo addresses, in every WordPress size, lead to our copy', async () => {
  const open = (path: string) => oldPhoto(new Request(`http://localhost:3401${path}`))
  for (const name of ['lead-scaled.jpg', 'lead.jpg', 'lead-300x200.jpg', 'body-1024x576.jpg']) {
    const response = await open(`/wp-content/uploads/2025/06/${name}`)
    expect(response.status, name).toBe(301)
    expect(response.headers.get('Location')).toMatch(
      /^http:\/\/localhost:3401\/api\/media\/file\/.+\.webp$/,
    )
  }
  expect((await open('/wp-content/uploads/2025/06/unknown.jpg')).status).toBe(404)
})

it('an old GIF becomes a still picture', async () => {
  expect((await run([post(11, { featured_media: 3 })]))[0].outcome).toBe('new')
  const { leadImage } = await bySlug('old-story-11')
  const copy = await room.payload.findByID({ collection: 'media', id: leadImage as number })
  expect(copy.mimeType).toBe('image/png')
})

it('a web request cannot use the import rules or see the import records', async () => {
  const story = await room.draft('editor', { summary: '' })
  const { status } = await room.publish('editor', story.id, {
    context: { articleImport: { firstPublishedAt: '2020-01-01T00:00:00Z' } },
  })
  expect(status).toBe(400)
  expect((await room.api('editor', 'GET', '/old-site')).status).toBe(403)
  expect((await room.api('admin', 'POST', '/old-site', { key: 'x' })).status).toBe(403)
})
