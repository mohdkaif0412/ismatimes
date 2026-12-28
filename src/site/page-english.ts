import { plainLines } from '../lib/missing-facts'
import type { Page } from '../payload-types'
import { pageBody } from '../seed-pages'
import type { FixedSlug } from './pages'
import type { Language } from './text'

const TITLES: Record<FixedSlug, string> = {
  'about-us': 'About us',
  'contact-us': 'Contact us',
  team: 'Our team',
  'editorial-policy': 'Editorial policy',
  corrections: 'Corrections policy',
  'fact-check-policy': 'Fact-check policy',
  ownership: 'Ownership',
  'privacy-policy': 'Privacy policy',
  terms: 'Terms and conditions',
  advertise: 'Advertise with us',
}

/** Translations of our own first Hindi texts. Used until an editor writes English in the newsroom. */
const FIRST_TEXTS: Partial<Record<FixedSlug, string>> = {
  'contact-us':
    'Write to us with news, suggestions, complaints or to report a mistake. You can fill in the form below, or contact us by email or phone.',
  advertise:
    'Advertise your organisation, shop, school or event on the ISMA TIMES website. Every ad is clearly marked "Advertisement", and paid content has "Sponsored" written at the very top. Advertising has no influence on our news.',
}

const HINDI = /[\u0900-\u097f]/
type Shown = {
  title: string
  body: Page['body'] | null
  /** The language the text itself is in. */
  language: Language
  description: string | null
  /** False: this text exists only in the other language so far. */
  isReady: boolean
}

/** What a fixed page shows in this language. A missing translation shows the Hindi text, and says so. */
export function pageIn(slug: FixedSlug, page: Page | null, language: Language): Shown | null {
  if (language === 'hi') {
    return page
      ? {
          title: page.title,
          body: page.body,
          language: page.language,
          description: page.seoDescription || null,
          isReady: true,
        }
      : null
  }
  const title = page?.titleEnglish || (page?.language === 'en' ? page.title : TITLES[slug])
  const own = page?.seoDescriptionEnglish || null
  const written = plainLines(page?.bodyEnglish).some((line) => line.trim())
  if (written) {
    return { title, body: page!.bodyEnglish!, language, description: own, isReady: true }
  }
  // Names and job titles are often in English letters already, whatever the page calls itself.
  if (page && !plainLines(page.body).some((line) => HINDI.test(line))) {
    const description = own || (page.language === 'en' ? page.seoDescription : null) || null
    return { title, body: page.body, language, description, isReady: true }
  }
  const first = FIRST_TEXTS[slug]
  if (first) return { title, body: pageBody(first), language, description: own, isReady: true }
  return {
    title,
    body: page?.body ?? null,
    language: page?.language ?? 'hi',
    description: own,
    isReady: false,
  }
}
