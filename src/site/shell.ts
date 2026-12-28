import type { Payload } from 'payload'
import { cache } from 'react'

import { env } from '../env'
import { linkIn } from '../lib/other-language'
import { keep } from '../lib/server/keep'
import { districtPath, sectionPath, topicPath } from '../lib/paths'
import { cardFields, toCard } from './cards'
import { openPages } from './pages'
import type { Language } from './text'

export type NavLink = { label: string; href: string }

/** Trust pages, shown in the footer until an admin writes another list. */
const TRUST_LINKS: Record<Language, NavLink[]> = {
  hi: [
    { label: 'हमारे बारे में', href: '/about-us/' },
    { label: 'हमारी टीम', href: '/team/' },
    { label: 'संपादकीय नीति', href: '/editorial-policy/' },
    { label: 'सुधार नीति', href: '/corrections/' },
    { label: 'फ़ैक्ट चेक नीति', href: '/fact-check-policy/' },
    { label: 'स्वामित्व', href: '/ownership/' },
    { label: 'निजता नीति', href: '/privacy-policy/' },
    { label: 'नियम और शर्तें', href: '/terms/' },
    { label: 'विज्ञापन दें', href: '/advertise/' },
    { label: 'संपर्क करें', href: '/contact-us/' },
  ],
  en: [
    { label: 'About us', href: '/about-us/' },
    { label: 'Our team', href: '/team/' },
    { label: 'Editorial policy', href: '/editorial-policy/' },
    { label: 'Corrections', href: '/corrections/' },
    { label: 'Fact-check policy', href: '/fact-check-policy/' },
    { label: 'Ownership', href: '/ownership/' },
    { label: 'Privacy policy', href: '/privacy-policy/' },
    { label: 'Terms', href: '/terms/' },
    { label: 'Advertise', href: '/advertise/' },
    { label: 'Contact us', href: '/contact-us/' },
  ],
}

/** A section with one or two stories in this language looks abandoned, so its link waits. */
async function filledSections(payload: Payload, language: Language) {
  const { rows } = await payload.db.pool.query<{ id: number }>(
    `select section_id as id from articles
     where _status = 'published' and language::text = $1 and section_id is not null
     group by section_id having count(*) >= 3`,
    [language],
  )
  return new Set(rows.map((row) => row.id))
}

type Named = { slug: string; name: string; name_english: string | null }

/** Topics that several stories share, the busiest of the last two weeks first. */
export async function readTopics(payload: Payload, language: Language, limit = 8) {
  const { rows } = await payload.db.pool.query<Named>(
    `select t.slug, t.name, t.name_english
     from articles_rels r join topics t on t.id = r.topics_id join articles a on a.id = r.parent_id
     where r.path = 'topics' and a._status = 'published' and a.language::text = $1
       and t.slug not like 'namuna-%'
     group by t.id having count(*) >= 3
     order by count(*) filter (where a.first_published_at > now() - interval '14 days') desc,
              count(*) desc, t.id
     limit $2`,
    [language, limit],
  )
  return rows.map((row): NavLink => ({
    label: language === 'hi' ? row.name : row.name_english || row.name,
    href: topicPath(row.slug, language),
  }))
}

/** Every section and district that has something to read, also those outside the main menu. */
async function readPlaces(payload: Payload, language: Language) {
  const { rows } = await payload.db.pool.query<Named & { section: string | null }>(
    `select s.slug, s.name, s.name_english, null as section, s."order" as place, 0 as level
     from sections s where (select count(*) from articles a
       where a.section_id = s.id and a._status = 'published' and a.language::text = $1) >= 3
     union all
     select d.slug, d.name, d.name_english, s.slug, d."order", 1
     from districts d join sections s on s.id = d.section_id
     where exists (select 1 from articles a
       where a.district_id = d.id and a._status = 'published' and a.language::text = $1)
     order by level, place`,
    [language],
  )
  const label = (row: Named) => (language === 'hi' ? row.name : row.name_english || row.name)
  return {
    sections: rows
      .filter((row) => !row.section)
      .map((row): NavLink => ({ label: label(row), href: sectionPath(row.slug, language) })),
    districts: rows
      .filter((row) => row.section)
      .map((row): NavLink => ({
        label: label(row),
        href: districtPath(row.section!, row.slug, language),
      })),
  }
}

async function readHeadlines(payload: Payload, language: Language) {
  const { docs } = await payload.find({
    collection: 'articles',
    where: {
      and: [
        { _status: { equals: 'published' } },
        { language: { equals: language } },
        { label: { not_in: ['sponsored', 'press_release'] } },
      ],
    },
    sort: '-firstPublishedAt',
    limit: 4,
    depth: 1,
    pagination: false,
    select: cardFields,
    overrideAccess: false,
  })
  return docs.map((story) => toCard(story, language))
}

/** What the header and footer need on every page. The same for every reader. */
export const readShell = cache((payload: Payload, language: Language) =>
  keep(`shell ${language}`, 60, () => makeShell(payload, language)),
)

async function makeShell(payload: Payload, language: Language) {
  const [menu, footer, settings, open, filled, places, topics, latest] = await Promise.all([
    payload.findGlobal({ slug: 'menu', depth: 1, overrideAccess: false }),
    payload.findGlobal({ slug: 'footer', depth: 0, overrideAccess: false }),
    payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: false }),
    openPages(payload, env.APP_ENV === 'production'),
    filledSections(payload, language),
    readPlaces(payload, language),
    readTopics(payload, language),
    readHeadlines(payload, language),
  ])
  const nav = (menu.items ?? []).flatMap((item): NavLink[] => {
    if (!item.visible) return []
    const section = item.section && typeof item.section === 'object' ? item.section : null
    if (section) {
      if (!filled.has(section.id)) return []
      return [
        {
          label: language === 'hi' ? item.label : section.nameEnglish,
          href: sectionPath(section.slug, language),
        },
      ]
    }
    if (!item.path) return []
    // On English pages "होम" and "English" become one link: Home.
    if (language === 'en' && item.path === '/') return []
    if (language === 'en' && item.path === '/en/') return [{ label: 'Home', href: '/en/' }]
    return [{ label: item.label, href: linkIn(item.path, language) }]
  })
  if (language === 'en') nav.sort((a, b) => Number(b.href === '/en/') - Number(a.href === '/en/'))

  const social = (
    [
      ['Facebook', settings.facebook],
      ['Instagram', settings.instagram],
      ['X', settings.x],
      ['YouTube', settings.youtube],
    ] as const
  ).flatMap(([label, href]) => (href ? [{ label, href }] : []))

  return {
    nav,
    trust: footer.links?.length
      ? footer.links.map(({ label, path }) => ({
          // The newsroom writes this list once, in Hindi. Our own pages have a name in English too.
          label:
            TRUST_LINKS[language].find(({ href }) => language === 'en' && href === path)?.label ??
            label,
          href: linkIn(path, language),
        }))
      : TRUST_LINKS[language]
          .filter(({ href }) => open.has(href.slice(1, -1)))
          .map(({ label, href }) => ({ label, href: linkIn(href, language) })),
    footerText: footer.text ?? null,
    tagline: settings.tagline ?? null,
    email: settings.email ?? null,
    phone: settings.phone ?? null,
    whatsapp: settings.whatsappChannel ?? null,
    rni: settings.rniNumber ?? null,
    social,
    ...places,
    topics,
    latest,
  }
}
export type Shell = Awaited<ReturnType<typeof readShell>>
