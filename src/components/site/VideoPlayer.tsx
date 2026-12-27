'use client'

import { useState, type ReactNode } from 'react'

import { PlayIcon } from './icons'

/** Nothing is loaded from YouTube until the reader presses play. */
export function VideoPlayer({
  id,
  title,
  label,
  children,
}: {
  id: string
  title: string
  label: string
  children: ReactNode
}) {
  const [playing, setPlaying] = useState(false)
  if (playing) {
    return (
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
        title={title}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        referrerPolicy="strict-origin-when-cross-origin"
        className="rounded-card aspect-video w-full"
        ref={(frame) => frame?.focus()}
      />
    )
  }
  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      aria-label={`${label}: ${title}`}
      className="group/play rounded-card bg-brand relative text-white block aspect-video w-full overflow-hidden"
    >
      {children}
      <span className="bg-highlight calm absolute top-1/2 left-1/2 grid size-16 -translate-1/2 place-items-center rounded-full text-[#14171c] group-hover/play:scale-110">
        <PlayIcon className="size-8" />
      </span>
    </button>
  )
}
