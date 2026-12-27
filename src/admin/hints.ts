import { idsOf } from '../lib/relation'

/** Our own advice for editors. None of these are limits of Google, and none stops publishing. */
export const GOOD_PHOTO_WIDTH = 1200
export const GOOD_TITLE_LENGTH = 60

const words = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])

/** True when the summary says little more than the headline does. */
export function repeatsHeadline(headline: string, summary: string): boolean {
  const [title, text] = [words(headline), words(summary)]
  if (title.size < 3 || !text.size) return false
  const fresh = [...text].filter((word) => !title.has(word)).length
  return fresh < Math.max(3, text.size * 0.3)
}

/** Does the text lead to another page of this site? */
export function hasOwnLink(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasOwnLink)
  if (!value || typeof value !== 'object') return false
  const node = value as Record<string, unknown>
  const fields = (node.fields ?? {}) as { linkType?: string; url?: string; blockType?: string }
  if (node.type === 'block') return fields.blockType === 'relatedStory'
  if (node.type === 'link' || node.type === 'autolink') {
    return (
      fields.linkType === 'internal' ||
      /^(\/(?!\/)|https?:\/\/(www\.)?ismatimes\.com(\/|$))/i.test(fields.url ?? '')
    )
  }
  return hasOwnLink(node.root ?? node.children)
}

type Story = {
  headline: string
  summary: string
  seoTitle: string
  body: unknown
  relatedStories: unknown
  sources: number
  photoWidth: number | null
}
export type Hint = { text: string; field: string; tab: number }

export function hintsFor(story: Story): Hint[] {
  const hints: Hint[] = []
  const add = (isNeeded: boolean, text: string, field: string, tab: number) => {
    if (isNeeded) hints.push({ text, field, tab })
  }
  add(
    story.photoWidth !== null && story.photoWidth < GOOD_PHOTO_WIDTH,
    'मुख्य फ़ोटो 1200px से छोटी है। बड़ी फ़ोटो Google में बेहतर दिखती है।',
    'leadImage',
    1,
  )
  add(
    repeatsHeadline(story.headline, story.summary),
    'सारांश हेडलाइन को ही दोहराता है। कोई नई बात लिखें।',
    'summary',
    0,
  )
  add(
    (story.seoTitle || story.headline).length > GOOD_TITLE_LENGTH,
    'Google में शीर्षक कट सकता है। लगभग 60 अक्षर का छोटा शीर्षक लिखें।',
    'seoTitle',
    2,
  )
  add(story.sources === 0, 'कोई स्रोत नहीं लिखा है।', 'sources', 3)
  add(
    !hasOwnLink(story.body) && !idsOf(story.relatedStories).length,
    'अपनी किसी दूसरी खबर का लिंक नहीं है।',
    'relatedStories',
    0,
  )
  return hints
}
