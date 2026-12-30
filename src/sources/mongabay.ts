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
} from '../incoming/feed'
import { LeftOut, type Source } from '../incoming/source'
import {
  attr,
  escape,
  isElement,
  textOf,
  walk,
  type Language,
  type Node,
  withoutHalfSentence,
} from '../incoming/text'
import { plainText } from '../import/convert'

/** Their page says "Attribution-NoDerivatives 4.0": the text may not be changed or translated. */
export const CC_BY_ND = 'https://creativecommons.org/licenses/by-nd/4.0/'
/** Not the videos and podcasts. */
const STORY = /^\/(?:short-article\/)?\d{4}\/\d{2}\/(?:\d{2}\/)?[^/]+\/$/
const OF_OTHERS =
  /(?:article|story|commentary|post)[^.]{0,80}(?:originally|first) (?:published|appeared) (?:on|in|by|at) (?!Mongabay)|republished (?:here )?(?:from|under)/i
/** The list of names and topics below the text. */
const AROUND =
  /(^|\s)(single-article-(footer|tags|meta)|about-editor-translator|article-(taxonomies|comments)|expander-container)(\s|$)/

const hasClass = (node: Node, name: string) =>
  isElement(node) && (attr(node, 'class') ?? '').split(/\s+/).includes(name)
/** As the page lists them, because they ask for exactly that. This can also be a team. */
const namesIn = (nodes: Node[]) =>
  [...walk(nodes)]
    .filter(({ tagName }) => tagName === 'a')
    .map((el) => textOf([el]))
    .filter((name) => name && name.length <= 80)

/** Their list mixes up editor and writer. The page says clearly who is who. */
export function peopleOf(nodes: Node[]) {
  const all = [...walk(nodes)]
  const writers = all.filter((el) => hasClass(el, 'bylines')).flatMap((el) => namesIn([el]))
  const translators = all
    .filter((el) => hasClass(el, 'extra-info'))
    .filter((el) =>
      el.childNodes.some(
        (child) =>
          isElement(child) &&
          child.tagName === 'span' &&
          /^(translator|अनुवादक)$/i.test(textOf([child])),
      ),
    )
    .flatMap((el) => namesIn([el]))
  return { writers: [...new Set(writers)], translators: [...new Set(translators)] }
}

const CREDIT: Record<Language, (writers: string, translators: string, rest: string) => string> = {
  en: (writers, translators, rest) => {
    const by = [writers && `By ${writers}`, translators && `translated by ${translators}`]
    const names = by.filter(Boolean).join(', ')
    return `<p>${names ? `${names}, originally` : 'Originally'} published on ${rest}.</p>`
  },
  hi: (writers, translators, rest) => {
    const by = [writers && `लेखक: ${writers}`, translators && `अनुवाद: ${translators}`]
    const names = by.filter(Boolean).join(', ')
    return `<p>${names && `${names}। `}मूल रूप से ${rest} पर प्रकाशित।</p>`
  },
}

const mongabay = (
  id: 'mongabay-india' | 'mongabay-hindi',
  host: string,
  language: Language,
  byline: { name: string; nameEnglish: string },
): Source => ({
  agency: {
    id,
    name: byline.nameEnglish,
    site: `${host}/`,
    label: 'news',
    section: 'india',
    byline,
  },
  host,
  languages: [language],
  every: 60,
  first: 5,
  aDay: 10,
  feedOf: () => `https://${host}/feed/`,
  list: (text) =>
    parseList(text, host, (raw, url) => {
      if (!STORY.test(url.pathname)) return null
      return {
        id: field(raw, 'guid').match(/[?&]p=(\d+)$/)?.[1] ?? url.pathname,
        language,
        url: url.href,
        headline: plainText(field(raw, 'title')),
        // Only the beginning of the text stands in the list.
        summary: plainText(field(raw, 'description')).replace(
          /\s*The post .* appeared first on .*$/,
          '',
        ),
        writer: '',
        time: timeOf(field(raw, 'pubDate')),
      }
    }),
  story(item, page) {
    const nodes = page ? nodesOf(page) : []
    const { writers, translators } = peopleOf(nodes)
    const parts = partsOf(nodes, (el) => el.tagName === 'article')
    const how = { drop: AROUND, keepMore: true }
    const text = htmlOf(parts.flatMap((part) => clean(part.childNodes, item.url, how)))
    if (OF_OTHERS.test(plainText(text))) throw new LeftOut('It belongs to another newspaper')
    const licence = link(CC_BY_ND, 'CC BY-ND 4.0')
    const [writer, translator] = [writers, translators].map((names) => escape(names.join(', ')))
    const summary = withoutHalfSentence(metaOf(nodes, /^og:description$/) || item.summary)
    return draftOf({ ...item, summary }, text, {
      first: CREDIT[language](
        writer,
        translator,
        `${link(item.url, byline.nameEnglish)} (${licence})`,
      ),
      source: [byline.nameEnglish, ...writers].join(', '),
    })
  },
})

export const mongabayIndia = mongabay('mongabay-india', 'india.mongabay.com', 'en', {
  name: 'मोंगाबे इंडिया (Mongabay India)',
  nameEnglish: 'Mongabay India',
})
export const mongabayHindi = mongabay('mongabay-hindi', 'hindi.mongabay.com', 'hi', {
  name: 'मोंगाबे हिन्दी (Mongabay Hindi)',
  nameEnglish: 'Mongabay Hindi',
})
