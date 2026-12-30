import { bodyText } from '../import/convert'
import type { Article } from '../payload-types'
import { isOrigin, type Origin } from './origins'

/** What a source sent us, kept with the draft. Nobody can change it. */
export type Original = { headline: string; url: string; body: Article['body'] }

type Body = Article['body']
type Node = { type?: string; children?: Node[]; fields?: { url?: string; blockType?: string } }
/** An editor may add these. Their captions are not part of the words of the source. */
const ADDED = new Set(['image', 'gallery', 'embed'])

const nodesOf = (body: Body) => (body?.root.children ?? []) as Node[]
const isAdded = (node: Node) => node.type === 'block' && ADDED.has(node.fields?.blockType ?? '')

const wordsOf = (body: Body) => {
  if (!body) return []
  const children = nodesOf(body).filter((node) => !isAdded(node))
  const text = bodyText({ ...body, root: { ...body.root, children } } as Body)
  return text
    .normalize('NFC')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .split(/\s+/)
    .filter(Boolean)
}

export function linksIn(nodes: Node[]): string[] {
  return nodes.flatMap((node) => [
    ...(node.type === 'link' && node.fields?.url ? [node.fields.url] : []),
    ...linksIn(node.children ?? []),
  ])
}

export type Change = { before: string[]; after: string[]; near: string[] }
/** More than this is certainly not a small change, and would take long to compare. */
const MOST_WORDS = 2500

/** The places where two texts differ, word by word. */
export function changesBetween(before: string[], after: string[]): Change[] {
  let start = 0
  while (start < before.length && before[start] === after[start]) start++
  let end = 0
  const shorter = Math.min(before.length, after.length) - start
  while (end < shorter && before.at(-1 - end) === after.at(-1 - end)) end++
  const a = before.slice(start, before.length - end)
  const b = after.slice(start, after.length - end)
  const near = (from: number, to: number) => [
    ...before.slice(Math.max(0, start + from - 1), start + from),
    ...before.slice(start + to, start + to + 1),
  ]
  if (!a.length && !b.length) return []
  if (a.length > MOST_WORDS || b.length > MOST_WORDS) {
    return [{ before: a, after: b, near: near(0, a.length) }]
  }

  // The longest row of words that both have in common.
  const width = b.length + 1
  const same = new Uint16Array((a.length + 1) * width)
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      same[i * width + j] =
        a[i] === b[j]
          ? same[(i + 1) * width + j + 1] + 1
          : Math.max(same[(i + 1) * width + j], same[i * width + j + 1])
    }
  }
  const changes: Change[] = []
  let [i, j] = [0, 0]
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      i++
      j++
      continue
    }
    const [fromA, fromB] = [i, j]
    while ((i < a.length || j < b.length) && !(i < a.length && j < b.length && a[i] === b[j])) {
      if (j >= b.length || (i < a.length && same[(i + 1) * width + j] >= same[i * width + j + 1]))
        i++
      else j++
    }
    changes.push({ before: a.slice(fromA, i), after: b.slice(fromB, j), near: near(fromA, i) })
  }
  return changes
}

const bare = (word: string) =>
  word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, '').toLowerCase()

/** How many letters must change to turn one word into the other. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    row = next
  }
  return row[b.length]
}

/** "organization" and "organisation", but not "legal" and "illegal" or "36" and "26". */
function isSpelling(before: string, after: string): boolean {
  const [a, b] = [bare(before), bare(after)]
  if (a === b) return true
  if (/\p{N}/u.test(a + b) || a[0] !== b[0] || Math.min(a.length, b.length) < 5) return false
  return distance(a, b) <= (Math.min(a.length, b.length) >= 8 ? 2 : 1)
}

const MONTH =
  /^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december|जनवरी|फरवरी|फ़रवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|अक्टूबर|नवंबर|दिसंबर)$/
const DAY =
  /^(yesterday|today|tomorrow|(mon|tues|wednes|thurs|fri|satur|sun)day|कल|आज|(सोम|मंगल|बुध|गुरु|शुक्र|शनि|रवि)वार)$/
const FILLER = /^(on|in|last|this|next|week|month|year|the|of|को|में|पिछले|इस|अगले|हफ़्ते|हफ्ते|महीने|साल)$/

/** "yesterday" and "on 29 December". A number alone is never a date. */
function isDate({ before, after, near }: Change): boolean {
  const words = [...before, ...after].map(bare)
  const isTime = (word: string) => MONTH.test(word) || DAY.test(word) || FILLER.test(word)
  if (!words.every((word) => isTime(word) || /^\d{1,4}(st|nd|rd|th)?$/.test(word))) return false
  const names = (list: string[]) =>
    list
      .map(bare)
      .some(
        (word) =>
          MONTH.test(word) || DAY.test(word) || /^(week|month|year|हफ़्ते|हफ्ते|महीने|साल)$/.test(word),
      )
  const [had, has] = [names([...before, ...near]), names([...after, ...near])]
  return before.length > 0 && after.length > 0 && had && has
}

const MENTION = /^mongabay(-india|-hindi)?('s)?$/
/** Mongabay allows "told Mongabay" to become "said". What is left must be small as well. */
function withoutMention(change: Change): Change {
  if (!change.before.some((word) => MENTION.test(bare(word)))) return change
  const isTold = (word: string) => /^(told|tells|india|hindi)$/.test(word) || MENTION.test(word)
  return {
    ...change,
    before: change.before.filter((word) => !isTold(bare(word))),
    after: change.after.filter((word) => !/^(said|says)$/.test(bare(word))),
  }
}

function isSmall(whole: Change): boolean {
  const change = withoutMention(whole)
  const { before, after } = change
  if (!before.length && !after.length) return true
  return (
    isDate(change) ||
    (before.length === after.length && before.every((word, i) => isSpelling(word, after[i])))
  )
}

/** Correcting more words than this is editing. */
const MOST_SMALL = 15

const inShort = (words: string[]) =>
  words.length > 12 ? `${words.slice(0, 12).join(' ')} …` : words.join(' ')
/** What people see: old → new, for the first three places. */
const show = (changes: Change[]) =>
  changes
    .slice(0, 3)
    .map(({ before, after }) => `"${inShort(before) || '—'}" → "${inShort(after) || '—'}"`)
    .join('; ') + (changes.length > 3 ? ` (+${changes.length - 3})` : '')

export type Problem = { path: string; message: string }
export const RIGHTS = 'rights@mongabay.com'
export const TRANSLATION =
  'अनुवाद के लिए Mongabay की अनुमति चाहिए (rights@mongabay.com)। Mongabay Hindi की खबर लें, या अपनी खबर लिखें।'

const simple = (text: string | null | undefined) =>
  (text ?? '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
const isMostlyHindi = (words: string[]) =>
  words.filter((word) => /[\u0900-\u097F]/.test(word)).length > words.length / 2

type Story = Partial<Article>
export const isPermitted = ({ permission }: Story) =>
  Boolean(permission?.by?.trim() && permission.date)
const isMongabay = (origin: Origin) => origin === 'mongabay-india' || origin === 'mongabay-hindi'

/** What still stands between a story of others and our readers. */
export function originProblems(story: Story): Problem[] {
  const { origin, original } = story as { origin?: unknown; original?: Original | null }
  if (!isOrigin(origin) || !original) return []
  const problems: Problem[] = []
  const need = (ok: unknown, path: string, message: string) => {
    if (!ok) problems.push({ path, message })
  }
  const [before, after] = [wordsOf(original.body), wordsOf(story.body)]
  const links = linksIn(nodesOf(story.body))

  if (isMongabay(origin)) {
    need(
      simple(story.headline) !== simple(original.headline),
      'headline',
      'Mongabay चाहता है कि आप नई हेडलाइन लिखें। अभी वही पुरानी हेडलाइन है।',
    )
    if (isPermitted(story)) return problems
    const language = origin === 'mongabay-india' ? 'en' : 'hi'
    if (story.language !== language || isMostlyHindi(after) !== (language === 'hi')) {
      need(false, 'language', TRANSLATION)
      return problems
    }
    const changes = changesBetween(before, after)
    const large = changes.filter((change) => !isSmall(change))
    need(
      !large.length && changes.length <= MOST_SMALL,
      'body',
      `Mongabay की खबर बदली नहीं जा सकती, सिर्फ़ वर्तनी या तारीख ठीक हो सकती है। यह बदला गया है: ${show(large.length ? large : changes)}`,
    )
    const missing = linksIn(nodesOf(original.body)).filter((url) => !links.includes(url))
    need(
      !missing.length,
      'body',
      `Mongabay की खबर के सारे लिंक रहने चाहिए। यह लिंक हट गया है: ${missing[0]}`,
    )
  }

  if (origin === 'rbi') {
    const changes = changesBetween(before, after)
    need(
      !changes.length,
      'body',
      `रिज़र्व बैंक की विज्ञप्ति का एक शब्द भी नहीं बदला जा सकता। यह बदला गया है: ${show(changes)}`,
    )
    need(
      !links.some((url) => /(^|[/.@])rbi\.org\.in(\W|$)/i.test(url)),
      'body',
      'रिज़र्व बैंक अपनी वेबसाइट का लिंक लगाने से पहले पूछने को कहता है। खबर से वह लिंक हटाएँ।',
    )
  }

  if (origin === 'global-voices') {
    const first = nodesOf(story.body)[0]
    const line =
      first && story.body
        ? wordsOf({ ...story.body, root: { ...story.body.root, children: [first] } } as Body).join(
            ' ',
          )
        : ''
    const firstLinks = first ? linksIn([first]) : []
    need(
      line.includes('Global Voices') &&
        firstLinks.includes(original.url) &&
        firstLinks.some((url) => url.includes('creativecommons.org/licenses/by/')),
      'body',
      'पहली लाइन में लेखक का नाम, "Global Voices", मूल खबर का लिंक और लाइसेंस का लिंक रहना चाहिए।',
    )
    need(
      story.language === 'en' || /अनुवाद|translat/i.test(line),
      'body',
      'खबर का अनुवाद हुआ है। पहली लाइन के अंत में लिखें: "अनुवाद: ISMA TIMES"।',
    )
    need(
      story.language !== 'en' ||
        after.length >= before.length * 0.9 ||
        /shorten|abridged|edited|संक्षिप्त/i.test(line),
      'body',
      'खबर छोटी की गई है। पहली लाइन के अंत में लिखें: "Shortened by ISMA TIMES."',
    )
  }
  return problems
}
