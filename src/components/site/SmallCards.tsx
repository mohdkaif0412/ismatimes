'use client'

import Link from 'next/link'

import { cardTime } from '@/lib/time'
import type { SmallCard } from '@/site/small-cards'
import type { Language } from '@/site/text'
import { Photo } from './Photo'
import { SaveButton } from './SaveButton'

/** The same look as HorizontalCard, without the code that only the server needs. */
export const SmallCardView = ({
  card,
  language,
  save,
  onlyIn,
  heading: Heading = 'h3',
}: {
  card: SmallCard
  language: Language
  save: string
  /** Said beside the time when the story is not in the language of the page. */
  onlyIn?: string
  heading?: 'h2' | 'h3'
}) => (
  <article className="group/card relative flex items-start justify-between gap-4">
    <div className="min-w-0 grow">
      {card.kicker && <p className="text-accent text-small strong">{card.kicker}</p>}
      <Heading className="text-h4 clamp-2">
        <Link
          href={card.href}
          prefetch={false}
          lang={card.language}
          className="card-link calm group-hover/card:text-accent"
        >
          {card.headline}
        </Link>
      </Heading>
      <div className="mt-1.5 flex items-center justify-between">
        <p className="text-soft text-small">
          <time dateTime={card.time} data-ago={language} suppressHydrationWarning>
            {cardTime(card.time, language)}
          </time>
          {onlyIn && card.language !== language && ` · ${onlyIn}`}
        </p>
        <SaveButton id={card.id} label={save} headline={card.headline} />
      </div>
    </div>
    {card.picture && (
      <Photo
        picture={card.picture}
        shape="classic"
        sizes="120px"
        className="rounded-card mt-1 w-30 shrink-0"
      />
    )}
  </article>
)
