/** Lists with fewer stories stay out of Google and out of the sitemap. Readers can still open them. */
export const LEAST_FOR_GOOGLE = { category: 1, district: 3, tag: 5, author: 1 } as const
/** The preview image of every page that has no photo of its own. */
export const SHARE_IMAGE = {
  url: '/brand/share.png',
  width: 1200,
  height: 630,
  alt: 'ISMA TIMES',
}
