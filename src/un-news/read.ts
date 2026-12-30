import { parse } from 'parse5'

import { convertBody, plainText } from '../import/convert'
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
} from '../incoming/text'
import { TEXT_MISSING } from '../workflow/rules'

const SITE = 'https://news.un.org'
const feedOf = (language: Language) => `${SITE}/feed/subscribe/${language}/news/all/rss.xml`

const MOST_LETTERS = 8_000_000
const MOST_REDIRECTS = 5
const PAUSE = 1_000
const NAME = 'news-import'

/** Why UN News could not be read. The newsroom sees one of these three in simple words. */
export type Reason = 'no_answer' | 'refused' | 'different'
export class UnNewsError extends Error {
  constructor(
    public reason: Reason,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options)
  }
}

/** One story as the list names it. */
export type Item = {
  /** For example "en-1166001". */
  id: string
  language: Language
  url: string
  headline: string
  summary: string
  writer: string
  time: number
  /** Only when the list itself holds the whole text. */
  text?: string
}

/** Only https on news.un.org, so that no list and no redirect can send us anywhere else. */
export function ownAddress(address: string, from = SITE): URL {
  const url = URL.canParse(address, from) ? new URL(address, from) : null
  if (url?.protocol !== 'https:' || url.hostname !== 'news.un.org' || url.port || url.username) {
    throw new UnNewsError('different', 'An address is not on https://news.un.org')
  }
  return url
}

/** The rules in robots.txt for everybody, or for us by name. The longest rule that fits wins. */
export function mayRead(robots: string, path: string): boolean {
  const groups: { names: string[]; rules: { allow: boolean; path: string }[] }[] = []
  let isNew = true
  for (const line of robots.split(/\r?\n/)) {
    const [, field, value] = line.match(/^\s*([a-z-]+)\s*:\s*([^#]*)/i) ?? []
    const name = field?.toLowerCase()
    if (name === 'user-agent') {
      if (isNew) groups.push({ names: [], rules: [] })
      isNew = false
      groups.at(-1)!.names.push(value.trim().toLowerCase())
    } else if (name === 'allow' || name === 'disallow') {
      isNew = true
      if (value.trim()) groups.at(-1)?.rules.push({ allow: name === 'allow', path: value.trim() })
    }
  }
  const forUs = groups.filter(({ names }) => names.includes(NAME))
  const rules = (forUs.length ? forUs : groups.filter(({ names }) => names.includes('*'))).flatMap(
    (group) => group.rules,
  )
  const fits = (rule: string) => {
    const pattern = rule.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
    return new RegExp(`^${pattern}`).test(path)
  }
  const best = rules
    .filter((rule) => fits(rule.path))
    .sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow))[0]
  return best?.allow ?? true
}

async function get(address: string, language: Language): Promise<{ status: number; text: string }> {
  let url = ownAddress(address)
  for (let i = 0; i <= MOST_REDIRECTS; i++) {
    let response: Response
    try {
      response = await fetch(url, {
        headers: { 'User-Agent': `${NAME}/1.0`, 'Accept-Language': language },
        redirect: 'manual',
        cache: 'no-store',
        signal: AbortSignal.timeout(20_000),
      })
      const next = response.headers.get('location')
      if (response.status >= 300 && response.status < 400 && next) {
        url = ownAddress(next, url.href)
        continue
      }
      const text = await response.text()
      if (text.length > MOST_LETTERS) throw new UnNewsError('different', 'The answer is too long')
      return { status: response.status, text }
    } catch (error) {
      if (error instanceof UnNewsError) throw error
      throw new UnNewsError('no_answer', 'UN News did not answer', { cause: error })
    }
  }
  throw new UnNewsError('different', 'UN News sent us in circles')
}

async function read(address: string, language: Language): Promise<string> {
  const { status, text } = await get(address, language)
  if (status >= 500) throw new UnNewsError('no_answer', `UN News answered ${status}`)
  if (status !== 200) throw new UnNewsError('refused', `UN News answered ${status}`)
  return text
}

const ROBOTS_FOR = 10 * 60_000
let robots = { until: 0, text: '' }

/** A website without this file allows everything. One that fails here is left alone. */
async function readRobots(language: Language): Promise<string> {
  if (Date.now() < robots.until) return robots.text
  const { status, text } = await get(`${SITE}/robots.txt`, language)
  if (status >= 500) throw new UnNewsError('no_answer', `robots.txt answered ${status}`)
  if (status === 401 || status === 403 || status === 429) {
    throw new UnNewsError('refused', `robots.txt answered ${status}`)
  }
  robots = { until: Date.now() + ROBOTS_FOR, text: status === 200 ? text : '' }
  return robots.text
}

async function readAllowed(address: string, language: Language) {
  if (!mayRead(await readRobots(language), ownAddress(address).pathname)) {
    throw new UnNewsError('refused', 'robots.txt does not allow this address')
  }
  return read(address, language)
}

/** The name of a person, or nothing. "UN News" and email addresses are not writers. */
export function writerOf(text: string): string {
  const name = text
    // An email address with the name behind it: "news@un.org (Asha Devi)".
    .replace(/^\S+@\S+\s*\((.+)\)$/, '$1')
    .replace(/^by\s+/i, '')
    .trim()
  const isNobody = /@|https?:|^(un|u\.n\.|united nations|संयुक्त राष्ट्र|यूएन)(\s|$)|^admin$/i
  return name && name.length <= 80 && !isNobody.test(name) ? name : ''
}

/** The text between two tags of the list. It may stand there plain, coded or as CDATA. */
function field(item: string, tag: string): string {
  const [, inside = ''] = item.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`)) ?? []
  const data = inside.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/)
  return data ? data[1].trim() : plainText(inside)
}

/** Story pages only. The list also names audio and video, which have rights of their own. */
const STORY = /^\/(?:feed\/view\/)?(en|hi)\/(story|interview)\/(\d{4})\/(\d{2})\/(\d{1,12})\/?$/

export function parseFeed(text: string, language: Language): Item[] {
  if (!/<rss[\s>]/i.test(text)) throw new UnNewsError('different', 'This is not a list of stories')
  const items = text.match(/<item[\s>][\s\S]*?<\/item>/g) ?? []
  const wrong: unknown[] = []
  const found = items.flatMap((item): Item[] => {
    try {
      const [, , kind, year, month, number] =
        ownAddress(field(item, 'link')).pathname.match(STORY) ?? []
      const headline = plainText(field(item, 'title'))
      if (!number || !headline) return []
      const whole = field(item, 'content:encoded')
      return [
        {
          id: `${language}-${number}`,
          language,
          url: `${SITE}/${language}/${kind}/${year}/${month}/${number}`,
          headline,
          summary: plainText(field(item, 'description')),
          writer: writerOf(plainText(field(item, 'dc:creator') || field(item, 'author'))),
          time: Date.parse(field(item, 'pubDate')) || 0,
          ...(whole && { text: whole }),
        },
      ]
    } catch (error) {
      wrong.push(error)
      return []
    }
  })
  // A day without stories is possible. A list in which no story can be found is something else.
  if (items.length && !found.length) {
    throw new UnNewsError('different', 'No story was found in the list', { cause: wrong[0] })
  }
  return [...new Map(found.map((item) => [item.id, item])).values()]
}

export const readFeed = async (language: Language) =>
  parseFeed(await readAllowed(feedOf(language), language), language)

const classOf = (el: Element) => attr(el, 'class') ?? ''
/** Photos, sound and video have rights of their own. The rest is not part of the story. */
const NOT_TEXT =
  /^(figure|picture|img|svg|video|audio|iframe|object|embed|script|style|noscript|form|button|input|aside|nav|footer)$/
const BOX =
  /(^|[\s_-])(related|read-?more|share|sharing|social|newsletters?|subscribe|subscription|audio|soundcloud|podcast|player|video|gallery|slideshow|caption|embed|tweet|twitter|promo|advert|tags|breadcrumb)([\s_-]|$)/i
const MORE =
  /^(read (more|also|our)|also read|listen (to|here)|watch (the|our|here)|subscribe|sign up|follow (us|un news)|download (the|our)|और पढ़ें|यह भी पढ़ें|यहाँ सुनें|यहाँ देखें|न्यूज़लैटर)/i

/** Only the words of the story, with full addresses in its links. */
function clean(nodes: Node[], page: string): Node[] {
  return nodes.flatMap((node): Node[] => {
    if (!isElement(node)) return 'value' in node ? [node] : []
    if (NOT_TEXT.test(node.tagName) || BOX.test(classOf(node))) return []
    const words = /^(p|div|h\d)$/.test(node.tagName) ? textOf([node]) : ''
    const hasLink = [...walk(node.childNodes)].some(({ tagName }) => tagName === 'a')
    if (words && words.length < 200 && hasLink && MORE.test(words)) return []
    for (const item of node.attrs) {
      if (node.tagName === 'a' && item.name === 'href' && URL.canParse(item.value, page)) {
        item.value = new URL(item.value, page).href
      }
    }
    node.childNodes = clean(node.childNodes, page)
    // The converter expects a table inside a <figure>, as in WordPress.
    return node.tagName === 'table'
      ? [{ ...node, tagName: 'figure', nodeName: 'figure', attrs: [], childNodes: [node] }]
      : [node]
  })
}

/** The parts of the page that hold the text of the story, without a part inside another part. */
const TEXT_PARTS = [
  (el: Element) => /(^|\s)field--name-field-text-column(\s|$)/.test(classOf(el)),
  (el: Element) => attr(el, 'itemprop') === 'articleBody',
  (el: Element) => /(^|\s)field--name-body(\s|$)/.test(classOf(el)),
]
function partsOf(nodes: Node[], isPart: (el: Element) => boolean): Element[] {
  return nodes.filter(isElement).flatMap((el) => {
    if (BOX.test(classOf(el))) return []
    return isPart(el) ? [el] : partsOf(el.childNodes, isPart)
  })
}

const CREDIT: Record<Language, (link: string) => string> = {
  en: (link) => `<p>This story was first published by ${link}.</p>`,
  hi: (link) => `<p>यह खबर सबसे पहले ${link} ने प्रकाशित की।</p>`,
}
const MISSING: Record<Language, string> = {
  en: 'The full text could not be read. Open the link below, bring the text from there, and delete this line.',
  hi: 'पूरी खबर नहीं पढ़ी जा सकी। नीचे का लिंक खोलें, वहाँ से खबर लाएँ और यह लाइन हटा दें।',
}

/** "page" is the page of the story. Without it, the draft says that the text is missing. */
export function parseStory(item: Item, page: string | null): Incoming {
  let writer = item.writer
  let text = ''
  if (item.text) text = html(clean(parse(item.text).childNodes, item.url))
  else if (page) {
    const nodes = parse(page).childNodes
    for (const isPart of TEXT_PARTS) {
      const parts = partsOf(nodes, isPart)
      text = html(parts.flatMap((part) => clean(part.childNodes, item.url)))
      if (plainText(text)) break
    }
    const author = [...walk(nodes)].find(
      (el) => el.tagName === 'meta' && /^author$/i.test(attr(el, 'name') ?? ''),
    )
    writer ||= writerOf(author ? (attr(author, 'content') ?? '') : '')
  }
  const made = plainText(text) ? convertBody(text, () => null) : null
  const isWhole = made?.body && !made.notes.some((note) => note.startsWith('PROBLEM'))
  if (!isWhole) text = `<p>${TEXT_MISSING} ${MISSING[item.language]}</p>`

  const credit = CREDIT[item.language](`<a href="${escape(item.url)}">UN News</a>`)
  const { body } = convertBody(text + credit, () => null)
  return {
    language: item.language,
    headline: item.headline,
    summary: shorten(item.summary || (isWhole ? plainText(text) : '')),
    body: body!,
    source: { name: ['UN News', writer].filter(Boolean).join(', '), url: item.url },
  }
}

/** One after the other with a pause, to be gentle with their website. */
export async function readStory(item: Item): Promise<string> {
  await new Promise((resolve) => setTimeout(resolve, PAUSE))
  return readAllowed(item.url, item.language)
}
