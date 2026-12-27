import { transliterate } from './transliterate'

/** Common English words that Hindi writes by sound, and names that differ in the two languages. */
const SAME_WORD: Record<string, string> = {
  delhi: 'dilli',
  dehli: 'dilli',
  bjp: 'bhajpa',
  congress: 'kangres',
  police: 'pulis',
  court: 'kort',
  school: 'skul',
  college: 'kolej',
  lucknow: 'lakhnau',
  calcutta: 'kolkata',
}

/** Roman spellings of one Hindi sound become one letter: chunaav = chunav, phir = fir. */
const foldWord = (word: string) =>
  (SAME_WORD[word] ?? word)
    .replace(/chh?/g, 'C')
    .replace(/ph/g, 'f')
    .replace(/([bdgjkt])h/g, '$1')
    .replace(/sh/g, 's')
    .replace(/ck|c|q/g, 'k')
    .replace(/C/g, 'c')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/iy(?=[aeiou])/g, 'i')
    .replace(/ei|ai/g, 'e')
    .replace(/ou|au/g, 'o')
    .replace(/n(?=[pbm])/g, 'm')
    .replace(/(.)\1+/g, '$1')
    .replace(/(?<=.{3})a$/, '')

/**
 * Turns Hindi, English and Roman Hindi into one simple spelling, for the search index and for what
 * the reader types. So "bihar chunav", "Bihar chunaav" and "बिहार चुनाव" all find the same stories.
 */
export const searchText = (text: string): string =>
  // सड़क is usually typed "sadak", so the dot under ड and ढ does not count.
  transliterate(text.normalize('NFD').replace(/(?<=[\u0921\u0922])\u093C/g, ''))
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f'’]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map(foldWord)
    .join(' ')
