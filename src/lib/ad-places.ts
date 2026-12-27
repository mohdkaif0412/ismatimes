/**
 * Every place on the site that can earn money from ads. The size is reserved before the ad
 * loads, so the page never jumps.
 */
export const AD_PLACES = {
  home_top: { label: 'होमपेज: सबसे ऊपर (चौड़ी पट्टी)', shape: 'banner' },
  home_side: { label: 'होमपेज: ताज़ा खबरों के साथ (बॉक्स)', shape: 'box' },
  home_middle: { label: 'होमपेज: सेक्शन के बीच (चौड़ी पट्टी)', shape: 'banner' },
  section_middle: { label: 'सेक्शन पेज के बीच (चौड़ी पट्टी)', shape: 'banner' },
  article_top: { label: 'खबर: सबसे ऊपर (चौड़ी पट्टी)', shape: 'banner' },
  article_middle: { label: 'खबर के बीच (बॉक्स)', shape: 'box' },
  article_side: { label: 'खबर के साथ, सिर्फ़ कंप्यूटर पर (लंबा)', shape: 'tall' },
  article_end: { label: 'खबर के अंत में (चौड़ी पट्टी)', shape: 'banner' },
} as const

export type AdPlace = keyof typeof AD_PLACES
export type AdShape = (typeof AD_PLACES)[AdPlace]['shape']

export const AD_SIZES: Record<AdShape, string> = {
  banner: '970 × 120, फ़ोन पर 320 × 100',
  box: '300 × 250',
  tall: '300 × 600',
}

export const adPlaceOptions = (Object.keys(AD_PLACES) as AdPlace[]).map((value) => ({
  value,
  label: `${AD_PLACES[value].label}, ${AD_SIZES[AD_PLACES[value].shape]}`,
}))
