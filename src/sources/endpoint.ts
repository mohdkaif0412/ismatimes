import { APIError, type Endpoint } from 'payload'

import { atLeast } from '../access/roles'
import { bringSource } from '../incoming/source'
import { isOrigin, ORIGINS } from '../incoming/origins'
import { SourceError, type Reason } from '../incoming/web'
import { log } from '../lib/server/log'
import { SOURCES } from './index'

/** Why it did not work, in words for the newsroom. The log gets the real reason. */
const REASONS: Record<Reason, string> = {
  off: 'यह स्रोत बंद है। एडमिन इसे साइट सेटिंग में चालू कर सकते हैं।',
  no_answer: 'इसकी वेबसाइट से जवाब नहीं मिला। थोड़ी देर बाद फिर कोशिश करें।',
  refused: 'इसकी वेबसाइट ने अपनी सूची देने से मना कर दिया। बाद में फिर कोशिश करें।',
  different: 'इसकी सूची पहले जैसी नहीं दिखती, इसलिए पढ़ी नहीं जा सकी। डेवलपर को बताएँ।',
}

/** POST /api/articles/bring/global-voices and so on. One request brings one source. */
export const bringSourceEndpoint: Endpoint = {
  path: '/bring/:source',
  method: 'post',
  handler: async (req) => {
    if (!atLeast(req.user, 'sub_editor')) {
      throw new APIError('आपको यह काम करने की अनुमति नहीं है।', 403, undefined, true)
    }
    const id = req.routeParams?.source
    if (!isOrigin(id)) throw new APIError('यह स्रोत नहीं मिला।', 404, undefined, true)
    try {
      const settings = await req.payload.findGlobal({ slug: 'site-settings', depth: 0 })
      if (!settings[ORIGINS[id].setting]) throw new SourceError('off', 'It is switched off')
      return Response.json(await bringSource(req.payload, SOURCES[id]))
    } catch (error) {
      log('warn', ORIGINS[id].name, 'The list could not be read', { error })
      const reason = error instanceof SourceError ? REASONS[error.reason] : null
      throw new APIError(reason ?? 'खबरें नहीं लाई जा सकीं। डेवलपर को बताएँ।', 502, undefined, true)
    }
  },
}
