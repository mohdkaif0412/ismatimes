import type { Page } from './payload-types'
import { POLICY_TEXTS } from './policy-texts'
import { POLICY_TEXTS_ENGLISH } from './policy-texts-english'

type Seed = {
  slug: Page['slug']
  title: string
  language: 'hi' | 'en'
  ready: boolean
  /** For Google and for shared links. */
  description?: string
  text: string
}

/**
 * The first text of the fixed pages. "## " starts a heading, "- " a list line, and
 * [words](/address/) is a link.
 *
 * ready: only facts the publisher gave us, so it is published at once.
 * Everything else is saved as a draft: readers of the live site cannot open it until an editor has
 * filled in every [NEEDS INPUT], checked the text and pressed publish.
 */
export const PAGE_SEEDS: Seed[] = [
  {
    slug: 'about-us',
    title: 'About ISMA TIMES',
    language: 'en',
    ready: true,
    // The publisher's own text from the old website. Only spelling was corrected.
    text: `The ISMA TIMES is a bilingual (Hindi and English) weekly newspaper registered with Registrar Newspaper of India in 2000. The Founders of ISMA TIMES were Late Shri Professor Puran Chand Gururani and Late Prof. Shri Subash Chandra and now running by an experienced team with the motto to spread humanity, peace and brotherhood globally.
The ISMA TIMES is not only a paper to spread and raise the national and international issues but a mouthpiece of common people by raising the international issues in front of UN bodies. We welcome all like-minded people to become part of ISMA TIMES. We are totally against any type of war, violence, atrocities, crimes on any human in any part of the world.
We welcome like-minded people to come forward and raise the voice with us against hunger, poverty, crime, atrocities, wars, diseases, natural calamities, corruption, inequality, adulteration, etc. We welcome everyone who wish to work for sake of humanity, peace, development.
## Founder members
- Late Shri Prof. P. C. Gururani
- Late Shri Prof. Subash Chandra
- Mr. Mohammad Ismail
## Notice
ISMA-Times does not guarantee, directly or indirectly, the quality or efficacy of any product or services described in the advertisements or other material which is commercial in nature in this Newspaper. Furthermore, ISMA-Times assumes no responsibility for the consequences attributable to inaccuracies or errors in the printing of any published material from the news agencies or articles contributed by readers. It is not necessary to agree with the views published in this Newspaper. All disputes to be settled in Delhi Courts only.`,
  },
  {
    slug: 'team',
    title: 'हमारी टीम',
    language: 'hi',
    ready: true,
    text: `## Mohammad Ismail
Publisher-cum-Editor
## Farhan Siddiqui
Executive Editor
## Mohammad Parvez
Managing Editor`,
  },
  {
    slug: 'contact-us',
    title: 'संपर्क करें',
    language: 'hi',
    ready: true,
    text: `खबर की सूचना, सुझाव, शिकायत या गलती बताने के लिए हमें लिखें। नीचे का फ़ॉर्म भर सकते हैं, या ईमेल और फ़ोन से संपर्क कर सकते हैं।`,
  },
  {
    slug: 'advertise',
    title: 'विज्ञापन दें',
    language: 'hi',
    ready: true,
    text: `ISMA TIMES की वेबसाइट पर अपने संस्थान, दुकान, स्कूल या कार्यक्रम का विज्ञापन दें। हर विज्ञापन पर साफ़ "विज्ञापन" लिखा रहता है, और पैसे लेकर छपी सामग्री पर सबसे ऊपर "प्रायोजित" लिखा होता है। विज्ञापन देने से हमारी खबरों पर कोई असर नहीं पड़ता।`,
  },
  ...POLICY_TEXTS.map((page): Seed => ({ ...page, language: 'hi', ready: false })),
]

const text = (value: string) => ({
  type: 'text',
  text: value,
  format: 0,
  style: '',
  mode: 'normal',
  detail: 0,
  version: 1,
})
const block = (type: string, children: object[], extra: object = {}) => ({
  type,
  children,
  format: '',
  indent: 0,
  version: 1,
  direction: 'ltr',
  ...extra,
})

/** Our own addresses, https and email. Anything else stays plain text and never becomes a link. */
const LINK = /\[([^\][]+)\]\((\/(?!\/)[^\s()]*|https:\/\/[^\s()]+|mailto:[^\s()]+)\)/g

/** One line of text with its links, as the editor in the panel stores it. */
function inline(line: string): object[] {
  const parts: object[] = []
  let end = 0
  for (const match of line.matchAll(LINK)) {
    if (match.index > end) parts.push(text(line.slice(end, match.index)))
    parts.push(
      block('link', [text(match[1])], {
        version: 3,
        fields: { linkType: 'custom', newTab: false, url: match[2] },
      }),
    )
    end = match.index + match[0].length
  }
  if (end < line.length || !parts.length) parts.push(text(line.slice(end)))
  return parts
}

/** The English boxes of a page in the newsroom. Only the policy pages start with a translation. */
export function englishFields(slug: Page['slug']) {
  const english = Object.entries(POLICY_TEXTS_ENGLISH).find(([key]) => key === slug)?.[1]
  return english
    ? {
        titleEnglish: english.title,
        bodyEnglish: pageBody(english.text),
        seoDescriptionEnglish: english.description,
      }
    : {}
}

export function pageBody(source: string): Page['body'] {
  const children: { type: string; children: object[] }[] = []
  for (const line of source.split('\n').filter(Boolean)) {
    if (line.startsWith('## ')) {
      children.push(block('heading', inline(line.slice(3)), { tag: 'h2' }))
    } else if (line.startsWith('- ')) {
      const open = children.at(-1)
      const list =
        open?.type === 'list'
          ? open
          : block('list', [], { listType: 'bullet', tag: 'ul', start: 1 })
      if (list !== open) children.push(list)
      list.children.push(
        block('listitem', inline(line.slice(2)), { value: list.children.length + 1 }),
      )
    } else children.push(block('paragraph', inline(line)))
  }
  return { root: block('root', children) } as unknown as Page['body']
}
