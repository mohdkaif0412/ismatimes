/** The public addresses of the site, in one place. Paths are readable text, not percent-encoded. */
type Language = 'hi' | 'en'
export const articlePath = (article: { slug: string; language: Language }) =>
  article.language === 'en' ? `/en/${article.slug}/` : `/${article.slug}/`
export const homePath = (language: Language) => (language === 'en' ? '/en/' : '/')
export const sectionPath = (section: string, language: Language = 'hi') =>
  `${homePath(language)}category/${section}/`
export const districtPath = (section: string, district: string, language: Language = 'hi') =>
  `${sectionPath(section, language)}${district}/`
export const topicPath = (topic: string, language: Language = 'hi') =>
  `${homePath(language)}tag/${topic}/`
/** Page 1 has the plain address. */
export const pagePath = (base: string, page: number) => (page > 1 ? `${base}page/${page}/` : base)
export const authorPath = (author: string, language: Language = 'hi') =>
  `${homePath(language)}author/${author}/`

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
