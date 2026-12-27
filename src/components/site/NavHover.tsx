'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

import type { MenuPanel } from '@/app/api/menu/route'

let kept: Promise<Record<string, MenuPanel>> | null = null

/**
 * With a mouse, a section in the menu shows its newest stories. They are fetched once, on the first
 * visit to the menu, so no page becomes heavier. Without a mouse the menu is a list of plain links.
 */
export function NavHover({
  language,
  className,
  children,
}: {
  language: string
  className: string
  children: ReactNode
}) {
  const [panels, setPanels] = useState<Record<string, MenuPanel>>({})
  const [open, setOpen] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const plan = (href: string | null, wait: number) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setOpen(href), wait)
  }
  useEffect(() => {
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(null)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('keydown', escape)
      clearTimeout(timer.current)
    }
  }, [])
  const panel = open ? panels[open] : undefined

  return (
    <div
      className={className}
      onPointerOver={(event) => {
        if (event.pointerType !== 'mouse') return
        kept ??= fetch(`/api/menu?language=${language}`).then((answer) =>
          answer.ok ? answer.json() : {},
        )
        kept.then(setPanels).catch(() => (kept = null))
        const place = event.target as Element
        if (place.closest('[data-panel]')) return clearTimeout(timer.current)
        const link = place.closest('nav a')
        plan(link?.getAttribute('href') ?? null, open ? 80 : 220)
      }}
      onPointerLeave={() => plan(null, 160)}
      onClick={() => plan(null, 0)}
    >
      {children}
      {panel && (
        <div
          data-panel=""
          className="border-line bg-card text-ink shadow-card absolute inset-x-0 top-full border-b"
        >
          <div className="wrap py-5">
            {panel.districts.length > 0 && (
              <ul className="mb-4 flex flex-wrap gap-2">
                {panel.districts.map(({ label, href }) => (
                  <li key={href}>
                    <a
                      href={href}
                      className="border-line text-ui hover:border-accent hover:text-accent flex min-h-10 items-center rounded-full border px-4"
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <ul className="grid grid-cols-4 gap-6">
              {panel.stories.map(({ href, headline, image }) => (
                <li key={href}>
                  <a href={href} className="hover:text-accent flex items-start gap-3">
                    {image && (
                      <picture className="contents">
                        <img
                          src={image}
                          alt=""
                          width={104}
                          height={70}
                          className="rounded-card bg-line h-17 w-26 shrink-0 object-cover"
                        />
                      </picture>
                    )}
                    <span className="text-ui line-clamp-3 font-serif font-bold">{headline}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}
