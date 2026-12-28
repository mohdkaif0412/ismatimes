import Link from 'next/link'

import { linkIn } from '@/lib/other-language'
import type { NavLink, Shell } from '@/site/shell'
import { TEXT, type Language } from '@/site/text'
import { Band } from './Band'
import { TextCard } from './cards'
import { Social } from './Header'
import { DownIcon, MailIcon, PenIcon, PhoneIcon, UpIcon } from './icons'
import { LanguageLink } from './LanguageLink'
import { Brand } from './Logo'
import { buttonStyle } from './Notice'

type Props = { shell: Shell; language: Language }

/** The paper itself, and the rules it works by, are two lists. */
const ABOUT = ['/about-us/', '/team/', '/ownership/', '/advertise/', '/contact-us/']

export function Footer({ shell, language }: Props) {
  const t = TEXT[language]
  const paper = ABOUT.map((path) => linkIn(path, language))
  const about = shell.trust.filter(({ href }) => paper.includes(href))
  const rules = shell.trust.filter(({ href }) => !paper.includes(href))
  const mistake = shell.trust.find(({ href }) => href === linkIn('/corrections/', language)) ?? {
    href: linkIn('/contact-us/', language),
  }
  return (
    <footer className="brand-band mt-14 lg:mt-20 print:hidden">
      <Band shell={shell} language={language} inFooter />
      <div className="wrap pt-10 pb-6 lg:pt-14">
        <div className="grid gap-x-10 gap-y-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Brand size="large" tagline={shell.tagline} />
            <p className="text-soft text-ui mt-5 max-w-[42ch]">{t.footerPromise}</p>
            <div className="mt-5">
              <Social shell={shell} language={language} />
            </div>
          </div>
          <div className="grid gap-x-8 md:grid-cols-2 md:gap-y-9 lg:col-span-8 xl:grid-cols-5">
            <Links title={t.allNews} links={shell.sections} wide />
            <Links title={t.inBihar} links={shell.districts} />
            <Links title={t.topics} links={shell.topics} />
            <Links title={t.paper} links={about} />
            <Links title={t.trust} links={rules} />
          </div>
        </div>

        {shell.latest.length > 0 && (
          <section className="border-line mt-10 border-t pt-7 max-md:hidden">
            <FootTitle>{t.latest}</FootTitle>
            <ul className="mt-4 grid gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-4">
              {shell.latest.map((card) => (
                <li key={card.id}>
                  <TextCard card={card} language={language} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="border-line text-ui mt-9 flex flex-wrap items-center gap-x-8 gap-y-3 pt-6 max-md:mt-0 md:border-t">
          {shell.email && (
            <a href={`mailto:${shell.email}`} className={contact}>
              <MailIcon className="text-highlight size-5" /> {shell.email}
            </a>
          )}
          {shell.phone && (
            <a href={`tel:${shell.phone.replace(/[^\d+]/g, '')}`} className={contact}>
              <PhoneIcon className="text-highlight size-5" /> {shell.phone}
            </a>
          )}
          <Link href={mistake.href} prefetch={false} className={`${buttonStyle} md:ml-auto`}>
            <PenIcon className="size-5" /> {t.reportMistake}
          </Link>
        </div>
      </div>

      <div className="border-line border-t">
        <div className="wrap text-small text-soft flex flex-wrap items-center gap-x-6 gap-y-1 py-3">
          <p>© {new Date().getFullYear()} ISMA TIMES</p>
          {shell.rni && <p>RNI: {shell.rni}</p>}
          {shell.footerText && <p>{shell.footerText}</p>}
          <ul className="flex flex-wrap items-center gap-x-5 md:ml-auto">
            <li>
              <Link
                href={`${language === 'en' ? '/en' : ''}/saved/`}
                prefetch={false}
                className={contact}
              >
                {t.save}
              </Link>
            </li>
            <li>
              <a href={language === 'en' ? '/en/feed/' : '/feed/'} className={contact}>
                RSS
              </a>
            </li>
            <li>
              {/* Google's own address for its favourites. A plain link, without a Google script. */}
              <a
                href="https://www.google.com/preferences/favorites?q=ismatimes.com"
                rel="noopener"
                target="_blank"
                className="hover:text-accent inline-flex min-h-11 items-center"
              >
                {t.favourite}
              </a>
            </li>
            <li>
              <a href="/sitemap.xml" className={contact}>
                {t.sitemap}
              </a>
            </li>
            <li>
              <LanguageLink
                to={language === 'hi' ? 'en' : 'hi'}
                className={`${contact} font-system`}
              >
                {t.otherLanguage}
              </LanguageLink>
            </li>
            <li>
              <a href="#content" data-top="" className={contact}>
                {t.toTop} <UpIcon className="size-4" />
              </a>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  )
}

const contact = 'hover:text-accent inline-flex min-h-11 items-center gap-2 break-all'

const FootTitle = ({ children }: { children: React.ReactNode }) => (
  <h2 className="text-h4 before:bg-highlight flex items-center gap-2.5 before:h-4 before:w-1 before:rounded-full">
    {children}
  </h2>
)

function Links({ title, links, wide }: { title: string; links: NavLink[]; wide?: boolean }) {
  if (!links.length) return null
  return (
    <nav
      aria-label={title}
      className={`border-line max-md:border-b ${wide ? 'md:col-span-2' : ''}`}
    >
      <details className="fold group/fold">
        <summary className="flex min-h-13 items-center justify-between md:min-h-0 md:pb-2">
          <FootTitle>{title}</FootTitle>
          <DownIcon className="calm size-5 group-open/fold:rotate-180 md:hidden" />
        </summary>
        <ul className={`max-md:pb-3 ${wide ? 'columns-2 gap-x-6' : ''}`}>
          {links.map(({ label, href }) => (
            <li key={href} className="break-inside-avoid">
              <Link
                href={href}
                prefetch={false}
                className="text-soft text-ui hover:text-ink flex min-h-11 items-center underline-offset-4 hover:underline md:min-h-9"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </nav>
  )
}
