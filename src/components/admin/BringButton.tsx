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

/** Brings the newest stories of PIB or UN News now, without waiting for the clock. */
export function BringButton({ path, words }: { path: string; words: Words }) {
  const router = useRouter()
  const [isBusy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const bring = async () => {
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch(`/api/articles/${path}`, {
        method: 'POST',
        credentials: 'include',
      })
      const answer = await response.json()
      if (!response.ok) throw new Error(answer.errors?.[0]?.message)
      const { added, failed } = answer as { added: number; failed: number }
      const news = added ? `${words.added}: ${added}` : failed ? '' : words.none
      setMessage([news, failed ? `${words.some}: ${failed}` : ''].filter(Boolean).join(' · '))
      if (added) router.refresh()
    } catch (error) {
      setMessage((error instanceof Error && error.message) || words.failed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="it-bring">
      <button
        type="button"
        className="it-button it-button--quiet"
        onClick={bring}
        disabled={isBusy}
      >
        {isBusy ? words.busy : words.button}
      </button>
      <p role="status">{message}</p>
    </div>
  )
}
