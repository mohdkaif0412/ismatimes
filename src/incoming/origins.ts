/**
 * The free sources besides PIB. No database and no reading here, so the server and the admin
 * screen share this list. What each source allows was read on its own pages on 30 December 2026.
 */
export const ORIGINS = {
  'global-voices': { name: 'Global Voices', setting: 'globalVoicesDrafts' },
  'mongabay-india': { name: 'Mongabay India', setting: 'mongabayIndiaDrafts' },
  'mongabay-hindi': { name: 'Mongabay Hindi', setting: 'mongabayHindiDrafts' },
  'un-news': { name: 'UN News', setting: 'unNewsDrafts' },
  rbi: { name: 'Reserve Bank of India', setting: 'rbiDrafts' },
} as const
export type Origin = keyof typeof ORIGINS
export type OriginSetting = (typeof ORIGINS)[Origin]['setting']

export const ORIGIN_IDS = Object.keys(ORIGINS) as Origin[]
export const isOrigin = (value: unknown): value is Origin =>
  typeof value === 'string' && Object.hasOwn(ORIGINS, value)

const simple = (text: string | null | undefined) =>
  (text ?? '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
/** Other capitals or commas do not make a new headline. */
export const isSameHeadline = (one?: string | null, other?: string | null) =>
  simple(one) === simple(other)
export const isMongabay = (origin: unknown) =>
  origin === 'mongabay-india' || origin === 'mongabay-hindi'

/** Above the text of a draft: what an editor may do with it. The English is in words.ts. */
export const ORIGIN_NOTES: Record<Origin, string> = {
  'global-voices':
    'Global Voices: आप इसे छोटा कर सकते हैं, बदल सकते हैं और अनुवाद कर सकते हैं। पहली लाइन और उसके दोनों लिंक रहने दें। छोटा करें या अनुवाद करें तो पहली लाइन में लिखें। उनकी फ़ोटो न लें, अपनी लगाएँ।',
  'mongabay-india':
    'Mongabay India: नई हेडलाइन लिखें, पर खबर न बदलें और अनुवाद न करें। सिर्फ़ वर्तनी या तारीख ठीक कर सकते हैं। पहली लाइन और सारे लिंक रहने दें। उनकी फ़ोटो न लें, अपनी लगाएँ।',
  'mongabay-hindi':
    'Mongabay Hindi: नई हेडलाइन लिखें, पर खबर न बदलें और अनुवाद न करें। सिर्फ़ वर्तनी या तारीख ठीक कर सकते हैं। पहली लाइन और सारे लिंक रहने दें। उनकी फ़ोटो न लें, अपनी लगाएँ।',
  'un-news':
    'UN News: खबर पूरी पढ़ें। "UN News" का नाम, स्रोत और आख़िरी लाइन रहने दें। उनकी फ़ोटो न लें, अपनी लगाएँ।',
  rbi: 'रिज़र्व बैंक: एक शब्द भी न बदलें। RBI की वेबसाइट का लिंक न लगाएँ। मूल पता "स्रोत और जाँच" में है और सिर्फ़ न्यूज़रूम को दिखता है। अपनी फ़ोटो लगाएँ।',
}
