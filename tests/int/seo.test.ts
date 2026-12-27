import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { hasOwnLink, hintsFor, repeatsHeadline } from '@/admin/hints'
import { env } from '@/env'
import { announce, isOn, sendDue } from '@/lib/server/indexnow'
import { pageBody } from '@/seed-pages'
import { publisherData, siteData, sitemap } from '@/site/seo'
import { readStory, toStory } from '@/site/story'
import { readTranslation } from '@/site/translation'
import type { ArticleContext } from '@/workflow/article-hooks'
import { bodyText, bodyWithBlock, openNewsroom, type Newsroom } from './newsroom'

vi.mock('@/lib/server/indexnow', async (original) => {
  const real = await original<typeof import('@/lib/server/indexnow')>()
  return { ...real, announce: vi.fn(real.announce) }
})

let room: Newsroom
const publish = async (slug: string, extra: object = {}) => {
  const { id } = await room.draft('editor', { headline: slug, slug, ...extra })
  const answer = await room.publish('editor', id)
  expect(answer.status, answer.text).toBe(200)
  return id
}
beforeAll(async () => {
  room = await openNewsroom()
}, 60_000)

describe('the same story in two languages', () => {
  const pair = async (name: string) => ({
    hindi: await publish(`${name}-hi`),
    english: await publish(`${name}-en`, { language: 'en' }),
  })
  const link = async (from: number, to: number) =>
    expect((await room.publish('editor', from, { translation: to })).status).toBe(200)
  const both = async ({ hindi, english }: { hindi: number; english: number }) => [
    await readTranslation(room.payload, hindi),
    await readTranslation(room.payload, english),
  ]

  it.each(['hindi', 'english'] as const)(
    'linked only from the %s side, both know',
    async (side) => {
      const stories = await pair(`from-${side}`)
      expect(await both(stories)).toEqual([null, null])
      const other = side === 'hindi' ? 'english' : 'hindi'
      await link(stories[side], stories[other])
      expect(await both(stories)).toEqual([`/en/from-${side}-en/`, `/from-${side}-hi/`])
    },
  )

  it('never pairs a draft or a removed story', async () => {
    const hindi = await publish('alone')
    const draft = await room.draft('editor', {
      slug: 'alone-en',
      language: 'en',
      translation: hindi,
    })
    expect(await readTranslation(room.payload, hindi)).toBeNull()
    await room.publish('editor', draft.id)
    expect(await readTranslation(room.payload, hindi)).toBe('/en/alone-en/')
    await room.step('editor', draft.id, 'remove', { note: 'x' })
    expect(await readTranslation(room.payload, hindi)).toBeNull()
  })

  it('shows none when two stories claim the same partner', async () => {
    const stories = await pair('claimed')
    const third = await publish('claimed-too')
    await link(stories.hindi, stories.english)
    await link(third, stories.english)
    expect(await both(stories)).toEqual([null, null])
    expect(await readTranslation(room.payload, third)).toBeNull()
  })
})

describe('data about the paper', () => {
  it('names the site on the home page, with one steady publisher', async () => {
    const publisher = await publisherData(room.payload)
    expect(siteData()).toEqual({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${env.SITE_URL}/#website`,
      name: 'ISMA TIMES',
      url: `${env.SITE_URL}/`,
      publisher: { '@id': publisher['@id'] },
    })
  })

  it('links to a policy only while its page is published', async () => {
    const save = (slug: 'corrections' | 'ownership', _status: 'draft' | 'published') =>
      room.payload.create({
        collection: 'pages',
        draft: _status === 'draft',
        data: { slug, title: slug, language: 'hi', body: pageBody('एक'), _status },
      })
    await save('ownership', 'draft')
    await save('corrections', 'published')
    const data = await publisherData(room.payload)
    expect(data).toMatchObject({ correctionsPolicy: `${env.SITE_URL}/corrections/` })
    for (const name of ['ownershipFundingInfo', 'ethicsPolicy', 'publishingPrinciples']) {
      expect(data, name).not.toHaveProperty(name)
    }
  })
})

describe('times of a live story', () => {
  const at = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString()
  const live = (...times: string[]) => {
    const body = bodyText('शुरुआत')
    for (const time of times) {
      const fields = { id: time, blockType: 'liveUpdate', time, title: 'अपडेट' }
      body.root.children.push(bodyWithBlock(fields).root.children[1])
    }
    return body
  }
  const old = (id: number) =>
    room.payload.db.pool.query(
      `update articles set first_published_at = now() - interval '5 hours' where id = $1`,
      [id],
    )
  const lastmod = async (slug: string) =>
    new RegExp(`/${slug}/</loc><lastmod>([^<]+)`).exec(
      await (await sitemap(room.payload)).text(),
    )![1]

  it('follow the newest update, on the page and in the sitemap, but never the future', async () => {
    const newest = at(-20)
    await old(await publish('live-times', { label: 'live', body: live(at(-90), newest, at(60)) }))
    const story = toStory((await readStory(room.payload, 'hi', 'live-times'))!)
    expect(story.updatedAt).toBe(newest)
    expect(Math.abs(Date.parse(await lastmod('live-times')) - Date.parse(newest))).toBeLessThan(
      1000,
    )
  })

  it('do not change for a normal story, or when the updates are older', async () => {
    await publish('not-live', { body: live(at(-20)) })
    expect(toStory((await readStory(room.payload, 'hi', 'not-live'))!).updatedAt).toBeNull()
    await publish('live-old', { label: 'live', body: live(at(-20)) })
    expect(toStory((await readStory(room.payload, 'hi', 'live-old'))!).updatedAt).toBeNull()
  })
})

it('districts need three stories in that language to be in the sitemap', async () => {
  const shows = async (path: string) =>
    (await (await sitemap(room.payload)).text()).includes(`${env.SITE_URL}${path}</loc>`)
  const inGaya = { district: room.gaya.id }
  await publish('gaya-1', inGaya)
  await publish('gaya-2', inGaya)
  await publish('gaya-3-en', { ...inGaya, language: 'en' })
  expect(await shows('/category/bihar/gaya/')).toBe(false)
  await publish('gaya-3', inGaya)
  expect(await shows('/category/bihar/gaya/')).toBe(true)
  expect(await shows('/en/category/bihar/gaya/')).toBe(false)
})

describe('IndexNow', () => {
  const settings = {
    APP_ENV: 'production' as const,
    SITE_URL: 'https://example.com',
    INDEXNOW_KEY: 'test-key-123',
  }
  const told = vi.mocked(announce)
  const fetchMock = () => vi.spyOn(globalThis, 'fetch')
  afterEach(() => {
    vi.restoreAllMocks()
    told.mockClear()
  })
  const during = async (work: () => Promise<unknown>) => {
    told.mockClear()
    await work()
    return told.mock.calls.flatMap(([paths]) => paths)
  }

  it('works only on the live site and only with a key', () => {
    expect(isOn(settings)).toBe(true)
    expect(isOn({ ...settings, APP_ENV: 'staging' })).toBe(false)
    expect(isOn({ ...settings, INDEXNOW_KEY: undefined })).toBe(false)
  })

  it('sends public addresses once, and rests before it repeats one', async () => {
    const post = fetchMock().mockResolvedValue(new Response(null, { status: 202 }))
    const now = Date.now()
    announce(['/गया/', '/b/'], settings, now)
    announce(['/b/'], settings, now)
    expect(await sendDue(settings, now)).toBe(false)
    expect(await sendDue(settings, now + 6_000)).toBe(true)
    expect(JSON.parse(post.mock.calls[0][1]!.body as string)).toEqual({
      host: 'example.com',
      key: 'test-key-123',
      urlList: [`https://example.com${encodeURI('/गया/')}`, 'https://example.com/b/'],
    })
    announce(['/b/'], settings, now + 60_000)
    expect(await sendDue(settings, now + 120_000)).toBe(false)
    expect(await sendDue(settings, now + 11 * 60_000)).toBe(true)
    expect(post).toHaveBeenCalledTimes(2)
  })

  it('a failure is only written down', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchMock().mockRejectedValue(new Error('no network'))
    announce(['/failing/'], settings, 0)
    expect(await sendDue(settings, 10_000)).toBe(false)
    // Half a letter cannot be written into an address. Even that must not disturb publishing.
    expect(() => announce(['/\ud800/'], settings)).not.toThrow()
    await publish('still-published')
  })

  it('hears about new, moved, important and removed stories, not about small fixes', async () => {
    let id = 0
    expect(await during(async () => (id = await publish('told')))).toEqual(['/told/'])
    expect(await during(() => room.publish('editor', id, { summary: 'वर्तनी ठीक की।' }))).toEqual([])
    expect(await during(() => room.save('editor', id, { headline: 'ड्राफ़्ट' }))).toEqual([])
    expect(await during(() => room.publish('editor', id, { majorUpdate: true }))).toEqual([
      '/told/',
    ])
    expect(await during(() => room.publish('editor', id, { slug: 'moved' }))).toEqual([
      '/told/',
      '/moved/',
    ])
    expect(await during(() => room.step('editor', id, 'remove', { note: 'x' }))).toEqual([
      '/moved/',
    ])
    await room.step('editor', id, 'reinstate')
    expect(await during(() => room.publish('editor', id))).toEqual(['/moved/'])
  })

  it('stays silent while old stories are imported', async () => {
    const context = {
      articleImport: { firstPublishedAt: '2025-01-01T00:00:00.000Z' },
    } satisfies ArticleContext
    const work = () =>
      room.payload.create({
        collection: 'articles',
        context,
        data: { ...room.complete({ slug: 'imported' }), _status: 'published' } as never,
      })
    expect(await during(work)).toEqual([])
  })
})

describe('advice for editors', () => {
  const good = {
    headline: 'गया में नया पुल खुला',
    summary: 'पुल से दो गाँव जुड़े और बाज़ार का रास्ता आठ किलोमीटर छोटा हुआ।',
    seoTitle: '',
    body: bodyWithBlock({ blockType: 'relatedStory', article: 1 }),
    relatedStories: [],
    sources: 1,
    photoWidth: 1600,
  }
  it('says nothing about a complete story, and names what could be better', () => {
    expect(hintsFor(good)).toEqual([])
    const weak = { ...good, photoWidth: 800, summary: good.headline, sources: 0, body: null }
    expect(hintsFor(weak).map(({ field }) => field)).toEqual([
      'leadImage',
      'summary',
      'sources',
      'relatedStories',
    ])
    expect(hintsFor({ ...good, seoTitle: 'क'.repeat(61) }).map(({ field }) => field)).toEqual([
      'seoTitle',
    ])
  })
  it('knows our own links', () => {
    const link = (url: string) => ({ root: { children: [{ type: 'link', fields: { url } }] } })
    expect(hasOwnLink(link('https://www.ismatimes.com/x/'))).toBe(true)
    expect(hasOwnLink(link('https://example.com/'))).toBe(false)
    expect(repeatsHeadline('छोटा', 'छोटा')).toBe(false)
  })
})
