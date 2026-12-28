'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

import { ago } from '@/lib/ago'
import { chosenPath, keepLanguage } from '@/lib/other-language'
import { markSaved, toggleSaved } from '@/lib/saved'

const keep = (store: Storage | undefined, key: string, value: string) => {
  try {
    store?.setItem(key, value)
  } catch {
    // Private browsing: the choice lasts until the page is closed.
  }
}

const act: Record<string, (target: HTMLElement) => void> = {
  open(target) {
    const dialog = document.getElementById(target.dataset.open!) as HTMLDialogElement | null
    document
      .querySelectorAll('dialog[open]')
      .forEach((other) => (other as HTMLDialogElement).close())
    dialog?.showModal()
  },
  close: (target) => target.closest('dialog')?.close(),
  theme() {
    const { dataset } = document.documentElement
    dataset.theme = dataset.theme === 'dark' ? 'light' : 'dark'
    keep(localStorage, 'theme', dataset.theme)
    markTheme()
  },
  dismiss(target) {
    const bar = target.closest<HTMLElement>('[data-bar]')
    if (!bar) return
    bar.hidden = true
    keep(sessionStorage, 'bar', bar.dataset.bar!)
  },
  cookies(target) {
    const bar = target.closest<HTMLElement>('[data-cookies-bar]')
    if (bar) bar.hidden = true
    keep(localStorage, 'cookies', 'ok')
  },
  save: (target) => toggleSaved(Number(target.dataset.save)),
  top() {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' })
    document.getElementById('content')?.focus({ preventScroll: true })
  },
}
const NAMES = Object.keys(act)
const SELECTOR = NAMES.map((name) => `[data-${name}]:is(a, button)`).join()

function markTheme() {
  const isDark = document.documentElement.dataset.theme === 'dark'
  document
    .querySelectorAll('button[data-theme]')
    .forEach((button) => button.setAttribute('aria-pressed', String(isDark)))
}

/**
 * One small listener for the whole frame of the site: menus, search panel, theme, breaking bar.
 * The parts themselves are plain HTML, so they cost no code of their own.
 */
export function SiteScripts() {
  const path = usePathname()

  useEffect(() => {
    const click = (event: MouseEvent) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return
      const place = event.target as HTMLElement
      const target = place.closest<HTMLElement>(SELECTOR)
      if (target) {
        event.preventDefault()
        act[NAMES.find((name) => name in target.dataset)!](target)
        return
      }
      // The language switch: the choice stays on this device, and the same page opens.
      const language = place.closest<HTMLAnchorElement>('a[data-language]')
      if (language) {
        const to = language.dataset.language as 'hi' | 'en'
        keepLanguage(to)
        const story = document.querySelector<HTMLLinkElement>(
          `link[rel="alternate"][hreflang="${to}"]`,
        )
        if (story) language.href = new URL(story.href).pathname
        else if (/\/(search|newsletter)\/?$/.test(language.pathname)) {
          language.search = window.location.search
        }
        return
      }
      // A link inside a panel, or a press beside it, closes the panel.
      const dialog = place.closest('dialog')
      if (dialog && (place === dialog || place.closest('a'))) dialog.close()
      document.querySelectorAll<HTMLDetailsElement>('details[data-drop][open]').forEach((drop) => {
        if (!drop.contains(place) || place.closest('a')) drop.open = false
      })
    }
    const submit = (event: Event) => {
      const input = event.target as HTMLInputElement
      if (input.form?.dataset.auto !== undefined && input.type === 'radio') {
        if (input.form.checkValidity()) input.form.requestSubmit()
      }
    }
    // Before the page's own links, so a link that opens a panel does not also leave the page.
    window.addEventListener('click', click, true)
    document.addEventListener('change', submit)
    return () => {
      window.removeEventListener('click', click, true)
      document.removeEventListener('change', submit)
    }
  }, [])

  useEffect(() => {
    // Makes the website installable. Not while the newsroom is being built: it would get in the way.
    if (process.env.NODE_ENV === 'production') {
      navigator.serviceWorker?.register('/sw.js').catch(() => undefined)
    }
  }, [])

  useEffect(() => {
    // The first page is checked before it is painted. This is for the pages after it.
    const chosen = chosenPath(path)
    if (chosen) window.location.replace(chosen + window.location.search)
  }, [path])

  useEffect(() => {
    markTheme()
    markSaved()
    // Pages are kept ready-made for a while, so "5 minutes ago" is counted again here.
    const count = () =>
      document.querySelectorAll<HTMLTimeElement>('time[data-ago]').forEach((time) => {
        const text = ago(time.dateTime, time.dataset.ago as 'hi' | 'en')
        if (text && time.textContent !== text) time.textContent = text
      })
    count()
    const timer = setInterval(count, 60_000)
    return () => clearInterval(timer)
  }, [path])
  return null
}
