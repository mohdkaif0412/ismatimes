import path from 'node:path'

import { transliterate } from '../lib/transliterate'
import { findByline, nameKey, repeatedNames } from './byline'
import { linesOf, plainText } from './convert'
import { writeNewCsv } from './csv'
import { suggestPlace } from './place'
import { OLD_SITE, type OldPost, type OldTag } from './source'
import { describe } from './story'

const isHindi = (text: string) => /\p{Script=Devanagari}/u.test(text)
const top = (counts: Map<string, number>, test: (name: string) => boolean) =>
  [...counts].filter(([name]) => test(name)).sort((a, b) => b[1] - a[1])[0]?.[0]
const add = (counts: Map<string, number>, name: string) =>
  counts.set(name, (counts.get(name) ?? 0) + 1)

type Person = { spellings: Map<string, number>; stories: number; sender: number; links: string[] }

export function suggestReporters(posts: OldPost[]) {
  const texts = posts.map((post) => linesOf(post.content.rendered))
  const known = repeatedNames(texts)
  const people = new Map<string, Person>()
  let named = 0
  let desk = 0
  posts.forEach((post, index) => {
    const byline = findByline(texts[index], known)
    if (!byline) return
    const keys = new Set<string>(byline.names.map(nameKey))
    if (keys.size === 1 && keys.has('desk')) {
      desk++
      return
    }
    named++
    for (const name of byline.names) {
      const key = nameKey(name)
      if (key === 'desk' || !key) continue
      const person: Person = people.get(key) ?? {
        spellings: new Map<string, number>(),
        stories: 0,
        sender: 0,
        links: [] as string[],
      }
      add(person.spellings, name)
      person.stories++
      if (byline.sender) person.sender++
      if (person.links.length < 3) person.links.push(post.link)
      people.set(key, person)
    }
  })
  const rows = [...people]
    .sort(([, a], [, b]) => b.stories - a.stories)
    .map(([, person]) => {
      const hindi = top(person.spellings, isHindi)
      const english = top(person.spellings, (name) => !isHindi(name))
      const roman = transliterate(hindi ?? '')
        .replace(/ph/g, 'f')
        .replace(/\bsinh\b/g, 'singh')
        .replace(/(^|\s)\p{L}/gu, (letter) => letter.toUpperCase())
      const notes = [
        !hindi && 'Hindi spelling needed',
        !english && 'English spelling is a guess',
        person.sender === person.stories && 'Named as sender of a press release, not as reporter',
        person.stories === 1 && 'Only one story: check that it is a person',
      ].filter(Boolean)
      return [
        '',
        hindi ?? english,
        english ?? roman,
        person.stories,
        [...person.spellings.keys()].join(' | '),
        notes.join('; '),
        person.links.join(' '),
      ]
    })
  return { rows, named, desk }
}

export function suggestSections(posts: OldPost[]) {
  return posts.flatMap((post) => {
    const facts = describe(post)
    // Only the general sections: a World or Press Release story stays where it is.
    if (facts.section !== 'india') return []
    const place = suggestPlace(facts.headline, plainText(post.content.rendered))
    return place
      ? [
          [
            '',
            post.id,
            facts.headline,
            'india',
            place.section,
            place.district ?? '',
            place.because,
            post.link,
          ],
        ]
      : []
  })
}

/** Tags used five times or more stay. Smaller ones that mean the same are merged into them. */
export function suggestTags(tags: OldTag[]) {
  const key = (tag: OldTag) =>
    tag.slug
      .replace(/%[0-9a-f]{2}/gi, (part) => part.toLowerCase())
      .replace(/-?(news|samachar|latest|today|update|updates|hindi|2025|2026)(?=-|$)/g, '')
      .replace(/s(?=-|$)/g, '')
      .replace(/-/g, '')
  const sorted = [...tags].sort((a, b) => b.count - a.count)
  const kept = new Map<string, OldTag>()
  return sorted.map((tag) => {
    const same = kept.get(key(tag))
    const advice = same ? 'merge' : tag.count >= 5 ? 'keep' : 'remove'
    if (advice === 'keep' && key(tag)) kept.set(key(tag), tag)
    return ['', plainText(tag.name), tag.slug, tag.count, advice, same?.slug ?? '']
  })
}

export async function writeSuggestions(folder: string, posts: OldPost[], tags: OldTag[]) {
  const reporters = suggestReporters(posts)
  const files = [
    {
      name: 'reporters.csv',
      header: [
        'approve',
        'name_hindi',
        'name_english',
        'stories',
        'spellings',
        'please_check',
        'examples',
      ],
      rows: reporters.rows,
    },
    {
      name: 'sections.csv',
      header: [
        'approve',
        'old_id',
        'headline',
        'section_now',
        'new_section',
        'new_district',
        'why',
        'link',
      ],
      rows: suggestSections(posts),
    },
    {
      name: 'tags.csv',
      header: ['approve', 'tag', 'old_slug', 'stories', 'keep_merge_remove', 'merge_into'],
      rows: suggestTags(tags),
    },
  ]
  for (const { name, header, rows } of files) {
    const written = await writeNewCsv(path.join(folder, name), header, rows)
    console.log(
      written ? `Wrote ${name}: ${rows.length} rows` : `Kept your ${name}: it already exists`,
    )
  }
  console.log(
    `Of ${posts.length} stories on ${OLD_SITE}: ${reporters.named} name a person, ${reporters.desk} name the desk, ` +
      `${posts.length - reporters.named - reporters.desk} name nobody.`,
  )
}
