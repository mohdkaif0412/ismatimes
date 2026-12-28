import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'

import { TRUST_PAGES } from '@/collections/Operations'
import { FIXED_PAGES, followChoice, inLanguage, linkIn } from '@/lib/other-language'
import type { Page } from '@/payload-types'
import { pageBody } from '@/seed-pages'
import { pageIn } from '@/site/page-english'

const PAIRS = [
  ['/', '/en/'],
  ['/contact-us/', '/en/contact-us/'],
  ['/search/', '/en/search/'],
  ['/saved/', '/en/saved/'],
  ['/category/bihar/gaya/', '/en/category/bihar/gaya/'],
  ['/tag/बाढ़/', '/en/tag/बाढ़/'],
  ['/author/isma-times-desk/', '/en/author/isma-times-desk/'],
]

describe('the same page in the other language', () => {
  it('knows every fixed page of the newsroom', () => {
    expect([...FIXED_PAGES].sort()).toEqual(TRUST_PAGES.map(({ value }) => value).sort())
  })
  it.each(PAIRS)('%s and %s belong together', (hindi, english) => {
    for (const path of [hindi, english]) {
      expect(inLanguage(path, 'hi')).toBe(hindi)
      expect(inLanguage(path, 'en')).toBe(english)
    }
  })
  it('opens a long list at its first page, and leaves stories alone', () => {
    expect(inLanguage('/category/bihar/page/7/', 'en')).toBe('/en/category/bihar/')
    for (const story of ['/gaya-news/', '/en/gaya-news/', '/contact-us-now/', '/english-news/']) {
      expect(inLanguage(story, 'en')).toBeNull()
    }
    expect(linkIn('/gaya-news/', 'en')).toBe('/gaya-news/')
    expect(linkIn('/contact-us/', 'hi')).toBe('/contact-us/')
  })
})

/** Runs the first lines of a page like a browser, and says where it goes. */
function open(url: string, lang: string, chosen: string | null) {
  const { pathname, search, hash } = new URL(url, 'http://x')
  let to: string | null = null
  runInNewContext(followChoice, {
    localStorage: { getItem: () => chosen },
    document: { documentElement: { lang, style: {} } },
    location: { pathname, search, hash, replace: (next: string) => (to = next) },
    setTimeout: () => 0,
  })
  return to
}

it('a page opened directly follows the choice, but never a story, and never in a circle', () => {
  expect(open('/contact-us/#form', 'hi', 'en')).toBe('/en/contact-us/#form')
  expect(open('/en/search/?q=gaya', 'en', 'hi')).toBe('/search/?q=gaya')
  expect(open('/category/bihar/page/3/', 'hi', 'en')).toBe('/en/category/bihar/')
  expect(open('/gaya-news/', 'hi', 'en')).toBeNull()
  for (const [hindi, english] of PAIRS) {
    expect(open(hindi, 'hi', 'hi')).toBeNull()
    expect(open(english, 'en', 'en')).toBeNull()
    expect(open(hindi, 'hi', null)).toBeNull()
    expect(open(hindi, 'hi', 'fr')).toBeNull()
  }
})

describe('the text of a fixed page in English', () => {
  const page = (extra: object = {}) =>
    ({ title: 'शर्तें', language: 'hi', body: pageBody('नियम'), ...extra }) as Page
  it('shows what the newsroom wrote in English', () => {
    const written = page({ titleEnglish: 'Our terms', bodyEnglish: pageBody('Rules') })
    expect(pageIn('terms', written, 'en')).toMatchObject({
      title: 'Our terms',
      body: written.bodyEnglish,
      language: 'en',
      isReady: true,
    })
    expect(pageIn('terms', written, 'hi')).toMatchObject({ title: 'शर्तें', body: written.body })
  })
  it('without it shows the Hindi text and says so, also when the English box was emptied', () => {
    for (const extra of [{}, { bodyEnglish: pageBody(' ') }]) {
      const shown = pageIn('terms', page(extra), 'en')
      expect(shown).toMatchObject({ title: 'Terms and conditions', language: 'hi', isReady: false })
    }
  })
  it('uses names in English letters as they are, and our translation of the contact page', () => {
    const team = page({ title: 'हमारी टीम', body: pageBody('## A. Name\nEditor') })
    expect(pageIn('team', team, 'en')).toMatchObject({ title: 'Our team', isReady: true })
    expect(pageIn('contact-us', page(), 'en')).toMatchObject({ language: 'en', isReady: true })
  })
})
