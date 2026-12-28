'use client'

import { Link, useNav } from '@payloadcms/ui'
import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect } from 'react'

import { readStoryList } from '../../admin/links'

export type NavItem = { id: string; label: string; href: string; icon: string; count?: number }
export type NavGroup = { label: string; items: NavItem[] }

/** Uses Payload's own menu state, so its open and close buttons keep working. */
export function NavFrame({
  home,
  guide,
  groups,
  write,
  account,
  logout,
  close,
}: {
  home: NavItem
  guide: NavItem
  groups: NavGroup[]
  write: { label: string; href: string }
  account: { name: string; label: string }
  logout: string
  close: string
}) {
  const { hydrated, navOpen, navRef, setNavOpen, shouldAnimate } = useNav()
  const path = usePathname()
  const query = useSearchParams()

  // On a phone the menu covers the page, so choosing something closes it.
  useEffect(() => {
    if (matchMedia('(max-width: 1024px)').matches) setNavOpen(false)
  }, [path, query, setNavOpen])

  const isHere = ({ href }: NavItem) => {
    const [target, search] = href.split('?')
    if (target === '/admin') return path === '/admin'
    if (target.endsWith('/articles')) {
      if (path !== target) return false
      const [now, then] = [query, new URLSearchParams(search)].map(
        (value) => readStoryList(new URLSearchParams(value.toString())).filter,
      )
      return now === then
    }
    return path === target || path.startsWith(`${target}/`)
  }
  const line = (item: NavItem) => (
    <Link
      key={item.id}
      id={item.id}
      href={item.href}
      prefetch={false}
      className="nav__link"
      aria-current={isHere(item) ? 'page' : undefined}
    >
      <span className={`it-icon it-icon--${item.icon}`} aria-hidden="true" />
      <span>{item.label}</span>
      {item.count ? <b className="it-nav-count">{item.count}</b> : null}
    </Link>
  )

  return (
    <aside
      className={[
        'nav',
        navOpen && 'nav--nav-open',
        shouldAnimate && 'nav--nav-animate',
        hydrated && 'nav--nav-hydrated',
      ]
        .filter(Boolean)
        .join(' ')}
      inert={!navOpen ? true : undefined}
    >
      <div className="nav__scroll" ref={navRef}>
        <Link href="/admin" prefetch={false} className="it-nav-top">
          <span className="it-tile-logo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/symbol.webp" alt="" width={12} height={31} />
          </span>
          ISMA TIMES
        </Link>
        <Link href={write.href} prefetch={false} className="it-write">
          <span className="it-icon it-icon--plus" aria-hidden="true" />
          {write.label}
        </Link>
        <nav className="nav__wrap">
          {line(home)}
          {line(guide)}
          {groups.map(({ label, items }) => (
            <section key={label} aria-label={label}>
              <h2>{label}</h2>
              {items.map(line)}
            </section>
          ))}
        </nav>
        <div className="it-nav-foot">
          <Link href="/admin/account" prefetch={false} className="nav__link" title={account.label}>
            <span className="it-icon it-icon--authors" aria-hidden="true" />
            <span>{account.name}</span>
          </Link>
          <Link href="/admin/logout" prefetch={false} className="nav__link">
            <span className="it-icon it-icon--logout" aria-hidden="true" />
            <span>{logout}</span>
          </Link>
        </div>
      </div>
      <button
        type="button"
        className="it-nav-close"
        aria-label={close}
        onClick={() => setNavOpen(false)}
      >
        <span className="it-icon it-icon--close" aria-hidden="true" />
      </button>
    </aside>
  )
}
