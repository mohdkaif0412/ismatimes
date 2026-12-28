import type { ArticlesSelect, Article, Media } from '../payload-types'

import { articlePath, authorPath, sectionPath } from '../lib/paths'
import type { Language } from './text'

export type Picture = {
  alt: string
  width: number
  height: number
  /** Where the important part of the photo is, for example "50% 20%". */
  focus: string
  avif: string
  webp: string
  fallback: string
}
export type Writer = { name: string; href: string; photo: Picture | null }
export type Card = {
  id: number
  language: Language
  href: string
  headline: string
  summary: string
  label: string
  section: { slug: string; name: string; href: string } | null
  /** The district, when the story has one. */
  place: string | null
  time: string
  picture: Picture | null
  writers: Writer[]
  videoId: string | null
  videoUpright: boolean
}

/** Only what a card shows, so the server reads little from the database. */
export const cardFields = {
  headline: true,
  shortHeadline: true,
  summary: true,
  label: true,
  language: true,
  slug: true,
  section: true,
  district: true,
  authors: true,
  leadImage: true,
  firstPublishedAt: true,
  videoId: true,
  videoUpright: true,
} as const satisfies ArticlesSelect<true>
export type CardStory = Pick<Article, 'id' | keyof typeof cardFields>

const filled = <T extends object>(value: T | number | null | undefined): T | null =>
  value && typeof value === 'object' ? value : null

/** Works for our own server and for cloud storage: photos always come from this website. */
const pathOf = (url: string) => (URL.canParse(url) ? new URL(url).pathname : url)

export function toPicture(value: Media | number | null | undefined): Picture | null {
  const media = filled(value)
  if (!media?.width || !media.height) return null
  const set = (format: 'avif' | 'webp') => {
    const seen = new Set<number>()
    return ([480, 800, 1200] as const)
      .flatMap((width) => {
        const size = media.sizes?.[`${format}${width}`]
        // Small photos are never made bigger, so two sizes can be the same width.
        if (!size?.url || !size.width || seen.has(size.width)) return []
        seen.add(size.width)
        return `${pathOf(size.url)} ${size.width}w`
      })
      .join(', ')
  }
  const fallback = media.sizes?.webp800?.url
  if (!fallback) return null
  return {
    alt: media.alt ?? '',
    width: media.width,
    height: media.height,
    focus: `${media.focalX ?? 50}% ${media.focalY ?? 50}%`,
    avif: set('avif'),
    webp: set('webp'),
    fallback: pathOf(fallback),
  }
}

export function toCard(story: CardStory, language: Language): Card {
  const section = filled(story.section)
  const district = filled(story.district)
  const name = (item: { name: string; nameEnglish: string }) =>
    language === 'hi' ? item.name : item.nameEnglish
  return {
    id: story.id,
    language: story.language,
    href: articlePath({ slug: story.slug ?? '', language: story.language }),
    headline: story.shortHeadline || story.headline || '',
    summary: story.summary ?? '',
    label: story.label ?? 'news',
    section: section && {
      slug: section.slug,
      name: name(section),
      href: sectionPath(section.slug, language),
    },
    place: district && name(district),
    time: story.firstPublishedAt ?? '',
    picture: toPicture(story.leadImage),
    writers: (story.authors ?? [])
      .map((author) => filled(author))
      .filter((author) => author !== null)
      .map((author) => ({
        name: name(author),
        href: authorPath(author.slug, language),
        photo: toPicture(author.photo),
      })),
    videoId: story.videoId ?? null,
    videoUpright: Boolean(story.videoUpright),
  }
}
