import { beforeAll, describe, expect, it, vi } from 'vitest'

import { bodyText } from '@/import/convert'
import { changesBetween } from '@/incoming/changes'
import { timeOf } from '@/incoming/feed'
import { ORIGIN_IDS } from '@/incoming/origins'
import { bringSource, watchSource, type Source } from '@/incoming/source'
import { withoutHalfSentence } from '@/incoming/text'
import { readPage, readRules } from '@/incoming/web'
import { idOf } from '@/lib/relation'
import type { Article } from '@/payload-types'
import { bringPib } from '@/pib/bring'
import { storyData } from '@/site/seo'
import { toStory } from '@/site/story'
import { SOURCES } from '@/sources'
import { globalVoices } from '@/sources/global-voices'
import { mongabayHindi, mongabayIndia } from '@/sources/mongabay'
import { rbi } from '@/sources/rbi'
import { needsPhoto } from '@/workflow/rules'
import { openNewsroom, type Newsroom } from './newsroom'

/**
 * The samples have the shape of the real lists and pages of 30 December 2026. Their words are our
 * own, because a shortened copy of a Mongabay story is something their licence does not allow.
 */
const list = (...items: string[]) => `<?xml version="1.0"?><rss>${items.join('')}</rss>`
const DATE = 'Wed, 30 Dec 2026 08:27:05 +0000'

const gvItem = (id: number, { text = '', creator = 'Asha Devi', link = '' } = {}) => `<item>
  <title>Voice ${id}</title><link>${link || `https://globalvoices.org/2026/12/30/voice-${id}/`}</link>
  <dc:creator><![CDATA[${creator}]]></dc:creator><pubDate>${DATE}</pubDate>
  <guid isPermaLink="false">https://globalvoices.org/?p=${id}</guid>
  <description><![CDATA[A town tells its own story.]]></description>
  <content:encoded><![CDATA[<div class='tagline'>A second headline</div>
    <div class='originally-published'>Originally published on <a href="#">Global Voices</a></div>
    <div id="attachment_1" class="wp-caption aligncenter"><img src="https://globalvoices.org/a.jpg" /><p class="wp-caption-text">Photo by somebody.</p></div>
    <p>${text || 'People in the town speak three languages, and every one of them has its own songs for the rain, the harvest and the long way home.'}</p>
    <h3>Songs</h3><p>They sing <a href="https://example.org/songs">old songs</a> at night.</p>
    <div class='gv-rss-footer'><strong>Written by ${creator}</strong></div>]]></content:encoded></item>`

const mItem = (
  id: number,
  host: string,
  { title = `Forest ${id}`, date = '30 Dec 2026 10:46:32 +0000', path = '2026/12' } = {},
) => `<item>
  <title>${title}</title><link>https://${host}/${path}/forest-${id}/</link><pubDate>${date}</pubDate>
  <dc:creator>
    <![CDATA[Ravi Kumar]]>
  </dc:creator><author><![CDATA[Edit Or]]></author>
  <guid isPermaLink="false">https://${host}/?p=${id}</guid>
  <description><![CDATA[The forest is growing [&#8230;]]]></description>
  <content:encoded><![CDATA[Only the beginning&hellip;]]></content:encoded></item>`
const ENGLISH = `<p>The organization counted 36 deer on December 13 near the river, the forest department told Mongabay-India yesterday.</p>
  <h2>A legal question</h2><p>The <a href="https://example.org/report" data-wpel-link="external">new report</a> says that villagers protected the forest for many years.</p>`
const mPage = (text = ENGLISH, { by = 'Asha Devi', translator = '' } = {}) => `<html><head>
  <meta name="author" content="Edit Or" /><meta property="og:description" content="Deer are back in the forest." /></head>
  <body><h1>Forest</h1><div class="extra-info"><span class="bylines"><a href="/by/x/" rel="tag">${by}</a></span></div>
  <article id="post-1" class="post byline-x"><div class="bulletpoints-wrapper"><div class="bulletpoints"><ul><li><em>Deer are back.</em></li></ul></div>
  <div id="expander-container" class="bullets"><button><span>See All Key Ideas</span></button></div></div>${text}
  <figure class="wp-caption"><img src="https://imgs.mongabay.com/a.jpg"><figcaption>Image by somebody.</figcaption></figure>
  <p>Read more: <a href="https://india.mongabay.com/2026/11/other/">Another forest</a></p>
  <p><strong>Banner image:</strong> A deer. Image by somebody.</p>
  <div id="single-article-footer"><div class="about-editor-translator"><h4>Credits</h4>
  <div class="extra-info"><a href="/author/e/">Edit Or</a> <span>Editor</span></div>
  ${translator && `<div class="extra-info"><a href="/by/t"> ${translator} </a> <span>Translator</span></div>`}</div></div></article></body></html>`
const HINDI = '<p>जंगल में हिरण लौट आए हैं, यह बात वन विभाग ने बताई और गाँव के लोग इससे खुश हैं।</p>'

const RBI_TEXT = `The Reserve Bank said today that the banks of the country are sound, and that the coming year needs care.`
const rbiItem = (id: number, more = '') => `<item><title><![CDATA[Release ${id}]]></title>
  <description><![CDATA[<table width="100%" class="td"><tr><td><p>${RBI_TEXT} See the <a href="https://www.rbi.org.in/Scripts/Report.aspx?ID=1">Report</a>.</p>${more}
  <p class="head">Press Release: 2026-2027/${id}</p></td></tr></table>]]></description>
  <link>https://www.rbi.org.in/scripts/BS_PressReleaseDisplay.aspx?prid=${id}</link><pubDate>Wed, 30 Dec 2026 16:00:00</pubDate></item>`

const INDIA = 'india.mongabay.com'
const HINDI_HOST = 'hindi.mongabay.com'

describe('reading the free sources', () => {
  it('Global Voices: the writer and both links stand in the first line, and no photo comes', () => {
    const [item] = globalVoices.list(list(gvItem(1)), 'en')
    expect(item).toMatchObject({ id: '1', writer: 'Asha Devi', isOfOthers: false })
    const { body, source, summary } = globalVoices.story(item, null)
    expect(bodyText(body)).toMatch(
      /^By Asha Devi, originally published on Global Voices \(CC BY 4\.0\)\.\nPeople in the town/,
    )
    expect(bodyText(body)).not.toMatch(/second headline|Written by|Photo by/)
    const saved = JSON.stringify(body)
    expect(saved).toContain('https://globalvoices.org/2026/12/30/voice-1/')
    expect(saved).toContain('https://creativecommons.org/licenses/by/4.0/')
    expect(saved).toContain('https://example.org/songs')
    expect(saved).not.toContain('a.jpg')
    expect(source).toEqual({ name: 'Global Voices, Asha Devi', url: item.url })
    expect(summary).toBe('A town tells its own story.')
  })

  it('Global Voices: never invents a writer, and leaves out stories of other newspapers', () => {
    const texts = [
      'This article by Ana was originally published on Agência’s website. It is republished here under a partnership agreement.',
      'It is republished by Global Voices as part of a content partnership agreement.',
    ]
    const items = globalVoices.list(
      list(gvItem(1, { creator: 'Guest Contributor' }), ...texts.map((text, i) => gvItem(i + 2, { text }))),
      'en',
    ) // prettier-ignore
    expect(items.map(({ isOfOthers }) => isOfOthers)).toEqual([false, true, true])
    expect(bodyText(globalVoices.story(items[0], null).body)).toMatch(
      /^Originally published on Global Voices/,
    )
  })

  it('Mongabay: the writer comes from the page, not the editor from the list', () => {
    const [item] = mongabayIndia.list(list(mItem(1, INDIA)), 'en')
    const { body, source, summary } = mongabayIndia.story(item, mPage())
    const text = bodyText(body)
    expect(text).toMatch(/^By Asha Devi, originally published on Mongabay India \(CC BY-ND 4\.0\)\.\nDeer are back\./) // prettier-ignore
    expect(text).not.toMatch(/Edit Or|Ravi Kumar|Banner image|Image by|See All/)
    // Nothing may be left out of their text, also not this line.
    expect(text).toMatch(/Read more: Another forest$/)
    expect(source.name).toBe('Mongabay India, Asha Devi')
    expect(summary).toBe('Deer are back in the forest.')
  })

  it('a summary that was cut in the middle ends with a whole sentence', () => {
    expect(withoutHalfSentence('Deer are back. The threats faced by [...]')).toBe('Deer are back.')
    expect(withoutHalfSentence('हिरण लौट आए। झील यानी जलग्रहण […]')).toBe('हिरण लौट आए।')
    expect(withoutHalfSentence('Only one [&]')).toBe('Only one [&]')
    expect(withoutHalfSentence('The forest is growing […]')).toBe('The forest is growing…')
  })

  it('Mongabay Hindi: Hindi credit, translator and Hindi dates', () => {
    const raw = mItem(1, HINDI_HOST, { date: '30 दिसम्बर 2026 12:19:46 +0000', path: '2026/12/30' })
    const [item] = mongabayHindi.list(list(raw), 'hi')
    expect(item).toMatchObject({ language: 'hi', time: Date.UTC(2026, 11, 30, 12, 19, 46) })
    const page = mPage(HINDI, { translator: 'Vishal Jain' })
    expect(bodyText(mongabayHindi.story(item, page).body)).toMatch(
      /^लेखक: Asha Devi, अनुवाद: Vishal Jain। मूल रूप से Mongabay Hindi \(CC BY-ND 4\.0\) पर प्रकाशित।/,
    )
    expect(['13 नवम्बर 2026 07:06:45 +0000', '1 फ़रवरी 2027 00:00:00 +0000'].map(timeOf)).toEqual([
      Date.UTC(2026, 10, 13, 7, 6, 45),
      Date.UTC(2027, 1, 1),
    ])
  })

  it('Reserve Bank: every word stays, every link goes, and a table gets no invented summary', () => {
    const table = '<table><tr><th>Bank</th><th>Rate</th></tr><tr><td>A</td><td>5</td></tr></table>'
    const [item] = rbi.list(list(rbiItem(7, table)), 'en')
    expect(item.time).toBe(Date.UTC(2026, 11, 30, 10, 30))
    const { body, source, summary } = rbi.story(item, null)
    expect(JSON.stringify(body)).not.toContain('rbi.org.in')
    expect(bodyText(body)).toBe(
      `${RBI_TEXT} See the Report.\nBank\tRate\nA\t5\nPress Release: 2026-2027/7\nSource: Reserve Bank of India`,
    )
    expect(source).toEqual({ name: 'Reserve Bank of India', url: item.url })
    expect(summary).toContain('The Reserve Bank said today')
    const only = rbi.list(list(rbiItem(8).replace(/<p>The Reserve[^]*?<\/p>/, table)), 'en')[0]
    expect(rbi.story(only, null).summary).toBe('')
  })

  it('takes stories only from the own https address, and no videos', () => {
    const wrong = ['http://globalvoices.org/2026/12/30/a/', 'https://example.com/2026/12/30/a/']
    const items = [...wrong.map((link) => gvItem(1, { link })), gvItem(5)]
    expect(globalVoices.list(list(...items), 'en').map(({ id }) => id)).toEqual(['5'])
    const video = mItem(1, INDIA, { path: 'video/2026/12' })
    const short = mItem(2, INDIA, { path: 'short-article/2026/12' })
    expect(mongabayIndia.list(list(video, short), 'en').map(({ id }) => id)).toEqual(['2'])
    for (const source of Object.values(SOURCES)) {
      expect(() => source.list('<html>404</html>', source.languages[0])).toThrow('not a list')
    }
  })

  it('says that the text is missing when the page cannot be read', () => {
    const [item] = mongabayIndia.list(list(mItem(1, INDIA)), 'en')
    for (const page of [null, '<html><body>Moved</body></html>']) {
      expect(bodyText(mongabayIndia.story(item, page).body)).toContain('[TEXT MISSING]')
    }
  })

  it('waits as long as the website asks for', async () => {
    expect(readRules('Crawl-delay: 10\nUser-agent: *\nDisallow:').pause).toBe(10)
    expect(readRules('User-agent: *\nAllow: /').pause).toBe(1)
    const times: number[] = []
    vi.stubGlobal('fetch', async (url: URL) => {
      if (url.pathname === '/robots.txt') return new Response('Crawl-delay: 2')
      times.push(Date.now())
      return new Response('Page')
    })
    await Promise.all(
      [1, 2].map((n) => readPage(`https://slow.example/${n}`, 'slow.example', 'en')),
    )
    vi.unstubAllGlobals()
    expect(times[1] - times[0]).toBeGreaterThanOrEqual(1900)
  })
})

describe('stories of free sources in the newsroom', () => {
  let room: Newsroom
  let photo: Article['leadImage']
  const at = new Date()
  const bring = (source: Source, text: string, page = '') =>
    bringSource(
      room.payload,
      source,
      { feed: async (language) => source.list(text, language), page: async () => page },
      at,
    )
  const find = async (origin: string) => {
    const { docs } = await room.payload.find({
      collection: 'articles',
      draft: true,
      depth: 0,
      where: { origin: { equals: origin } },
      sort: 'id',
    })
    return docs
  }
  /** Saves like the panel does, and presses "Publish". */
  const publish = async (id: number, change: Partial<Article>) => {
    await room.save('editor', id, { leadImage: photo, ...change } as never)
    const { status, json } = await room.publish('editor', id)
    return { status, text: JSON.stringify(json) }
  }
  type Node = { type: string; text?: string; children?: Node[]; fields?: { url?: string } }
  /** The same text with other words, as an editor would type them. */
  const change = (story: Article, from: string, to: string): Article['body'] => {
    const saved = JSON.stringify(story.body)
    expect(saved).toContain(from)
    return JSON.parse(saved.replace(from, to))
  }

  beforeAll(async () => {
    room = await openNewsroom()
    for (const [slug, name] of [
      ['world', 'दुनिया'],
      ['press-release', 'प्रेस विज्ञप्ति'],
    ]) {
      await room.payload.create({
        collection: 'sections',
        data: { name, nameEnglish: slug, slug },
      })
    }
    photo = idOf((await room.latest((await room.draft('editor')).id)).leadImage)
  })

  it('come as drafts with label, section, language and byline, and need a photo', async () => {
    expect(await bring(globalVoices, list(gvItem(1)))).toEqual({ added: 1, failed: 0 })
    expect(await bring(mongabayIndia, list(mItem(1, INDIA)), mPage())).toMatchObject({ added: 1 })
    expect(await bring(mongabayHindi, list(mItem(1, HINDI_HOST)), mPage(HINDI))).toMatchObject({
      added: 1,
    })
    expect(await bring(rbi, list(rbiItem(1)))).toMatchObject({ added: 1 })
    const sections = (await room.payload.find({ collection: 'sections', pagination: false })).docs
    const found = await Promise.all(
      ['global-voices', 'mongabay-india', 'mongabay-hindi', 'rbi'].map(async (origin) => {
        const [story, ...more] = await find(origin)
        expect(more).toEqual([])
        expect(await room.visitorSees(story.id)).toBe(false)
        expect(needsPhoto(story)).toBe(true)
        const refused = await room.publish('editor', story.id)
        expect(JSON.stringify(refused.json)).toContain('"path":"leadImage"')
        const section = sections.find(({ id }) => id === story.section)?.slug
        return [story._status, story.label, section, story.language]
      }),
    )
    expect(found).toEqual([
      ['draft', 'news', 'world', 'en'],
      ['draft', 'news', 'india', 'en'],
      ['draft', 'news', 'india', 'hi'],
      ['draft', 'press_release', 'press-release', 'en'],
    ])
  })

  it('never come twice, also after an editor deleted the draft', async () => {
    const two = list(gvItem(1), gvItem(2))
    const rounds = await Promise.all([bring(globalVoices, two), bring(globalVoices, two)])
    expect(rounds.map(({ added }) => added).sort()).toEqual([0, 1])
    const [, second] = await find('global-voices')
    await room.api('editor', 'DELETE', `/articles/${second.id}`)
    expect(await bring(globalVoices, two)).toEqual({ added: 0, failed: 0 })
  })

  it('the first time only 5 come, and a story of another newspaper never', async () => {
    await room.payload.delete({
      collection: 'old-site',
      where: { key: { contains: 'mongabay-hindi-' } },
    })
    const ids = [11, 12, 13, 14, 15, 16, 17]
    const others = mPage(`<p>This story was first published on The Paper.</p>${HINDI}`)
    let count = 0
    const result = await bringSource(room.payload, mongabayHindi, {
      feed: async () => mongabayHindi.list(list(...ids.map((id) => mItem(id, HINDI_HOST))), 'hi'),
      page: async () => (count++ ? mPage(HINDI) : others),
    })
    expect(result).toEqual({ added: 4, failed: 0 })
  })

  it('nobody can change where a story came from or what was sent', async () => {
    const [story] = await find('mongabay-india')
    await room.save('editor', story.id, { origin: null, original: null } as never)
    const later = await room.latest(story.id)
    expect(later.origin).toBe('mongabay-india')
    expect(later.original).toEqual(story.original)
    const made = await room.api('editor', 'POST', '/articles?draft=true', {
      headline: 'Mine',
      origin: 'rbi',
    })
    expect(made.json.doc.origin ?? null).toBeNull()
  })

  it('Mongabay: a new headline is needed, and small corrections are fine', async () => {
    const [story] = await find('mongabay-india')
    const old = await publish(story.id, {})
    expect(old.status).toBe(400)
    expect(old.text).toContain('"path":"headline"')
    expect((await publish(story.id, { headline: ' FOREST 1! ' })).status).toBe(400)

    const headline = 'Deer return to a forest by the river'
    const refusedFor = async (from: string, to: string) => {
      const { status, text } = await publish(story.id, { headline, body: change(story, from, to) })
      expect(status, `${from} → ${to}`).toBe(400)
      expect(text).toContain('"path":"body"')
      return text
    }
    expect(await refusedFor('36 deer', '26 deer')).toMatch(/36.+→.+26/)
    await refusedFor('A legal question', 'A illegal question')
    await refusedFor('villagers protected', 'villagers never protected')
    await refusedFor('for many years', '')
    await refusedFor('https://example.org/report', 'https://example.org/other')
    await refusedFor('By Asha Devi', 'By Somebody Else')

    let body = change(story, 'organization', 'organisation')
    body = change({ ...story, body }, 'told Mongabay-India yesterday', 'said on Tuesday')
    const done = await publish(story.id, { headline, body })
    expect(done.status, done.text).toBe(200)
    expect(await room.visitorSees(story.id)).toBe(true)
  })

  it('Mongabay: an English story does not become Hindi without a written permission', async () => {
    await bring(mongabayIndia, list(mItem(2, INDIA)), mPage())
    const story = (await find('mongabay-india'))[1]
    const hindi = {
      headline: 'नदी के पास हिरण लौटे',
      language: 'hi' as const,
      body: change(story, 'Deer are back.', 'हिरण लौट आए।'),
    }
    const refused = await publish(story.id, hindi)
    expect(refused.status).toBe(400)
    expect(refused.text).toContain('rights@mongabay.com')

    // Not as "the same story in the other language" either.
    const own = await room.draft('editor')
    await room.save('editor', own.id, { translation: story.id } as never)
    const linked = await room.publish('editor', own.id)
    expect(linked.status).toBe(400)
    expect(JSON.stringify(linked.json)).toContain('"path":"translation"')

    const permission = { by: 'Asha Devi', date: at.toISOString() }
    expect((await publish(story.id, { ...hindi, permission })).status).toBe(400)
    expect((await room.latest(story.id)).permission?.by ?? null).toBeNull()
    await room.save('admin', story.id, { permission: { by: 'Asha Devi' } } as never)
    expect((await publish(story.id, hindi)).status).toBe(400)
    await room.save('admin', story.id, { permission } as never)
    expect((await publish(story.id, hindi)).status).toBe(200)
  })

  it('Global Voices: may be edited, but the first line says who wrote it and what was done', async () => {
    const [story] = await find('global-voices')
    const root = story.body!.root
    const [first, ...rest] = root.children as Node[]
    const body = (children: Node[]) => ({ root: { ...root, children } }) as never
    const noCredit = await publish(story.id, { body: body(rest) })
    expect(noCredit.status).toBe(400)
    expect(noCredit.text).toContain('Global Voices')

    const short = await publish(story.id, { body: body([first, rest[0]]) })
    expect(short.text).toContain('Shortened by ISMA TIMES.')
    const say = (text: string): Node => ({
      ...first,
      children: [...first.children!, { ...first.children![0], text }],
    })
    const hindi = await publish(story.id, { language: 'hi', body: body([first, ...rest]) })
    expect(hindi.text).toContain('अनुवाद: ISMA TIMES')
    const done = await publish(story.id, {
      language: 'en',
      body: body([say(' Shortened by ISMA TIMES.'), rest[0]]),
    })
    expect(done.status, done.text).toBe(200)
  })

  it('Reserve Bank: not one word may change, and readers never see the address', async () => {
    const [story] = await find('rbi')
    const changed = await publish(story.id, { body: change(story, 'are sound', 'are strong') })
    expect(changed.status).toBe(400)
    expect(changed.text).toMatch(/sound.+→.+strong/)
    const done = await publish(story.id, { body: story.body })
    expect(done.status, done.text).toBe(200)

    // The newsroom sees it.
    expect((await room.latest(story.id)).sources?.[0].url).toContain('www.rbi.org.in')
    const live = await room.payload.findByID({ collection: 'articles', id: story.id, depth: 2 })
    const shown = toStory(live)
    expect(shown.sources).toEqual([{ name: 'Reserve Bank of India', url: null }])
    expect(JSON.stringify([shown, storyData(shown, null)])).not.toContain('rbi.org.in')
    const { json } = await room.api(null, 'GET', `/articles/${story.id}`)
    expect(JSON.stringify(json)).not.toContain('rbi.org.in')
  })

  it('a source that is off or broken stops no other', async () => {
    const press = (source: string) => room.api('sub_editor', 'POST', `/articles/bring/${source}`)
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('fetch failed')
    })
    const answers = await Promise.all([...ORIGIN_IDS, 'other'].map(press))
    vi.unstubAllGlobals()
    // Both are switched off until the owner says otherwise.
    const isOff = answers.map(({ json }) => json.errors[0].message.includes('switched off') || json.errors[0].message.includes('बंद है')) // prettier-ignore
    expect(answers.map(({ status }) => status)).toEqual([502, 502, 502, 502, 502, 404])
    expect(isOff).toEqual([false, false, false, true, true, false])

    let looks = 0
    const now = new Date(Date.UTC(2027, 5, 1))
    const broken = { isOn: true, feed: async () => Promise.reject(new Error('No answer')) }
    const works = { isOn: true, feed: async () => (looks++, []) }
    await expect(
      watchSource(room.payload, globalVoices, 'globalVoicesDrafts', now, broken),
    ).rejects.toThrow('No answer')
    await watchSource(room.payload, mongabayIndia, 'mongabayIndiaDrafts', now, works)
    await watchSource(room.payload, rbi, 'rbiDrafts', now, works)
    expect(looks).toBe(1)
    expect(await bringPib(room.payload, { feed: async () => [] })).toEqual({ added: 0, failed: 0 })
  })
})

it('compares long texts quickly', () => {
  const words = Array.from({ length: 4000 }, (_, i) => `word${i % 700}`)
  const other = words.map((word, i) => (i % 400 === 0 ? 'new' : word))
  const start = Date.now()
  expect(changesBetween(words, other).length).toBeGreaterThan(0)
  expect(changesBetween(words, words)).toEqual([])
  expect(Date.now() - start).toBeLessThan(2000)
})
