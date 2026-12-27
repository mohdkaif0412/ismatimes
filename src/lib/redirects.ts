import type { CollectionAfterChangeHook, PayloadRequest } from 'payload'

import { audit } from './audit'

/** Makes "to" a live address and sends the old address there. Never leaves chains or loops. */
export async function addRedirect(
  req: PayloadRequest,
  from: string | null,
  to: string,
  article?: number,
) {
  const { payload } = req
  await payload.delete({ collection: 'redirects', where: { from: { equals: to } }, req })
  if (!from || from === to) return

  await payload.update({
    collection: 'redirects',
    where: { to: { equals: from } },
    data: { to },
    req,
  })
  await payload.delete({ collection: 'redirects', where: { from: { equals: from } }, req })
  await payload.create({
    collection: 'redirects',
    data: { from, to, article: article ?? null, automatic: true },
    req,
  })
  await audit(req, { action: 'redirect', collection: 'redirects', details: { from, to } })
}

type Doc = { id: number; slug?: string | null }

/** For sections, topics and authors: a new address always leaves a redirect behind. */
export function redirectOnSlugChange<T extends Doc>(
  pathOf: (doc: T, req: PayloadRequest) => string | null | Promise<string | null>,
): CollectionAfterChangeHook<T & { id: number }> {
  return async ({ doc, previousDoc, operation, req }) => {
    if (operation === 'update') {
      const [from, to] = [await pathOf(previousDoc, req), await pathOf(doc, req)]
      if (from && to && from !== to) await addRedirect(req, from, to)
    }
    return doc
  }
}
