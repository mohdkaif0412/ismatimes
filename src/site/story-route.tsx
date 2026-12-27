import config from '@payload-config'
import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { getPayload } from 'payload'
import { cache } from 'react'

import { JsonLd } from '@/components/site/JsonLd'
import { storyCrumbs, StoryPage } from '@/components/site/StoryPage'
import { cleanPath } from '@/lib/paths'
import { absolute, crumbData, indianTime, storyData } from './seo'
import { SHARE_IMAGE } from './limits'
import { findRedirect, readMore, readStory, toStory } from './story'
import type { Language } from './text'
import { readTranslation } from './translation'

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
  const payload = await getPayload({ config })
  const article = await readStory(payload, language, slug)
  if (!article) return null
  return { article, story: toStory(article, await readTranslation(payload, article.id)) }
})

/** The part that Hindi and English story pages share. */
export async function storyMetadata(language: Language, slug: string): Promise<Metadata> {
  const found = await find(language, slug)
  if (!found) return {}
  const { article, story } = found
  const image = typeof article.leadImage === 'object' ? article.leadImage?.sizes?.social : undefined
  const path = encodeURI(story.card.href)
  return {
    title: story.seoTitle,
    description: story.description,
    alternates: {
      canonical: path,
      // Only for true translations, which an editor has linked by hand. Both pages name both.
      ...(story.translation && {
        languages: {
          [language]: path,
          [language === 'hi' ? 'en' : 'hi']: encodeURI(story.translation),
        },
      }),
    },
    openGraph: {
      type: 'article',
      title: story.seoTitle,
      description: story.description,
      url: path,
      siteName: 'ISMA TIMES',
      locale: language === 'hi' ? 'hi_IN' : 'en_IN',
      publishedTime: story.card.time ? indianTime(story.card.time) : undefined,
      modifiedTime: story.updatedAt ? indianTime(story.updatedAt) : undefined,
      authors: story.authors.map((author) => absolute(author.href)),
      section: story.card.section?.name,
      images: [
        image?.url
          ? { url: image.url, width: image.width ?? undefined, height: image.height ?? undefined }
          : SHARE_IMAGE,
      ],
    },
    twitter: { card: 'summary_large_image' },
  }
}

export async function StoryRoute({ language, slug }: { language: Language; slug: string }) {
  const found = await find(language, slug)
  const payload = await getPayload({ config })
  if (!found) {
    const readable = readSlug(slug)
    const to =
      readable &&
      (await findRedirect(payload, cleanPath(`${language === 'en' ? '/en' : ''}/${readable}/`)))
    if (to) permanentRedirect(encodeURI(to))
    notFound()
  }
  const { article, story } = found
  const { related, newest } = await readMore(payload, article)
  const image = typeof article.leadImage === 'object' ? article.leadImage : null
  return (
    <>
      <JsonLd data={storyData(story, image ?? null)} />
      <JsonLd data={crumbData(storyCrumbs(story), story.headline)} />
      <StoryPage story={story} url={absolute(story.card.href)} related={related} newest={newest} />
    </>
  )
}
