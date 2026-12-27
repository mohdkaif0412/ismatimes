import Link from 'next/link'

import { storyTime } from '@/lib/time'
import type { Card } from '@/site/cards'
import { TEXT, type Language } from '@/site/text'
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
    <Link href={card.href} prefetch={false} className="headline-link">
      {card.headline}
    </Link>
  )
}

/** The photo repeats the headline link for people with a mouse; screen readers skip it. */
export function PhotoLink({
  card,
  ...photo
}: { card: Card } & Omit<Parameters<typeof Photo>[0], 'picture'>) {
  if (!card.picture) return null
  return (
    <Link href={card.href} prefetch={false} tabIndex={-1} aria-hidden="true" className="block">
      <Photo picture={card.picture} {...photo} />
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
  summary = false,
}: Base & {
  hideSection?: boolean
  shape?: 'wide' | 'classic'
  sizes?: string
  size?: string
  summary?: boolean
}) {
  return (
    <article>
      <PhotoLink card={card} shape={shape} sizes={sizes} className="mb-4" />
      <Kicker card={card} language={language} hideSection={hideSection} />
      <h3 className={size}>
        <HeadlineLink card={card} />
      </h3>
      {summary && card.summary && (
        <p className="text-soft mt-2 line-clamp-3 max-w-[60ch]">{card.summary}</p>
      )}
      <Time card={card} language={language} className="mt-2" />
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
