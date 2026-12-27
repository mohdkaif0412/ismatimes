import { Fragment } from 'react'

import { pagePath } from '@/lib/paths'
import type { Card, Picture } from '@/site/cards'
import type { List } from '@/site/lists'
import type { NavLink } from '@/site/shell'
import { TEXT, type Language } from '@/site/text'
import { Ad } from './Ad'
import { BlockTitle } from './BlockTitle'
import { RowCard, TallCard, WideRow } from './cards'
import { Crumbs, type Crumb } from './Crumbs'
import { NewsletterBox } from './forms'
import { Pages } from './Pages'
import { Photo } from './Photo'
import { SectionLink } from './SectionLink'
import { SupportBox } from './SupportBox'

export type Head = {
  kind: 'category' | 'tag' | 'author'
  title: string
  text: string | null
  /** The address of page 1. */
  base: string
  crumbs: Crumb[]
  districts?: NavLink[]
  person?: {
    jobTitle: string | null
    beat: string | null
    photo: Picture | null
    links: NavLink[]
  }
}

const ROWS_BEFORE_AD = 5

/** Sections, districts, topics and authors: a title, the stories, and a side column. */
export function ListPage({
  head,
  list,
  newest,
  language,
}: {
  head: Head
  list: List
  newest: Card[]
  language: Language
}) {
  const t = TEXT[language]
  // On its own page a section does not need to repeat its name on every story.
  const hideSection = head.kind === 'category'
  const hasLead = list.page === 1 && Boolean(list.cards[0]?.picture)
  const rows = hasLead ? list.cards.slice(1) : list.cards

  return (
    <div className="wrap pt-3 lg:pt-5">
      <Crumbs crumbs={head.crumbs} language={language} />
      <PageHead head={head} total={list.total} language={language} />
      <div className="mt-6 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          {list.cards.length === 0 ? (
            <div className="bg-paper border-accent border-l-4 p-6">
              <h2 className="text-h3">{t.emptyTitle}</h2>
              <p className="text-soft mt-1">{t.emptyText}</p>
            </div>
          ) : (
            <h2 className="sr-only">{t.latest}</h2>
          )}
          {hasLead && (
            <div className="border-line border-b pb-6">
              <TallCard
                card={list.cards[0]}
                language={language}
                hideSection={hideSection}
                shape="wide"
                size="text-h1"
                sizes="(width >= 80rem) 860px, (width >= 64rem) 64vw, 92vw"
                first
              />
            </div>
          )}
          <ol className="divide-line divide-y">
            {rows.map((card, index) => (
              <Fragment key={card.id}>
                <li className="py-5">
                  <WideRow card={card} language={language} hideSection={hideSection} />
                </li>
                {index === ROWS_BEFORE_AD - 1 && (
                  <li>
                    <Ad place="section_middle" language={language} />
                  </li>
                )}
              </Fragment>
            ))}
          </ol>
          <Pages
            page={list.page}
            pages={list.pages}
            hrefOf={(page) => pagePath(head.base, page)}
            language={language}
          />
        </div>
        <Aside newest={newest} language={language} />
      </div>
    </div>
  )
}

export function Aside({ newest, language }: { newest: Card[]; language: Language }) {
  return (
    <aside className="space-y-10">
      {newest.length > 0 && (
        <div>
          <BlockTitle title={TEXT[language].latest} language={language} />
          <ol className="divide-line -mt-2 divide-y">
            {newest.map((card) => (
              <li key={card.id} className="py-4">
                <RowCard card={card} language={language} />
              </li>
            ))}
          </ol>
        </div>
      )}
      <SupportBox language={language} />
      <NewsletterBox language={language} />
    </aside>
  )
}

function PageHead({ head, total, language }: { head: Head; total: number; language: Language }) {
  const t = TEXT[language]
  const { person, districts = [] } = head
  return (
    <header className="border-line border-b pb-5">
      <div className="flex items-start gap-5">
        {person?.photo && (
          <Photo
            picture={{ ...person.photo, alt: '' }}
            shape="square"
            sizes="(width >= 48rem) 128px, 88px"
            className="w-22 shrink-0 md:w-32"
          />
        )}
        <div className="min-w-0">
          {head.kind === 'tag' && <p className="text-accent text-small strong">{t.topic}</p>}
          <h1 className="text-title">{head.title}</h1>
          {person?.jobTitle && <p className="text-soft">{person.jobTitle}</p>}
          {head.text && <p className="mt-2 max-w-[65ch] whitespace-pre-line">{head.text}</p>}
          {person?.beat && (
            <p className="text-ui mt-2">
              <span className="text-soft">{t.beat}: </span>
              {person.beat}
            </p>
          )}
          {person && person.links.length > 0 && (
            <ul className="text-ui flex flex-wrap gap-x-5">
              {person.links.map(({ label, href }) => (
                <li key={href}>
                  <a
                    href={href}
                    rel="noopener nofollow me"
                    className="link inline-flex min-h-11 items-center"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          )}
          {head.kind !== 'category' && (
            <p className="text-small text-soft mt-1">{t.storyCount(total)}</p>
          )}
        </div>
      </div>
      {districts.length > 0 && (
        <nav aria-label={t.districts} className="mt-4">
          <ul className="flex flex-wrap gap-2">
            {districts.map(({ label, href }) => (
              <li key={href}>
                <SectionLink
                  href={href}
                  className="border-line hover:border-accent hover:text-accent text-ui aria-[current]:bg-accent aria-[current]:border-accent aria-[current]:text-on-accent flex min-h-11 items-center border px-4"
                >
                  {label}
                </SectionLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  )
}
