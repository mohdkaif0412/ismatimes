import { Fragment } from 'react'

import { pagePath } from '@/lib/paths'
import type { Picture } from '@/site/cards'
import type { Explainer, List } from '@/site/lists'
import type { NavLink } from '@/site/shell'
import { TEXT, type Language } from '@/site/text'
import { Ad } from './Ad'
import { Aside, type Side } from './Aside'
import { Face, HeadlineLink, HorizontalCard, LeadCard, Meta, StandardCard } from './cards'
import { Crumbs, type Crumb } from './Crumbs'
import { Chips } from './Header'
import { Hint, quietButton } from './Notice'
import { Pages } from './Pages'
import { Photo } from './Photo'

export type Head = {
  kind: 'category' | 'tag' | 'author'
  title: string
  text: string | null
  /** The address of page 1. */
  base: string
  crumbs: Crumb[]
  districts?: NavLink[]
  isDistrict?: boolean
  person?: {
    jobTitle: string | null
    beat: string | null
    photo: Picture | null
    links: NavLink[]
  }
}

const ROWS_BEFORE_AD = 5

/** Sections, districts, topics and authors: a heading area, the stories, and a side column. */
export function ListPage({
  head,
  list,
  side,
  explainer,
  language,
}: {
  head: Head
  list: List
  side: Side
  /** Only on page 1 of a topic, when an editor chose one. */
  explainer: Explainer | null
  language: Language
}) {
  const t = TEXT[language]
  // On its own page a section does not need to repeat its name on every story.
  const hideSection = head.kind === 'category'
  // The main explainer stands at the top already.
  const cards = list.cards.filter(({ id }) => id !== explainer?.card.id)
  const hasTop = list.page === 1 && cards.length > 2 && Boolean(cards[0].picture)
  const rows = hasTop ? cards.slice(3) : cards

  return (
    <>
      <PageHead head={head} total={list.total} language={language} />
      <div className="wrap pt-7 lg:pt-9">
        {explainer && <MainExplainer {...explainer} language={language} />}
        {list.cards.length === 0 ? (
          <Hint title={t.emptyTitle} text={t.emptyText} />
        ) : (
          <h2 className="sr-only">{t.latest}</h2>
        )}
        {hasTop && (
          <div className="border-line mb-8 grid gap-6 border-b pb-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <LeadCard
                card={cards[0]}
                language={language}
                hideSection={hideSection}
                size="text-h1"
                sizes="(width >= 80rem) 846px, (width >= 64rem) 64vw, 100vw"
                first
              />
            </div>
            <ul className="grid gap-4 md:grid-cols-2 md:gap-6 lg:col-span-4 lg:grid-cols-1">
              {cards.slice(1, 3).map((card) => (
                <li key={card.id}>
                  <StandardCard
                    card={card}
                    language={language}
                    hideSection={hideSection}
                    shape="wide"
                    sizes="(width >= 64rem) 410px, (width >= 48rem) 45vw, 120px"
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="grid gap-x-10 gap-y-12 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            <ol className="divide-line divide-y">
              {rows.map((card, index) => (
                <Fragment key={card.id}>
                  <li className="py-5 first:pt-0">
                    <HorizontalCard
                      card={card}
                      language={language}
                      hideSection={hideSection}
                      wide
                    />
                  </li>
                  {index === ROWS_BEFORE_AD - 1 && (
                    <li className="py-5 empty:hidden">
                      <Ad place="section_middle" language={language} className="rounded-card" />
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
          <aside className="lg:sticky lg:top-20 lg:col-span-4 lg:self-start">
            <Aside side={side} language={language} />
          </aside>
        </div>
      </div>
    </>
  )
}

/** Makes a topic page a page with an answer: the best explanation, with its key points. */
function MainExplainer({ card, facts, language }: Explainer & { language: Language }) {
  return (
    <article className="group/card border-line bg-card rounded-card border-l-highlight relative mb-8 grid gap-6 border border-l-4 p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] md:p-7">
      <div>
        <p className="text-accent text-small strong">{TEXT[language].readFirst}</p>
        <h2 className="text-h1 mt-1">
          <HeadlineLink card={card} />
        </h2>
        {card.summary && (
          <p lang={card.language} className="mt-2">
            {card.summary}
          </p>
        )}
        {facts.length > 0 && (
          <ul lang={card.language} className="text-ui mt-3 list-disc space-y-1 pl-5">
            {facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        )}
        <Meta card={card} language={language} className="mt-3" />
      </div>
      {card.picture && (
        <Photo
          picture={{ ...card.picture, alt: '' }}
          shape="classic"
          sizes="(width >= 48rem) 320px, 86vw"
          className="rounded-card max-md:order-first"
        />
      )}
    </article>
  )
}

function PageHead({ head, total, language }: { head: Head; total: number; language: Language }) {
  const t = TEXT[language]
  const { person, districts = [], kind } = head
  const text = head.text ?? (kind === 'author' ? null : t.listText[kind](head.title))
  return (
    <header className="border-line bg-paper border-b">
      <div className="wrap pt-2 pb-6 lg:pb-8">
        <Crumbs crumbs={head.crumbs} language={language} />
        <div className="flex items-center gap-5 md:gap-7">
          {person && (
            <Face
              photo={person.photo}
              sizes="(width >= 48rem) 128px, 80px"
              className="size-20 md:size-32"
            />
          )}
          <div className="min-w-0">
            {kind !== 'category' && (
              <p className="text-accent text-small strong">
                {kind === 'tag' ? t.topic : t.profile}
              </p>
            )}
            <h1
              className={`text-title ${person ? '' : 'before:bg-highlight flex items-center gap-4 before:h-[0.95em] before:w-1.5 before:shrink-0 before:rounded-full'}`}
            >
              {head.title}
            </h1>
            {person?.jobTitle && <p className="text-soft">{person.jobTitle}</p>}
            {text && <p className="text-soft mt-1.5 max-w-[65ch] whitespace-pre-line">{text}</p>}
            {person?.beat && (
              <p className="text-ui mt-1.5">
                <span className="text-soft">{t.beat}: </span>
                {person.beat}
              </p>
            )}
            <p className="text-small text-soft mt-1.5">{t.storyCount(total)}</p>
          </div>
        </div>
        {person && person.links.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2">
            {person.links.map(({ label, href }) => (
              <li key={href}>
                <a href={href} rel="noopener nofollow me" className={quietButton}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        )}
        {districts.length > 0 && (
          <nav aria-label={t.districts} className="mt-4">
            <Chips links={districts} />
          </nav>
        )}
      </div>
    </header>
  )
}
