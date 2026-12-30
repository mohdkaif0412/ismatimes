import { bringEndpoint } from '../incoming/endpoint'
import { bringPib } from './bring'

export const pibEndpoint = bringEndpoint(
  '/pib',
  'PIB',
  (payload) => bringPib(payload),
  () => 'PIB की वेबसाइट से जवाब नहीं मिला। थोड़ी देर बाद फिर कोशिश करें।',
)
