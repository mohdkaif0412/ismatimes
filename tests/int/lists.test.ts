import { beforeAll, describe, expect, it } from 'vitest'

import { pageNumbers } from '@/components/site/Pages'
import { readList, readListPath, sectionWhere } from '@/site/lists'
import { openPages, readPage } from '@/site/pages'
import {
  AI_TRAINING_ROBOTS,
  WELCOME_ROBOTS,
  feed,
  indianTime,
  newsSitemap,
  robotsText,
  sitemap,
  storyData,
} from '@/site/seo'
import { readStory, toStory } from '@/site/story'
import { pageBody } from '@/seed-pages'
import { openNewsroom, type Newsroom } from './newsroom'

describe('addresses of lists', () => {
  it.each([
    [['bihar'], { names: ['bihar'], page: 1 }],
    [['bihar', 'gaya', 'page', '3'], { names: ['bihar', 'gaya'], page: 3 }],
    [['%E0%A4%97%E0%A4%AF%E0%A4%BE'], { names: ['गया'], page: 1 }],
    [['bihar', 'page', '0'], null],
    [['bihar', 'page', '02'], null],
    [['bihar', 'page', '-1'], null],
    [['page', '2'], null],
    [['%E0%A4'], null],
  ])('%j', (parts, expected) => expect(readListPath(parts)).toEqual(expected))

  it('shows the pages around the current one', () => {
    expect(pageNumbers(1, 1)).toEqual([1])
    expect(pageNumbers(1, 9)).toEqual([1, 2, null, 9])
    expect(pageNumbers(5, 9)).toEqual([1, null, 4, 5, 6, null, 9])
    expect(pageNumbers(3, 5)).toEqual([1, 2, 3, 4, 5])
  })
})

describe('lists, feeds and sitemaps', () => {
  let room: Newsroom
  const texts = async (response: Response) => response.text()

  beforeAll(async () => {
    room = await openNewsroom()
    const topic = await room.payload.create({
      collection: 'topics',
      data: { name: 'पुल', nameEnglish: 'Bridges', slug: 'bridges' },
    })
    for (let i = 1; i <= 23; i++) {
      const { id } = await room.draft('editor', {
        headline: `खबर ${i} <b>&`,
        slug: `khabar-${i}`,
        ...(i <= 5 && { topics: [topic.id] }),
        ...(i === 23 && { language: 'en', slug: 'story-en' }),
        ...(i === 22 && { label: 'sponsored', slug: 'paid' }),
      })
      expect((await room.publish('editor', id)).status).toBe(200)
    }
    await room.payload.db.pool.query(
      `update articles set first_published_at = now() - interval '3 days' where slug = 'khabar-1'`,
    )
    await room.draft('editor', { slug: 'secret-draft' })
  }, 60_000)

  it('splits a section into pages and keeps the languages apart', async () => {
    const read = (page: number, only?: 'hi' | 'en') =>
      readList(room.payload, sectionWhere(room.bihar), page, 'hi', only)
    const first = await read(1, 'hi')
    expect([first!.cards.length, first!.pages, first!.total]).toEqual([20, 2, 22])
    const second = await read(2, 'hi')
    expect(second!.cards).toHaveLength(2)
    expect(first!.cards.some((card) => second!.cards.some((other) => other.id === card.id))).toBe(
      false,
    )
    expect(await read(3, 'hi')).toBeNull()
    expect((await read(1, 'en'))!.total).toBe(1)
  })

  it('writes only pages that exist into the sitemap', async () => {
    const xml = await texts(await sitemap(room.payload))
    for (const path of [
      '/',
      '/category/bihar/',
      '/en/category/bihar/',
      '/tag/bridges/',
      '/khabar-1/',
      '/en/story-en/',
      '/author/desk/',
    ]) {
      expect(xml, path).toContain(`<loc>http://localhost:3401${path}</loc>`)
    }
    expect(xml).not.toContain('secret-draft')
    expect(xml).not.toContain('/category/india/')
    expect(xml).toMatch(/<lastmod>\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+05:30<\/lastmod>/)
  })

  it('leaves out topics with fewer than five stories', async () => {
    await room.payload.db.pool.query(
      `delete from articles_rels where path = 'topics' and parent_id = (select id from articles where slug = 'khabar-1')`,
    )
    expect(await texts(await sitemap(room.payload))).not.toContain('/tag/bridges/')
  })

  it('gives Google News only two days, and nothing that was paid for', async () => {
    const xml = await texts(await newsSitemap(room.payload))
    expect(xml).toContain('/khabar-2/')
    expect(xml).not.toContain('/khabar-1/')
    expect(xml).not.toContain('/paid/')
    expect(xml).toContain('<news:language>en</news:language>')
    expect(xml).toContain('खबर 2 &#60;b&#62;&#38;')
  })

  it('makes one feed for each language', async () => {
    const [hindi, english] = [
      await texts(await feed(room.payload, 'hi')),
      await texts(await feed(room.payload, 'en')),
    ]
    expect(hindi).toContain('/khabar-2/')
    expect(hindi).not.toContain('story-en')
    expect(hindi).not.toContain('/paid/')
    expect(english).toContain('/en/story-en/')
  })

  it('describes a story for search engines', async () => {
    const article = await readStory(room.payload, 'hi', 'khabar-2')
    const data = storyData(
      toStory(article!),
      typeof article!.leadImage === 'object' ? article!.leadImage! : null,
    )
    expect(data).toMatchObject({
      '@type': 'NewsArticle',
      headline: 'खबर 2 <b>&',
      inLanguage: 'hi',
      author: [{ '@type': 'Organization', url: 'http://localhost:3401/author/desk/' }],
    })
    expect(data.datePublished).toMatch(/\+05:30$/)
    expect(data.image![0]).toMatch(/^http:\/\/localhost:3401\/api\/media\/file\//)
  })

  it('shows a draft page only off the live site', async () => {
    await room.payload.create({
      collection: 'pages',
      draft: true,
      data: {
        slug: 'terms',
        title: 'शर्तें',
        language: 'hi',
        body: pageBody('## एक\nदो\n- तीन\n- चार'),
        _status: 'draft',
      },
    })
    expect(await readPage(room.payload, 'terms', true)).toBeNull()
    expect((await readPage(room.payload, 'terms', false))!.isDraft).toBe(true)
    expect([...(await openPages(room.payload, true))].sort()).toEqual(['advertise', 'contact-us'])
    expect((await openPages(room.payload, false)).has('terms')).toBe(true)
  })
})

describe('robots.txt', () => {
  it('blocks everything off the live site', () => {
    expect(robotsText(false, { training: true, gemini: true })).toBe('User-agent: *\nDisallow: /\n')
  })
  it('lets search in, and AI training only when the owner allows it', () => {
    const closed = robotsText(true, { training: false, gemini: false })
    expect(closed).toContain('Sitemap: http://localhost:3401/sitemap.xml')
    expect(closed).toContain('Allow: /api/media/file/')
    expect(closed).not.toContain('Disallow: /search')
    for (const name of AI_TRAINING_ROBOTS) expect(closed).toContain(`User-agent: ${name}`)
    expect(closed).toContain('User-agent: Google-Extended')
    for (const name of WELCOME_ROBOTS) expect(closed).not.toContain(`User-agent: ${name}\n`)
  })
  it('has one switch for training and one for Gemini', () => {
    const training = robotsText(true, { training: true, gemini: false })
    expect(training).not.toContain('GPTBot')
    expect(training).toContain('User-agent: Google-Extended\nDisallow: /')
    const gemini = robotsText(true, { training: false, gemini: true })
    expect(gemini).toContain('User-agent: GPTBot')
    expect(gemini).not.toContain('Google-Extended')
    // With both open there must be no empty rule that blocks everybody.
    expect(robotsText(true, { training: true, gemini: true })).not.toContain('Disallow: /\n')
  })
  it('writes times as a clock in India shows them', () => {
    expect(indianTime('2026-12-26T20:00:00.000Z')).toBe('2026-12-27T01:30:00+05:30')
  })
})
