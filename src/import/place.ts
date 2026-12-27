import { BIHAR_DISTRICT_NAMES } from './districts'

export type Place = { section: 'bihar' | 'jammu-kashmir'; district: string | null; because: string }

const word = (text: string) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${text})(?![\\p{L}\\p{M}])`, 'u')
const KASHMIR = word(
  'जम्मू|कश्मीर|श्रीनगर|अनंतनाग|बारामूला|पुलवामा|कुपवाड़ा|Jammu|Kashmir|Srinagar|Anantnag|Baramulla|Pulwama|Kupwara|Bandipora|J&K',
)
const BIHAR = word('बिहार|Bihar')

/** Suggests a place only from the headline and the opening lines. A person decides. */
export function suggestPlace(headline: string, text: string): Place | null {
  const opening = text.slice(0, 260)
  // "औरंगाबाद: (बिहार)" at the start is the strongest sign.
  const dateline = opening.slice(0, 45)
  const inKashmir = KASHMIR.test(headline) || KASHMIR.test(dateline)
  const saysBihar = BIHAR.test(headline) || BIHAR.test(opening)

  for (const where of [dateline, headline, opening]) {
    for (const [slug, names] of BIHAR_DISTRICT_NAMES) {
      const found = where.match(word(names))
      if (!found) continue
      if (inKashmir)
        return { section: 'jammu-kashmir', district: null, because: 'J&K in the opening' }
      // These names also exist outside Bihar, so they need the word Bihar nearby.
      if (/aurangabad|east-|west-/.test(slug) && !saysBihar && where !== dateline) continue
      return { section: 'bihar', district: slug, because: `"${found[0]}" in the opening` }
    }
  }
  if (inKashmir) return { section: 'jammu-kashmir', district: null, because: 'J&K in the opening' }
  if (BIHAR.test(headline) || BIHAR.test(dateline)) {
    return { section: 'bihar', district: null, because: '"Bihar" in the opening' }
  }
  return null
}
