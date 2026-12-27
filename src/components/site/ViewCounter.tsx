'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

/** Tells our own server that a page was really looked at, for at least three seconds. */
export function ViewCounter() {
  const path = usePathname()
  useEffect(() => {
    const timer = setTimeout(() => {
      if (document.visibilityState !== 'visible') return
      const page = window as { cameFrom?: string }
      // Only the first page of a visit has an outside source.
      const from = page.cameFrom ?? document.referrer
      page.cameFrom = location.href
      const host = URL.canParse(from) ? new URL(from).hostname : ''
      const isOwn = host === location.hostname
      navigator.sendBeacon('/api/view', JSON.stringify({ path, from: isOwn ? '' : host }))
    }, 3000)
    return () => clearTimeout(timer)
  }, [path])
  return null
}
