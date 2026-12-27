'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/** Inside the newsroom's preview window: shows the story again after every automatic save. */
export function PreviewRefresh() {
  const router = useRouter()
  useEffect(() => {
    const listen = (event: MessageEvent) => {
      if (event.origin !== location.origin) return
      if ((event.data as { type?: string } | null)?.type === 'payload-document-event')
        router.refresh()
    }
    window.addEventListener('message', listen)
    // Tells the newsroom that this window is ready.
    window.parent?.postMessage({ type: 'payload-live-preview', ready: true }, location.origin)
    return () => window.removeEventListener('message', listen)
  }, [router])
  return null
}
