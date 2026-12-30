import { clean, draftOf, field, htmlOf, nodesOf, parseList, timeOf } from '../incoming/feed'
import type { Source } from '../incoming/source'
import { textOf, walk } from '../incoming/text'
import { plainText } from '../import/convert'

const HOST = 'www.rbi.org.in'

/**
 * Reads only the list that the Reserve Bank offers for programs. It holds the whole text, so no
 * page of theirs is ever opened. They want to be asked before anybody links to their pages, so
 * the text carries no links, and the address is for the newsroom only. See toStory.
 */
export const rbi: Source = {
  agency: {
    id: 'rbi',
    slug: 'reserve-bank-of-india',
    name: 'RBI',
    site: 'rbi.org.in/',
    label: 'press_release',
    section: 'press-release',
    byline: { name: 'भारतीय रिज़र्व बैंक (RBI)', nameEnglish: 'Reserve Bank of India' },
  },
  host: HOST,
  languages: ['en'],
  every: 60,
  first: 5,
  aDay: 10,
  feedOf: () => `https://${HOST}/pressreleases_rss.xml`,
  list: (text, language) =>
    parseList(text, HOST, (raw, url) => {
      const number = url.searchParams.get('prid')
      if (!number || !/^\d{1,9}$/.test(number)) return null
      return {
        id: number,
        language,
        url: url.href,
        headline: plainText(field(raw, 'title')),
        summary: '',
        writer: '',
        // They write Indian time without saying so.
        time: timeOf(`${field(raw, 'pubDate')} +0530`),
        text: field(raw, 'description'),
      }
    }),
  story(item) {
    const nodes = nodesOf(item.text ?? '')
    // The whole release stands in the only cell of a table.
    const cell = [...walk(nodes)].find(({ tagName }) => tagName === 'td')
    const text = htmlOf(
      clean(cell?.childNodes ?? nodes, item.url, { noLinks: true, keepMore: true }),
    )
    // Many releases are only a table. Then a person writes the summary.
    const sentences = [...walk(nodesOf(text))]
      .filter(({ tagName }) => tagName === 'p')
      .filter((el) => !text.includes('<table') || !/^\s*[\d(]/.test(textOf([el])))
      .map((el) => textOf([el]))
      .filter((line) => line.length > 80)
    return draftOf(item, text, {
      summary: sentences.join(' '),
      last: '<p>Source: Reserve Bank of India</p>',
      source: 'Reserve Bank of India',
    })
  },
}
