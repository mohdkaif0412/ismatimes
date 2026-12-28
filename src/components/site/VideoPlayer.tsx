'use client'

import { useState, type ReactNode } from 'react'

import { PlayIcon } from './icons'

/** Nothing is loaded from YouTube until the reader presses play. */
export function VideoPlayer({
  id,
  title,
  label,
  upright,
  children,
}: {
  id: string
  title: string
  label: string
  upright?: boolean
  children: ReactNode
}) {
  const [playing, setPlaying] = useState(false)
  const shape = upright ? 'aspect-9/16' : 'aspect-video'
  if (playing) {
    return (
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
        title={title}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        referrerPolicy="strict-origin-when-cross-origin"
        className={`rounded-card w-full ${shape}`}
        ref={(frame) => frame?.focus()}
      />
    )
  }
  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      aria-label={`${label}: ${title}`}
      className={`group/play rounded-card bg-brand relative block w-full overflow-hidden text-white ${shape}`}
    >
      {children}
      <span className="bg-highlight calm absolute top-1/2 left-1/2 grid size-16 -translate-1/2 place-items-center rounded-full text-[#14171c] group-hover/play:scale-110">
        <PlayIcon className="size-8" />
      </span>
    </button>
  )
}
