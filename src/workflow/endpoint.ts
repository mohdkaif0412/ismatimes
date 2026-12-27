import { APIError, type Endpoint } from 'payload'
import { z } from 'zod'

import { roleOf } from '../access/roles'
import type { ArticleContext } from './article-hooks'
import { ACTIONS } from './rules'

const input = z.object({
  action: z.enum(ACTIONS),
  note: z.string().max(1000).optional(),
  publishAt: z.iso.datetime({ offset: true }).optional(),
})

/** POST /api/articles/:id/workflow. The buttons in the newsroom use this. */
export const workflowEndpoint: Endpoint = {
  path: '/:id/workflow',
  method: 'post',
  handler: async (req) => {
    if (!roleOf(req.user)) throw new APIError('पहले लॉगिन करें।', 401, undefined, true)
    const id = Number(req.routeParams?.id)
    const body = input.safeParse(await req.json?.().catch(() => null))
    if (!Number.isInteger(id) || !body.success) {
      throw new APIError('यह अनुरोध सही नहीं है।', 400, undefined, true)
    }

    // Hidden stories answer "not found", the same as stories that do not exist.
    await req.payload.findByID({
      collection: 'articles',
      id,
      draft: true,
      depth: 0,
      overrideAccess: false,
      req,
    })

    const { action, note, publishAt } = body.data
    const context: ArticleContext = {
      articleAction: action,
      articleNote: note,
      articlePublishAt: publishAt,
    }
    // The save hook decides whether this person may take this step, so there is one rule book.
    const story = await req.payload.update({
      collection: 'articles',
      id,
      data: { _status: 'draft' },
      // Removing must change the live copy. Every other step only changes the working copy.
      draft: action !== 'remove',
      depth: 0,
      context,
      req,
    })
    return Response.json({ id: story.id, workflow: story.workflow, slug: story.slug })
  },
}
