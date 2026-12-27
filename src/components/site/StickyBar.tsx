'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

/** Stays at the top while scrolling. data-stuck lets the small brand appear on wide screens. */
export function StickyBar({ children }: { children: ReactNode }) {
  const marker = useRef<HTMLDivElement>(null)
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting))
    observer.observe(marker.current!)
    return () => observer.disconnect()
  }, [])
  return (
    <>
      <div ref={marker} aria-hidden="true" className="-mb-px h-px" />
      <div
        data-stuck={stuck}
        className="group/bar border-line bg-page data-[stuck=true]:shadow-card sticky top-0 z-20 border-b lg:border-t print:static"
      >
        {children}
      </div>
    </>
  )
}
