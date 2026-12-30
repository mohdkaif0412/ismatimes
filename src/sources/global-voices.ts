import {
  clean,
  draftOf,
  field,
  htmlOf,
  link,
  nodesOf,
  parseList,
  timeOf,
  writerOf,
} from '../incoming/feed'
import type { Source } from '../incoming/source'
import { escape } from '../incoming/text'
import { plainText } from '../import/convert'

const HOST = 'globalvoices.org'
const STORY = /^\/\d{4}\/\d{2}\/\d{2}\/[^/]+\/$/
/** Their page says "Attribution 4.0 International". */
export const CC_BY = 'https://creativecommons.org/licenses/by/4.0/'
/** A story of another newspaper that Global Voices may show. That is no permission for us. */
const OF_OTHERS =
  /republished (here|by|on|from)|partnership agreement|(?:article|story|post)[^.]{0,120}(?:originally|first) (?:published|appeared) (?:on|in|by|at) (?!Global Voices)/i
/** Added around the story: its second headline, "Originally published on" and the names. */
const AROUND = /(^|\s)(tagline|originally-published|gv-rss-footer|text-credits-container)(\s|$)/

/** The whole text is in the list, so no story page is read. */
export const globalVoices: Source = {
  agency: {
    id: 'global-voices',
    name: 'Global Voices',
    site: `${HOST}/`,
    label: 'news',
    section: 'world',
    byline: { name: 'ग्लोबल वॉइसेज़ (Global Voices)', nameEnglish: 'Global Voices' },
  },
  host: HOST,
  languages: ['en'],
  every: 60,
  first: 5,
  aDay: 10,
  feedOf: () => `https://${HOST}/feed/`,
  list: (text, language) =>
    parseList(text, HOST, (raw, url) => {
      if (!STORY.test(url.pathname)) return null
      const whole = field(raw, 'content:encoded')
      const number = field(raw, 'guid').match(/[?&]p=(\d+)$/)?.[1]
      return {
        id: number ?? url.pathname,
        language,
        url: url.href,
        headline: plainText(field(raw, 'title')),
        summary: plainText(field(raw, 'description')).replace(/\s*\[…\]$/, '…'),
        writer: writerOf(field(raw, 'dc:creator')),
        time: timeOf(field(raw, 'pubDate')),
        text: whole,
        isOfOthers: OF_OTHERS.test(plainText(whole)),
      }
    }),
  story(item) {
    const text = htmlOf(clean(nodesOf(item.text ?? ''), item.url, { drop: AROUND }))
    const by = item.writer ? `By ${escape(item.writer)}, originally` : 'Originally'
    const licence = link(CC_BY, 'CC BY 4.0')
    return draftOf(item, text, {
      first: `<p>${by} published on ${link(item.url, 'Global Voices')} (${licence}).</p>`,
      source: ['Global Voices', item.writer].filter(Boolean).join(', '),
    })
  },
}
