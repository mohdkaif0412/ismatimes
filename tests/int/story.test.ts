import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Media } from '@/payload-types'
import { chooseAds } from '@/site/ads'
import { breakBefore, findRedirect, readMore, readStory, tableRows, toStory } from '@/site/story'
import { chooseSupport } from '@/site/support'

import { bodyText, bodyWithBlock, openNewsroom, type Newsroom } from './newsroom'

it('puts nothing between a heading and its words', () => {
  const body = (types: string) =>
    [...types].map((sign) => ({ type: sign === 'h' ? 'heading' : 'paragraph', version: 1 }))
  expect(breakBefore(body('pppppp'), 4)).toBe(4)
  expect(breakBefore(body('ppphpp'), 4)).toBe(3)
  expect(breakBefore(body('pphhpp'), 4)).toBe(2)
  expect(breakBefore(body('pp'), 4)).toBe(2)
})

let room: Newsroom
const publish = async (slug: string, extra: object = {}) => {
  const story = await room.draft('editor', { headline: slug, slug, ...extra })
  expect((await room.publish('editor', story.id)).status, slug).toBe(200)
  return story.id
}
beforeAll(async () => {
  room = await openNewsroom()
}, 60_000)
afterAll(() => room.payload.destroy())

describe('tables', () => {
  it('reads rows from Excel and typed rows, and fills short ones', () => {
    expect(tableRows('जगह\tवोट\nगया\t10\n\nपटना')).toEqual([
      ['जगह', 'वोट'],
      ['गया', '10'],
      ['पटना', ''],
    ])
    expect(tableRows('| a | b |\n| 1 | 2 |')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ])
    expect(tableRows('')).toEqual([])
  })
})

describe('a story page', () => {
  it('shows published stories only, in their own language', async () => {
    await publish('public-one')
    await room.draft('editor', { headline: 'x', slug: 'still-a-draft' })
    expect((await readStory(room.payload, 'hi', 'public-one'))?.headline).toBe('public-one')
    expect(await readStory(room.payload, 'en', 'public-one')).toBeNull()
    expect(await readStory(room.payload, 'hi', 'still-a-draft')).toBeNull()
  })

  it('never shows newer text that is not published yet, or a removed story', async () => {
    const id = await publish('changing')
    await room.save('editor', id, { headline: 'गुप्त बदलाव' })
    expect((await readStory(room.payload, 'hi', 'changing'))?.headline).toBe('changing')
    await room.step('editor', id, 'remove', { note: 'गलत' })
    expect(await readStory(room.payload, 'hi', 'changing')).toBeNull()
  })

  it('lists live updates newest first and keeps them out of the text', async () => {
    const update = (time: string, title: string) =>
      bodyWithBlock({ id: title, blockType: 'liveUpdate', time, title }).root.children[1]
    const body = bodyText('शुरुआत')
    body.root.children.push(
      update('2026-12-27T04:00:00.000Z', 'early'),
      update('2026-12-27T09:00:00.000Z', 'late'),
      update('2026-12-27T06:00:00.000Z', 'middle'),
    )
    await publish('live-one', { label: 'live', body })
    const story = toStory((await readStory(room.payload, 'hi', 'live-one'))!)
    expect(story.updates.map(({ title }) => title)).toEqual(['late', 'middle', 'early'])
    expect(story.body).toHaveLength(1)
  })

  it('shows "updated" only after an important change', async () => {
    const id = await publish('small-fix')
    const read = async () => toStory((await readStory(room.payload, 'hi', 'small-fix'))!).updatedAt
    await room.publish('editor', id, { summary: 'वर्तनी ठीक की।' })
    expect(await read()).toBeNull()
    await room.publish('editor', id, { summary: 'नई जानकारी जुड़ी।', majorUpdate: true })
    expect(await read()).not.toBeNull()
  })

  it('a main photo without a description at least says which story it belongs to', async () => {
    const live = (await readStory(room.payload, 'hi', 'small-fix'))!
    const withAlt = (alt: string | null, language: 'hi' | 'en' = 'hi') =>
      toStory({ ...live, language, leadImage: { ...(live.leadImage as Media), alt } } as never).lead
        ?.picture.alt
    expect(withAlt('लाल पट्टी')).toBe('लाल पट्टी')
    expect(withAlt(null)).toBe(`इस खबर की फ़ोटो: ${live.headline}`)
    expect(withAlt(' ', 'en')).toBe(`Photo for the story: ${live.headline}`)
  })

  it('never tells visitors who wrote or approved a story inside the newsroom', async () => {
    const story = await readStory(room.payload, 'hi', 'public-one')
    for (const field of [
      'createdBy',
      'lastEditedBy',
      'approvedBy',
      'workflowNote',
      'sensitiveKinds',
    ]) {
      expect(story, field).not.toHaveProperty(field)
    }
  })

  it('suggests other stories once each, and never a paid one', async () => {
    const chosen = await publish('chosen', { section: room.india.id })
    await publish('paid', { label: 'sponsored', district: room.gaya.id })
    for (let i = 0; i < 8; i++) await publish(`near-${i}`, { district: room.gaya.id })
    const id = await publish('main', { district: room.gaya.id, relatedStories: [chosen] })
    const { related, newest } = await readMore(
      room.payload,
      (await readStory(room.payload, 'hi', 'main'))!,
    )
    const all = [...related, ...newest].map((card) => card.id)
    expect(related).toHaveLength(8)
    expect(related[0].id).toBe(chosen)
    expect(new Set(all).size).toBe(all.length)
    expect(all).not.toContain(id)
    expect([...related, ...newest].map((card) => card.label)).not.toContain('sponsored')
  })

  it('an old address leads to the new one', async () => {
    const id = await publish('old-name')
    await room.publish('editor', id, { slug: 'new-name' })
    expect(await findRedirect(room.payload, '/old-name/')).toBe('/new-name/')
    expect(await findRedirect(room.payload, '/nothing/')).toBeNull()
  })
})

describe('ads', () => {
  const day = 86_400_000
  const at = (days: number) => new Date(Date.now() + days * day).toISOString()
  const ad = (advertiser: string, extra: object = {}) =>
    room.payload.create({
      collection: 'ads',
      data: {
        advertiser,
        place: 'home_top',
        image: room.photo.id,
        startsAt: at(-1),
        endsAt: at(1),
        active: true,
        ...extra,
      },
    })

  it('shows a sold ad only between its dates and while it is switched on', async () => {
    await ad('over', { startsAt: at(-3), endsAt: at(-1) })
    await ad('later', { startsAt: at(1), endsAt: at(3) })
    await ad('off', { active: false })
    expect((await chooseAds(room.payload, true)).home_top).toBeUndefined()
    await ad('now')
    expect((await chooseAds(room.payload, true)).home_top).toMatchObject({ advertiser: 'now' })
  })

  it('ads that share a place take turns', async () => {
    await ad('second')
    const minute = (n: number) => new Date(n * 60_000)
    const names = await Promise.all(
      [0, 1, 2].map(async (n) => (await chooseAds(room.payload, true, minute(n))).home_top),
    )
    expect(names.map((item) => item?.kind === 'sold' && item.advertiser)).toEqual([
      'now',
      'second',
      'now',
    ])
  })

  it('uses Google only on the live site, and only where nothing is sold', async () => {
    for (const placement of ['home_top', 'home_side'] as const) {
      await room.payload.create({
        collection: 'ad-slots',
        data: { name: placement, placement, adsenseSlot: '1234567890', active: true },
      })
    }
    const live = await chooseAds(room.payload, true)
    expect(live.home_top?.kind).toBe('sold')
    expect(live.home_side).toEqual({ kind: 'google', slot: '1234567890' })
    expect(live.article_end).toBeUndefined()
    const test = await chooseAds(room.payload, false)
    expect(Object.values(test).map((item) => item?.kind)).not.toContain('google')
  })

  it('one switch turns every ad off', async () => {
    const show = (showAds: boolean) =>
      room.payload.updateGlobal({ slug: 'site-settings', data: { showAds } })
    await show(false)
    expect(await chooseAds(room.payload, true)).toEqual({})
    await show(true)
  })

  it('visitors cannot read prices, or ads that are not running; only admins can sell', async () => {
    await ad('private', { place: 'home_side', note: '5000 रुपये' })
    const { json, text } = await room.api(null, 'GET', '/ads?limit=50')
    expect(json.docs.map((item: { advertiser: string }) => item.advertiser).sort()).toEqual([
      'now',
      'private',
      'second',
    ])
    expect(text).not.toContain('5000')
    expect((await room.api('editor', 'POST', '/ads', { advertiser: 'x' })).status).toBe(403)
  })

  it('refuses unsafe links and dates in the wrong order', async () => {
    await expect(ad('bad', { link: 'javascript:alert(1)' })).rejects.toThrow()
    await expect(ad('bad', { startsAt: at(2), endsAt: at(1) })).rejects.toThrow()
  })
})

describe('reader support', () => {
  const save = (data: object) => room.payload.updateGlobal({ slug: 'reader-support', data })

  it('stays hidden until there is an account to pay into', async () => {
    await save({ enabled: true })
    expect(await chooseSupport(room.payload, 'hi')).toBeNull()
    await save({ upiId: 'paper@bank', payeeName: 'ISMA TIMES' })
    expect(await chooseSupport(room.payload, 'hi')).toMatchObject({
      upiId: 'paper@bank',
      href: 'upi://pay?pa=paper%40bank&pn=ISMA%20TIMES&cu=INR',
    })
    await save({ enabled: false })
    expect(await chooseSupport(room.payload, 'hi')).toBeNull()
  })

  it('refuses a wrong UPI ID, and only admins can change it', async () => {
    await expect(save({ upiId: 'not a upi id' })).rejects.toThrow()
    const change = (who: 'editor' | 'admin') =>
      room.api(who, 'POST', '/globals/reader-support', { upiId: 'other@bank' })
    expect((await change('editor')).status).toBe(403)
    expect((await change('admin')).status).toBe(200)
  })
})
