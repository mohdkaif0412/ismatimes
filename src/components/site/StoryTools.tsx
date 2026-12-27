'use client'

import { useEffect, useRef, useState } from 'react'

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
      className="bg-accent fixed inset-x-0 top-0 z-30 h-[3px] origin-left scale-x-0 print:hidden"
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
    <div role="group" aria-label={label} className="flex">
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
          className="border-line aria-pressed:border-accent aria-pressed:text-accent grid size-11 place-items-center border font-serif font-semibold not-first:-ml-px aria-pressed:z-10"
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
    <button
      type="button"
      className="border-line hover:border-accent text-ui min-h-11 border px-4"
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
      <span aria-live="polite">{copied ? done : label}</span>
    </button>
  )
}
