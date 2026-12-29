import { beforeAll, describe, expect, it } from 'vitest'

import { searchText } from '@/lib/search-text'
import { markWords, searchStories } from '@/site/search'
import { bodyText, openNewsroom, type Newsroom } from './newsroom'

describe('one spelling for every way of writing', () => {
  it.each([
    ['बिहार चुनाव', 'bihar chunav'],
    ['बिहार चुनाव', 'Bihar Chunaav'],
    ['दिल्ली पुलिस', 'delhi police'],
    ['राहुल गांधी', 'rahul gandhi'],
    ['औरंगाबाद', 'aurangabad'],
    ['कश्मीर', 'kashmir'],
    ['फिर', 'phir'],
    ['वक़्फ़', 'waqf'],
    ['सड़क', 'sadak'],
    ['ज़मीन', 'zameen'],
    ['काँग्रेस', 'congress'],
    ['२०२६', '2026'],
  ])('%s = %s', (hindi, roman) => {
    expect(searchText(hindi)).toBe(searchText(roman))
  })
  it('keeps different words apart', () => {
    expect(searchText('गया')).not.toBe(searchText('पटना'))
  })
})

it('marks the searched words, also when they were typed in Roman letters', () => {
  const marked = (headline: string, text: string) =>
    markWords(headline, text).flatMap(({ part, isMatch }) => (isMatch ? [part] : []))
  expect(marked('गया में गायब हुई फ़ाइल', 'gaya')).toEqual(['गया'])
  expect(marked('बिहार चुनाव का दिन', 'chun')).toEqual(['चुनाव'])
  expect(marked('बिहार चुनाव', 'patna')).toEqual([])
})

describe('search', () => {
  let room: Newsroom
  let ids: Record<string, number>
  const find = async (text: string, extra: object = {}) =>
    searchStories(room.payload, { text, page: 1, ...extra }, 'hi')
  const has = async (text: string, extra: object = {}) =>
    (await find(text, extra)).cards.map((card) => card.id)

  beforeAll(async () => {
    room = await openNewsroom()
    const publish = async (extra: object) => {
      const { id } = await room.draft('editor', extra)
      expect((await room.publish('editor', id)).status).toBe(200)
      return id
    }
    ids = {
      election: await publish({ headline: 'बिहार चुनाव की तारीख तय' }),
      body: await publish({ headline: 'पटना में बैठक', body: bodyText('यहाँ चुनाव पर बात हुई') }),
      india: await publish({ headline: 'संसद में बहस', section: room.india.id }),
      english: await publish({ headline: 'Bridge opens in Gaya', language: 'en' }),
      secret: (await room.draft('editor', { headline: 'बिहार चुनाव की गुप्त खबर' })).id,
    }
  })

  it('finds the same stories in Hindi and in Roman letters, headline first', async () => {
    expect(await has('chunav')).toEqual([ids.election, ids.body])
    expect(await has('चुनाव')).toEqual([ids.election, ids.body])
  })
  it('needs every word, and accepts the start of a word', async () => {
    expect(await has('bihar chun')).toEqual(expect.arrayContaining([ids.election]))
    expect((await find('chunav cricket')).isGuess).toBe(true)
  })
  it('leaves nothing behind on the connection after a search for similar headlines', async () => {
    // A connection that never searched this way does not know the setting yet: null.
    const threshold = async () => {
      const { rows } = await room.payload.db.pool.query(
        `select current_setting('pg_trgm.word_similarity_threshold', true) as number`,
      )
      return rows[0].number
    }
    const { cards, isGuess } = await find('chunav cricket')
    expect(isGuess).toBe(true)
    expect(cards.map(({ id }) => id)).toContain(ids.election)
    const seen = new Set(await Promise.all(Array.from({ length: 10 }, threshold)))
    expect(seen).toContain('0.6')
    expect([...seen].filter((number) => number && number !== '0.6')).toEqual([])
  })
  it('never shows a draft', async () => {
    expect(await has('गुप्त')).toEqual([])
  })
  it('finds English stories too', async () => {
    expect(await has('bridge')).toEqual([ids.english])
  })
  it('filters by section and by time', async () => {
    expect(await has('sansad', { section: 'india' })).toEqual([ids.india])
    expect(await has('sansad', { section: 'bihar' })).toEqual([])
    await room.payload.db.pool.query(
      `update articles set first_published_at = now() - interval '10 days' where id = $1`,
      [ids.india],
    )
    expect(await has('sansad', { period: 'week' })).toEqual([])
    expect(await has('sansad', { period: 'month' })).toEqual([ids.india])
  })
  it('offers similar headlines after a typing mistake', async () => {
    const result = await find('bihaar chunbav')
    expect(result.isGuess).toBe(true)
    expect(result.cards[0].id).toBe(ids.election)
  })
  it('survives signs that mean something in a database', async () => {
    for (const text of ["'; drop table articles; --", '& | ! :*', '%%%', '\\', '((']) {
      expect((await find(text)).total).toBe(0)
    }
  })
  it('forgets a removed story and learns a changed one', async () => {
    await room.publish('editor', ids.body, { headline: 'पटना में नई सड़क' })
    expect(await has('sadak')).toEqual([ids.body])
    await room.step('editor', ids.body, 'remove', { note: 'गलत' })
    expect(await has('sadak')).toEqual([])
  })
})
