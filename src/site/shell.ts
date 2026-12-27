import type { Payload } from 'payload'

import { env } from '../env'
import { sectionPath } from '../lib/paths'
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

/** An English section with one or two stories looks abandoned, so its link waits. */
async function englishSections(payload: Payload) {
  const { rows } = await payload.db.pool.query<{ id: number }>(
    `select section_id as id from articles
     where _status = 'published' and language = 'en' and section_id is not null
     group by section_id having count(*) >= 3`,
  )
  return new Set(rows.map((row) => row.id))
}

/** What the header and footer need on every page. */
export async function readShell(payload: Payload, language: Language) {
  const [menu, footer, settings, open, filled] = await Promise.all([
    payload.findGlobal({ slug: 'menu', depth: 1, overrideAccess: false }),
    payload.findGlobal({ slug: 'footer', depth: 0, overrideAccess: false }),
    payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: false }),
    openPages(payload, env.APP_ENV === 'production'),
    language === 'en' ? englishSections(payload) : null,
  ])
  const nav = (menu.items ?? []).flatMap((item): NavLink[] => {
    if (!item.visible) return []
    const section = item.section && typeof item.section === 'object' ? item.section : null
    if (section) {
      if (filled && !filled.has(section.id)) return []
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
    return [{ label: item.label, href: item.path }]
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
      ? footer.links.map(({ label, path }) => ({ label, href: path }))
      : TRUST_LINKS[language].filter(({ href }) => open.has(href.slice(1, -1))),
    footerText: footer.text ?? null,
    tagline: settings.tagline ?? null,
    email: settings.email ?? null,
    phone: settings.phone ?? null,
    whatsapp: settings.whatsappChannel ?? null,
    rni: settings.rniNumber ?? null,
    social,
  }
}
export type Shell = Awaited<ReturnType<typeof readShell>>
