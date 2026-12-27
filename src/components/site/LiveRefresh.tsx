'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/** Brings in new live updates every minute, but only while the reader is looking at the page. */
export function LiveRefresh() {
  const router = useRouter()
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh()
    }, 60_000)
    return () => clearInterval(timer)
  }, [router])
  return null
}
