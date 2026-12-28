import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { cardTime, clock, fullDate, storyTime } from '@/lib/time'
import type { Homepage } from '@/payload-types'
import { toRows } from '@/components/site/Home'
import { readBreaking, readHome, type Home, type HomeBlock } from '@/site/home'
import { readShell } from '@/site/shell'

import { bodyWithBlock, openNewsroom, photoFile, type Newsroom } from './newsroom'

let room: Newsroom
const ids: Record<string, number> = {}
const publish = async (name: string, extra: object = {}) => {
  const story = await room.draft('editor', { headline: name, slug: name, ...extra })
  expect((await room.publish('editor', story.id)).status, name).toBe(200)
  ids[name] = story.id
}
const setHome = (data: Partial<Homepage>) =>
  room.payload.updateGlobal({
    slug: 'homepage',
    data: { lead: null, leadRelated: [], secondary: [], blocks: [], ...data },
  })
const cardsOf = (home: Home) => [
  ...(home.lead ? [home.lead] : []),
  ...home.related,
  ...home.secondary,
  ...home.blocks.flatMap((block) => ('cards' in block ? block.cards : [])),
]
const names = (cards: { headline: string }[]) => cards.map((card) => card.headline)

beforeAll(async () => {
  room = await openNewsroom()
  const small = await room.payload.create({
    collection: 'media',
    data: { alt: 'छोटी', credit: 'x' },
    file: await photoFile('small.jpg', 600, 400),
  })
  const video = bodyWithBlock({ id: 'a', blockType: 'embed', url: 'https://youtu.be/dQw4w9WgXcQ' })
  for (let i = 1; i <= 8; i++) await publish(`bihar-${i}`, { district: room.gaya.id })
  for (let i = 1; i <= 12; i++) await publish(`india-${i}`, { section: room.india.id })
  await publish('video-1', { body: video })
  await publish('opinion-1', { label: 'opinion' })
  await publish('opinion-2', { label: 'opinion' })
  await publish('english-1', { language: 'en' })
  await publish('press-1', { label: 'press_release', section: room.india.id })
  await publish('paid-1', { label: 'sponsored', section: room.india.id })
  await publish('small-photo', { leadImage: small.id })
}, 90_000)
afterAll(() => room.payload.destroy())

const everyBlock = () => [
  { kind: 'latest' as const },
  { kind: 'section' as const, section: room.bihar.id },
  { kind: 'section' as const, section: room.india.id },
  { kind: 'ground_reports' as const },
  { kind: 'opinion' as const },
  { kind: 'videos' as const },
  { kind: 'most_read' as const },
]

/** Editors' choices for the top, so that the newest stories are free for the blocks. */
const fixedTop = () => ({
  lead: ids['bihar-1'],
  leadRelated: [ids['bihar-3'], ids['bihar-4']],
  secondary: [ids['bihar-5'], ids['bihar-6']],
})

describe('the homepage', () => {
  beforeEach(() => setHome({}))

  it('never shows a story twice, even when every block wants the newest', async () => {
    await setHome({ blocks: [...everyBlock(), ...everyBlock()] })
    const shown = cardsOf(await readHome(room.payload, 'hi')).map((card) => card.id)
    expect(shown.length).toBeGreaterThan(15)
    expect(new Set(shown).size).toBe(shown.length)
  })

  it('keeps an editor’s choice for the place it was chosen for', async () => {
    await setHome({
      lead: ids['bihar-2'],
      leadRelated: [ids['india-3']],
      secondary: [ids['india-5'], ids['bihar-1']],
      blocks: [
        { kind: 'latest' },
        { kind: 'section', section: room.bihar.id, picks: [ids['bihar-8'], ids['bihar-4']] },
      ],
    })
    const home = await readHome(room.payload, 'hi')
    expect(home.lead?.headline).toBe('bihar-2')
    expect(home.related[0].headline).toBe('india-3')
    expect(names(home.secondary).slice(0, 2)).toEqual(['india-5', 'bihar-1'])
    const bihar = home.blocks.find((block) => block.kind === 'section')
    expect(names(bihar!.kind === 'section' ? bihar!.cards : []).slice(0, 2)).toEqual([
      'bihar-8',
      'bihar-4',
    ])
    const all = cardsOf(home).map((card) => card.id)
    expect(new Set(all).size).toBe(all.length)
  })

  it('fills the top alone: big photo, no press release or paid story', async () => {
    await setHome({ blocks: [{ kind: 'latest' }] })
    const home = await readHome(room.payload, 'hi')
    // "small-photo" is newer, but would look blurred as the main story.
    expect(home.lead?.headline).toBe('video-1')
    expect(home.secondary.map((card) => card.label)).not.toContain('press_release')
    const labels = cardsOf(home).map((card) => card.label)
    expect(labels).not.toContain('sponsored')
  })

  it('leaves out empty, hidden and nearly empty blocks', async () => {
    await setHome({ blocks: [...everyBlock().slice(3), { ...everyBlock()[0], hidden: true }] })
    const home = await readHome(room.payload, 'hi')
    // No ground reports exist, and nothing has been counted for "most read" yet.
    // The only video is already the main story, so the video block has nothing left to show.
    expect(home.blocks.map((block) => block.kind)).toEqual(['opinion'])
  })

  it('a removed story disappears, even if an editor had chosen it', async () => {
    await setHome({ lead: ids['india-12'] })
    await room.step('editor', ids['india-12'], 'remove', { note: 'गलत' })
    const home = await readHome(room.payload, 'hi')
    expect(home.lead).not.toBeNull()
    expect(names(cardsOf(home))).not.toContain('india-12')
  })

  it('never shows the unpublished text of a live story', async () => {
    await setHome({ lead: ids['india-11'] })
    await room.save('editor', ids['india-11'], { headline: 'गुप्त बदलाव' })
    expect((await readHome(room.payload, 'hi')).lead?.headline).toBe('india-11')
  })

  it('puts upright videos in a row of their own', async () => {
    const link = { id: 'a', blockType: 'embed' }
    const watch = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
    const shorts = 'https://www.youtube.com/shorts/dQw4w9WgXcQ'
    await publish('ticked', { body: bodyWithBlock({ ...link, url: watch, upright: true }) })
    await publish('from-shorts', { body: bodyWithBlock({ ...link, url: shorts }) })
    await setHome({ blocks: [{ kind: 'videos' }], ...fixedTop() })
    const block = (await readHome(room.payload, 'hi')).blocks.find((b) => b.kind === 'videos')!
    expect(names(block.cards)).toContain('video-1')
    expect(names(block.shorts).sort()).toEqual(['from-shorts', 'ticked'])
    for (const name of ['ticked', 'from-shorts']) {
      expect((await room.api('editor', 'DELETE', `/articles/${ids[name]}`)).status).toBeLessThan(
        500,
      )
    }
  })

  it('shows photo stories only when there are three, before the videos', async () => {
    const photo = room.photo.id
    const body = bodyWithBlock({ id: 'g', blockType: 'gallery', images: [photo, photo] })
    await setHome({ blocks: [{ kind: 'videos' }], ...fixedTop() })
    const kinds = async () => (await readHome(room.payload, 'hi')).blocks.map(({ kind }) => kind)
    for (const name of ['photos-1', 'photos-2']) await publish(name, { body })
    expect(await kinds()).toEqual(['videos'])
    await publish('photos-3', { body })
    expect(await kinds()).toEqual(['photo_stories', 'videos'])
  })

  it('keeps languages apart', async () => {
    await setHome({ lead: ids['india-1'], blocks: [{ kind: 'latest' }] })
    const english = await readHome(room.payload, 'en')
    expect(names(cardsOf(english))).toEqual(['english-1'])
    expect(english.lead?.href).toBe('/en/english-1/')
    expect(english.lead?.section?.name).toBe('Bihar')
  })

  it('gives photos in several sizes, and never a private original', async () => {
    const { lead } = await readHome(room.payload, 'hi')
    expect(lead?.picture?.avif).toMatch(/^\/api\/media\/file\/\S+-480x\d+\.avif 480w, .+ 1200w$/)
    expect(lead?.picture?.fallback).toMatch(/-800x\d+\.webp$/)
  })

  describe('the ground report block', () => {
    const ground = (home: Home) => {
      const block = home.blocks.find(({ kind }) => kind === 'ground_reports')
      return block?.kind === 'ground_reports' ? names(block.cards) : null
    }
    const noneTwice = (home: Home) => {
      const shown = cardsOf(home).map((card) => card.id)
      expect(new Set(shown).size).toBe(shown.length)
    }
    const noTop = { lead: null, leadRelated: [], secondary: [] }

    it('gets the only ground report, although it is the newest story of all', async () => {
      await publish('ground-1', { label: 'ground_report' })
      await setHome({ blocks: everyBlock() })
      const home = await readHome(room.payload, 'hi')
      expect(ground(home)).toEqual(['ground-1'])
      expect(home.lead).not.toBeNull()
      noneTwice(home)
      // Also when it is one of the most read stories.
      await room.payload.db.pool.query(
        `insert into article_views (day, article_id, views)
         select current_date, id, 500 from articles
         where slug in ('ground-1', 'bihar-1', 'bihar-2', 'bihar-3')`,
      )
      const popular = await readHome(room.payload, 'hi')
      expect(ground(popular)).toEqual(['ground-1'])
      expect(popular.blocks.map(({ kind }) => kind)).toContain('most_read')
      noneTwice(popular)
      await room.payload.db.pool.query('delete from article_views')
    })

    it('keeps nothing back while the block is hidden or not there', async () => {
      const hidden = everyBlock().map((block) => ({
        ...block,
        hidden: block.kind === 'ground_reports',
      }))
      for (const blocks of [hidden, [{ kind: 'latest' as const }]]) {
        await setHome({ blocks })
        const home = await readHome(room.payload, 'hi')
        expect(home.lead?.headline).toBe('ground-1')
        expect(ground(home)).toBeNull()
      }
    })

    it('lets the choices of an editor win', async () => {
      // Chosen as the main story: it stands there, and only there.
      await setHome({ lead: ids['ground-1'], blocks: everyBlock() })
      const main = await readHome(room.payload, 'hi')
      expect(main.lead?.headline).toBe('ground-1')
      expect(ground(main)).toBeNull()
      noneTwice(main)

      // Chosen for the block: these come first, then the newest one.
      await publish('ground-2', { label: 'ground_report' })
      const withPicks = (picks: string[]) =>
        setHome({
          ...noTop,
          blocks: everyBlock().map((block) =>
            block.kind === 'ground_reports'
              ? { ...block, picks: picks.map((name) => ids[name]) }
              : block,
          ),
        })
      await withPicks(['ground-1'])
      const some = await readHome(room.payload, 'hi')
      expect(ground(some)).toEqual(['ground-1', 'ground-2'])
      noneTwice(some)

      // A full block needs nothing kept back, so the newest story is free for the top.
      await withPicks(['ground-1', 'bihar-1', 'bihar-2'])
      const full = await readHome(room.payload, 'hi')
      expect(ground(full)).toEqual(['ground-1', 'bihar-1', 'bihar-2'])
      expect(full.lead?.headline).toBe('ground-2')
      noneTwice(full)
    })

    it('never leaves the homepage without a main story', async () => {
      await publish('english-ground', { language: 'en', label: 'ground_report' })
      expect((await room.step('editor', ids['english-1'], 'remove', { note: 'x' })).status).toBe(
        200,
      )
      await setHome({ blocks: everyBlock() })
      const home = await readHome(room.payload, 'en')
      expect(home.lead?.headline).toBe('english-ground')
      noneTwice(home)
    })
  })
})

it('the breaking bar needs a switch and disappears at its time', async () => {
  const soon = new Date(Date.now() + 60_000)
  const data = {
    enabled: true,
    text: 'बड़ी खबर',
    article: ids['india-2'],
    expiresAt: soon.toISOString(),
  }
  await room.payload.updateGlobal({ slug: 'breaking-news', data })
  expect(await readBreaking(room.payload)).toMatchObject({ text: 'बड़ी खबर', href: '/india-2/' })
  expect(await readBreaking(room.payload, new Date(soon.getTime() + 1))).toBeNull()
  await room.payload.updateGlobal({
    slug: 'breaking-news',
    data: { ...data, text: 'नमूना: पट्टी' },
  })
  expect(await readBreaking(room.payload), 'sample text is never shown').toBeNull()
  await room.payload.updateGlobal({ slug: 'breaking-news', data: { enabled: false } })
  expect(await readBreaking(room.payload)).toBeNull()
})

it('the menu shows only what editors switched on', async () => {
  await room.payload.updateGlobal({
    slug: 'menu',
    data: {
      items: [
        { label: 'होम', path: '/', visible: true },
        { label: 'बिहार', section: room.bihar.id, visible: true },
        { label: 'देश', section: room.india.id, visible: false },
        { label: 'English', path: '/en/', visible: true },
      ],
    },
  })
  const hindi = await readShell(room.payload, 'hi')
  expect(hindi.nav.map((link) => link.href)).toEqual(['/', '/category/bihar/', '/en/'])
  expect(hindi.whatsapp).toBeNull()
  const english = await readShell(room.payload, 'en')
  // Bihar has no English stories yet, so its English link waits.
  expect(english.nav).toEqual([{ label: 'Home', href: '/en/' }])
})

describe('dates', () => {
  it.each([
    ['2026-12-26T19:00:00Z', 'रात 12:30', '12:30 am'],
    ['2026-12-27T02:30:00Z', 'सुबह 8:00', '8:00 am'],
    ['2026-12-27T08:45:00Z', 'दोपहर 2:15', '2:15 pm'],
    ['2026-12-27T12:35:00Z', 'शाम 6:05', '6:05 pm'],
  ])('%s is %s in India', (time, hindi, english) => {
    expect(clock(time, 'hi')).toBe(hindi)
    expect(clock(time, 'en')).toBe(english)
  })

  it('shows the time today, the date this year, and the year for older stories', () => {
    const now = new Date('2026-12-27T10:00:00Z')
    expect(storyTime('2026-12-27T08:45:00Z', 'hi', now)).toBe('दोपहर 2:15')
    // Late evening on the 26th in London is already the 27th in India.
    expect(storyTime('2026-12-26T18:00:00Z', 'hi', now)).toBe('26 दिसंबर')
    expect(storyTime('2025-06-14T10:00:00Z', 'hi', now)).toBe('14 जून 2025')
    expect(fullDate(now, 'hi')).toBe('रविवार, 27 दिसंबर 2026')
  })

  it('says how long ago on cards for one day, then the date', () => {
    const now = new Date('2026-12-27T10:00:00Z')
    expect(cardTime('2026-12-27T09:59:40Z', 'hi', now)).toBe('अभी-अभी')
    expect(cardTime('2026-12-27T09:48:00Z', 'hi', now)).toBe('12 मिनट पहले')
    expect(cardTime('2026-12-26T11:00:00Z', 'en', now)).toBe('23 hr ago')
    expect(cardTime('2026-12-26T09:00:00Z', 'hi', now)).toBe('26 दिसंबर')
    expect(cardTime('2025-06-14T10:00:00Z', 'hi', now)).toBe('14 जून 2025')
  })
})

it('puts two neighbouring sections in one row, and never the one with districts', () => {
  const section = (slug: string, hasDistricts = false): HomeBlock => ({
    kind: 'section',
    section: { slug, name: slug },
    districts: hasDistricts ? [{ slug: 'gaya', name: 'गया' }] : [],
    cards: [],
  })
  const blocks = [section('bihar', true), section('delhi'), section('jk'), section('india')]
  expect(toRows(blocks).map((row) => row.kind)).toEqual(['section', 'pair', 'section'])
})
