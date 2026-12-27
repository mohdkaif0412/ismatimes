/** The public addresses of the site, in one place. Paths are readable text, not percent-encoded. */
export const articlePath = (article: { slug: string; language: 'hi' | 'en' }) =>
  article.language === 'en' ? `/en/${article.slug}/` : `/${article.slug}/`
export const sectionPath = (section: string) => `/category/${section}/`
export const districtPath = (section: string, district: string) =>
  `/category/${section}/${district}/`
export const topicPath = (topic: string) => `/tag/${topic}/`
export const authorPath = (author: string) => `/author/${author}/`

/** One spelling for each address, so redirects always match: "/गया", "/%E0..." -> "/गया/" */
export function cleanPath(value: string): string {
  let path = value.trim()
  try {
    path = decodeURI(path)
  } catch {
    // Not percent-encoded: use it as typed.
  }
  path = `/${path.normalize('NFC')}/`.replace(/\/{2,}/g, '/')
  return /\.[a-z0-9]+\/$/i.test(path) ? path.slice(0, -1) : path
}
