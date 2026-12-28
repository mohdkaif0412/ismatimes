import type { Language } from '@/site/text'

/** Pages with a fixed address. A test compares this list with the one in the newsroom. */
export const FIXED_PAGES = [
  'about-us', 'contact-us', 'team', 'editorial-policy', 'corrections', 'fact-check-policy',
  'ownership', 'privacy-policy', 'terms', 'advertise',
] as const // prettier-ignore

/** Everything except stories: these pages exist in both languages, with "/en" in front in English. */
const BOTH = `^/($|(${FIXED_PAGES.join('|')}|saved|search|newsletter)/?$|(category|tag|author|form)/.)`
const ENGLISH = '^/en(?=/|$)'
/** The other language has another number of stories, so its lists open at the first page. */
const NUMBER = 'page/\\d+/?$'

/** The same page in this language, or null for a story, which not always has one. */
export function inLanguage(path: string, language: Language): string | null {
  const plain = path.replace(new RegExp(ENGLISH), '') || '/'
  if (!new RegExp(BOTH).test(plain)) return null
  return `${language === 'en' ? '/en' : ''}${plain.replace(new RegExp(NUMBER), '')}`
}

/** For our own links, which newsroom texts and lists store without a language. */
export const linkIn = (path: string, language: Language) =>
  language === 'en' ? (inLanguage(path, 'en') ?? path) : path

const KEY = 'language'
export function keepLanguage(language: Language) {
  try {
    localStorage.setItem(KEY, language)
  } catch {
    // Private browsing: the links on the page still lead on in the chosen language.
  }
}

/** Where a reader belongs who chose the other language before. Null when this page is right. */
export function chosenPath(path: string): string | null {
  try {
    const chosen = localStorage.getItem(KEY)
    if (chosen !== 'hi' && chosen !== 'en') return null
    return chosen === document.documentElement.lang ? null : inLanguage(path, chosen)
  } catch {
    return null
  }
}

/**
 * The same as chosenPath, for the first lines of a page: before anything is painted. Pages stay
 * ready-made and equal for everybody. The page is hidden for a moment, so nothing flashes.
 */
export const followChoice = `try{var l=localStorage.getItem('${KEY}'),r=document.documentElement;if((l==='hi'||l==='en')&&l!==r.lang){var p=location.pathname.replace(new RegExp(${JSON.stringify(ENGLISH)}),'')||'/';if(new RegExp(${JSON.stringify(BOTH)}).test(p)){r.style.visibility='hidden';setTimeout(function(){r.style.visibility=''},3000);location.replace((l==='en'?'/en':'')+p.replace(new RegExp(${JSON.stringify(NUMBER)}),'')+location.search+location.hash)}}}catch(e){}`
