import {
  clean,
  draftOf,
  field,
  htmlOf,
  link,
  metaOf,
  nodesOf,
  parseList,
  partsOf,
  timeOf,
  writerOf,
} from '../incoming/feed'
import type { Source } from '../incoming/source'
import { attr, type Element, type Language } from '../incoming/text'
import { plainText } from '../import/convert'

const HOST = 'news.un.org'
/** Story pages only. The list also names audio and video, which have rights of their own. */
const STORY = /^\/(?:feed\/view\/)?(en|hi)\/(story|interview)\/(\d{4})\/(\d{2})\/(\d{1,12})\/?$/

const classOf = (el: Element) => attr(el, 'class') ?? ''
/** Where the page holds the text of the story. */
const TEXT_PARTS = [
  (el: Element) => /(^|\s)field--name-field-text-column(\s|$)/.test(classOf(el)),
  (el: Element) => attr(el, 'itemprop') === 'articleBody',
  (el: Element) => /(^|\s)field--name-body(\s|$)/.test(classOf(el)),
]

const CREDIT: Record<Language, (link: string) => string> = {
  en: (name) => `<p>This story was first published by ${name}.</p>`,
  hi: (name) => `<p>यह खबर सबसे पहले ${name} ने प्रकाशित की।</p>`,
}

/** Switched off since 30 December 2026: their website refuses programs like ours. */
export const unNews: Source = {
  agency: {
    id: 'un-news',
    name: 'UN News',
    site: `${HOST}/`,
    label: 'news',
    section: 'world',
    byline: { name: 'संयुक्त राष्ट्र समाचार (UN News)', nameEnglish: 'UN News' },
  },
  host: HOST,
  languages: ['en', 'hi'],
  every: 30,
  first: 10,
  aDay: 20,
  feedOf: (language) => `https://${HOST}/feed/subscribe/${language}/news/all/rss.xml`,
  list: (text, language) =>
    parseList(text, HOST, (raw, { pathname }) => {
      const [, , kind, year, month, number] = pathname.match(STORY) ?? []
      if (!number) return null
      const whole = field(raw, 'content:encoded')
      return {
        id: `${language}-${number}`,
        language,
        url: `https://${HOST}/${language}/${kind}/${year}/${month}/${number}`,
        headline: plainText(field(raw, 'title')),
        summary: plainText(field(raw, 'description')),
        writer: writerOf(field(raw, 'dc:creator') || field(raw, 'author')),
        time: timeOf(field(raw, 'pubDate')),
        ...(whole && { text: whole }),
      }
    }),
  story(item, page) {
    let { writer } = item
    let text = ''
    if (item.text) text = htmlOf(clean(nodesOf(item.text), item.url))
    else if (page) {
      const nodes = nodesOf(page)
      for (const isPart of TEXT_PARTS) {
        const parts = partsOf(nodes, isPart)
        text = htmlOf(parts.flatMap((part) => clean(part.childNodes, item.url)))
        if (plainText(text)) break
      }
      writer ||= writerOf(metaOf(nodes, /^author$/i))
    }
    return draftOf(item, text, {
      last: CREDIT[item.language](link(item.url, 'UN News')),
      source: ['UN News', writer].filter(Boolean).join(', '),
    })
  },
}
