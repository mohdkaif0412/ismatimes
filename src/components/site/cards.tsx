import Link from 'next/link'

import { storyTime } from '@/lib/time'
import type { Card } from '@/site/cards'
import { TEXT, type Language } from '@/site/text'
import { PlayIcon } from './icons'
import { Photo } from './Photo'

type Base = { card: Card; language: Language }

/** Opinion, press releases and paid stories always say what they are. */
export function Kicker({ card, language, hideSection }: Base & { hideSection?: boolean }) {
  const special = TEXT[language].labels[card.label]
  const text = special ?? (hideSection ? null : card.section?.name)
  if (!text) return null
  return <p className="text-accent text-small strong mb-0.5">{text}</p>
}

export function Time({ card, language, className = '' }: Base & { className?: string }) {
  if (!card.time) return null
  return (
    <time dateTime={card.time} className={`text-soft text-small block ${className}`}>
      {storyTime(card.time, language)}
    </time>
  )
}

export function HeadlineLink({ card }: { card: Card }) {
  return (
    <Link href={card.href} prefetch={false} lang={card.language} className="headline-link">
      {card.headline}
    </Link>
  )
}

/** The photo repeats the headline link for people with a mouse; screen readers skip it. */
export function PhotoLink({
  card,
  className = '',
  ...photo
}: { card: Card } & Omit<Parameters<typeof Photo>[0], 'picture'>) {
  if (!card.picture) return null
  return (
    <Link
      href={card.href}
      prefetch={false}
      tabIndex={-1}
      aria-hidden="true"
      className={`block ${className}`}
    >
      <span className="relative block">
        <Photo picture={card.picture} {...photo} />
        {card.videoId && (
          <span className="bg-accent text-on-accent absolute bottom-0 left-0 grid size-8 place-items-center">
            <PlayIcon className="size-5" />
          </span>
        )}
      </span>
    </Link>
  )
}

/** Photo on top, headline below. */
export function TallCard({
  card,
  language,
  hideSection,
  shape = 'classic',
  sizes = '(width >= 64rem) 300px, (width >= 48rem) 45vw, 92vw',
  size = 'text-h3',
  summary = true,
  first,
}: Base & {
  hideSection?: boolean
  shape?: 'wide' | 'classic'
  sizes?: string
  size?: string
  summary?: boolean
  first?: boolean
}) {
  return (
    <article>
      <PhotoLink card={card} shape={shape} sizes={sizes} first={first} className="mb-4" />
      <Kicker card={card} language={language} hideSection={hideSection} />
      <h3 className={size}>
        <HeadlineLink card={card} />
      </h3>
      {summary && card.summary && (
        <p className="text-soft text-ui mt-1 line-clamp-2 max-w-[60ch]">{card.summary}</p>
      )}
      <Time card={card} language={language} className="mt-2" />
    </article>
  )
}

/** A row in a long list: a wide photo and summary on computers, a small photo on phones. */
export function WideRow({ card, language, hideSection }: Base & { hideSection?: boolean }) {
  return (
    <article className="flex items-start justify-between gap-4 md:flex-row-reverse md:justify-end md:gap-6">
      <div className="min-w-0 md:grow">
        <Kicker card={card} language={language} hideSection={hideSection} />
        <h3 className="text-h4 md:text-h3">
          <HeadlineLink card={card} />
        </h3>
        {card.summary && (
          <p
            lang={card.language}
            className="text-soft text-ui mt-1 line-clamp-2 max-w-[60ch] max-md:hidden"
          >
            {card.summary}
          </p>
        )}
        <Time card={card} language={language} className="mt-1 md:mt-2" />
      </div>
      {card.picture && (
        <div className="w-28 shrink-0 pt-1 md:w-64">
          <PhotoLink card={card} shape="classic" sizes="(width >= 48rem) 256px, 112px" />
        </div>
      )}
    </article>
  )
}

/** Headline on the left, small photo on the right: the main shape on phones. */
export function RowCard({
  card,
  language,
  hideSection,
  photo = true,
}: Base & { hideSection?: boolean; photo?: boolean }) {
  return (
    <article className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <Kicker card={card} language={language} hideSection={hideSection} />
        <h3 className="text-h4">
          <HeadlineLink card={card} />
        </h3>
        <Time card={card} language={language} className="mt-1" />
      </div>
      {photo && card.picture && (
        <div className="w-28 shrink-0 pt-1">
          <PhotoLink card={card} shape="classic" sizes="112px" />
        </div>
      )}
    </article>
  )
}
