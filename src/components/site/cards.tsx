import Link from 'next/link'
import type { ReactNode } from 'react'

import { cardTime } from '@/lib/time'
import type { Card } from '@/site/cards'
import { markWords } from '@/site/search'
import { TEXT, type Language } from '@/site/text'
import { PlayIcon } from './icons'
import { Symbol } from './Logo'
import { NoPhoto, Photo } from './Photo'
import { SaveButton } from './SaveButton'

/*
 * The card system. Every card has one real link, the headline, which covers the whole card.
 * Lead, Overlay, Standard, Horizontal, TextOnly, Numbered, OpinionCard. A card with a video
 * carries a play mark by itself.
 */
type Base = { card: Card; language: Language; hideSection?: boolean }

const CHIP =
  'strong mb-1 inline-flex w-fit items-center rounded-[4px] px-2 py-0.5 text-[0.8125rem] leading-normal'

/** Paid stories and press releases always say what they are. */
export function Kicker({ card, language, hideSection }: Base) {
  const special = TEXT[language].labels[card.label]
  if (card.label === 'live') return <LiveChip text={special} />
  if (card.label === 'sponsored' || card.label === 'press_release') {
    return <p className={`${CHIP} text-soft border border-current`}>{special}</p>
  }
  const text = special ?? (hideSection ? null : card.section?.name)
  return text ? <p className="text-accent text-small strong">{text}</p> : null
}

export const LiveChip = ({ text }: { text: string }) => (
  <p className={`${CHIP} bg-live gap-1.5 text-white`}>
    <span className="size-2 rounded-full bg-white motion-safe:animate-pulse" aria-hidden="true" />
    {text}
  </p>
)

/** "गया · 2 घंटे पहले". The browser keeps "ago" right while the page is open: see SiteScripts. */
export function Meta({ card, language, className = '' }: Base & { className?: string }) {
  if (!card.time) return null
  return (
    <div className={`text-soft text-small flex items-center justify-between gap-2 ${className}`}>
      <p>
        {card.place && `${card.place} · `}
        <time dateTime={card.time} data-ago={language} suppressHydrationWarning>
          {cardTime(card.time, language)}
        </time>
      </p>
      <SaveButton id={card.id} label={TEXT[language].save} headline={card.headline} />
    </div>
  )
}

export function HeadlineLink({ card, marked }: { card: Card; marked?: string }) {
  return (
    <Link
      href={card.href}
      prefetch={false}
      lang={card.language}
      className="card-link calm group-hover/card:text-accent"
    >
      {marked
        ? markWords(card.headline, marked).map(({ part, isMatch }, index) =>
            isMatch ? (
              <mark
                key={index}
                className="from-highlight/35 bg-transparent bg-linear-to-b from-80% to-transparent to-80% text-inherit"
              >
                {part}
              </mark>
            ) : (
              part
            ),
          )
        : card.headline}
    </Link>
  )
}

type Shape = 'wide' | 'classic' | 'square'

export function CardPhoto({
  card,
  shape = 'classic',
  sizes,
  first,
  className = '',
}: {
  card: Card
  shape?: Shape
  sizes: string
  first?: boolean
  className?: string
}) {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      {card.picture ? (
        <Photo
          // The headline says it all. A repeated description would only slow down a screen reader.
          picture={{ ...card.picture, alt: first ? card.picture.alt : '' }}
          shape={shape}
          sizes={sizes}
          first={first}
          className="calm group-hover/card:scale-103"
        />
      ) : (
        <NoPhoto shape={shape} />
      )}
      {card.videoId && <PlayMark />}
    </div>
  )
}

const PlayMark = ({ className = 'size-9' }: { className?: string }) => (
  <span
    className={`absolute bottom-2 left-2 grid place-items-center rounded-full bg-[#0f1b2d]/85 text-white ${className}`}
  >
    <PlayIcon className="size-1/2" />
  </span>
)

export const Shell = ({ children, className }: { children: ReactNode; className: string }) => (
  <article className={`group/card relative ${className}`}>{children}</article>
)
const BOX = 'rounded-card border-line bg-card calm hover:shadow-card overflow-hidden border'

/** The main story: large photo, large headline, summary, reporter and time. */
export function LeadCard({
  card,
  language,
  hideSection,
  sizes,
  first,
  size = 'text-lead',
}: Base & { sizes: string; first?: boolean; size?: string }) {
  return (
    <Shell className="">
      <CardPhoto
        card={card}
        shape="wide"
        sizes={sizes}
        first={first}
        className="md:rounded-card max-md:-mx-4"
      />
      <div className="pt-4">
        <Kicker card={card} language={language} hideSection={hideSection} />
        <h2 className={`${size} mt-1`}>
          <HeadlineLink card={card} />
        </h2>
        {card.summary && (
          <p
            lang={card.language}
            className={`text-soft mt-2 line-clamp-3 max-w-[62ch] ${first ? '' : 'max-md:hidden'}`}
          >
            {card.summary}
          </p>
        )}
        <div className="text-small mt-3 flex flex-wrap gap-x-3">
          {card.writers.length > 0 && (
            <span className="strong">{card.writers.map(({ name }) => name).join(', ')}</span>
          )}
          <Meta card={card} language={language} className="grow" />
        </div>
      </div>
    </Shell>
  )
}

/** The headline stands on the photo, over a dark gradient. */
export function OverlayCard({
  card,
  language,
  hideSection,
  sizes,
  size = 'text-h3',
  className = 'aspect-video',
}: Base & { sizes: string; size?: string; className?: string }) {
  return (
    <Shell className={`rounded-card bg-brand flex items-end overflow-hidden ${className}`}>
      {card.picture ? (
        <Photo
          picture={{ ...card.picture, alt: '' }}
          shape="own"
          sizes={sizes}
          className="calm absolute! inset-0 aspect-auto! h-full group-hover/card:scale-103"
        />
      ) : (
        <Symbol className="absolute top-1/6 left-1/2 h-1/3 -translate-x-1/2" />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-linear-to-t from-[#080d16] from-10% via-[#080d16]/70 via-45% to-transparent"
      />
      {card.videoId && <PlayMark className="top-3 bottom-auto left-3 size-11" />}
      <div className="relative p-4 text-white [--accent:var(--highlight)] [--soft:#d5dce6] lg:p-5">
        <Kicker card={card} language={language} hideSection={hideSection} />
        <h3 className={`${size} clamp-4`}>
          <HeadlineLink card={card} />
        </h3>
        <Meta card={card} language={language} className="mt-2" />
      </div>
    </Shell>
  )
}

/** A ground report: the place, a wide photo, a large headline, and the face of who was there. */
export function GroundCard({ card, language }: Base) {
  const [writer] = card.writers
  return (
    <Shell className="bg-brand md:rounded-card flex min-h-104 items-end overflow-hidden max-md:-mx-4 md:min-h-120 lg:min-h-140">
      {card.picture ? (
        <Photo
          picture={{ ...card.picture, alt: '' }}
          shape="own"
          sizes="(width >= 80rem) 1232px, 100vw"
          className="calm absolute! inset-0 aspect-auto! h-full group-hover/card:scale-103"
        />
      ) : (
        <Symbol className="absolute top-1/6 left-1/2 h-1/3 -translate-x-1/2" />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-linear-to-t from-[#080d16] from-15% via-[#080d16]/75 via-50% to-transparent"
      />
      <div className="relative w-full p-4 pb-6 text-white [--soft:#d5dce6] md:p-8 lg:p-10">
        {card.place && (
          <p className="text-h4 strong text-highlight before:bg-highlight flex items-center gap-3 before:h-0.5 before:w-8">
            {card.place}
          </p>
        )}
        <h3 className="text-lead clamp-4 mt-2 max-w-[24ch] md:max-w-[28ch]">
          <HeadlineLink card={card} />
        </h3>
        <div className="mt-4 flex items-center gap-3">
          {writer && <Face photo={writer.photo} className="size-14 ring-2 ring-white/80" />}
          <div>
            {writer && <p className="strong text-ui">{writer.name}</p>}
            <Meta card={{ ...card, place: null }} language={language} className="gap-6" />
          </div>
        </div>
      </div>
    </Shell>
  )
}

/** A box with the photo on top. In lists on phones it lies down, so a screen shows more stories. */
export function StandardCard({
  card,
  language,
  hideSection,
  sizes = '(width >= 64rem) 300px, (width >= 48rem) 45vw, 120px',
  shape = 'classic',
  size = 'text-h4',
  summary,
  upright,
}: Base & {
  sizes?: string
  shape?: 'wide' | 'classic'
  size?: string
  summary?: boolean
  /** Stays a box with a large photo on phones too. */
  upright?: boolean
}) {
  const lie =
    'max-md:flex-row-reverse max-md:gap-4 max-md:rounded-none max-md:border-0 max-md:shadow-none'
  return (
    <Shell className={`${BOX} flex h-full flex-col ${upright ? '' : lie}`}>
      <CardPhoto
        card={card}
        shape={shape}
        sizes={sizes}
        className={
          upright ? '' : 'max-md:rounded-card max-md:w-30 max-md:shrink-0 max-md:self-start'
        }
      />
      <div className={`flex min-w-0 grow flex-col ${upright ? 'p-4' : 'md:p-4'}`}>
        <Kicker card={card} language={language} hideSection={hideSection} />
        <h3 className={`${size} clamp-3`}>
          <HeadlineLink card={card} />
        </h3>
        {summary && card.summary && (
          <p lang={card.language} className="text-soft text-ui mt-2 line-clamp-2 max-md:hidden">
            {card.summary}
          </p>
        )}
        <Meta card={card} language={language} className="mt-auto pt-2" />
      </div>
    </Shell>
  )
}

/** Text on the left, photo on the right. */
export function HorizontalCard({
  card,
  language,
  hideSection,
  wide,
  marked,
}: Base & {
  /** For long lists: a larger photo and a summary on computers. */
  wide?: boolean
  /** What the reader searched for. */
  marked?: string
}) {
  return (
    <Shell className="flex items-start justify-between gap-4 md:gap-5">
      {/* Without a photo the words take the whole width, so no hole is left beside them. */}
      <div className="min-w-0 grow">
        <Kicker card={card} language={language} hideSection={hideSection} />
        <h3 className={`${wide ? 'text-h4 md:text-h3' : 'text-h4'} clamp-3`}>
          <HeadlineLink card={card} marked={marked} />
        </h3>
        {wide && card.summary && (
          <p
            lang={card.language}
            className={`text-soft text-ui mt-1.5 line-clamp-2 ${card.picture ? 'max-w-[60ch] max-md:hidden' : ''}`}
          >
            {card.summary}
          </p>
        )}
        <Meta card={card} language={language} className="mt-1.5" />
      </div>
      {card.picture && (
        <CardPhoto
          card={card}
          sizes={wide ? '(width >= 48rem) 224px, 120px' : '120px'}
          className={`rounded-card mt-1 w-30 shrink-0 ${wide ? 'md:w-56' : ''}`}
        />
      )}
    </Shell>
  )
}

/** The time first, then the headline. */
export function TextCard({ card, language }: Base) {
  const special = card.label === 'news' ? null : TEXT[language].labels[card.label]
  return (
    <Shell className="">
      <p className="text-accent text-small strong">
        <time dateTime={card.time} data-ago={language} suppressHydrationWarning>
          {cardTime(card.time, language)}
        </time>
        {special && (
          <span className={card.label === 'live' ? 'text-live-text' : 'text-soft'}>
            {' '}
            · {special}
          </span>
        )}
      </p>
      <h3 className="text-h4 clamp-3">
        <HeadlineLink card={card} />
      </h3>
    </Shell>
  )
}

export function NumberedCard({ card, language, number }: Base & { number: number }) {
  return (
    <Shell className="flex items-start gap-4">
      <span
        aria-hidden="true"
        className="outline-number w-9 shrink-0 text-center font-serif text-[2.25rem] leading-[1.05] font-bold md:text-[3rem]"
      >
        {number}
      </span>
      <div className="min-w-0">
        <div className="max-md:hidden">
          <Kicker card={card} language={language} />
        </div>
        <h3 className="text-h4 clamp-2 md:clamp-3">
          <HeadlineLink card={card} />
        </h3>
      </div>
    </Shell>
  )
}

/** A round photo of the writer, or the paper's own symbol. */
export function Face({
  photo,
  sizes = '64px',
  className = 'size-16',
}: {
  photo: Card['picture']
  sizes?: string
  className?: string
}) {
  const round = `shrink-0 overflow-hidden rounded-full ${className}`
  return photo ? (
    <Photo picture={{ ...photo, alt: '' }} shape="square" sizes={sizes} className={round} />
  ) : (
    <NoPhoto shape="square" className={round} />
  )
}

/** The writer comes first: face and name, then the headline. */
export function OpinionCard({ card, language }: Base) {
  const writer = card.writers[0]
  return (
    <Shell className={`${BOX} flex h-full flex-col p-5`}>
      <div className="mb-4 flex items-center gap-3">
        <Face photo={writer?.photo ?? null} />
        <div className="grow">
          {writer && <p className="text-accent strong text-ui">{writer.name}</p>}
          <Meta card={{ ...card, place: null }} language={language} />
        </div>
      </div>
      <h3 className="text-h4 clamp-4">
        <HeadlineLink card={card} />
      </h3>
    </Shell>
  )
}

/** Cards under each other with thin lines between them. */
export function CardList({
  cards,
  children,
  className = '',
  as: List = 'ul',
}: {
  cards: Card[]
  children: (card: Card, index: number) => ReactNode
  className?: string
  as?: 'ul' | 'ol'
}) {
  return (
    <List className={`divide-line divide-y ${className}`}>
      {cards.map((card, index) => (
        <li key={card.id} className="py-4 first:pt-0 last:pb-0">
          {children(card, index)}
        </li>
      ))}
    </List>
  )
}
