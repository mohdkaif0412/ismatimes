import { parse } from 'parse5'

import { convertBody, plainText } from '../import/convert'
import { TEXT_MISSING } from '../workflow/rules'
import {
  attr,
  escape,
  html,
  isElement,
  shorten,
  textOf,
  walk,
  type Element,
  type Incoming,
  type Language,
  type Node,
} from './text'
import { ownAddress, SourceError } from './web'

/** One story as the list of a source names it. */
export type Item = {
  /** Never changes for the same story, for example "en-1166001". */
  id: string
  language: Language
  url: string
  headline: string
  summary: string
  writer: string
  time: number
  /** Only when the list itself holds the whole text. */
  text?: string
  /** It belongs to somebody else, whose rules we do not know. */
  isOfOthers?: boolean
}

/** The text between two tags of the list. It may stand there plain, coded or as CDATA. */
export function field(item: string, tag: string): string {
  const [, inside = ''] = item.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`)) ?? []
  const data = inside.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/)
  return data ? data[1].trim() : plainText(inside)
}

const MONTHS = 'जनवरी|फ़?रवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितम्?ब?[ंम]?बर|अक्टूबर|नवम्?[ंम]?बर|दिसम्?[ंम]?बर'
  .split('|')
  .map((name) => new RegExp(`^(${name})$`))
/** Also reads "30 दिसम्बर 2026 12:19:46 +0000", as Mongabay Hindi writes it. */
export function timeOf(text: string): number {
  const [, day, name, rest] = text.trim().match(/^(\d{1,2})\s+([^\s\d]+)\s+(\d{4}.*)$/) ?? []
  const clean = name?.normalize('NFC').replace(/फ़/g, 'फ')
  const month = clean ? MONTHS.findIndex((pattern) => pattern.test(clean)) : -1
  const english =
    month < 0
      ? text
      : `${day} ${new Date(2000, month, 1).toLocaleString('en', { month: 'short' })} ${rest}`
  return Date.parse(english) || 0
}

/** The name of a person, or nothing. Email addresses and "Guest Contributor" are not writers. */
export function writerOf(text: string): string {
  const name = plainText(text)
    // An email address with the name behind it: "news@un.org (Asha Devi)".
    .replace(/^\S+@\S+\s*\((.+)\)$/, '$1')
    .replace(/^by\s+/i, '')
    .trim()
  const isNobody =
    /@|https?:|^(un|u\.n\.|united nations|संयुक्त राष्ट्र|यूएन)(\s|$)|^(admin|guest (contributor|author|writer)|team mongabay.*|mongabay.*|global voices.*)$/i
  return name && name.length <= 80 && !isNobody.test(name) ? name : ''
}

/** Finds the stories in a list. "read" gives null for what is not a story, such as a video. */
export function parseList(
  text: string,
  host: string,
  read: (raw: string, url: URL) => Item | null,
) {
  if (!/<rss[\s>]/i.test(text)) throw new SourceError('different', 'This is not a list of stories')
  const items = text.match(/<item[\s>][\s\S]*?<\/item>/g) ?? []
  const wrong: unknown[] = []
  const found = items.flatMap((raw) => {
    try {
      const item = read(raw, ownAddress(field(raw, 'link'), host))
      return item?.headline ? [item] : []
    } catch (error) {
      wrong.push(error)
      return []
    }
  })
  // A day without stories is possible. A list in which no story can be found is something else.
  if (items.length && !found.length) {
    throw new SourceError('different', 'No story was found in the list', { cause: wrong[0] })
  }
  return [...new Map(found.map((item) => [item.id, item])).values()]
}

const classOf = (el: Element) => `${attr(el, 'class') ?? ''} ${attr(el, 'id') ?? ''}`
/** Photos, sound and video have rights of their own. The rest is not part of the story. */
const NOT_TEXT =
  /^(figure|picture|img|svg|video|audio|iframe|object|embed|script|style|noscript|form|button|input|aside|nav|footer)$/
const BOX =
  /(^|[\s_-])(related|read-?more|share|sharing|social|newsletters?|subscribe|subscription|audio|soundcloud|podcast|player|video|youtube|gallery|slideshow|caption|embed|tweet|twitter|promo|advert|tags|breadcrumb)([\s_-]|$)/i
const MORE =
  /^(read (more|also|our)|also read|listen (to|here)|watch (the|our|here)|subscribe|sign up|follow (us|un news)|download (the|our)|और पढ़ें|यह भी पढ़ें|यहाँ सुनें|यहाँ देखें|न्यूज़लैटर)/i
/** Describes a photo that we do not copy. */
const PHOTO_LINE = /^(banner image|बैनर (तस्वीर|इमेज|फोटो|फ़ोटो))\s*[:：ः-]/i

type Cleaning = {
  /** Classes and ids that this source adds around its stories. */
  drop?: RegExp
  /** The source does not allow us to leave out its lines "Read more: …". */
  keepMore?: boolean
  /** The words stay, the links go. */
  noLinks?: boolean
}

/** Only the words of the story, with full addresses in its links. */
export function clean(nodes: Node[], page: string, how: Cleaning = {}): Node[] {
  return nodes.flatMap((node): Node[] => {
    if (!isElement(node)) return 'value' in node ? [node] : []
    const names = classOf(node)
    if (NOT_TEXT.test(node.tagName) || BOX.test(names) || how.drop?.test(names)) return []
    const words = /^(p|div|h\d)$/.test(node.tagName) ? textOf([node]) : ''
    if (words && PHOTO_LINE.test(words) && words.length < 400) return []
    const hasLink = [...walk(node.childNodes)].some(({ tagName }) => tagName === 'a')
    if (!how.keepMore && words && words.length < 200 && hasLink && MORE.test(words)) return []
    for (const item of node.attrs) {
      if (node.tagName === 'a' && item.name === 'href' && URL.canParse(item.value, page)) {
        item.value = new URL(item.value, page).href
      }
    }
    node.childNodes = clean(node.childNodes, page, how)
    if (how.noLinks && node.tagName === 'a') return node.childNodes
    // The converter expects a table inside a <figure>, as in WordPress.
    return node.tagName === 'table'
      ? [{ ...node, tagName: 'figure', nodeName: 'figure', attrs: [], childNodes: [node] }]
      : [node]
  })
}

/** The parts of a page that hold the text, without a part inside another part. */
export function partsOf(nodes: Node[], isPart: (el: Element) => boolean): Element[] {
  return nodes.filter(isElement).flatMap((el) => {
    if (BOX.test(classOf(el))) return []
    return isPart(el) ? [el] : partsOf(el.childNodes, isPart)
  })
}

export const nodesOf = (text: string) => parse(text).childNodes
export const metaOf = (nodes: Node[], name: RegExp) =>
  [...walk(nodes)]
    .filter((el) => el.tagName === 'meta')
    .filter((el) => name.test(attr(el, 'name') ?? attr(el, 'property') ?? ''))
    .map((el) => plainText(attr(el, 'content') ?? ''))
    .at(-1) ?? ''

export const link = (url: string, text: string) => `<a href="${escape(url)}">${escape(text)}</a>`

const MISSING: Record<Language, string> = {
  en: 'The full text could not be read. Open the original story, bring the text from there, and delete this line.',
  hi: 'पूरी खबर नहीं पढ़ी जा सकी। मूल खबर खोलें, वहाँ से खबर लाएँ और यह लाइन हटा दें।',
}

/** Puts a draft together: the text, or a line that says it is missing, and the credit. */
export function draftOf(
  item: Item,
  text: string,
  {
    first = '',
    last = '',
    source,
    summary,
  }: { first?: string; last?: string; source: string; summary?: string },
): Incoming {
  const made = plainText(text) ? convertBody(text, () => null) : null
  const isWhole = Boolean(made?.body && !made.notes.some((note) => note.startsWith('PROBLEM')))
  const words = isWhole ? text : `<p>${TEXT_MISSING} ${MISSING[item.language]}</p>`
  const { body } = convertBody(`${first}${words}${last}`, () => null)
  return {
    language: item.language,
    headline: item.headline,
    summary: shorten(summary ?? (item.summary || (isWhole ? plainText(text) : ''))),
    body: body!,
    source: { name: source, url: item.url },
  }
}

export const htmlOf = html
