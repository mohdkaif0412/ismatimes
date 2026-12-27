import config from '@payload-config'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

import { roleOf } from '@/access/roles'
import { PreviewRefresh } from '@/components/admin/PreviewRefresh'
import { StoryPage } from '@/components/site/StoryPage'
import { env } from '@/env'
import { readDraft, readMore, toStory } from '@/site/story'
import { readTranslation } from '@/site/translation'
import { STAGE_LABELS, stageOf } from '@/workflow/rules'

export const dynamic = 'force-dynamic'

/** Shows the newest saved version, exactly as readers will see it, to staff who may read it. */
export default async function Preview({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id)
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  if (!Number.isInteger(id) || !roleOf(user)) notFound()

  const article = await readDraft(payload, id, user)
  if (!article) notFound()
  const story = toStory(article, await readTranslation(payload, id))

  return (
    <main lang={story.language}>
      <PreviewRefresh />
      <p lang="hi" className="brand-band text-ui px-4 py-3 text-center">
        प्रीव्यू, पाठकों को नहीं दिखता: {STAGE_LABELS[stageOf(article)]}
      </p>
      <StoryPage
        story={{ ...story, headline: story.headline || 'बिना हेडलाइन' }}
        url={`${env.SITE_URL}${encodeURI(story.card.href)}`}
        {...await readMore(payload, article)}
      />
    </main>
  )
}
