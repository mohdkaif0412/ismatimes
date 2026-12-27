import type { Payload, TypedUser, Where } from 'payload'

/**
 * Counts stories by their newest saved version. Payload's own count looks at the version before
 * that for stories that have never been published, so it would be wrong here.
 */
export async function countStories(payload: Payload, user: TypedUser, where: Where) {
  const { totalDocs } = await payload.find({
    collection: 'articles',
    draft: true,
    where,
    limit: 1,
    depth: 0,
    select: { headline: true },
    overrideAccess: false,
    user,
  })
  return totalDocs
}
