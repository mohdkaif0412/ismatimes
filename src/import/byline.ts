import { transliterate } from '../lib/transliterate'

/** "रिपोर्ट : नाम.", "Report: Name", "By Name", "लेखक: नाम" on a line of its own. */
const LABELLED =
  /^[-–—]?\s*(संयुक्त रिपोर्ट|रिपोर्टर|रिपोर्ट|संवाददाता|लेखक|प्रेषक|Reporter|Reported by|Report by|Report|Written by|By)\s*(?:[:：\-–]\s*|(?<=by)\s+)(.{3,90})$/iu
const MAX_NAME = 45

const cleanName = (name: string) =>
  name
    .replace(/\([^)]*\)/g, ' ')
    .replace(/,.*$/, '')
    // "ब्यूरो चीफ: नाम", "औरंगाबाद से नाम", "By नाम", "ITN- Name", "Name-ITN"
    .replace(
      /^ब्यूरो (?:चीफ़|चीफ|प्रमुख)\s*:?\s*|^\S+ से (?=\S+ \S)|^By\s+|^ITN\s*[-–]\s*|\s*[-–]\s*ITN\.?$/giu,
      '',
    )
    .replace(/^[\s\-–—*]+|[\s.*।:\-–—]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/** The same for पाण्डेय, पांडेय and Pandey: only the consonants of the name in Roman letters. */
export function nameKey(name: string): string {
  const roman = transliterate(cleanName(name))
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\b(dr|da|prof|pro|mr|shri)\b\.?/g, '')
  if (/desk|^itn$/.test(roman) || /डेस्क/.test(name)) return 'desk'
  return roman
    .replace(/[^a-z]/g, '')
    .replace(/ph/g, 'f')
    .replace(/w/g, 'v')
    .replace(/[jz]/g, 'z')
    .replace(/[qk]/g, 'k')
    .replace(/[aeiouyh]/g, '')
    .replace(/[mn](?=[bcdfgkpstvz])/g, 'n')
    .replace(/(.)\1+/g, '$1')
}

export type Byline = { names: string[]; text: string; sender: boolean }

/** Looks only at the first two and last five lines, where the old stories carry the name. */
export function findByline(lines: string[], known: ReadonlySet<string> = new Set()): Byline | null {
  const edges = [...lines.slice(-5).reverse(), ...lines.slice(0, 2)]
  for (const text of edges) {
    const match = text.match(LABELLED)
    // "By 2027 the plan…" or a full sentence is not a name.
    if (!match || /\d/.test(match[2]) || (/^by$/i.test(match[1]) && !/^\p{Lu}/u.test(match[2])))
      continue
    const names = split(match[2])
    if (names.length) return { names, text, sender: match[1] === 'प्रेषक' }
  }
  for (const text of edges) {
    const name = cleanName(text)
    if (name && name.length <= MAX_NAME && known.has(nameKey(name))) {
      return { names: [name], text, sender: false }
    }
  }
  return null
}

const split = (text: string) =>
  text
    .split(/\s*[/&]\s*|\s+(?:के साथ|एवं|और|and)\s+/u)
    .map(cleanName)
    .filter((name) => name.length >= 3 && name.length <= MAX_NAME && name.split(' ').length <= 5)

/** Short lines that open or close at least three stories, such as a columnist's name. */
export function repeatedNames(stories: string[][]): Set<string> {
  const counts = new Map<string, number>()
  for (const lines of stories) {
    const edges = new Set([lines[0], lines[1], lines.at(-1)].filter((line) => line !== undefined))
    for (const line of edges) {
      const name = cleanName(line)
      const words = name.split(' ').length
      if (words < 2 || words > 4 || name.length > 30 || /[\d?!:“”"]/.test(line)) continue
      const key = nameKey(name)
      if (key.length > 3) counts.set(key, (counts.get(key) ?? 0) + 1)
    }
  }
  return new Set([...counts].filter(([, count]) => count >= 3).map(([key]) => key))
}
