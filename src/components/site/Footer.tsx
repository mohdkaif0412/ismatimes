import Link from 'next/link'

import type { NavLink, Shell } from '@/site/shell'
import { TEXT, type Language } from '@/site/text'
import { Social } from './Header'
import { Logo } from './Logo'

export function Footer({ shell, language }: { shell: Shell; language: Language }) {
  const t = TEXT[language]
  const sections = shell.nav.filter(({ href }) => href.startsWith('/category/'))
  return (
    <footer className="border-line bg-paper mt-16 border-t">
      <div className="wrap grid gap-x-8 gap-y-10 py-12 md:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="flex items-center gap-4">
            <Logo height={72} />
            <div>
              <p className="text-h2 font-serif font-semibold tracking-wide">ISMA TIMES</p>
              {shell.tagline && (
                <p lang="en" className="text-small text-soft">
                  {shell.tagline}
                </p>
              )}
            </div>
          </div>
          <Social shell={shell} language={language} />
        </div>
        {sections.length > 0 && (
          <Links title={t.allSections} links={sections} className="lg:col-span-3" />
        )}
        <Links title={t.about} links={shell.trust} className="lg:col-span-3" />
        <div className="text-ui lg:col-span-2">
          <h2 className="text-ui strong">{t.contact}</h2>
          {shell.email && (
            <a
              href={`mailto:${shell.email}`}
              className="hover:text-accent flex min-h-11 items-center break-all"
            >
              {shell.email}
            </a>
          )}
          {shell.phone && (
            <a
              href={`tel:${shell.phone.replace(/[^\d+]/g, '')}`}
              className="hover:text-accent flex min-h-11 items-center"
            >
              {shell.phone}
            </a>
          )}
        </div>
      </div>
      <div className="border-line border-t">
        <div className="wrap text-small text-soft flex flex-wrap gap-x-6 gap-y-1 py-5">
          <p>© {new Date().getFullYear()} ISMA TIMES</p>
          {shell.rni && <p>RNI: {shell.rni}</p>}
          {shell.footerText && <p>{shell.footerText}</p>}
        </div>
      </div>
    </footer>
  )
}

function Links({
  title,
  links,
  className,
}: {
  title: string
  links: NavLink[]
  className: string
}) {
  return (
    <nav aria-label={title} className={`text-ui ${className}`}>
      <h2 className="text-ui strong">{title}</h2>
      <ul className="grid grid-cols-2 gap-x-4">
        {links.map(({ label, href }) => (
          <li key={href}>
            <Link
              href={href}
              prefetch={false}
              className="hover:text-accent flex min-h-11 items-center"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
