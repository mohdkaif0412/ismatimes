'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

type Words = {
  button: string
  busy: string
  none: string
  added: string
  some: string
  failed: string
}
type Line = { path: string; name?: string; text: string }

/**
 * Brings the newest stories now, without waiting for the clock. Every source has a request of its
 * own, so one that fails never stops another, and each gets its own line.
 */
export function BringButton({
  sources,
  words,
}: {
  sources: { path: string; name?: string }[]
  words: Words
}) {
  const router = useRouter()
  const [isBusy, setBusy] = useState(false)
  const [lines, setLines] = useState<Line[]>([])

  const bring = async (path: string) => {
    try {
      const response = await fetch(`/api/articles/${path}`, {
        method: 'POST',
        credentials: 'include',
      })
      const answer = await response.json()
      if (!response.ok) throw new Error(answer.errors?.[0]?.message)
      const { added, failed } = answer as { added: number; failed: number }
      const news = added ? `${words.added}: ${added}` : failed ? '' : words.none
      if (added) router.refresh()
      return [news, failed ? `${words.some}: ${failed}` : ''].filter(Boolean).join(' · ')
    } catch (error) {
      return (error instanceof Error && error.message) || words.failed
    }
  }

  const bringAll = async () => {
    setBusy(true)
    setLines([])
    await Promise.all(
      sources.map(async (source) => {
        const text = await bring(source.path)
        setLines((before) => [...before, { ...source, text }])
      }),
    )
    setBusy(false)
  }

  return (
    <div className="it-bring">
      <button
        type="button"
        className="it-button it-button--quiet"
        onClick={bringAll}
        disabled={isBusy}
      >
        {isBusy ? words.busy : words.button}
      </button>
      <div role="status">
        {lines.map(({ path, name, text }) => (
          <p key={path}>
            {name && <strong>{name}: </strong>}
            {text}
          </p>
        ))}
      </div>
    </div>
  )
}
