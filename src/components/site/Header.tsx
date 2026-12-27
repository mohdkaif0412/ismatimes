import Link from 'next/link'

import { fullDate } from '@/lib/time'
import type { Shell } from '@/site/shell'
import { TEXT, type Language } from '@/site/text'
import { Logo } from './Logo'
import { SearchIcon } from './icons'
import { MenuDialog } from './MenuDialog'
import { StickyBar } from './StickyBar'
import { ThemeSwitch } from './ThemeSwitch'

export function Header({ shell, language }: { shell: Shell; language: Language }) {
  const t = TEXT[language]
  const home = language === 'hi' ? '/' : '/en/'
  const other = language === 'hi' ? '/en/' : '/'
  const isHome = (href: string) => href === '/' || href === '/en/'

  return (
    <header className="contents">
      <div className="border-line text-soft text-small border-b">
        <div className="wrap flex h-11 items-center justify-between">
          <p>{fullDate(new Date(), language)}</p>
          <div className="flex items-center gap-1">
            <Link
              href={other}
              prefetch={false}
              hrefLang={language === 'hi' ? 'en' : 'hi'}
              lang={language === 'hi' ? 'en' : 'hi'}
              className="hover:text-ink flex h-11 items-center px-2 font-system"
            >
              {t.otherLanguage}
            </Link>
            <ThemeSwitch label={t.theme} />
          </div>
        </div>
      </div>

      <div className="wrap hidden py-6 lg:block">
        <Link href={home} prefetch={false} className="mx-auto flex w-fit items-center gap-5">
          <Logo height={96} />
          <span>
            <span className="block pt-1 font-serif text-[2.75rem] leading-tight font-semibold tracking-wide">
              ISMA TIMES
            </span>
            {shell.tagline && (
              <span lang="en" className="text-soft text-ui block">
                {shell.tagline}
              </span>
            )}
          </span>
        </Link>
      </div>

      <StickyBar>
        <div className="wrap flex h-14 items-center justify-between gap-3">
          <MenuDialog label={t.menu} closeLabel={t.close}>
            <MobileMenu shell={shell} language={language} />
          </MenuDialog>

          <Link
            href={home}
            prefetch={false}
            className="flex h-11 items-center gap-2 lg:invisible lg:w-11 lg:group-data-[stuck=true]/bar:visible"
            aria-label="ISMA TIMES"
          >
            <Logo height={40} />
            <span className="pt-1 font-serif text-[1.3125rem] font-semibold tracking-wide lg:hidden">
              ISMA TIMES
            </span>
          </Link>

          <nav aria-label={t.sections} className="hidden min-w-0 grow lg:block">
            <ul className="flex flex-wrap justify-center gap-x-1">
              {shell.nav.map(({ label, href }) => (
                <li key={href}>
                  <Link
                    href={href}
                    prefetch={false}
                    aria-current={isHome(href) && href === home ? 'true' : undefined}
                    className="hover:text-accent text-ui strong flex h-14 items-center px-3 whitespace-nowrap"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <Link
            href="/search/"
            prefetch={false}
            aria-label={t.search}
            className="hover:text-accent -mr-2 grid size-11 shrink-0 place-items-center"
          >
            <SearchIcon />
          </Link>
        </div>
      </StickyBar>
    </header>
  )
}

function MobileMenu({ shell, language }: { shell: Shell; language: Language }) {
  const t = TEXT[language]
  return (
    <div className="wrap pb-12">
      <nav aria-label={t.sections}>
        <ul>
          {shell.nav.map(({ label, href }) => (
            <li key={href} className="border-line border-b">
              <Link
                href={href}
                prefetch={false}
                className="text-h2 flex min-h-14 items-center py-2 font-serif font-semibold"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <ul className="text-ui mt-6 grid grid-cols-2 gap-x-4">
        {shell.trust.map(({ label, href }) => (
          <li key={href}>
            <Link href={href} prefetch={false} className="flex min-h-11 items-center">
              {label}
            </Link>
          </li>
        ))}
      </ul>
      <Social shell={shell} language={language} />
    </div>
  )
}

export function Social({ shell, language }: { shell: Shell; language: Language }) {
  if (!shell.social.length) return null
  return (
    <div className="text-ui mt-6">
      <h2 className="text-soft text-small font-sans font-normal">{TEXT[language].follow}</h2>
      <ul className="flex flex-wrap gap-x-5">
        {shell.social.map(({ label, href }) => (
          <li key={href}>
            <a
              href={href}
              className="hover:text-accent flex min-h-11 items-center underline-offset-4 hover:underline"
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
