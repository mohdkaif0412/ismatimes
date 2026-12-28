import { isFixed, PageRoute, pageMetadata } from '@/site/page-route'
import { storyMetadata, StoryRoute } from '@/site/story-route'

type Props = { params: Promise<{ slug: string }> }

// Made on the first visit, then kept. Renewed at most once a minute, or at once after a change.
export const revalidate = 60
export const generateStaticParams = () => []

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  return isFixed(slug) ? pageMetadata(slug, 'hi') : storyMetadata('hi', slug)
}

export default async function Page({ params }: Props) {
  const { slug } = await params
  return isFixed(slug) ? (
    <PageRoute slug={slug} language="hi" />
  ) : (
    <StoryRoute language="hi" slug={slug} />
  )
}
