import { cleanSlug } from '../lib/slug'
import { plainText } from './convert'
import type { OldPost } from './source'

/** WordPress category number -> our section. The most exact one comes first. */
const SECTIONS: [number, string][] = [
  [7, 'muslim-world'],
  [40, 'delhi-ncr'],
  [5, 'sports'],
  [2, 'tech'],
  [6, 'world'],
  [41, 'press-release'],
  [1, 'articles'],
  [3, 'india'],
]
const PRESS_RELEASE = 41

export function languageOf(post: OldPost): 'hi' | 'en' {
  const text = `${plainText(post.title.rendered)} ${plainText(post.content.rendered)}`
  const hindi = text.match(/\p{Script=Devanagari}/gu)?.length ?? 0
  const english = text.match(/[a-z]/gi)?.length ?? 0
  return hindi >= english ? 'hi' : 'en'
}

/** The facts of an old story, before photos and body are converted. */
export function describe(post: OldPost) {
  const oldSlug = safeDecode(post.slug)
  return {
    headline: plainText(post.title.rendered),
    summary: plainText(post.excerpt.rendered),
    language: languageOf(post),
    // Empty for three old stories without an address: they get one from the headline.
    slug: cleanSlug(oldSlug),
    oldSlug,
    section: SECTIONS.find(([category]) => post.categories.includes(category))?.[1] ?? 'india',
    label: post.categories.includes(PRESS_RELEASE) ? ('press_release' as const) : ('news' as const),
    // WordPress gives Indian time without saying so.
    firstPublishedAt: new Date(`${post.date}+05:30`).toISOString(),
  }
}

function safeDecode(slug: string) {
  try {
    return decodeURIComponent(slug).normalize('NFC')
  } catch {
    return slug
  }
}
