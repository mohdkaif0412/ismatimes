import { APIError, type Endpoint } from 'payload'

import { atLeast } from '../access/roles'
import { log } from '../lib/server/log'
import { bringPib } from './bring'

/** POST /api/articles/pib. The button above the list of PIB drafts uses this. */
export const pibEndpoint: Endpoint = {
  path: '/pib',
  method: 'post',
  handler: async (req) => {
    if (!atLeast(req.user, 'sub_editor')) {
      throw new APIError('आपको यह काम करने की अनुमति नहीं है।', 403, undefined, true)
    }
    try {
      return Response.json(await bringPib(req.payload))
    } catch (error) {
      log('warn', 'PIB', 'The list could not be read', { error })
      throw new APIError(
        'PIB की वेबसाइट से जवाब नहीं मिला। थोड़ी देर बाद फिर कोशिश करें।',
        502,
        undefined,
        true,
      )
    }
  },
}
