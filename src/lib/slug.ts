import { transliterate } from './transliterate'

/** Words that belong to fixed pages. A story can never take one of these addresses. */
export const RESERVED_SLUGS = new Set([
  'about-us', 'admin', 'ads.txt', 'advertise', 'api', 'author', 'brand', 'category', 'contact-us',
  'corrections', 'editorial-policy', 'en', 'fact-check-policy', 'feed', 'form', 'healthz', 'hi', 'home',
  'live', 'media', 'news-sitemap.xml', 'newsletter', 'ownership', 'page', 'preview',
  'privacy-policy', 'robots.txt', 'saved', 'search', 'sitemap.xml', 'sitemap', 'tag', 'team', 'terms',
  'wp-admin', 'wp-content', 'wp-includes', 'wp-json', 'wp-login',
]) // prettier-ignore

const MAX_NEW_SLUG = 80

/** A new address in Roman letters, made from a headline. Can be empty if nothing is usable. */
export function slugFromHeadline(headline: string): string {
  const words = transliterate(headline)
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f'’]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
  let slug = ''
  for (const part of words) {
    if (slug && slug.length + 1 + part.length > MAX_NEW_SLUG) break
    slug = slug ? `${slug}-${part}` : part.slice(0, MAX_NEW_SLUG)
  }
  return slug
}

/** Tidies a typed address. Old Hindi and number-only addresses stay valid. */
export function cleanSlug(value: string): string {
  let text = value.trim()
  try {
    text = decodeURIComponent(text)
  } catch {
    // Not percent-encoded: use it as typed.
  }
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
}

export function slugProblem(slug: string): string | null {
  if (!slug) return 'पता (slug) खाली है।'
  if (slug.length > 200) return 'पता (slug) बहुत लंबा है।'
  if (RESERVED_SLUGS.has(slug)) return `"${slug}" वेबसाइट के दूसरे पेज के लिए है। कोई और पता लिखें।`
  return null
}
