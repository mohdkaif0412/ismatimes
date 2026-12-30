import { serializeOuter, type DefaultTreeAdapterMap } from 'parse5'

import { plainText } from '../import/convert'
import type { Article } from '../payload-types'

/** Small tools for reading the pages of others. PIB and UN News both use them. */
export type Node = DefaultTreeAdapterMap['childNode']
export type Element = DefaultTreeAdapterMap['element']

export const LANGUAGES = ['hi', 'en'] as const
export type Language = (typeof LANGUAGES)[number]

/** A story that is ready to be saved as a draft. */
export type Incoming = {
  language: Language
  headline: string
  summary: string
  body: NonNullable<Article['body']>
  source: { name: string; url: string }
}

/** The same limit as for people. See Articles.ts. */
const SUMMARY = 400

export const isElement = (node: Node): node is Element => 'tagName' in node
export const attr = (el: Element, name: string) =>
  el.attrs.find((item) => item.name === name)?.value
export const html = (nodes: Node[]) => nodes.map((node) => serializeOuter(node)).join('')
export const textOf = (nodes: Node[]) => plainText(html(nodes))

export function* walk(nodes: Node[]): Generator<Element> {
  for (const node of nodes) {
    if (!isElement(node)) continue
    yield node
    yield* walk(node.childNodes)
  }
}

export const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Whole lines or sentences, as many as fit. */
export function asMany(parts: string[], between = ' '): string {
  let text = ''
  for (const part of parts) {
    const next = text ? `${text}${between}${part}` : part
    if (next.length > SUMMARY) break
    text = next
  }
  return text
}
/** A dot ends an English sentence only before a capital letter, and not in "Dr. Singh" or "K. R.". */
const SENTENCE_END =
  /(?<=[।?!])\s+|(?<=\.["”’)]?)(?<!\b(?:Dr|Shri|Smt|Mr|Mrs|Ms|Prof|Lt|Col|Gen|Maj|Capt|Hon|Rs|No|St|vs|[A-Z])\.)\s+(?=["“‘(]?[A-Z\d])/
const sentences = (text: string) => text.split(SENTENCE_END)

/** Some websites cut their summary in the middle of a sentence: "… threats faced by [...]". */
export function withoutHalfSentence(text: string): string {
  const cut = text.replace(/\s*(\[(…|\.{3})\]|…|\.{3})$/, '')
  if (cut === text) return text
  return sentences(cut).slice(0, -1).join(' ') || `${cut}…`
}

export function shorten(text: string): string {
  const cut = asMany(sentences(text)) || asMany(text.split(' ').slice(0, -1))
  return cut === text || /[।?!.]$/.test(cut) ? cut : `${cut.slice(0, SUMMARY - 1)}…`
}
