'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { spoken } from '@/lib/spoken'
import type { Language } from '@/site/text'
import { PauseIcon, PlayIcon, SpeakerIcon } from './icons'
import { quietButton } from './Notice'

type Labels = { listen: string; pause: string; go: string; speed: string; speeds: string[] }
const SPEEDS = [0.8, 1, 1.3]

/** Only the story: never adverts, captions, tables, players or boxes that lead elsewhere. */
export function wordsOf(story: Element, language: Language): string[] {
  const read = 'h1, h2, h3, h4, p, li, blockquote'
  const silent =
    'figcaption, table, dialog, nav, aside, button, [data-no-voice], [role="group"], [hidden]'
  return [...story.querySelectorAll('[data-voice]')]
    .flatMap((part) => (part.matches(read) ? [part] : [...part.querySelectorAll(read)]))
    .filter((part) => !part.closest(silent))
    .flatMap((part) => {
      // Only its own words: a list may hold a photo with a caption, or paragraphs of its own.
      const own = part.cloneNode(true) as Element
      own.querySelectorAll(`${silent}, ${read}`).forEach((other) => other.remove())
      return spoken(own.textContent ?? '', language)
    })
}

/** The best voice of the device itself: from India, and the clearer kind where one is installed. */
function bestVoice(voices: SpeechSynthesisVoice[], language: Language) {
  const points = ({ lang, name, voiceURI }: SpeechSynthesisVoice) =>
    (/[-_]in\b/i.test(lang) ? 4 : 0) +
    (/premium|enhanced|natural|neural|siri/i.test(`${name} ${voiceURI}`) ? 2 : 0)
  return (
    voices
      .filter((item) => item.localService && item.lang.toLowerCase().startsWith(language))
      .sort((one, other) => points(other) - points(one))[0] ?? null
  )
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
  const now = useRef({
    pieces: [] as string[],
    place: 0,
    turn: 0,
    // Kept here, because some browsers forget a waiting sentence that nothing else holds.
    waiting: [] as SpeechSynthesisUtterance[],
  })

  useEffect(() => {
    const speech = window.speechSynthesis
    if (!speech) return
    const find = () => setVoice(bestVoice(speech.getVoices(), language))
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
      const { pieces, place } = now.current
      const isOld = () => turn !== now.current.turn
      const end = () => {
        now.current.place = 0
        setState('off')
      }
      if (place >= pieces.length) return end()
      // All sentences are handed over at once, so the voice goes on without a gap between them.
      now.current.waiting = pieces.slice(place).map((piece, index) => {
        const words = new SpeechSynthesisUtterance(piece)
        words.voice = voice
        words.lang = voice!.lang
        words.rate = rate
        words.onend = () => {
          if (isOld()) return
          now.current.place = place + index + 1
          if (now.current.place === pieces.length) end()
        }
        words.onerror = () => {
          if (isOld()) return
          now.current.turn++
          speech.cancel()
          setState('paused')
        }
        return words
      })
      setState('playing')
      now.current.waiting.forEach((words) => speech.speak(words))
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
      now.current.pieces = wordsOf(document.getElementById(story)!, language)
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
