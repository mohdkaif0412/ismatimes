import type { Payload } from 'payload'

import type { Page } from '../payload-types'

export type FixedSlug = Page['slug']
/** These work without any text from the newsroom: they show our own contact details and forms. */
const ALWAYS: FixedSlug[] = ['contact-us', 'advertise']

/** Which fixed pages readers can open now. Off the live site drafts count too. */
export async function openPages(payload: Payload, isLiveSite: boolean): Promise<Set<string>> {
  const { docs } = await payload.find({
    collection: 'pages',
    draft: !isLiveSite,
    pagination: false,
    depth: 0,
    select: { slug: true },
    // Only addresses are read here, never the text of a draft.
    ...(isLiveSite && { overrideAccess: false }),
  })
  return new Set([...ALWAYS, ...docs.map((page) => page.slug)])
}

/**
 * The text of a fixed page. The live site shows only published pages. Other copies of the site also
 * show drafts, clearly marked, so the owner can read and finish them.
 */
export async function readPage(payload: Payload, slug: FixedSlug, isLiveSite: boolean) {
  const { docs } = await payload.find({
    collection: 'pages',
    where: { slug: { equals: slug } },
    draft: !isLiveSite,
    limit: 1,
    pagination: false,
    depth: 1,
    ...(isLiveSite && { overrideAccess: false }),
  })
  const page = docs[0] ?? null
  if (!page && !ALWAYS.includes(slug)) return null
  return { page, isDraft: Boolean(page && page._status !== 'published') }
}
