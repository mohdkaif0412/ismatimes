import config from '@payload-config'
import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { getPayload } from 'payload'
import { cache } from 'react'

import { StoryPage } from '@/components/site/StoryPage'
import { env } from '@/env'
import { cleanPath } from '@/lib/paths'
import { findRedirect, readMore, readStory, toStory } from './story'
import type { Language } from './text'

/** Old Hindi addresses arrive percent-encoded. A broken one is simply an unknown page. */
export function readSlug(value: string): string | null {
  try {
    return decodeURIComponent(value).normalize('NFC')
  } catch {
    return null
  }
}

const find = cache(async (language: Language, encoded: string) => {
  const slug = readSlug(encoded)
  if (!slug) return null
  return readStory(await getPayload({ config }), language, slug)
})

/** The part that Hindi and English story pages share. */
export async function storyMetadata(language: Language, slug: string): Promise<Metadata> {
  const article = await find(language, slug)
  if (!article) return {}
  const story = toStory(article)
  const image = typeof article.leadImage === 'object' ? article.leadImage?.sizes?.social : undefined
  const path = encodeURI(story.card.href)
  return {
    title: story.seoTitle,
    description: story.description,
    alternates: { canonical: path },
    openGraph: {
      type: 'article',
      title: story.seoTitle,
      description: story.description,
      url: path,
      siteName: 'ISMA TIMES',
      locale: language === 'hi' ? 'hi_IN' : 'en_IN',
      publishedTime: story.card.time || undefined,
      ...(image?.url && {
        images: [
          { url: image.url, width: image.width ?? undefined, height: image.height ?? undefined },
        ],
      }),
    },
    twitter: { card: 'summary_large_image' },
  }
}

export async function StoryRoute({ language, slug }: { language: Language; slug: string }) {
  const article = await find(language, slug)
  const payload = await getPayload({ config })
  if (!article) {
    const readable = readSlug(slug)
    const to =
      readable &&
      (await findRedirect(payload, cleanPath(`${language === 'en' ? '/en' : ''}/${readable}/`)))
    if (to) permanentRedirect(encodeURI(to))
    notFound()
  }
  const story = toStory(article)
  return (
    <StoryPage
      story={story}
      url={`${env.SITE_URL}${encodeURI(story.card.href)}`}
      {...await readMore(payload, article)}
    />
  )
}
