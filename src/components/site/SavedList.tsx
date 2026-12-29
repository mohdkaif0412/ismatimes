'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'

import { markSaved, readSaved, writeSaved } from '@/lib/saved'
import type { SmallCard } from '@/site/small-cards'
import type { Language } from '@/site/text'
import { quietButton } from './Notice'
import { SmallCardSkeleton } from './Skeleton'
import { SmallCardView } from './SmallCards'

type Labels = {
  empty: string
  how: string
  failed: string
  clear: string
  save: string
  onlyIn: string
}

const never = () => () => {}
/** More do not fit on one screen. */
const MOST_SHAPES = 12

/**
 * The saved stories, asked for by their numbers. What was removed from the site is missing here.
 * The footer stays below the screen from the first moment, so it does not jump when they arrive.
 */
export const SavedList = (words: { language: Language; labels: Labels }) => (
  <div className="min-h-[70dvh]">
    <List {...words} />
  </div>
)

function List({ language, labels }: { language: Language; labels: Labels }) {
  const [cards, setCards] = useState<SmallCard[] | 'failed' | null>(null)
  // The server cannot know it. The phone does, before the stories themselves arrive.
  const count = useSyncExternalStore(
    never,
    () => readSaved().length,
    () => 0,
  )

  useEffect(() => {
    const ids = readSaved()
    const load = ids.length
      ? fetch(`/api/cards?ids=${ids.join()}&language=${language}`).then((answer) =>
          answer.ok ? answer.json() : Promise.reject(new Error('no answer')),
        )
      : Promise.resolve({ cards: [] })
    load
      .then((answer: { cards: SmallCard[] }) => {
        const found = ids.flatMap((id) => answer.cards.find((card) => card.id === id) ?? [])
        if (found.length < ids.length) writeSaved(found.map(({ id }) => id))
        setCards(found)
      })
      .catch(() => setCards('failed'))
  }, [language])
  useEffect(markSaved, [cards])

  if (cards === null) {
    return (
      <div aria-busy="true">
        <ul aria-hidden="true" className="grid gap-x-10 md:grid-cols-2">
          {Array.from({ length: Math.min(count, MOST_SHAPES) }, (_, index) => (
            <li key={index} className="border-line border-b py-5">
              <SmallCardSkeleton />
            </li>
          ))}
        </ul>
      </div>
    )
  }
  if (cards === 'failed') return <p role="status">{labels.failed}</p>
  if (!cards.length) {
    return (
      <div role="status" className="border-line bg-paper rounded-card border p-6">
        <h2 className="text-h3">{labels.empty}</h2>
        <p className="text-soft mt-1">{labels.how}</p>
      </div>
    )
  }
  return (
    <>
      <ul className="divide-line grid gap-x-10 md:grid-cols-2">
        {cards.map((card) => (
          <li key={card.id} className="border-line border-b py-5">
            <SmallCardView
              card={card}
              language={language}
              save={labels.save}
              onlyIn={labels.onlyIn}
              heading="h2"
            />
          </li>
        ))}
      </ul>
      <button
        type="button"
        className={`${quietButton} mt-6`}
        onClick={() => {
          writeSaved([])
          setCards([])
        }}
      >
        {labels.clear}
      </button>
    </>
  )
}
