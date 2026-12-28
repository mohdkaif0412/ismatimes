'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { spoken } from '@/lib/spoken'
import type { Language } from '@/site/text'
import { PauseIcon, PlayIcon, SpeakerIcon } from './icons'
import { quietButton } from './Notice'

type Labels = { listen: string; pause: string; go: string; speed: string; speeds: string[] }
const SPEEDS = [0.8, 1, 1.3]
/** The voice of a device sometimes falls silent for good, without any error. After this long it is woken. */
const SILENCE = 4000
/** More than any voice needs for one letter. For devices that do not tell when a new word begins. */
const LETTER = 200
/** A phone number is read digit by digit, and counts as one word. */
const DIGIT = 600
const digits = (piece: string) => Math.max(0, ...(piece.match(/\d+/g) ?? []).map((n) => n.length))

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
    watch: undefined as ReturnType<typeof setTimeout> | undefined,
    /** How often the piece at this place has failed. */
    failed: 0,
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
      clearTimeout(now.current.watch)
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
      const state = now.current
      const start = () => {
        const turn = ++state.turn
        const { pieces, place } = state
        const isOld = () => turn !== state.turn
        const watch = (time: number) => {
          clearTimeout(state.watch)
          state.watch = setTimeout(again, time)
        }
        /** Says the piece once more. If that does not help it is left out, and at last the voice stops. */
        const again = () => {
          if (isOld()) return
          state.failed++
          if (state.failed % 2 === 0) state.place++
          if (state.failed < 6) return start()
          state.turn++
          speech.cancel()
          setState('paused')
        }
        clearTimeout(state.watch)
        speech.cancel()
        if (place >= pieces.length) {
          state.place = 0
          setState('off')
          return
        }
        // All pieces are handed over at once, so the voice goes on without a gap between them.
        state.waiting = pieces.slice(place).map((piece, index) => {
          const words = new SpeechSynthesisUtterance(piece)
          words.voice = voice
          words.lang = voice!.lang
          words.rate = rate
          const word = SILENCE + (digits(piece) * DIGIT) / rate
          words.onstart = () => !isOld() && watch(word + (piece.length * LETTER) / rate)
          words.onboundary = () => !isOld() && watch(word)
          words.onend = () => {
            if (isOld()) return
            state.failed = 0
            state.place = place + index + 1
            if (state.place < pieces.length) return watch(SILENCE)
            clearTimeout(state.watch)
            state.place = 0
            setState('off')
          }
          words.onerror = again
          return words
        })
        watch(SILENCE)
        state.waiting.forEach((words) => speech.speak(words))
      }
      setState('playing')
      start()
    },
    [voice],
  )

  if (!voice) return null
  const press = () => {
    if (state === 'playing') {
      now.current.turn++
      clearTimeout(now.current.watch)
      window.speechSynthesis.cancel()
      setState('paused')
      return
    }
    if (state === 'off') {
      now.current.pieces = wordsOf(document.getElementById(story)!, language)
      now.current.place = 0
    }
    now.current.failed = 0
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
