import { TRUST_PAGES } from '@/collections/Operations'
import { PageRoute, pageMetadata } from '@/site/page-route'
import type { FixedSlug } from '@/site/pages'
import { storyMetadata, StoryRoute } from '@/site/story-route'

type Props = { params: Promise<{ slug: string }> }

// Made on the first visit, then kept. Renewed at most once a minute, or at once after a change.
export const revalidate = 60
export const generateStaticParams = () => []

/** Stories can never take these addresses: see RESERVED_SLUGS. */
const isFixed = (slug: string): slug is FixedSlug => TRUST_PAGES.some(({ value }) => value === slug)

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  return isFixed(slug) ? pageMetadata(slug) : storyMetadata('hi', slug)
}

export default async function Page({ params }: Props) {
  const { slug } = await params
  return isFixed(slug) ? <PageRoute slug={slug} /> : <StoryRoute language="hi" slug={slug} />
}
