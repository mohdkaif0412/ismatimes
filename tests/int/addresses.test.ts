import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { GET as cardsRoute } from '@/app/api/cards/route'
import { GET as menuRoute } from '@/app/api/menu/route'
import { GET as healthRoute } from '@/app/healthz/route'
import { forgetKept } from '@/lib/server/keep'
import { bodyText, openNewsroom, type Newsroom } from './newsroom'

/**
 * The exact answers of the addresses that our own pages ask. A part that is missing, new or named
 * differently fails here, before a page breaks without anybody noticing.
 */
let room: Newsroom
let id: number
beforeAll(async () => {
  room = await openNewsroom()
  id = (await room.draft('editor', { district: room.gaya.id })).id
  expect((await room.publish('editor', id)).status).toBe(200)
  // The menu shows a section only when it has some stories.
  for (let i = 1; i <= 5; i++) {
    const { id: other } = await room.draft('editor', { headline: `खबर ${i}` })
    expect((await room.publish('editor', other)).status).toBe(200)
  }
  await room.payload.updateGlobal({
    slug: 'menu',
    data: { items: [{ label: 'बिहार', section: room.bihar.id, visible: true }] },
  })
}, 60_000)
afterAll(() => room.payload.destroy())
beforeEach(() => {
  forgetKept()
  ;(globalThis as { __limits?: { entries: Map<string, unknown> } }).__limits?.entries.clear()
})

const read = async (answer: Response) => ({
  status: answer.status,
  cache: answer.headers.get('cache-control'),
  body: await answer.json(),
})
const cards = async (query: string) =>
  read(await cardsRoute(new Request(`http://localhost:3401/api/cards${query}`)))
const menu = async (query = '') =>
  read(await menuRoute(new Request(`http://localhost:3401/api/menu${query}`)))

const card = () => ({
  id,
  href: expect.stringMatching(/^\/[^/]+\/$/),
  language: 'hi',
  headline: 'गया में नया पुल खुला',
  kicker: 'बिहार',
  time: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/),
  picture: {
    avif: expect.stringContaining('/api/media/file/'),
    webp: expect.stringContaining('/api/media/file/'),
    alt: '',
    width: expect.any(Number),
    height: expect.any(Number),
    fallback: expect.stringContaining('/api/media/file/'),
    focus: '50% 50%',
  },
})

describe('/api/cards', () => {
  it('gives saved stories by number', async () => {
    const answer = await cards(`?ids=${id}`)
    expect(answer).toStrictEqual({ status: 200, cache: 'no-store', body: { cards: [card()] } })
  })
  it('gives the newest stories of a district, which may be kept for a minute', async () => {
    const answer = await cards('?district=gaya')
    expect(answer.cache).toBe('public, max-age=60')
    expect(answer.body).toStrictEqual({ cards: [card()] })
    expect((await cards('?district=gaya&language=en')).body).toStrictEqual({ cards: [] })
  })
  it.each([
    '',
    '?ids=',
    '?ids=abc,-1,0,1.5,99999999999',
    "?ids=1' or 1=1",
    '?district=',
    '?district=GAYA',
    '?district=../../etc',
    '?district=not-there',
    '?ids=999999',
  ])('gives an empty list for "%s"', async (query) => {
    const { status, body } = await cards(query)
    expect({ status, body }).toStrictEqual({ status: 200, body: { cards: [] } })
  })
  it('takes an unknown language as Hindi, and at most 100 numbers', async () => {
    expect((await cards(`?ids=${id}&language=xx`)).body).toStrictEqual({ cards: [card()] })
    const many = Array.from({ length: 100 }, (_, i) => 5000 + i)
    expect((await cards(`?ids=${[...many, id]}`)).body).toStrictEqual({ cards: [] })
  })
  it('says 429 with an empty list after too many questions', async () => {
    for (let i = 0; i < 120; i++) await cards('')
    expect(await cards('')).toStrictEqual({ status: 429, cache: 'no-store', body: { cards: [] } })
  })
})

describe('/api/menu', () => {
  it('gives the panel of each section in the menu', async () => {
    expect(await menu()).toStrictEqual({
      status: 200,
      cache: 'no-store',
      body: {
        '/category/bihar/': {
          districts: [{ label: 'गया', href: '/category/bihar/gaya/' }],
          stories: [5, 4, 3, 2].map((i) => ({
            href: expect.stringMatching(/^\/[^/]+\/$/),
            headline: `खबर ${i}`,
            image: expect.stringContaining('/api/media/file/'),
          })),
        },
      },
    })
  })
  it('gives nothing for a language without stories, and Hindi for an unknown one', async () => {
    expect((await menu('?language=en')).body).toStrictEqual({})
    expect(Object.keys((await menu('?language=xx')).body)).toEqual(['/category/bihar/'])
  })
})

describe('/healthz', () => {
  it('says ok, or error when the database does not answer, and nothing more', async () => {
    expect(await read(await healthRoute())).toStrictEqual({
      status: 200,
      cache: 'no-store',
      body: { status: 'ok' },
    })
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const query = vi
      .spyOn(room.payload.db.pool, 'query')
      .mockImplementation(() => Promise.reject(new Error('off')) as never)
    try {
      expect(await read(await healthRoute())).toStrictEqual({
        status: 503,
        cache: 'no-store',
        body: { status: 'error' },
      })
    } finally {
      query.mockRestore()
      quiet.mockRestore()
    }
  })
})

describe('/api/articles/:id/workflow', () => {
  const send = (who: Parameters<Newsroom['api']>[0], story: number | string, body?: unknown) =>
    room.api(who, 'POST', `/articles/${story}/workflow`, body)
  const errors = (message: string) => ({ errors: [{ message }] })

  it('gives the number, the new step and the address of the story', async () => {
    const draft = await room.draft('reporter', { body: bodyText('एक और खबर।') })
    const { status, json } = await send('reporter', draft.id, { action: 'submit' })
    expect(status).toBe(200)
    expect(json).toStrictEqual({
      id: draft.id,
      workflow: 'in_review',
      slug: expect.stringMatching(/^gaya-men-naya-pul-khula-\d$/),
    })
  })
  it.each<[string, unknown]>([
    ['nothing', undefined],
    ['no action', {}],
    ['an unknown action', { action: 'delete' }],
    ['a list', [{ action: 'submit' }]],
    ['a note that is no text', { action: 'remove', note: 5 }],
    ['a note that is too long', { action: 'remove', note: 'x'.repeat(1001) }],
    ['a time that is no time', { action: 'schedule', publishAt: 'tomorrow' }],
  ])('refuses %s with 400', async (_, body) => {
    const { status, json } = await send('editor', id, body)
    expect(status).toBe(400)
    expect(json).toStrictEqual(errors('This request is not valid.'))
  })
  it('refuses a story number that is no number, a story that is not there, and visitors', async () => {
    expect((await send('editor', 'abc', { action: 'submit' })).status).toBe(400)
    expect((await send('editor', 999_999, { action: 'submit' })).status).toBe(404)
    const visitor = await send(null, id, { action: 'remove', note: 'x' })
    expect(visitor.status).toBe(401)
    expect(visitor.json).toStrictEqual(errors('Please log in first.'))
  })
})
