import { parse, serializeOuter, type DefaultTreeAdapterMap } from 'parse5'

import { convertBody, linesOf, plainText } from '../import/convert'
import type { Article } from '../payload-types'

type Node = DefaultTreeAdapterMap['childNode']
type Element = DefaultTreeAdapterMap['element']

const SITE = 'https://www.pib.gov.in'
/**
 * Hindi releases for the whole country: the newest 20, and nothing but links. Without "reg" PIB
 * sends us on to an address that does not work.
 */
const FEED = `${SITE}/RssMain.aspx?ModId=6&Lang=2&Regid=3&reg=3`
/** The same releases as a normal page, for the moments when the list above does not work. */
const TODAY = `${SITE}/allRel.aspx?reg=48&lang=2`
const NEWEST = 20
const pageOf = (id: number) => `${SITE}/PressReleaseIframePage.aspx?PRID=${id}&reg=3&lang=2`
/** The address for readers. */
const addressOf = (id: number) => `${SITE}/PressReleasePage.aspx?PRID=${id}`

const MOST_LETTERS = 8_000_000
const PAUSE = 200
/** The same limit as for people. See Articles.ts. */
const SUMMARY = 400

export type Release = {
  id: number
  url: string
  ministry: string
  headline: string
  summary: string
  body: NonNullable<Article['body']>
}

async function read(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'news-import/1.0', 'Accept-Language': 'hi' },
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok) throw new Error(`PIB answered ${response.status}`)
  if (!/(^|\.)pib\.gov\.in$/.test(new URL(response.url).hostname)) {
    throw new Error('PIB sent us to another website')
  }
  const text = await response.text()
  if (text.length > MOST_LETTERS) throw new Error('The answer of PIB is too long')
  return text
}

/** The numbers of the releases, the newest first. Works for both lists. */
export function listedIds(text: string): number[] {
  const ids = [...text.matchAll(/PRID=(\d{1,10})/g)].map(([, id]) => Number(id))
  // A day without releases is possible. A page that is something else must not look like one.
  if (!ids.length && !/<rss|search_box_result/i.test(text)) {
    throw new Error('This is not a list of releases')
  }
  return [...new Set(ids)].sort((a, b) => b - a).slice(0, NEWEST)
}

export async function readFeed(): Promise<number[]> {
  try {
    return listedIds(await read(FEED))
  } catch {
    return listedIds(await read(TODAY))
  }
}

export async function readRelease(id: number): Promise<Release> {
  // One after the other with a pause, to be gentle with their website.
  await new Promise((resolve) => setTimeout(resolve, PAUSE))
  return parseRelease(id, await read(pageOf(id)))
}

const isElement = (node: Node): node is Element => 'tagName' in node
const attr = (el: Element, name: string) => el.attrs.find((item) => item.name === name)?.value
const html = (nodes: Node[]) => nodes.map((node) => serializeOuter(node)).join('')
const textOf = (nodes: Node[]) => plainText(html(nodes))

function* walk(nodes: Node[]): Generator<Element> {
  for (const node of nodes) {
    if (!isElement(node)) continue
    yield node
    yield* walk(node.childNodes)
  }
}

/** The import of old stories expects tables and posts of X inside a <figure>, as in WordPress. */
function prepare(nodes: Node[]): Node[] {
  return nodes.flatMap((node): Node[] => {
    if (!isElement(node)) return 'value' in node ? [node] : []
    // PIB lets us use only what is its own, and a photo may not be. So the editor chooses one.
    if (['img', 'input', 'script', 'style', 'iframe', 'video'].includes(node.tagName)) return []
    const isPost = attr(node, 'class')?.includes('twitter-tweet')
    if (!isPost) node.childNodes = prepare(node.childNodes)
    const rows = [...walk([node])].filter(({ tagName }) => tagName === 'tr')
    // A table with one column or with another table inside only arranges the page.
    const isTable =
      node.tagName === 'table' &&
      rows.some((row) => row.childNodes.filter(isElement).length > 1) &&
      ![...walk(node.childNodes)].some(({ tagName }) => tagName === 'table')
    if (!isPost && !isTable) return [node]
    return [{ ...node, tagName: 'figure', nodeName: 'figure', attrs: [], childNodes: [node] }]
  })
}

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const isStars = (text: string) => /^[*#\s_-]{2,}$/.test(text)
/** The initials of the people who typed it, for example "पीके/केसी/आरटी". */
const isInitials = (text: string) =>
  text.length < 60 && /^[\p{L}\p{M}.\s]{1,20}(\s*[/|]\s*[\p{L}\p{M}.\s]{1,20})+$/u.test(text)

/** Cuts the stars, the initials and the empty lines after the last sentence. */
function withoutEnd(nodes: Node[]): Node[] {
  const texts = nodes.map((node) => textOf([node]))
  const stars = texts.map(isStars).lastIndexOf(true)
  let end = nodes.length
  // Behind the stars stands only who typed it. A longer text there belongs to the release.
  if (stars > 0 && texts.slice(stars + 1).join('').length < 60) end = stars
  while (end > 0 && (!texts[end - 1] || isStars(texts[end - 1]) || isInitials(texts[end - 1])))
    end--
  return nodes.slice(0, end)
}

/** Whole lines or sentences, as many as fit. */
function asMany(parts: string[], between = ' '): string {
  let text = ''
  for (const part of parts) {
    const next = text ? `${text}${between}${part}` : part
    if (next.length > SUMMARY) break
    text = next
  }
  return text
}
const sentences = (text: string) =>
  text.match(/[^।?!]+[।?!]*\s*/g)?.map((part) => part.trim()) ?? []

function shorten(text: string): string {
  const cut = asMany(sentences(text)) || asMany(text.split(' ').slice(0, -1))
  return cut === text || /[।?!]$/.test(cut) ? cut : `${cut.slice(0, SUMMARY - 1)}…`
}

export function parseRelease(id: number, page: string): Release {
  const all = [...walk(parse(page).childNodes)]
  // The page repeats everything for printing. The first one is what readers see.
  const byId = (name: string) => all.find((el) => attr(el, 'id') === name)
  const linesIn = (name: string) => {
    const el = byId(name)
    return el ? linesOf(html(el.childNodes)) : []
  }
  const headline = linesIn('Titleh2').join(' ')
  const start = byId('PrDateTime')
  if (!headline || !start?.parentNode) throw new Error('The page looks different than before')

  const around = start.parentNode.childNodes as Node[]
  const after = around.slice(around.indexOf(start) + 1)
  const end = after.findIndex((node) => isElement(node) && attr(node, 'id') === 'ReleaseId')
  if (end < 0) throw new Error('The end of the text was not found')

  const subtitle = linesIn('Subtitleh3').filter((line) => !isStars(line))
  const fromSubtitle = asMany(subtitle, '; ')
  // Lines under the headline that do not fit into the summary open the text instead.
  const opening =
    fromSubtitle === subtitle.join('; ')
      ? ''
      : subtitle.map((line) => `<p><strong>${escape(line)}</strong></p>`).join('')

  const text = html(withoutEnd(prepare(after.slice(0, end))))
  const { body, notes } = convertBody(opening + text, () => null)
  const problem = notes.find((note) => note.startsWith('PROBLEM'))
  if (problem) throw new Error(problem)
  if (!body) throw new Error('The release has no text')

  const lines = linesOf(text)
  return {
    id,
    url: addressOf(id),
    ministry: linesIn('MinistryName').join(' '),
    headline,
    // A short first line is a place or a date, not what happened.
    summary: fromSubtitle || shorten(lines.find((line) => line.length > 60) ?? lines[0] ?? ''),
    body,
  }
}
