import Link from 'next/link'

import { homePath } from '@/lib/paths'
import { fullDate } from '@/lib/time'
import { canSendMail } from '@/lib/server/mail'
import type { NavLink, Shell } from '@/site/shell'
import { TEXT, type Language } from '@/site/text'
import { SearchForm } from './forms'
import {
  BookmarkIcon,
  CloseIcon,
  DownIcon,
  MenuIcon,
  SearchIcon,
  SOCIAL_ICONS,
  ThemeIcon,
} from './icons'
import { LanguageLink } from './LanguageLink'
import { Brand } from './Logo'
import { NavHover } from './NavHover'
import { buttonStyle, chipStyle } from './Notice'
import { SectionLink } from './SectionLink'
import { StickyBar } from './StickyBar'

type Props = { shell: Shell; language: Language }

/** How many sections fit beside each other: on small and on large computers. The rest go under "और". */
const FIT = { small: 7, large: 9 }
const round = 'hover:bg-paper calm grid size-11 shrink-0 place-items-center rounded-full'
/** On wide screens the bar repeats these only while the big header is out of sight. */
const whenStuck = 'lg:hidden lg:group-data-[stuck=true]/bar:grid'

export function Header({ shell, language }: Props) {
  const t = TEXT[language]
  const home = homePath(language)
  // The language has its own switch, so the menu does not repeat it.
  const nav = shell.nav.filter(({ href }) => href !== (language === 'hi' ? '/en/' : '/'))

  return (
    <header className="contents">
      <div className="wrap hidden h-18 grid-cols-[1fr_auto_1fr] items-center gap-6 lg:grid">
        <div className="-ml-2.5 flex items-center gap-1">
          <button type="button" data-open="menu" aria-label={t.menu} className={round}>
            <MenuIcon />
          </button>
          <Link
            href={`${home}search/`}
            prefetch={false}
            data-open="search"
            aria-label={t.search}
            className={round}
          >
            <SearchIcon />
          </Link>
          <p className="text-soft text-small pl-2">{fullDate(new Date(), language)}</p>
        </div>
        <Link href={home} prefetch={false}>
          <Brand size="large" tagline={shell.tagline} />
        </Link>
        <div className="flex items-center justify-end gap-2">
          <LanguageLinks language={language} />
          <ThemeButton language={language} />
          <JoinButton shell={shell} language={language} />
        </div>
      </div>

      <StickyBar>
        <NavHover language={language} className="relative">
          {/* Both sides are equally wide, so the sections stay in the middle when the brand appears. */}
          <div className="wrap flex h-14 items-center justify-between gap-2 lg:grid lg:grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)]">
            <div className="contents lg:flex lg:items-center lg:gap-1">
              <button
                type="button"
                data-open="menu"
                aria-label={t.menu}
                className={`${round} -ml-2.5 ${whenStuck}`}
              >
                <MenuIcon />
              </button>
              <Link
                href={home}
                prefetch={false}
                className="flex h-11 items-center lg:hidden lg:group-data-[stuck=true]/bar:flex"
              >
                <Brand />
              </Link>
            </div>
            <SectionNav nav={nav} label={t.sections} more={t.moreSections} />
            <div className="contents lg:flex lg:items-center lg:justify-end lg:gap-1">
              {/* Only where they fit beside the sections. */}
              <div
                className={`hidden items-center gap-1 ${nav.length <= FIT.small ? 'xl:group-data-[stuck=true]/bar:flex' : ''}`}
              >
                <LanguageLinks language={language} />
                <ThemeButton language={language} />
              </div>
              <Link
                href={`${home}search/`}
                prefetch={false}
                data-open="search"
                aria-label={t.search}
                className={`${round} -mr-2.5 ${whenStuck}`}
              >
                <SearchIcon />
              </Link>
            </div>
          </div>
        </NavHover>
      </StickyBar>

      {nav.length > 1 && (
        // On phones the sections slide sideways inside this strip.
        <nav aria-label={t.quickSections} className="border-line border-b lg:hidden">
          <ul className="no-bar flex overflow-x-auto px-2">
            {nav.map(({ label, href }) => (
              <li key={href} className="shrink-0">
                <SectionLink href={href} className={`${tab} h-11 px-3`}>
                  {label}
                </SectionLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {shell.topics.length >= 3 && <Trending topics={shell.topics} label={t.trending} />}

      <MenuPanel shell={shell} nav={nav} language={language} />
      <SearchPanel shell={shell} language={language} />
    </header>
  )
}

const tab =
  'strong text-nav hover:text-accent flex items-center whitespace-nowrap border-b-3 border-transparent pt-[3px] aria-[current]:border-highlight focus-visible:-outline-offset-4'

function SectionNav({ nav, label, more }: { nav: NavLink[]; label: string; more: string }) {
  const rest = nav.slice(FIT.small)
  return (
    <nav aria-label={label} className="hidden h-full min-w-0 grow justify-center lg:flex">
      <ul className="flex h-full">
        {nav.slice(0, FIT.large).map((item, index) => (
          <li key={item.href} className={index >= FIT.small ? 'hidden xl:block' : ''}>
            <SectionLink href={item.href} className={`${tab} h-full px-3 xl:px-4`}>
              {item.label}
            </SectionLink>
          </li>
        ))}
      </ul>
      {rest.length > 0 && (
        <details
          data-drop=""
          className={`relative h-full ${nav.length <= FIT.large ? 'xl:hidden' : ''}`}
        >
          <summary className={`${tab} h-full gap-1 px-3`}>
            {more} <DownIcon className="size-4" />
          </summary>
          <ul className="border-line bg-card rounded-card shadow-card absolute top-full right-0 min-w-48 border py-2">
            {rest.map((item, index) => (
              <li key={item.href} className={index < FIT.large - FIT.small ? 'xl:hidden' : ''}>
                <SectionLink
                  href={item.href}
                  className="hover:bg-paper hover:text-accent aria-[current]:text-accent text-nav flex min-h-11 items-center px-4"
                >
                  {item.label}
                </SectionLink>
              </li>
            ))}
          </ul>
        </details>
      )}
    </nav>
  )
}

function Trending({ topics, label }: { topics: NavLink[]; label: string }) {
  return (
    <nav aria-label={label} className="border-line bg-paper border-b">
      <div className="wrap flex h-12 items-center gap-3">
        <p className="text-accent strong text-small shrink-0">{label}</p>
        <ul className="no-bar -mr-4 flex gap-2 overflow-x-auto pr-4">
          {topics.map(({ label: name, href }) => (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                prefetch={false}
                className="border-line bg-card text-small hover:border-accent hover:text-accent flex min-h-8 items-center rounded-full border px-3 whitespace-nowrap focus-visible:-outline-offset-2"
              >
                {name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}

function LanguageLinks({ language }: { language: Language }) {
  const options = [
    { code: 'hi', name: 'हिन्दी' },
    { code: 'en', name: 'English' },
  ] as const
  return (
    <ul
      aria-label={TEXT[language].language}
      className="border-line text-small flex rounded-full border p-0.5"
    >
      {options.map(({ code, name }) => (
        <li key={code}>
          <LanguageLink
            to={code}
            current={code === language}
            className={`flex h-9 items-center rounded-full px-3 ${code === language ? 'bg-paper strong hang' : 'text-soft hover:text-ink font-system'}`}
          >
            {name}
          </LanguageLink>
        </li>
      ))}
    </ul>
  )
}

const ThemeButton = ({ language }: { language: Language }) => (
  <button
    type="button"
    data-theme=""
    aria-label={TEXT[language].darkTheme}
    aria-pressed="false"
    suppressHydrationWarning
    className={round}
  >
    <ThemeIcon className="size-5" />
  </button>
)

/** One button, and only when its link works. */
function JoinButton({ shell, language }: Props) {
  const t = TEXT[language]
  if (shell.whatsapp) {
    const WhatsApp = SOCIAL_ICONS.WhatsApp
    return (
      <a href={shell.whatsapp} className={buttonStyle}>
        <WhatsApp className="size-5" /> WhatsApp
      </a>
    )
  }
  if (!canSendMail) return null
  return (
    <Link href={`${homePath(language)}newsletter/`} prefetch={false} className={buttonStyle}>
      {t.forms.newsletter}
    </Link>
  )
}

function MenuPanel({ shell, nav, language }: Props & { nav: NavLink[] }) {
  const t = TEXT[language]
  const inMenu = new Set(nav.map(({ href }) => href))
  const sections = [...nav, ...shell.sections.filter(({ href }) => !inMenu.has(href))]
  return (
    <dialog
      id="menu"
      aria-label={t.menu}
      className="bg-page text-ink fixed inset-y-0 left-0 m-0 h-dvh w-full overflow-y-auto overscroll-contain lg:w-104"
    >
      <PanelTop title={<Brand />} close={t.close} />
      <div className="space-y-7 px-4 pt-5 pb-12 md:px-6">
        <SearchForm language={language} />
        <nav aria-label={t.allSections}>
          <h2 className="text-small text-soft font-sans font-normal">{t.sections}</h2>
          <ul className="grid grid-cols-2 gap-x-6">
            {sections.map(({ label, href }) => (
              <li key={href} className="border-line border-b">
                <SectionLink
                  href={href}
                  className="text-h4 hover:text-accent aria-[current]:text-accent flex min-h-12 items-center font-serif font-bold"
                >
                  {label}
                </SectionLink>
              </li>
            ))}
          </ul>
        </nav>
        {shell.districts.length > 0 && (
          <nav aria-label={t.districts}>
            <h2 className="text-small text-soft mb-2 font-sans font-normal">{t.inBihar}</h2>
            <Chips links={shell.districts} />
          </nav>
        )}
        <Link
          href={`${homePath(language)}saved/`}
          prefetch={false}
          className="strong hover:text-accent flex min-h-11 items-center gap-2"
        >
          <BookmarkIcon className="text-accent size-5" /> {t.savedTitle}
        </Link>
        <div className="flex items-center justify-between">
          <LanguageLinks language={language} />
          <ThemeButton language={language} />
        </div>
        <Social shell={shell} language={language} />
      </div>
    </dialog>
  )
}

function SearchPanel({ shell, language }: Props) {
  const t = TEXT[language]
  const topics = shell.topics.length
    ? shell.topics
    : [...shell.districts, ...shell.sections].slice(0, 10)
  return (
    <dialog
      id="search"
      aria-label={t.search}
      className="bg-page text-ink fixed inset-x-0 top-0 m-0 w-full"
    >
      <PanelTop title={<span className="strong">{t.search}</span>} close={t.close} />
      <div className="mx-auto max-w-[48rem] space-y-6 px-4 pt-6 pb-10">
        <SearchForm language={language} />
        {topics.length > 0 && (
          <nav aria-label={t.topics}>
            <h2 className="text-small text-soft mb-2 font-sans font-normal">
              {shell.topics.length ? t.trending : t.usefulLinks}
            </h2>
            <Chips links={topics} />
          </nav>
        )}
      </div>
    </dialog>
  )
}

const PanelTop = ({ title, close }: { title: React.ReactNode; close: string }) => (
  <div className="border-line bg-page sticky top-0 z-10 flex h-14 items-center justify-between border-b px-4 md:px-6">
    {title}
    <button type="button" data-close="" aria-label={close} className={`${round} -mr-2.5`}>
      <CloseIcon />
    </button>
  </div>
)

export function Chips({ links }: { links: NavLink[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {links.map(({ label, href }) => (
        <li key={href}>
          <SectionLink href={href} className={chipStyle}>
            {label}
          </SectionLink>
        </li>
      ))}
    </ul>
  )
}

export function Social({ shell, language }: Props) {
  if (!shell.social.length) return null
  return (
    <ul aria-label={TEXT[language].follow} className="flex flex-wrap gap-2">
      {shell.social.map(({ label, href }) => {
        const Icon = SOCIAL_ICONS[label]
        return (
          <li key={href}>
            <a
              href={href}
              aria-label={label}
              className="border-line hover:border-accent hover:text-accent calm grid size-11 place-items-center rounded-full border"
            >
              <Icon className="size-5" />
            </a>
          </li>
        )
      })}
    </ul>
  )
}
