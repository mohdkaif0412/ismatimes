import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { GET as menuRoute } from '@/app/api/menu/route'
import { forgetKept, keep } from '@/lib/server/keep'
import { readMenu } from '@/site/menu'
import { openNewsroom, type Newsroom } from './newsroom'

beforeEach(forgetKept)

describe('ready answers', () => {
  it('are made once for many readers, and again when they are old', async () => {
    const make = vi.fn(async () => ({}))
    const all = await Promise.all(Array.from({ length: 20 }, () => keep('a', 60, make, 1000)))
    expect(new Set(all).size).toBe(1)
    await keep('a', 60, make, 60_999)
    expect(make).toHaveBeenCalledTimes(1)
    await keep('a', 60, make, 61_000)
    expect(make).toHaveBeenCalledTimes(2)
    await keep('b', 60, make, 61_000)
    expect(make).toHaveBeenCalledTimes(3)
  })

  it('a failure is not kept', async () => {
    await expect(keep('a', 60, () => Promise.reject(new Error('off')))).rejects.toThrow('off')
    expect(await keep('a', 60, async () => 'back')).toBe('back')
  })

  it('an answer that began before a change is not given to anybody after it', async () => {
    let finish: (text: string) => void = () => {}
    const old = keep('a', 60, () => new Promise<string>((resolve) => (finish = resolve)))
    forgetKept()
    const fresh = keep('a', 60, async () => 'new')
    finish('old')
    expect(await old).toBe('old')
    expect(await fresh).toBe('new')
    expect(await keep('a', 60, async () => 'newer')).toBe('new')
  })
})

describe('the panels under the menu', () => {
  let room: Newsroom
  const ids: number[] = []
  beforeAll(async () => {
    room = await openNewsroom()
    for (const section of [room.bihar.id, room.india.id]) {
      for (let i = 1; i <= 6; i++) {
        const { id } = await room.draft('editor', { headline: `खबर ${section}-${i}`, section })
        await room.publish('editor', id)
        ids.push(id)
      }
    }
    await room.draft('editor', { headline: 'सिर्फ़ ड्राफ़्ट' })
    await room.payload.updateGlobal({
      slug: 'menu',
      data: {
        items: [room.bihar, room.india].map(({ id, name }) => ({
          label: name,
          section: id,
          visible: true,
        })),
      },
    })
  }, 60_000)
  afterAll(() => room.payload.destroy())

  it('show the newest four of each section, and nothing unpublished', async () => {
    const menu = await readMenu(room.payload, 'hi')
    expect(Object.keys(menu)).toEqual(['/category/bihar/', '/category/india/'])
    const headlines = menu['/category/india/'].stories.map(({ headline }) => headline)
    expect(headlines).toEqual([6, 5, 4, 3].map((i) => `खबर ${room.india.id}-${i}`))
    expect(menu['/category/bihar/'].stories).toHaveLength(4)
    expect(JSON.stringify(menu)).not.toContain('ड्राफ़्ट')
    expect(await readMenu(room.payload, 'en')).toEqual({})
  })

  it('ask the database a few times once, and then not at all', async () => {
    const ask = vi.spyOn(room.payload.db.pool, 'query')
    await readMenu(room.payload, 'hi')
    expect(ask.mock.calls.length).toBeLessThan(30)
    ask.mockClear()
    await Promise.all(Array.from({ length: 50 }, () => readMenu(room.payload, 'hi')))
    expect(ask).not.toHaveBeenCalled()
    ask.mockRestore()
  })

  it('lose a removed story as soon as the pages are renewed', async () => {
    const has = async () => JSON.stringify(await readMenu(room.payload, 'hi')).includes('-6"')
    expect(await has()).toBe(true)
    for (const id of [ids[5], ids[11]]) await room.step('editor', id, 'remove', { note: 'गलत' })
    forgetKept()
    expect(await has()).toBe(false)
  })

  it('have a limit for each visitor', async () => {
    const ask = (address: string) =>
      menuRoute(new Request('http://x/api/menu', { headers: { 'x-real-ip': address } }))
    for (let i = 0; i < 120; i++) await ask('10.0.0.1')
    expect((await ask('10.0.0.1')).status).toBe(429)
    expect((await ask('10.0.0.2')).status).toBe(200)
  })
})
