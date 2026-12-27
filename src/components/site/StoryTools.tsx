'use client'

import { useEffect, useRef, useState } from 'react'

import { LinkIcon } from './icons'
import { quietButton } from './Notice'

/** A thin line at the top that shows how much of the story has been read. */
export function ReadingLine({ story }: { story: string }) {
  const line = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let waiting = false
    const draw = () => {
      waiting = false
      const box = document.getElementById(story)?.getBoundingClientRect()
      if (!box || !line.current) return
      const length = Math.max(1, box.height - window.innerHeight / 2)
      const part = Math.min(1, Math.max(0, -box.top / length))
      line.current.style.transform = `scaleX(${part})`
    }
    const ask = () => {
      if (!waiting) requestAnimationFrame(draw)
      waiting = true
    }
    window.addEventListener('scroll', ask, { passive: true })
    return () => window.removeEventListener('scroll', ask)
  }, [story])
  return (
    <div
      ref={line}
      aria-hidden="true"
      className="bg-highlight fixed inset-x-0 top-0 z-30 h-[3px] origin-left scale-x-0 print:hidden"
    />
  )
}

const SIZES = ['normal', 'large', 'largest'] as const

/** Three text sizes. The choice is remembered on this phone only. */
export function TextSize({ label, names }: { label: string; names: [string, string, string] }) {
  const [size, setSize] = useState<string>()
  useEffect(() => {
    // The small script in the page has already applied it. This only marks the right button.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSize(document.documentElement.dataset.text ?? 'normal')
  }, [])
  return (
    <div role="group" aria-label={label} className="border-line rounded-card flex border">
      {SIZES.map((name, index) => (
        <button
          key={name}
          type="button"
          aria-label={names[index]}
          aria-pressed={size === name}
          onClick={() => {
            setSize(name)
            document.documentElement.dataset.text = name
            try {
              localStorage.setItem('text', name)
            } catch {
              // Private browsing: the choice lasts until the page is closed.
            }
          }}
          className="aria-pressed:bg-paper aria-pressed:text-accent text-soft hover:text-ink rounded-card grid size-11 place-items-center font-serif font-bold"
          style={{ fontSize: `${0.9 + index * 0.25}rem` }}
        >
          <span aria-hidden="true">{names[0].codePointAt(0)! > 0x900 ? 'अ' : 'A'}</span>
        </button>
      ))}
    </div>
  )
}

export function CopyLink({ url, label, done }: { url: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <>
      <button
        type="button"
        className={quietButton}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url)
            setCopied(true)
            setTimeout(() => setCopied(false), 2500)
          } catch {
            window.prompt(label, url)
          }
        }}
      >
        <LinkIcon className="size-5" /> {label}
      </button>
      <span role="status">
        {copied && (
          <span className="brand-band rounded-card shadow-card strong text-ui fixed bottom-20 left-1/2 z-30 -translate-x-1/2 px-5 py-3">
            {done}
          </span>
        )}
      </span>
    </>
  )
}
