import { bringEndpoint } from '../incoming/endpoint'
import { bringUnNews } from './bring'
import { UnNewsError, type Reason } from './read'

const REASONS: Record<Reason, string> = {
  no_answer: 'UN News की वेबसाइट से जवाब नहीं मिला। थोड़ी देर बाद फिर कोशिश करें।',
  refused: 'UN News की वेबसाइट ने अपनी खबरों की सूची देने से मना कर दिया। बाद में फिर कोशिश करें।',
  different: 'UN News की सूची पहले जैसी नहीं दिखती, इसलिए पढ़ी नहीं जा सकी। डेवलपर को बताएँ।',
}

export const unNewsEndpoint = bringEndpoint(
  '/un-news',
  'UN News',
  (payload) => bringUnNews(payload),
  (error) =>
    error instanceof UnNewsError ? REASONS[error.reason] : 'खबरें नहीं लाई जा सकीं। डेवलपर को बताएँ।',
)
