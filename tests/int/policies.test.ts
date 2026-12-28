import config from '@payload-config'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { handleEndpoints } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

import { say } from '@/admin/words'
import { SiteSettings } from '@/globals'
import { FIRST_DRAFTS, updatePolicyPages } from '@/import/policy-pages'
import { missingFacts, plainLines } from '@/lib/missing-facts'
import type { Page } from '@/payload-types'
import { POLICY_TEXTS } from '@/policy-texts'
import { POLICY_TEXTS_ENGLISH } from '@/policy-texts-english'
import { pageBody, PAGE_SEEDS } from '@/seed-pages'
import { readPage } from '@/site/pages'
import { openNewsroom, type Newsroom } from './newsroom'

type Slug = Page['slug']
const OLD = 'पुराना मसौदा'
let room: Newsroom
const make = (slug: Slug, text: string, extra: object = {}) =>
  room.payload.create({
    collection: 'pages',
    draft: true,
    data: { slug, title: slug, language: 'hi', body: pageBody(text), _status: 'draft', ...extra },
  })
const newest = async (slug: Slug) =>
  (
    await room.payload.find({
      collection: 'pages',
      where: { slug: { equals: slug } },
      draft: true,
      depth: 0,
    })
  ).docs[0]
const textOf = (page: Page) => plainLines(page.body).join('\n')
beforeAll(async () => {
  room = await openNewsroom()
}, 60_000)

describe('links in the simple format', () => {
  const links = (text: string) =>
    JSON.stringify(pageBody(text))
      .match(/"url":"[^"]+"/g)
      ?.map((item) => item.slice(7, -1)) ?? []

  it('makes links inside lines, headings and lists, and keeps the words around them', () => {
    const body = pageBody(
      'देखें [सुधार](/corrections/) और [Google](https://google.com/a).\n- [एक](/a/)',
    )
    expect(plainLines(body)).toEqual(['देखें सुधार और Google.', 'एक'])
    expect(JSON.stringify(body).match(/"type":"link"/g)).toHaveLength(3)
  })
  it('never makes a link out of an unsafe address or a missing fact', () => {
    expect(links('[x](javascript:alert) [x](//evil.example) [x](http://a.b)')).toEqual([])
    expect(links('[NEEDS INPUT: नाम] (/a/)')).toEqual([])
  })
})

describe('the texts', () => {
  const known = new Set(PAGE_SEEDS.map(({ slug }) => `/${slug}/`))
  it.each(POLICY_TEXTS.map((page) => [page.slug, page] as const))(
    '%s is a draft with a summary, headings, a description and only real links',
    (_slug, { slug, text, description }) => {
      const lines = text.split('\n')
      expect(lines[0].startsWith('#') || lines[1].startsWith('#')).toBe(false)
      expect(lines[2]).toMatch(/^## /)
      expect(description.length).toBeLessThanOrEqual(300)
      expect(PAGE_SEEDS.find((seed) => seed.slug === slug)?.ready).toBe(false)
      const own = [...text.matchAll(/\]\((\/[^)]*)\)/g)].map((match) => match[1])
      expect(own.length).toBeGreaterThan(0)
      for (const path of own) expect(known, path).toContain(path)
      // Every missing fact names what is missing.
      expect(missingFacts(text)).not.toContain('?')
      expect(missingFacts(text).length).toBeGreaterThan(0)
    },
  )
  it.each(POLICY_TEXTS.map((page) => [page.slug, page] as const))(
    '%s says the same in English: headings, lists, links, numbers and missing facts',
    (slug, { text }) => {
      const english = POLICY_TEXTS_ENGLISH[slug]
      const kinds = (value: string) =>
        value.split('\n').map((line) => line.match(/^(## |- )/)?.[0] ?? 'text')
      expect(kinds(english.text)).toEqual(kinds(text))
      const facts = (value: string) =>
        value.split('\n').map((line) => ({
          links: [...line.matchAll(/\]\(([^)]*)\)/g)].map((match) => match[1]).sort(),
          numbers: (line.match(/\d+/g) ?? []).sort(),
          missing: missingFacts(line).length,
        }))
      expect(facts(english.text)).toEqual(facts(text))
      expect(`${english.title}${english.description}${english.text}`).not.toMatch(/[\u0900-\u097f]/)
      expect(english.description.length).toBeLessThanOrEqual(300)
    },
  )
  it('uses the contact address from the site settings and no phone number', () => {
    const email = SiteSettings.fields.find((field) => 'name' in field && field.name === 'email')
    const texts = POLICY_TEXTS.map(({ text }) => text).join('\n')
    const found = new Set(texts.match(/[\w.]+@[\w.]+\w/g))
    expect([...found]).toEqual([(email as { defaultValue: string }).defaultValue])
    expect(texts).not.toMatch(/\d{5}[ -]?\d{5}/)
  })
  it('names only code that exists: the privacy page must be read again when these files change', () => {
    for (const path of ['src/app/api/contact', 'src/app/api/newsletter', 'src/app/api/view']) {
      expect(existsSync(path), path).toBe(true)
    }
    // A new address that takes reader data belongs into the privacy page first.
    // "cards" stores nothing. Its words wait in docs/PRIVACY-DRAFT-READER-FEATURES.md.
    expect(readdirSync(join('src', 'app', 'api')).sort()).toEqual(
      ['cards', 'contact', 'indexnow-key', 'menu', 'newsletter', 'refresh', 'view'].sort(),
    )
  })
})

describe('publishing', () => {
  const save = (id: number, data: object, draft = false) =>
    room.api('editor', 'PATCH', `/pages/${id}?depth=0${draft ? '&draft=true' : ''}`, data)

  it('is refused while a fact is missing in text, title or description, and says which', async () => {
    const { id } = await make(
      'advertise',
      'मालिक: [NEEDS INPUT: मालिक का नाम]\n- [NEEDS INPUT: पता]',
    )
    const refused = await save(id, { _status: 'published' })
    expect(refused.status).toBe(400)
    expect(refused.text).toContain('This page cannot be published yet')
    expect(refused.text).toContain('मालिक का नाम; पता')
    // The panel keeps its language in a cookie.
    const hindi = await handleEndpoints({
      config,
      request: new Request(`http://localhost:3401/api/pages/${id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `JWT ${room.people.editor.token}`,
          'Content-Type': 'application/json',
          Cookie: 'payload-lng=hi',
        },
        body: JSON.stringify({ _status: 'published' }),
      }),
    })
    expect(await hindi.text()).toContain('यह पेज अभी नहीं छप सकता')
    expect((await save(id, { title: 'नया [NEEDS INPUT: x]', _status: 'draft' }, true)).status).toBe(
      200,
    )

    const body = pageBody('सब भरा हुआ है।')
    const fields = { body, title: 'ठीक', seoDescription: 'ठीक' }
    for (const hole of [{ title: '[NEEDS INPUT: a]' }, { seoDescription: '[needs input]' }]) {
      expect((await save(id, { ...fields, ...hole, _status: 'published' })).status).toBe(400)
    }
    expect(await readPage(room.payload, 'terms', true)).toBeNull()
    expect((await save(id, { ...fields, _status: 'published' })).status).toBe(200)
    expect((await readPage(room.payload, 'advertise', true))!.isDraft).toBe(false)
  })

  it('finds a marker that is split by bold letters', () => {
    const body = pageBody('[NEEDS IN')
    const [line] = body.root.children as unknown as { children: object[] }[]
    line.children.push({ type: 'text', text: 'PUT: नाम', format: 1 }, { type: 'text', text: ']' })
    expect(plainLines(body).flatMap(missingFacts)).toEqual(['नाम'])
  })

  it('the message exists in English', () => {
    expect(say('यह पेज अभी नहीं छप सकता। पहले यह जानकारी भरें: नाम; पता', 'en')).toBe(
      'This page cannot be published yet. First fill in: नाम; पता',
    )
  })

  it('works for each new page once its facts are filled in, with all its links', async () => {
    for (const { slug, title, description, text } of POLICY_TEXTS) {
      const { id } = await make(slug, text, { title, seoDescription: description })
      expect((await save(id, { _status: 'published' })).status, slug).toBe(400)
      expect(await readPage(room.payload, slug, true), slug).toBeNull()
      const body = pageBody(text.replace(/\[NEEDS INPUT: [^\]]+\]/g, 'जाँच का शब्द'))
      const answer = await save(id, { body, _status: 'published' })
      expect(answer.status, `${slug}: ${answer.text.slice(0, 300)}`).toBe(200)
      await room.payload.delete({ collection: 'pages', id })
    }
  })
})

describe('the update of old drafts', () => {
  const outcomes = async (go: boolean) =>
    Object.fromEntries(
      (await updatePolicyPages(room.payload, go)).map(({ slug, outcome }) => [slug, outcome]),
    )

  it('replaces only what nobody touched, and is safe twice', async () => {
    // The first drafts are known by their fingerprint, so the test puts its own in their place.
    const { pageSeal } = await import('@/import/policy-pages')
    const real = { ...FIRST_DRAFTS }
    for (const slug of Object.keys(FIRST_DRAFTS)) {
      FIRST_DRAFTS[slug] = pageSeal(slug, pageBody(OLD), null)
    }
    await make('editorial-policy', OLD)
    await make('corrections', `${OLD} और एक शब्द`)
    await make('fact-check-policy', OLD, { seoDescription: 'किसी ने लिखा' })
    const { id: published } = await make('ownership', OLD)
    await room.api('editor', 'PATCH', `/pages/${published}`, { _status: 'published' })
    // Taken back to a draft: it was public once, so it stays as it is.
    await room.api('editor', 'PATCH', `/pages/${published}`, { _status: 'draft' })
    const { id: live } = await make('privacy-policy', OLD)
    await room.api('editor', 'PATCH', `/pages/${live}`, { _status: 'published' })

    const expected = {
      'editorial-policy': 'replace',
      corrections: 'edited',
      'fact-check-policy': 'edited',
      ownership: 'published',
      'privacy-policy': 'published',
      terms: 'missing',
    }
    expect(await outcomes(false)).toEqual(expected)
    expect(textOf(await newest('editorial-policy'))).toBe(OLD)

    expect(await outcomes(true)).toEqual(expected)
    const page = await newest('editorial-policy')
    expect(textOf(page)).toContain('खबर रिपोर्टर से पाठक तक')
    expect([page._status, page.title]).toEqual(['draft', 'संपादकीय नीति'])
    expect(page.seoDescription).toBeTruthy()
    expect(page.titleEnglish).toBe('Editorial policy')
    expect(plainLines(page.bodyEnglish)).toContain('Our independence')
    expect(await readPage(room.payload, 'editorial-policy', true)).toBeNull()
    for (const slug of [
      'corrections',
      'fact-check-policy',
      'ownership',
      'privacy-policy',
    ] as const) {
      expect(textOf(await newest(slug)), slug).toContain(OLD)
    }

    const again = { ...expected, 'editorial-policy': 'ready' }
    expect(await outcomes(true)).toEqual(again)

    // A draft from before the translation gets it. The Hindi text stays, and English of an editor too.
    const english = (data: object) =>
      room.payload.update({ collection: 'pages', id: page.id, draft: true, data })
    await english({ titleEnglish: null, bodyEnglish: null, seoDescriptionEnglish: null })
    expect((await outcomes(false))['editorial-policy']).toBe('english')
    expect((await newest('editorial-policy')).bodyEnglish).toBeNull()
    expect((await outcomes(true))['editorial-policy']).toBe('english')
    const filled = await newest('editorial-policy')
    expect([filled._status, filled.body]).toEqual(['draft', page.body])
    expect(plainLines(filled.bodyEnglish)).toContain('Our independence')
    await english({ bodyEnglish: pageBody('Written by an editor') })
    expect(await outcomes(true)).toEqual(again)
    expect(plainLines((await newest('editorial-policy')).bodyEnglish)).toEqual([
      'Written by an editor',
    ])
    // Once somebody edits the new text, it is theirs.
    await room.api('editor', 'PATCH', `/pages/${page.id}?draft=true`, {
      title: 'बदला',
      _status: 'draft',
    })
    expect((await outcomes(true))['editorial-policy']).toBe('edited')
    Object.assign(FIRST_DRAFTS, real)
  })
})
