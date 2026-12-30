import { APIError, type Endpoint, type Payload } from 'payload'

import { atLeast } from '../access/roles'
import { log } from '../lib/server/log'
import type { Brought } from './bring'

/** POST /api/articles/… The button above a list of brought drafts uses this. */
export const bringEndpoint = (
  path: string,
  name: string,
  bring: (payload: Payload) => Promise<Brought>,
  /** Why it did not work, in words for the newsroom. The log gets the real reason. */
  reasonOf: (error: unknown) => string,
): Endpoint => ({
  path,
  method: 'post',
  handler: async (req) => {
    if (!atLeast(req.user, 'sub_editor')) {
      throw new APIError('आपको यह काम करने की अनुमति नहीं है।', 403, undefined, true)
    }
    try {
      return Response.json(await bring(req.payload))
    } catch (error) {
      log('warn', name, 'The list could not be read', { error })
      throw new APIError(reasonOf(error), 502, undefined, true)
    }
  },
})
