import type { Language } from '@/site/text'

/** Long sentences are cut at a comma: some browsers stop in the middle of long texts. */
const LONGEST = 220

// No "look behind" in these patterns: older iPhones cannot read it, and the whole page would break.
const START = '(^|[^\\p{L}\\p{M}\\p{N}])'
const word = (words: string) => new RegExp(`${START}(?:${words})\\.\\s*`, 'gu')

const SHORT: Record<Language, [RegExp, string][]> = {
  hi: [
    [word('डॉ|डा'), '$1डॉक्टर '],
    [word('प्रो'), '$1प्रोफ़ेसर '],
    [word('स्व'), '$1स्वर्गीय '],
    [new RegExp(`${START}मो\\.\\s*(?=\\p{L})`, 'gu'), '$1मोहम्मद '],
    [word('प्रा'), '$1प्राइवेट '],
    [word('लि'), '$1लिमिटेड '],
  ],
  en: [],
}
const SHORT_ENGLISH: [RegExp, string][] = [
  [word('Dr'), '$1Doctor '],
  [word('Prof'), '$1Professor '],
  [word('Mr'), '$1Mister '],
  [word('Mrs'), '$1Missus '],
  [word('Pvt'), '$1Private '],
  [word('Ltd'), '$1Limited '],
]
/** "एस. पी." and "J.D.": letters of a name, not the end of a sentence. */
const INITIALS = new RegExp(
  `${START}((?:(?:[A-Z]|ए|बी|सी|डी|ई|एफ|जी|एच|आई|जे|के|एल|एम|एन|ओ|पी|क्यू|आर|एस|टी|यू|वी|एक्स|वाई)\\.\\s?)+)`,
  'gu',
)
const WORDS = {
  hi: { rupees: 'रुपये', percent: 'प्रतिशत', and: 'और' },
  en: { rupees: 'rupees', percent: 'percent', and: 'and' },
}
// Stand in for a decimal point and an apostrophe while the other signs are taken out.
const POINT = '\uE000'
const APOSTROPHE = '\uE001'

/** The text as a person would read it: signs become a short pause, a word, or nothing. */
function plain(text: string, language: Language): string {
  const say = WORDS[language]
  let own = text
    .normalize('NFC')
    .replace(/(?:https?:\/\/|www\.)\S+|\S+@\S+\.\S+/gi, ' ')
    .replace(/^\s*(\d{1,3})[.)]\s+/, '$1, ')
    // Money, times, dates and numbers.
    .replace(/(\d),(?=\d{2,3}(?!\d))/g, '$1')
    .replace(
      /(?:₹|\bRs\.?)\s*(\d[\d.]*\d|\d)(\s*(?:हज़ार|हजार|लाख|करोड़|अरब|thousand|lakh|crore|million|billion)(?![\p{L}\p{M}]))?(?:\s*(?:रुपये|रुपए|rupees))?/giu,
      `$1$2 ${say.rupees}`,
    )
    .replace(/(\d+)\.(\d+)\.(\d+)/g, '$1 $2 $3')
    .replace(/(\d)\.(?=\d)/g, `$1${POINT}`)
    .replace(/(\d)[:/‑–-](?=\d)/g, '$1 ')
    .replace(/(\d)\s*%/g, `$1 ${say.percent}`)
    .replace(/&/g, ` ${say.and} `)
  for (const [short, long] of [...SHORT[language], ...SHORT_ENGLISH]) own = own.replace(short, long)
  return (
    own
      .replace(INITIALS, (_, before: string, letters: string) => {
        return `${before}${letters.replace(/\./g, ' ')} `
      })
      .replace(/([a-z])\.(?=[a-z])/g, '$1 ')
      .replace(/([A-Za-z])['’](?=[A-Za-z])/g, `$1${APOSTROPHE}`)
      .replace(/॥/g, '।')
      .replace(/…|\.{2,}|[:;()[\]{}—|]|\s[-–]+\s/g, ', ')
      // Everything else that is not a word: quotation marks, bullets, stars, small pictures.
      .replace(/[\u200B\u2060\uFEFF]/g, '')
      .replace(/[^\p{L}\p{M}\p{N}\s,.!?।$°\u200C\u200D\uE000\uE001]/gu, (sign) =>
        /[‘’“”"'«»″`]/.test(sign) ? '' : ' ',
      )
      .replace(/\s+/g, ' ')
      .replace(/ (?=[,.!?।])/g, '')
      .replace(/,[\s,]*(?=[,.!?।]|$)/g, '')
      .replaceAll(POINT, '.')
      .replaceAll(APOSTROPHE, '’')
  )
}

const hasWord = (text: string) => /[\p{L}\p{N}]/u.test(text)

/** A sentence that is too long, cut where a reader would breathe. */
function shorter(sentence: string): string[] {
  if (sentence.length <= LONGEST) return [sentence]
  const pieces = ['']
  const add = (part: string) => {
    const joined = `${pieces.at(-1)} ${part}`.trim()
    if (joined.length <= LONGEST) pieces[pieces.length - 1] = joined
    else pieces.push(part)
  }
  for (const part of sentence.split(/,\s*/)) {
    if (part.length < LONGEST) add(`${part},`)
    else part.split(' ').forEach(add)
  }
  return pieces.filter(hasWord)
}

/** What the voice says, sentence by sentence. A sign alone would be read out as "full stop". */
export function spoken(text: string, language: Language): string[] {
  // A point between two digits belongs to the number.
  const sentences = plain(text, language).match(/(?:[^।.!?]|\.(?=\d))+[!?]?/g) ?? []
  return sentences
    .map((sentence) => sentence.replace(/^[\s,]+|[\s,]+$/g, ''))
    .filter(hasWord)
    .flatMap(shorter)
    .map((piece) => piece.replace(/,$/, ''))
}
