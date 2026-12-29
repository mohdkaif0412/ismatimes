'use client'

import { useEffect, useRef, useState } from 'react'

import { markSaved } from '@/lib/saved'
import type { SmallCard } from '@/site/small-cards'
import type { Language } from '@/site/text'
import { SmallCardSkeleton } from './Skeleton'
import { SmallCardView } from './SmallCards'

type District = { slug: string; name: string; href: string }
type Labels = {
  title: string
  ask: string
  note: string
  change: string
  more: string
  failed: string
  save: string
}
const KEY = 'district'

const keep = (slug: string | null) => {
  try {
    if (slug) localStorage.setItem(KEY, slug)
    else localStorage.removeItem(KEY)
  } catch {
    // Private browsing: the choice lasts until the page is closed.
  }
  if (slug) document.documentElement.dataset.district = slug
  else delete document.documentElement.dataset.district
}

/**
 * The newest stories of one district. The choice stays on this phone. The page itself is the same
 * for everybody; only this box is filled afterwards. Its height never changes, so nothing jumps.
 */
export function MyDistrict({
  districts,
  language,
  labels,
}: {
  districts: District[]
  language: Language
  labels: Labels
}) {
  const [district, setDistrict] = useState<District | null>(null)
  const [cards, setCards] = useState<SmallCard[] | 'failed' | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    let slug: string | null = null
    try {
      slug = localStorage.getItem(KEY)
    } catch {
      // Nothing was kept.
    }
    const found = districts.find((item) => item.slug === slug)
    // This page may be in the other language, where the district has no stories yet.
    if (!found) delete document.documentElement.dataset.district
    // eslint-disable-next-line react-hooks/set-state-in-effect
    else setDistrict(found)
  }, [districts])

  useEffect(() => {
    if (!district) return
    const stop = new AbortController()
    fetch(`/api/cards?district=${district.slug}&language=${language}`, { signal: stop.signal })
      .then((answer) => (answer.ok ? answer.json() : Promise.reject(new Error('no answer'))))
      .then(({ cards }: { cards: SmallCard[] }) => setCards(cards.length ? cards : 'failed'))
      .catch(() => stop.signal.aborted || setCards('failed'))
    return () => stop.abort()
  }, [district, language])

  useEffect(markSaved, [cards])

  const choose = (item: District | null) => {
    keep(item?.slug ?? null)
    setCards(null)
    setDistrict(item)
    heading.current?.focus()
  }

  return (
    <section className="wrap mt-8 lg:mt-14">
      <div className="border-line rounded-card bg-paper h-84 overflow-y-auto border p-4 md:h-68 lg:h-60 lg:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4">
          <h2 ref={heading} tabIndex={-1} className="text-h2 outline-none">
            {labels.title}
            {district && <span className="text-accent">: {district.name}</span>}
          </h2>
          {district && (
            <div className="text-ui flex gap-5">
              <a href={district.href} className="link inline-flex min-h-11 items-center">
                {labels.more}
              </a>
              <button
                type="button"
                onClick={() => choose(null)}
                className="link inline-flex min-h-11 items-center"
              >
                {labels.change}
              </button>
            </div>
          )}
        </div>
        {!district && (
          <div className="district-ask">
            <p>{labels.ask}</p>
            {/* Without JavaScript these are normal links to the page of the district. */}
            <ul className="mt-4 flex flex-wrap gap-2">
              {districts.map((item) => (
                <li key={item.slug}>
                  <a
                    href={item.href}
                    onClick={(event) => {
                      if (event.ctrlKey || event.metaKey || event.shiftKey) return
                      event.preventDefault()
                      choose(item)
                    }}
                    className="strong border-line bg-card text-ui calm hover:border-accent hover:text-accent hang inline-flex min-h-11 items-center rounded-full border px-5"
                  >
                    {item.name}
                  </a>
                </li>
              ))}
            </ul>
            <p className="text-soft text-small mt-4">{labels.note}</p>
          </div>
        )}
        {cards === null && (
          <ul
            aria-hidden="true"
            className="district-wait grid gap-x-8 gap-y-4 md:grid-cols-2 lg:grid-cols-3"
          >
            {[0, 1, 2].map((index) => (
              <li key={index} className={['', '', 'max-lg:hidden'][index]}>
                <SmallCardSkeleton />
              </li>
            ))}
          </ul>
        )}
        {cards === 'failed' && <p role="status">{labels.failed}</p>}
        {Array.isArray(cards) && (
          <ul className="grid gap-x-8 gap-y-4 md:grid-cols-2 lg:grid-cols-3">
            {cards.map((card, index) => (
              <li key={card.id} className={['', '', 'max-lg:hidden'][index]}>
                <SmallCardView card={card} language={language} save={labels.save} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
