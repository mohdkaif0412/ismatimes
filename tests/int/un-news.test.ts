import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { readStoryList, storyList } from '@/admin/links'
import { bodyText } from '@/import/convert'
import { forgetUntouched } from '@/incoming/bring'
import { writerOf, type Item } from '@/incoming/feed'
import { bringSource, readSource, watchSource, type Tools } from '@/incoming/source'
import type { Language } from '@/incoming/text'
import { mayRead, ownAddress, readPage } from '@/incoming/web'
import { idsOf } from '@/lib/relation'
import { bringPib, watchPib } from '@/pib/bring'
import { storyData } from '@/site/seo'
import { bringSourceEndpoint } from '@/sources/endpoint'
import { unNews } from '@/sources/un-news'
import { openNewsroom, type Newsroom } from './newsroom'

const parseFeed = unNews.list
const parseStory = unNews.story
const readFeed = readSource(unNews)
const readStory = (item: Item) => readPage(item.url, unNews.host, item.language)
const bringUnNews = (payload: Newsroom['payload'], tools: Tools, now?: Date) =>
  bringSource(payload, unNews, tools, now)
const watchUnNews = (payload: Newsroom['payload'], now: Date, tools: Tools & { isOn: boolean }) =>
  watchSource(payload, unNews, 'unNewsDrafts', now, tools)

/**
 * Written by hand in the shape of UN News: on 30 December 2026 the website answered every address
 * with error 404, so no real page could be saved.
 */
const line = (id: number, { extra = '', link = '', day = 1 } = {}) => `<item>
  <title>Story ${id}: &#039;Hope&#039; &amp; water</title>
  <link>${link || `https://news.un.org/feed/view/en/story/2026/12/${id}`}</link>
  <description><![CDATA[Clean water reached the town on 29 December, the UN said.]]></description>
  <enclosure url="https://global.unitednations.entermediadb.net/photo.jpg" type="image/jpeg" />
  <pubDate>${new Date(Date.UTC(2026, 11, day, 12)).toUTCString()}</pubDate>${extra}</item>`
const list = (...items: string[]) =>
  `<?xml version="1.0"?><rss version="2.0"><channel><title>UN News</title>${items.join('')}</channel></rss>`
const page = (text: string, head = '') => `<!doctype html><html><head>${head}</head><body>
  <nav><a href="/en/">Home</a></nav><h1>Story</h1>
  <div class="field field--name-field-text-column field--type-text-long">${text}</div>
  <div class="view-related"><div class="field--name-field-text-column">Another story</div></div>
  <footer>UN News footer</footer></body></html>`
const full = `<p>The first trucks came at dawn, <a href="/en/story/2026/12/7">as planned</a>.</p>
  <h2>Long wait</h2><ul><li>Water</li><li>Food</li></ul>
  <blockquote><p>We waited for weeks.</p><cite>Asha Devi</cite></blockquote>
  <figure><img src="https://global.unitednations.entermediadb.net/a.jpg"><figcaption>UN photo</figcaption></figure>
  <div class="soundcloud-player"><iframe src="https://w.soundcloud.com/player"></iframe>Listen</div>
  <p>Read more: <a href="/en/story/2026/12/8">our explainer</a></p>
  <div class="social-share">Share this</div><div class="newsletter-box">Subscribe</div>
  <p>The work goes on.</p>`
const items = (...ids: number[]) => parseFeed(list(...ids.map((id) => line(id, { day: id }))), 'en') // prettier-ignore

describe('reading UN News', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('reads the list: address, headline, summary, date, and no writer when none is named', () => {
    expect(parseFeed(list(line(1), line(1)), 'en')).toEqual([
      {
        id: 'en-1',
        language: 'en',
        url: 'https://news.un.org/en/story/2026/12/1',
        headline: "Story 1: 'Hope' & water",
        summary: 'Clean water reached the town on 29 December, the UN said.',
        writer: '',
        time: Date.UTC(2026, 11, 1, 12),
      },
    ])
    expect(parseFeed(list(), 'en')).toEqual([])
    expect(() => parseFeed('<html>404</html>', 'en')).toThrow('not a list')
  })

  it('takes only stories on https://news.un.org', () => {
    const wrong = [
      'http://news.un.org/en/story/2026/12/2',
      'https://news.un.org.example.com/en/story/2026/12/2',
      'https://example.com/en/story/2026/12/2',
      'https://news.un.org@example.com/en/story/2026/12/2',
      'https://news.un.org/en/audio/2026/12/2',
    ]
    const lines = wrong.map((link) => line(2, { link }))
    expect(parseFeed(list(...lines, line(3)), 'en').map(({ id }) => id)).toEqual(['en-3'])
    expect(() => parseFeed(list(...lines), 'en')).toThrow('No story')
    expect(() => ownAddress('//example.com/x', unNews.host)).toThrow('not on')
    expect(ownAddress('/en/x', unNews.host).href).toBe('https://news.un.org/en/x')
  })

  it('keeps paragraphs, headings, lists, quotes and links, and nothing else', () => {
    const story = parseStory(items(5)[0], page(full))
    expect(bodyText(story.body)).toBe(
      'The first trucks came at dawn, as planned.\nLong wait\nWater\nFood\n' +
        'We waited for weeks.\nAsha Devi\nThe work goes on.\n' +
        'This story was first published by UN News.',
    )
    expect(story.body.root.children.map(({ type }) => type)).toEqual([
      'paragraph', 'heading', 'list', 'block', 'paragraph', 'paragraph',
    ]) // prettier-ignore
    const saved = JSON.stringify(story.body)
    expect(saved).toContain('"url":"https://news.un.org/en/story/2026/12/7"')
    expect(saved).toContain('"url":"https://news.un.org/en/story/2026/12/5"')
    expect(saved).not.toMatch(/entermediadb|soundcloud|nofollow/)
    expect(story.source).toEqual({ name: 'UN News', url: 'https://news.un.org/en/story/2026/12/5' })
  })

  it('names the writer only when UN News does', () => {
    const extra = '<dc:creator>By Asha Devi</dc:creator>'
    const [named] = parseFeed(list(line(5, { extra })), 'en')
    expect(parseStory(named, page(full)).source.name).toBe('UN News, Asha Devi')
    const head = '<meta name="author" content="Ravi Kumar">'
    expect(parseStory(items(5)[0], page(full, head)).source.name).toBe('UN News, Ravi Kumar')
    for (const nobody of ['UN News', 'United Nations', 'news@un.org', 'admin', '']) {
      expect(writerOf(nobody)).toBe('')
    }
    expect(writerOf('news@un.org (Asha Devi)')).toBe('Asha Devi')
  })

  it('says so in the draft when there is only a summary', () => {
    for (const nothing of [null, '<html><body>Moved</body></html>', page('')]) {
      const { body, summary } = parseStory(items(5)[0], nothing)
      expect(summary).toBe('Clean water reached the town on 29 December, the UN said.')
      expect(bodyText(body)).toMatch(/^\[TEXT MISSING\] The full text could not be read\./)
      expect(bodyText(body)).toMatch(/first published by UN News\.$/)
    }
    const hindi = parseStory({ ...items(5)[0], language: 'hi' }, null)
    expect(bodyText(hindi.body)).toMatch(/यह खबर सबसे पहले UN News ने प्रकाशित की।$/)
  })

  it('takes the whole text from the list when it is there', () => {
    const extra = `<content:encoded><![CDATA[<p>All of it.</p>]]></content:encoded>`
    const [item] = parseFeed(list(line(5, { extra })), 'en')
    expect(bodyText(parseStory(item, null).body)).toMatch(/^All of it\.\n/)
  })

  it('obeys robots.txt', () => {
    const robots = 'User-agent: *\nDisallow: /search\nDisallow: /*/print\nAllow: /search/about\n'
    expect(mayRead('', '/en/story/1')).toBe(true)
    expect(mayRead(robots, '/en/story/1')).toBe(true)
    expect(mayRead(robots, '/search/x')).toBe(false)
    expect(mayRead(robots, '/search/about')).toBe(true)
    expect(mayRead(robots, '/en/print')).toBe(false)
    expect(mayRead(`${robots}\nUser-agent: news-import\nDisallow: /`, '/en/')).toBe(false)
    expect(mayRead('User-agent: other\nDisallow: /', '/en/')).toBe(true)
  })

  it('does not follow a redirect to another website, and tells the reasons apart', async () => {
    const answers: Record<string, () => Response> = {
      '/robots.txt': () => new Response('', { status: 404 }),
      '/en/story/2026/12/5': () =>
        new Response(null, { status: 302, headers: { Location: 'https://example.com/' } }),
      '/en/story/2026/12/6': () =>
        new Response(null, { status: 301, headers: { Location: '/en/story/2026/12/7' } }),
      '/en/story/2026/12/7': () => new Response('Here'),
    }
    const asked: string[] = []
    vi.stubGlobal('fetch', async (url: URL) => {
      asked.push(url.href)
      const answer = answers[url.pathname]
      if (!answer) throw new TypeError('fetch failed')
      return answer()
    })
    const [five, six] = items(5, 6)
    await expect(readStory(five)).rejects.toMatchObject({ reason: 'different' })
    expect(await readStory(six)).toBe('Here')
    expect(asked.every((url) => url.startsWith('https://news.un.org/'))).toBe(true)

    const feed = '/feed/subscribe/en/news/all/rss.xml'
    await expect(readFeed('en')).rejects.toMatchObject({ reason: 'no_answer' })
    for (const [status, reason] of [
      [404, 'refused'],
      [403, 'refused'],
      [503, 'no_answer'],
      [200, 'different'],
    ] as const) {
      // prettier-ignore
      answers[feed] = () => new Response('<html></html>', { status })
      await expect(readFeed('en')).rejects.toMatchObject({ reason })
    }
    answers[feed] = () => new Response(list(line(5)))
    expect(await readFeed('en')).toHaveLength(1)
  })
})

describe('UN News drafts in the newsroom', () => {
  let room: Newsroom
  const tools = (...ids: number[]) => ({
    feed: async (language: Language) => (language === 'en' ? items(...ids) : []),
    page: async () => page(full),
  })
  const drafts = async () =>
    (
      await room.payload.find({
        collection: 'articles',
        draft: true,
        depth: 0,
        limit: 100,
        sort: 'id',
        where: { 'sources.url': { contains: 'news.un.org/' } },
      })
    ).docs
  const find = async (id: number) =>
    (await drafts()).find(({ headline }) => headline?.startsWith(`Story ${id}:`))
  const TODAY = new Date()
  const TOMORROW = new Date(Date.now() + 86_400_000)

  beforeAll(async () => {
    room = await openNewsroom()
    await room.payload.create({
      collection: 'sections',
      data: { name: 'दुनिया', nameEnglish: 'World', slug: 'world' },
    })
    const settings = await room.payload.findGlobal({ slug: 'site-settings' })
    expect(settings).toMatchObject({ unNewsDrafts: false, pibDrafts: true })
    await room.payload.updateGlobal({ slug: 'site-settings', data: { unNewsDrafts: true } })
  })

  it('the first time only the newest 10 come, as drafts with a clear credit', async () => {
    const twelve = Array.from({ length: 12 }, (_, i) => i + 1)
    expect(await bringUnNews(room.payload, tools(...twelve))).toEqual({ added: 10, failed: 0 })
    // The two old ones do not come later either.
    expect(await bringUnNews(room.payload, tools(...twelve))).toEqual({ added: 0, failed: 0 })
    expect((await drafts())[0].headline).toMatch(/^Story 3:/)

    const story = (await find(12))!
    expect(story).toMatchObject({
      _status: 'draft',
      workflow: 'draft',
      label: 'news',
      language: 'en',
      sources: [{ name: 'UN News', url: 'https://news.un.org/en/story/2026/12/12' }],
    })
    expect(story.leadImage).toBeFalsy()
    const author = await room.payload.findByID({
      collection: 'authors',
      id: idsOf(story.authors)[0],
    })
    expect(author).toMatchObject({ slug: 'un-news', nameEnglish: 'UN News' })
    const section = await room.payload.findByID({
      collection: 'sections',
      id: story.section as number,
    })
    expect(section.slug).toBe('world')
    expect(await room.visitorSees(story.id)).toBe(false)
  })

  it('never come twice: two rounds at once, or after an editor deleted the draft', async () => {
    const rounds = await Promise.all([1, 2].map(() => bringUnNews(room.payload, tools(13))))
    expect(rounds.map(({ added }) => added).sort()).toEqual([0, 1])
    expect(rounds.map(({ failed }) => failed)).toEqual([0, 0])
    await room.api('editor', 'DELETE', `/articles/${(await find(13))!.id}`)
    expect(await bringUnNews(room.payload, tools(13))).toEqual({ added: 0, failed: 0 })
  })

  it('at most 20 come on one day', async () => {
    const many = Array.from({ length: 28 }, (_, i) => i + 1)
    // 11 came already: the newest 9 of the rest fill the day.
    expect(await bringUnNews(room.payload, tools(...many), TODAY)).toEqual({ added: 9, failed: 0 })
    expect(await find(28)).toBeTruthy()
    expect(await find(14)).toBeUndefined()
    expect((await bringUnNews(room.payload, tools(...many), TODAY)).added).toBe(0)
    expect((await bringUnNews(room.payload, tools(...many), TOMORROW)).added).toBe(6)
  })

  it('needs a photo and the text, and then an editor can publish it', async () => {
    const missing = { ...tools(40), page: () => Promise.reject(new Error('No answer')) }
    expect(await bringUnNews(room.payload, missing, TOMORROW)).toEqual({ added: 1, failed: 0 })
    const { id } = (await find(40))!
    const refused = await room.publish('editor', id)
    expect(refused.status).toBe(400)
    expect(JSON.stringify(refused.json)).toContain('"path":"leadImage"')
    expect(JSON.stringify(refused.json)).toContain('"path":"body"')

    const other = (await find(28))!
    expect((await room.publish('editor', other.id)).status).toBe(400)
    const { leadImage } = await room.latest((await room.draft('editor')).id)
    expect(leadImage).toBeTruthy()
    await room.save('editor', other.id, { leadImage })
    expect((await room.publish('sub_editor', other.id)).status).toBe(403)
    const done = await room.publish('editor', other.id)
    expect(done.status, JSON.stringify(done.json)).toBe(200)
    expect(await room.visitorSees(other.id)).toBe(true)
  })

  it('stand in their own list, apart from PIB', async () => {
    for (const filter of ['pib', 'free', 'draft', 'mine', 'all'] as const) {
      const query = new URLSearchParams(storyList(filter, { user: 1 }).split('?')[1])
      expect(readStoryList(query).filter).toBe(filter)
    }
    // A bookmark of the old tab.
    const old = new URLSearchParams({
      'where[and][0][workflow][equals]': 'draft',
      'where[and][1][sources.url][contains]': 'news.un.org/',
    })
    expect(readStoryList(old)).toEqual({ filter: 'free', section: '', source: 'un-news' })
    const one = new URLSearchParams(storyList('free', { source: 'rbi' }).split('?')[1])
    expect(readStoryList(one)).toEqual({ filter: 'free', section: '', source: 'rbi' })
    const total = async (who: 'sub_editor' | 'reporter', filter: 'pib' | 'free') =>
      (await room.api(who, 'GET', `/articles?draft=true&${storyList(filter).split('?')[1]}`)).json
        .totalDocs
    expect(await total('sub_editor', 'free')).toBe(25)
    expect(await total('sub_editor', 'pib')).toBe(0)
    expect(await total('reporter', 'free')).toBe(0)
  })

  it('the button is closed for reporters and visitors, and says why it failed', async () => {
    expect((await room.api('reporter', 'POST', '/articles/bring/un-news')).status).toBe(403)
    expect((await room.api(null, 'POST', '/articles/bring/un-news')).status).toBe(403)
    const press = (status: number) => {
      vi.stubGlobal('fetch', async () => new Response('', { status }))
      const req = {
        user: room.people.sub_editor.user,
        payload: room.payload,
        routeParams: { source: 'un-news' },
      }
      return bringSourceEndpoint.handler(req as never)
    }
    await expect(press(503)).rejects.toThrow('जवाब नहीं मिला')
    await expect(press(404)).rejects.toThrow('मना कर दिया')
    await expect(press(200)).rejects.toThrow('पहले जैसी नहीं')
    // Switched off, it does not even ask their website.
    const set = (unNewsDrafts: boolean) =>
      room.payload.updateGlobal({ slug: 'site-settings', data: { unNewsDrafts } })
    await set(false)
    await expect(press(404)).rejects.toThrow('स्रोत बंद है')
    await set(true)
    vi.unstubAllGlobals()
  })

  it('leave after a week when nobody touched them', async () => {
    expect(await forgetUntouched(room.payload, unNews.agency)).toBe(0)
    const later = new Date(Date.now() + 8 * 86_400_000)
    expect(await forgetUntouched(room.payload, unNews.agency, later)).toBe(25)
    expect(await find(28)).toBeTruthy()
    expect((await bringUnNews(room.payload, tools(27), later)).added).toBe(0)
  })

  it('the clock looks every 30 minutes, stops with the switch, and leaves PIB alone', async () => {
    let looks = 0
    let pib = 0
    const at = (minutes: number) => new Date(Date.UTC(2027, 0, 1, 10, minutes))
    const broken = {
      isOn: true,
      feed: async () => {
        looks++
        throw new Error('No answer')
      },
    }
    const other = { isOn: true, feed: async () => (pib++, []) }
    await expect(watchUnNews(room.payload, at(0), broken)).rejects.toThrow('No answer')
    await watchPib(room.payload, at(0), other)
    // Both languages were asked for.
    expect([looks, pib]).toEqual([2, 2])
    await watchUnNews(room.payload, at(29), broken)
    expect(looks).toBe(2)
    await expect(watchUnNews(room.payload, at(30), broken)).rejects.toThrow('No answer')
    expect(looks).toBe(4)
    await room.payload.updateGlobal({ slug: 'site-settings', data: { unNewsDrafts: false } })
    await watchUnNews(room.payload, at(60), broken)
    expect(looks).toBe(4)
    await watchPib(room.payload, at(60), other)
    expect(pib).toBe(4)
    expect(await bringPib(room.payload, { feed: async () => [] })).toEqual({ added: 0, failed: 0 })
  })

  it('search engines see an organisation, not a person', () => {
    const kindOf = (slug: string) =>
      storyData(
        {
          card: { href: '/x/', label: 'news', time: null, section: null },
          topics: [],
          updates: [],
          corrections: [],
          authors: [{ name: slug, href: `/author/${slug}/` }],
        } as never,
        null,
      ).author[0]['@type']
    expect(
      [
        'un-news',
        'global-voices',
        'mongabay-hindi',
        'reserve-bank-of-india',
        'pib',
        'asha-devi',
      ].map(kindOf),
    ).toEqual([
      'Organization',
      'Organization',
      'Organization',
      'Organization',
      'Organization',
      'Person',
    ])
  })
})
