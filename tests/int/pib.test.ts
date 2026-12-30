import { beforeAll, describe, expect, it } from 'vitest'

import { readStoryList, storyList } from '@/admin/links'
import { bodyText } from '@/import/convert'
import { idsOf } from '@/lib/relation'
import { bringPib, forgetUntouchedPib, watchPib } from '@/pib/bring'
import { listedIds, parseRelease } from '@/pib/read'
import { openNewsroom, type Newsroom } from './newsroom'

/** Built like a real page of PIB in December 2026: the text stands there twice. */
const page = ({ subtitle = '', text = '', headline = 'मंत्रालय ने नई योजना शुरू की' } = {}) => {
  const once = `<div>
    <div id="MinistryName"> ग्रामीण विकास मंत्रालय </div>
    <div><h1 id="Titleh2"> ${headline} </h1>
    <h3 id="Subtitleh3"><span id="ltrSubtitle"><br/>${subtitle}<br/></span></h3></div>
    <div id="PrDateTime">प्रविष्टि तिथि: 29 DEC 2026 8:07PM by PIB Delhi</div>
    <div class="pt20"></div><input type="hidden" name="hydphotoUrl" />
    ${text}
    <br /><span id="ReleaseId">(रिलीज़ आईडी: 77)</span><span id="lblViews">आगंतुक पटल : 47</span></div>`
  return `<!doctype html><html><body><form>${once}${once}</form></body></html>`
}
const first = '<p>मंत्रालय ने आज नई दिल्ली में एक योजना शुरू की, जिससे गाँवों की सड़कें बनेंगी।</p>'
const release = (id: number) => parseRelease(id, page({ text: first, headline: `विज्ञप्ति ${id}` }))

describe('reading PIB', () => {
  it('finds the numbers of the releases, the newest first', () => {
    const line = (id: number) => `<item><link>https://pib.gov.in/x.aspx?PRID=${id}</link></item>`
    expect(listedIds(`<rss>${line(5)}${line(9)}${line(5)}</rss>`)).toEqual([9, 5])
    expect(listedIds('<rss></rss>')).toEqual([])
    expect(() => listedIds('<title>Untitled Page</title>')).toThrow('not a list')
  })

  it('keeps every word once, without photos, stars and initials', () => {
    const { body, ...facts } = parseRelease(
      77,
      page({
        text: `${first}<p><img src="https://static.pib.gov.in/a.jpg" /></p>
          <table><tr><td><p>ज़िला</p></td><td>सड़कें</td></tr><tr><td>गया</td><td>12</td></tr></table>
          <p>***</p><p><strong>पीके/केसी/आरटी</strong></p><p>&nbsp;</p>`,
      }),
    )
    expect(facts).toEqual({
      id: 77,
      language: 'hi',
      url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=77',
      ministry: 'ग्रामीण विकास मंत्रालय',
      headline: 'मंत्रालय ने नई योजना शुरू की',
      summary: 'मंत्रालय ने आज नई दिल्ली में एक योजना शुरू की, जिससे गाँवों की सड़कें बनेंगी।',
    })
    expect(body.root.children.map(({ type }) => type)).toEqual(['paragraph', 'block'])
    expect(bodyText(body)).toBe(`${facts.summary}\nज़िला\tसड़कें\nगया\t12`)
  })

  it('takes the summary from the lines under the headline, and loses none of them', () => {
    const short = parseRelease(1, page({ subtitle: 'पहली बात<br/>***<br/>दूसरी बात', text: first }))
    expect(short.summary).toBe('पहली बात; दूसरी बात')
    expect(bodyText(short.body)).not.toContain('पहली बात')

    const long = 'लंबी बात '.repeat(50).trim()
    const both = parseRelease(1, page({ subtitle: `पहली बात<br/>${long}`, text: first }))
    expect(both.summary).toBe('पहली बात')
    expect(bodyText(both.body)).toContain(long)
  })

  it('cuts an English summary at the end of a sentence, not behind "Dr."', () => {
    const start = 'The Ministry opened a new road in Gaya, Bihar, on 29 December 2026.'
    const long = `Union Minister Dr. K. R. Singh ${'spoke about many roads and '.repeat(20)}bridges.`
    const { summary, language, body } = parseRelease(
      1,
      page({
        text: `<div><p>${start} ${long}</p><p>.***</p><p>RS</p><p>HFW/New road/29 December/1</p></div>`,
        headline: 'New road',
      }),
      'en',
    )
    expect(language).toBe('en')
    expect(summary).toBe(start)
    expect(bodyText(body)).toBe(`${start} ${long}`)
  })

  it('stops when the page looks different', () => {
    expect(() => parseRelease(1, '<p>Untitled Page</p>')).toThrow('looks different')
    expect(() => parseRelease(1, page())).toThrow('no text')
  })
})

describe('PIB drafts in the newsroom', () => {
  let room: Newsroom
  const tools = (...ids: number[]) => ({
    // The English list is empty here. It has its own test below.
    feed: async (language: string) => (language === 'hi' ? ids : []),
    release: async (id: number) => release(id),
  })
  const find = async (id: number) =>
    (
      await room.payload.find({
        collection: 'articles',
        draft: true,
        depth: 0,
        where: { headline: { equals: `विज्ञप्ति ${id}` } },
      })
    ).docs[0]

  beforeAll(async () => {
    room = await openNewsroom()
    await room.payload.create({
      collection: 'sections',
      data: { name: 'प्रेस विज्ञप्ति', nameEnglish: 'Press Release', slug: 'press-release' },
    })
  })

  it('arrive once, as drafts with a clear credit, and readers do not see them', async () => {
    expect(await bringPib(room.payload, tools(101, 100))).toEqual({ added: 2, failed: 0 })
    expect(await bringPib(room.payload, tools(101, 100))).toEqual({ added: 0, failed: 0 })

    const story = await find(101)
    expect(story).toMatchObject({ _status: 'draft', workflow: 'draft', label: 'press_release' })
    expect(story.firstPublishedAt).toBeFalsy()
    expect(story.sources?.[0]).toMatchObject({
      name: 'पत्र सूचना कार्यालय (PIB), ग्रामीण विकास मंत्रालय',
      url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=101',
    })
    const byline = await room.payload.findByID({
      collection: 'authors',
      id: idsOf(story.authors)[0],
    })
    expect(byline.slug).toBe('pib')
    expect(await room.visitorSees(story.id)).toBe(false)
  })

  it('never arrive twice, even when two rounds run at the same moment', async () => {
    const rounds = await Promise.all([1, 2].map(() => bringPib(room.payload, tools(110))))
    expect(rounds.map(({ added }) => added).sort()).toEqual([0, 1])
    expect(rounds.map(({ failed }) => failed)).toEqual([0, 0])
  })

  it('one broken release does not stop the others, and is tried again', async () => {
    const broken = {
      ...tools(121, 120),
      release: async (id: number) => {
        if (id === 120) throw new Error('No answer')
        return release(id)
      },
    }
    expect(await bringPib(room.payload, broken)).toEqual({ added: 1, failed: 1 })
    expect(await bringPib(room.payload, tools(121, 120))).toEqual({ added: 1, failed: 0 })
  })

  it('can be published by an editor without a photo, but not by a sub-editor', async () => {
    const { id } = await find(100)
    expect((await room.publish('sub_editor', id)).status).toBe(403)
    expect((await room.publish('editor', id)).status).toBe(200)
    expect(await room.visitorSees(id)).toBe(true)
  })

  it('every other story still needs a photo, also one that only looks like PIB', async () => {
    const pib = 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1'
    for (const extra of [
      { label: 'press_release', sources: [] },
      { label: 'news', sources: [{ name: 'PIB', url: pib }] },
      { label: 'press_release', sources: [{ name: 'PIB', url: `https://example.com/?${pib}` }] },
    ]) {
      const story = await room.draft('editor', { ...extra, leadImage: null })
      const { status, json } = await room.publish('editor', story.id)
      expect(status).toBe(400)
      expect(JSON.stringify(json)).toContain('"path":"leadImage"')
      await room.api('editor', 'DELETE', `/articles/${story.id}`)
    }
  })

  it('many can be published at once, and every story keeps its own history', async () => {
    const ids = [140, 141, 142, 143, 144, 145]
    await bringPib(room.payload, tools(...ids))
    const stories = await Promise.all(ids.map(find))
    // What the "Publish" button above the list sends.
    const query = stories.map(({ id }, i) => `where[id][in][${i}]=${id}`).join('&')
    const { status, json } = await room.api('editor', 'PATCH', `/articles?${query}&draft=true`, {
      _status: 'published',
    })
    expect(json.errors).toEqual([])
    expect(status).toBe(200)
    expect(json.docs).toHaveLength(ids.length)
    for (const story of stories) {
      expect(await room.visitorSees(story.id)).toBe(true)
      const { docs } = await room.payload.find({
        collection: 'audit-log',
        where: {
          and: [{ targetId: { equals: String(story.id) } }, { action: { equals: 'publish' } }],
        },
      })
      expect(docs.map(({ targetTitle }) => targetTitle)).toEqual([story.headline])
    }
    const slugs = await Promise.all(stories.map(async ({ id }) => (await room.latest(id)).slug))
    expect(new Set(slugs).size).toBe(ids.length)
  })

  it('official texts may be long and have tables without a title, our own may not', async () => {
    const table =
      '<table><tr><td>ज़िला</td><td>सड़कें</td></tr><tr><td>गया</td><td>12</td></tr></table>'
    const headline = `विज्ञप्ति 150 ${'लंबी हेडलाइन '.repeat(20)}`.trim()
    expect(headline.length).toBeGreaterThan(200)
    await bringPib(room.payload, {
      feed: async (language) => (language === 'hi' ? [150] : []),
      release: async (id) => parseRelease(id, page({ text: `${first}${table}`, headline })),
    })
    const { docs } = await room.payload.find({
      collection: 'articles',
      draft: true,
      where: { headline: { equals: headline } },
    })
    const [{ id, body }] = docs
    expect(JSON.stringify(body)).toContain('"blockType":"table"')
    const many = (ids: number[]) =>
      room.api(
        'editor',
        'PATCH',
        `/articles?${ids.map((id, i) => `where[id][in][${i}]=${id}`).join('&')}&draft=true`,
        { _status: 'published' },
      )
    const { json } = await many([id])
    expect(json.errors).toEqual([])
    expect(await room.visitorSees(id)).toBe(true)

    // The same text as our own news is refused, and the message says which story it is.
    const own = [
      await room.draft('editor', { headline: 'अपनी तालिका', body }),
      await room.draft('editor', { headline }),
    ]
    const refused = await many(own.map((story) => story.id))
    expect(refused.json.docs).toEqual([])
    const messages: string[] = refused.json.errors.map((e: { message: string }) => e.message)
    expect(messages).toHaveLength(2)
    for (const story of own) {
      expect(messages.some((text) => text.startsWith(`${story.headline}: `))).toBe(true)
      await room.api('editor', 'DELETE', `/articles/${story.id}`)
    }
  })

  it('come in English too, and one broken list does not stop the other', async () => {
    const english = {
      feed: async (language: string) => {
        if (language === 'hi') throw new Error('No answer')
        return [160]
      },
      release: async (id: number, language: 'hi' | 'en') =>
        parseRelease(
          id,
          page({ text: '<p>A road was opened.</p>', headline: 'New road' }),
          language,
        ),
    }
    expect(await bringPib(room.payload, english)).toEqual({ added: 1, failed: 0 })
    const { docs } = await room.payload.find({
      collection: 'articles',
      draft: true,
      depth: 0,
      where: { headline: { equals: 'New road' } },
    })
    expect(docs).toMatchObject([{ language: 'en', _status: 'draft', label: 'press_release' }])
    expect(docs[0].sources?.[0].name).toMatch(/^Press Information Bureau \(PIB\), /)
    await room.api('editor', 'DELETE', `/articles/${docs[0].id}`)

    const nothing = { feed: () => Promise.reject(new Error('No answer')) }
    await expect(bringPib(room.payload, nothing)).rejects.toThrow('No answer')
  })

  it('stand in their own list', async () => {
    const list = async (who: 'sub_editor' | 'reporter') =>
      (await room.api(who, 'GET', `/articles?draft=true&${storyList('pib').split('?')[1]}`)).json
        .totalDocs
    expect(await list('sub_editor')).toBe(4)
    expect(await list('reporter')).toBe(0)
    for (const filter of ['pib', 'draft', 'mine', 'all'] as const) {
      const query = new URLSearchParams(storyList(filter, { user: 1 }).split('?')[1])
      expect(readStoryList(query).filter).toBe(filter)
    }
  })

  it('the button is closed for reporters and visitors', async () => {
    expect((await room.api('reporter', 'POST', '/articles/pib')).status).toBe(403)
    expect((await room.api(null, 'POST', '/articles/pib')).status).toBe(403)
  })

  it('leave after a week when nobody touched them, and do not come back', async () => {
    const used = await find(110)
    await room.save('sub_editor', used.id, { headline: 'विज्ञप्ति 110, हमारे शब्दों में' })
    const own = await room.draft('reporter')
    expect(await forgetUntouchedPib(room.payload)).toBe(0)

    const later = new Date(Date.now() + 8 * 86_400_000)
    expect(await forgetUntouchedPib(room.payload, later)).toBe(3)
    expect(await find(101)).toBeUndefined()
    expect((await room.latest(used.id)).headline).toBe('विज्ञप्ति 110, हमारे शब्दों में')
    expect((await room.latest(own.id)).id).toBe(own.id)
    expect(await bringPib(room.payload, tools(101))).toEqual({ added: 0, failed: 0 })
  })

  it('the clock looks every 15 minutes, and stops when the switch is off', async () => {
    let looks = 0
    const counting = {
      ...tools(130),
      isOn: true,
      feed: async (language: string) => {
        if (language === 'en') return []
        looks++
        return [130]
      },
    }
    const at = (minutes: number) => new Date(Date.UTC(2027, 0, 1, 10, minutes))
    await watchPib(room.payload, at(0), counting)
    await watchPib(room.payload, at(14), counting)
    expect(looks).toBe(1)
    await watchPib(room.payload, at(15), counting)
    expect(looks).toBe(2)
    await room.payload.updateGlobal({ slug: 'site-settings', data: { pibDrafts: false } })
    await watchPib(room.payload, at(45), counting)
    expect(looks).toBe(2)
  })
})
