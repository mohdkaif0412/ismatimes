import Link from 'next/link'
import type { ReactNode } from 'react'

import { linkIn } from '@/lib/other-language'
import { homePath } from '@/lib/paths'
import { canSendMail } from '@/lib/server/mail'
import { cardTime } from '@/lib/time'
import type { Card } from '@/site/cards'
import type { NavLink, Shell } from '@/site/shell'
import { TEXT, type Language } from '@/site/text'
import { Band } from './Band'
import { CardPhoto, HeadlineLink } from './cards'
import { Social } from './Header'
import { DownIcon, MailIcon, PenIcon, PhoneIcon, UpIcon } from './icons'
import { LanguageLink } from './LanguageLink'
import { Brand } from './Logo'
import { buttonStyle } from './Notice'

type Props = { shell: Shell; language: Language }

/** The paper itself, and the rules it works by, are two lists. Contact has its own block. */
const ABOUT = ['/about-us/', '/team/', '/ownership/', '/advertise/']

/**
 * Built like the last page of a newspaper: the name, one line with every section, columns that each
 * hang from a thick rule, the newest stories with photos, and a dark strip with the small print.
 */
export function Footer({ shell, language }: Props) {
  const t = TEXT[language]
  const home = homePath(language)
  const paper = ABOUT.map((path) => linkIn(path, language))
  const contactPath = linkIn('/contact-us/', language)
  const about = shell.trust.filter(({ href }) => paper.includes(href))
  const contact = shell.trust.find(({ href }) => href === contactPath)
  const rules = shell.trust.filter(({ href }) => !paper.includes(href) && href !== contactPath)
  const mistake =
    shell.trust.find(({ href }) => href === linkIn('/corrections/', language)) ?? contact
  const services: NavLink[] = [
    ...(canSendMail ? [{ label: t.forms.newsletter, href: `${home}newsletter/` }] : []),
    { label: t.savedTitle, href: `${home}saved/` },
    { label: t.searchNews, href: `${home}search/` },
  ]
  return (
    <footer className="mt-14 lg:mt-20 print:hidden">
      <div className="brand-band">
        <Band shell={shell} language={language} inFooter />
      </div>

      <div className="bg-paper border-highlight border-t-4">
        <div className="wrap pt-8 pb-10 lg:pt-10 lg:pb-14">
          <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6">
            <Link href={home} prefetch={false}>
              <Brand size="large" tagline={shell.tagline} />
            </Link>
            {shell.social.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <p className="strong text-ui">{t.follow}</p>
                <Social shell={shell} language={language} />
              </div>
            )}
          </div>

          {shell.sections.length > 0 && (
            <nav aria-label={t.allSections} className="border-line mt-7 border-t py-2 md:border-b">
              <ul className="grid grid-cols-3 gap-x-4 md:flex md:flex-wrap md:gap-x-7">
                {shell.sections.map(({ label, href }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      prefetch={false}
                      className="text-h4 hover:text-accent flex min-h-11 items-center font-serif leading-snug font-bold"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          <div className="grid gap-x-10 gap-y-8 md:mt-7 lg:mt-9 lg:grid-cols-12">
            {/* The browser shares the blocks out over the columns, however many there are. */}
            <div className="gap-x-8 md:columns-3 lg:col-span-8">
              <Links title={t.inBihar} links={shell.districts} />
              <Links title={t.trending} links={shell.topics} />
              <Links title={t.trust} links={rules} />
              <Links title={t.aboutPaper} links={about} />
              <Links title={t.forReaders} links={services}>
                {/* Google's own address for its favourites. A plain link, without a Google script. */}
                <li>
                  <a
                    href="https://www.google.com/preferences/favorites?q=ismatimes.com"
                    rel="noopener"
                    target="_blank"
                    className={row}
                  >
                    {t.favourite}
                  </a>
                </li>
              </Links>
              <section className={`${block} max-md:border-t-0 max-md:pt-5`}>
                <h2 className="text-h4">{t.contact}</h2>
                <ul className="mt-1.5">
                  {shell.email && (
                    <li>
                      <a href={`mailto:${shell.email}`} className={`${row} gap-2.5 break-all`}>
                        <MailIcon className="text-accent size-5" /> {shell.email}
                      </a>
                    </li>
                  )}
                  {shell.phone && (
                    <li>
                      <a
                        href={`tel:${shell.phone.replace(/[^\d+]/g, '')}`}
                        className={`${row} gap-2.5`}
                      >
                        <PhoneIcon className="text-accent size-5" /> {shell.phone}
                      </a>
                    </li>
                  )}
                  {mistake && (
                    <li>
                      <Link href={mistake.href} prefetch={false} className={`${row} gap-2.5`}>
                        <PenIcon className="text-accent size-5" /> {t.reportMistake}
                      </Link>
                    </li>
                  )}
                </ul>
                {contact && (
                  <>
                    <p className="text-soft text-ui mt-3">{t.newsroomText}</p>
                    <Link href={contact.href} prefetch={false} className={`${buttonStyle} mt-3`}>
                      {contact.label}
                    </Link>
                  </>
                )}
              </section>
            </div>

            {shell.latest.length > 0 && (
              <section className="border-ink border-t-3 pt-3 lg:col-span-4">
                <h2 className="text-h4">{t.latest}</h2>
                <ul className="mt-1 md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:gap-x-8">
                  {shell.latest.map((card) => (
                    <li key={card.id} className="border-line border-b py-3.5">
                      <Story card={card} language={language} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </div>

      <div className="brand-band">
        <div className="wrap text-small text-soft flex flex-wrap items-center gap-x-6 gap-y-1 py-3">
          <p>
            © {new Date().getFullYear()} ISMA TIMES. {t.rights}
          </p>
          {shell.rni && <p>RNI: {shell.rni}</p>}
          {shell.footerText && <p>{shell.footerText}</p>}
          <ul className="flex flex-wrap items-center gap-x-5 md:ml-auto">
            <li>
              <a href={`${home}feed/`} className={small}>
                RSS
              </a>
            </li>
            <li>
              <a href="/sitemap.xml" className={small}>
                {t.sitemap}
              </a>
            </li>
            <li>
              <LanguageLink to={language === 'hi' ? 'en' : 'hi'} className={`${small} font-system`}>
                {t.otherLanguage}
              </LanguageLink>
            </li>
            <li>
              <a href="#content" data-top="" className={small}>
                {t.toTop} <UpIcon className="size-4" />
              </a>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  )
}

const small = 'hover:text-accent inline-flex min-h-11 items-center gap-2'
const row =
  'text-ui hover:text-accent flex min-h-11 items-center underline-offset-4 hover:underline md:min-h-9'
/** On phones thin lines between folded lists, on wider screens a thick rule above each. */
const block = 'border-line md:border-ink break-inside-avoid border-t md:mb-8 md:border-t-3 md:pt-3'

/** A list that folds on phones. Long ones stand in two columns. */
function Links({
  title,
  links,
  children,
}: {
  title: string
  links: NavLink[]
  children?: ReactNode
}) {
  if (!links.length) return null
  return (
    <nav aria-label={title} className={block}>
      <details className="fold group/fold">
        <summary className="flex min-h-13 items-center justify-between md:min-h-0">
          <h2 className="text-h4">{title}</h2>
          <DownIcon className="calm size-5 group-open/fold:rotate-180 md:hidden" />
        </summary>
        <ul className={`max-md:pb-3 md:mt-1.5 ${links.length > 8 ? 'columns-2 gap-x-4' : ''}`}>
          {links.map(({ label, href }) => (
            <li key={href} className="break-inside-avoid">
              <Link href={href} prefetch={false} className={row}>
                {label}
              </Link>
            </li>
          ))}
          {children}
        </ul>
      </details>
    </nav>
  )
}

/** A small photo, the headline and the time. */
const Story = ({ card, language }: { card: Card; language: Language }) => (
  <article className="group/card relative flex items-start gap-4">
    <CardPhoto
      card={card}
      sizes="96px"
      className="w-24 shrink-0 rounded-[4px] [&_.size-9]:size-6"
    />
    <div className="min-w-0">
      <h3 className="text-ui clamp-2">
        <HeadlineLink card={card} />
      </h3>
      <time
        dateTime={card.time}
        data-ago={language}
        suppressHydrationWarning
        className="text-soft text-small"
      >
        {cardTime(card.time, language)}
      </time>
    </div>
  </article>
)
