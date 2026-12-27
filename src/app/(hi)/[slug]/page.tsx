import { storyMetadata, StoryRoute } from '@/site/story-route'

type Props = { params: Promise<{ slug: string }> }

// Made on the first visit, then kept. Renewed at most once a minute, or at once after a change.
export const revalidate = 60
export const generateStaticParams = () => []

export const generateMetadata = async ({ params }: Props) =>
  storyMetadata('hi', (await params).slug)

export default async function Page({ params }: Props) {
  return <StoryRoute language="hi" slug={(await params).slug} />
}
