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
        className="aspect-video w-full"
        ref={(frame) => frame?.focus()}
      />
    )
  }
  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      aria-label={`${label}: ${title}`}
      className="bg-band-line relative block aspect-video w-full"
    >
      {children}
      <span className="bg-band text-gold absolute bottom-0 left-0 grid size-16 place-items-center lg:size-20">
        <PlayIcon className="size-8" />
      </span>
    </button>
  )
}
