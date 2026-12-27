'use client'

import { useEffect, useRef } from 'react'

const SCRIPT = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'

/** Rendered only on the live website. Google's code loads when the reader comes near the ad. */
export function GoogleAd({ client, slot }: { client: string; slot: string }) {
  const place = useRef<HTMLModElement>(null)
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        if (!document.querySelector(`script[src^="${SCRIPT}"]`)) {
          const script = document.createElement('script')
          script.src = `${SCRIPT}?client=${client}`
          script.async = true
          script.crossOrigin = 'anonymous'
          document.head.append(script)
        }
        const page = window as { adsbygoogle?: unknown[] }
        ;(page.adsbygoogle ??= []).push({})
      },
      { rootMargin: '400px' },
    )
    observer.observe(place.current!)
    return () => observer.disconnect()
  }, [client])
  return (
    <ins
      ref={place}
      className="adsbygoogle block size-full"
      data-ad-client={client}
      data-ad-slot={slot}
    />
  )
}
