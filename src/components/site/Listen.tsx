'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { Language } from '@/site/text'
import { PauseIcon, PlayIcon, SpeakerIcon } from './icons'
import { quietButton } from './Notice'

type Labels = { listen: string; pause: string; go: string; speed: string; speeds: string[] }
const SPEEDS = [0.8, 1, 1.3]
/** Browsers stop in the middle of long texts, so the voice gets short pieces. */
const LONGEST = 200

/** Only the story: never adverts, captions, tables, players or boxes that lead elsewhere. */
export function wordsOf(story: Element): string[] {
  const spoken = 'h1, h2, h3, h4, p, li, blockquote'
  const silent =
    'figcaption, table, dialog, nav, aside, button, [data-no-voice], [role="group"], [hidden]'
  return [...story.querySelectorAll('[data-voice]')]
    .flatMap((part) => (part.matches(spoken) ? [part] : [...part.querySelectorAll(spoken)]))
    .filter((part) => !part.closest(silent))
    .flatMap((part) => {
      // Only its own words: a list may hold a photo with a caption, or paragraphs of its own.
      const own = part.cloneNode(true) as Element
      own.querySelectorAll(`${silent}, ${spoken}`).forEach((other) => other.remove())
      return cut((own.textContent ?? '').replace(/\s+/g, ' ').trim())
    })
}

export function cut(text: string): string[] {
  const pieces: string[] = []
  for (const sentence of text.match(/[^।.!?]+[।.!?]*/g) ?? []) {
    for (const word of sentence.split(' ')) {
      const last = pieces.at(-1)
      if (last !== undefined && !/[।!?]$/.test(last) && last.length + word.length < LONGEST) {
        pieces[pieces.length - 1] = `${last} ${word}`
      } else pieces.push(word)
    }
  }
  return pieces.map((piece) => piece.trim()).filter(Boolean)
}

/**
 * Reads the story aloud with a voice that is built into the phone or computer. Some browsers also
 * offer voices that send the text to a company; those are never used. Without a voice for the
 * language there is no button.
 */
export function Listen({
  story,
  language,
  labels,
}: {
  story: string
  language: Language
  labels: Labels
}) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null)
  const [state, setState] = useState<'off' | 'playing' | 'paused'>('off')
  const [speed, setSpeed] = useState(1)
  const now = useRef({ pieces: [] as string[], place: 0, turn: 0 })

  useEffect(() => {
    const speech = window.speechSynthesis
    if (!speech) return
    const find = () => {
      const own = speech
        .getVoices()
        .filter((item) => item.localService && item.lang.toLowerCase().startsWith(language))
      setVoice(own.find((item) => /[-_]in$/i.test(item.lang)) ?? own[0] ?? null)
    }
    find()
    speech.addEventListener?.('voiceschanged', find)
    const stop = () => {
      now.current.turn++
      speech.cancel()
    }
    window.addEventListener('pagehide', stop)
    return () => {
      speech.removeEventListener?.('voiceschanged', find)
      window.removeEventListener('pagehide', stop)
      stop()
    }
  }, [language])

  const play = useCallback(
    (rate: number) => {
      const speech = window.speechSynthesis
      const turn = ++now.current.turn
      speech.cancel()
      const next = () => {
        // A newer press has taken over.
        if (turn !== now.current.turn) return
        const piece = now.current.pieces[now.current.place]
        if (!piece) {
          now.current.place = 0
          setState('off')
          return
        }
        const words = new SpeechSynthesisUtterance(piece)
        words.voice = voice
        words.lang = voice!.lang
        words.rate = rate
        words.onend = () => {
          if (turn === now.current.turn) now.current.place++
          next()
        }
        words.onerror = () => turn === now.current.turn && setState('paused')
        speech.speak(words)
      }
      setState('playing')
      next()
    },
    [voice],
  )

  if (!voice) return null
  const press = () => {
    if (state === 'playing') {
      now.current.turn++
      window.speechSynthesis.cancel()
      setState('paused')
      return
    }
    if (state === 'off') {
      now.current.pieces = wordsOf(document.getElementById(story)!)
      now.current.place = 0
    }
    play(speed)
  }
  const Icon = { off: SpeakerIcon, playing: PauseIcon, paused: PlayIcon }[state]
  return (
    <>
      <button type="button" onClick={press} className={quietButton}>
        <Icon className="size-5" />
        {{ off: labels.listen, playing: labels.pause, paused: labels.go }[state]}
      </button>
      {state !== 'off' && (
        <div
          role="group"
          aria-label={labels.speed}
          className="border-line rounded-card flex border"
        >
          {SPEEDS.map((value, index) => (
            <button
              key={value}
              type="button"
              aria-pressed={speed === value}
              onClick={() => {
                setSpeed(value)
                if (state === 'playing') play(value)
              }}
              className="aria-pressed:bg-paper aria-pressed:text-accent text-soft hover:text-ink text-ui strong rounded-card min-h-11 px-3"
            >
              {labels.speeds[index]}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
