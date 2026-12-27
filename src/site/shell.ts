import type { Payload } from 'payload'

import { sectionPath } from '../lib/paths'
import type { Language } from './text'

export type NavLink = { label: string; href: string }

/** Trust pages, shown in the footer until an admin writes another list. They are built in step 6. */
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

/** What the header and footer need on every page. */
export async function readShell(payload: Payload, language: Language) {
  const [menu, footer, settings] = await Promise.all([
    payload.findGlobal({ slug: 'menu', depth: 1, overrideAccess: false }),
    payload.findGlobal({ slug: 'footer', depth: 0, overrideAccess: false }),
    payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: false }),
  ])
  const nav = (menu.items ?? []).flatMap((item): NavLink[] => {
    if (!item.visible) return []
    const section = item.section && typeof item.section === 'object' ? item.section : null
    if (section) {
      return [
        {
          label: language === 'hi' ? item.label : section.nameEnglish,
          href: sectionPath(section.slug),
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
      : TRUST_LINKS[language],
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
