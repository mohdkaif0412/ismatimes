import config from '@payload-config'
import { RichText, type JSXConvertersFunction } from '@payloadcms/richtext-lexical/react'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

import { bodyBlocks } from '@/blocks'
import { roleOf } from '@/access/roles'
import { STAGE_LABELS, stageOf } from '@/workflow/rules'

export const dynamic = 'force-dynamic'

/** Until the article design arrives in step 5, special blocks appear here as named boxes. */
const converters: JSXConvertersFunction = ({ defaultConverters }) => ({
  ...defaultConverters,
  blocks: Object.fromEntries(
    bodyBlocks.map(({ slug, labels }) => [
      slug,
      () => <p className="my-4 border p-3">[{String(labels?.singular)}]</p>,
    ]),
  ),
})

/** Shows the newest saved version to logged-in staff who may read it. */
export default async function Preview({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id)
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  if (!Number.isInteger(id) || !roleOf(user)) notFound()

  const story = await payload.findByID({
    collection: 'articles',
    id,
    draft: true,
    depth: 1,
    overrideAccess: false,
    user,
    disableErrors: true,
  })
  if (!story) notFound()

  return (
    <main className="mx-auto max-w-[680px] p-6">
      <p className="mb-6 border-y py-2">प्रीव्यू, पाठकों को नहीं दिखता: {STAGE_LABELS[stageOf(story)]}</p>
      <article lang={story.language}>
        <h1 className="text-3xl leading-snug font-bold">{story.headline || 'बिना हेडलाइन'}</h1>
        {story.summary && <p className="mt-4 text-lg leading-relaxed">{story.summary}</p>}
        {story.body && (
          <RichText className="mt-6 space-y-4 text-lg" data={story.body} converters={converters} />
        )}
      </article>
    </main>
  )
}
