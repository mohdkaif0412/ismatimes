'use client'

import { useState } from 'react'

import { useGuides } from './GuideTour'

type Card = { id: string; icon: string; title: string; about: string; steps: string; done: string }

/** One card for each guide of this role. A finished guide can be started again at any time. */
export function GuideCards({
  cards,
  start,
  again,
}: {
  cards: Card[]
  start: string
  again: string
}) {
  const guides = useGuides()
  return (
    <ul className="it-guides">
      {cards.map(({ id, icon, title, about, steps, done }) => (
        <li key={id} className="it-card">
          <h2>
            <span className={`it-icon it-icon--${icon}`} aria-hidden="true" />
            {title}
          </h2>
          <p>{about}</p>
          <p className="it-guides__facts">
            {steps}
            {done && <b className="it-up"> ✓ {done}</b>}
          </p>
          <button
            type="button"
            className={`it-button ${done ? 'it-button--quiet' : ''}`}
            aria-label={`${done ? again : start}: ${title}`}
            onClick={() => guides.start(id)}
          >
            {done ? again : start}
          </button>
        </li>
      ))}
    </ul>
  )
}

/** On the dashboard, until the person has taken a guide or said no. */
export function GuideInvite({ words }: { words: Record<'title' | 'text' | 'yes' | 'no', string> }) {
  const { start, save } = useGuides()
  const [isHidden, setHidden] = useState(false)
  if (isHidden) return null
  const answer = () => {
    setHidden(true)
    void save({})
  }
  return (
    <section className="it-card it-invite">
      <div>
        <h2>{words.title}</h2>
        <p>{words.text}</p>
      </div>
      <div className="it-dash__buttons">
        <button type="button" className="it-button it-button--quiet" onClick={answer}>
          {words.no}
        </button>
        <button
          type="button"
          className="it-button"
          onClick={() => {
            answer()
            start('tour')
          }}
        >
          {words.yes}
        </button>
      </div>
    </section>
  )
}
