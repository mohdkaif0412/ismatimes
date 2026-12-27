'use client'

import { MoonIcon, SunIcon } from './icons'

export function ThemeSwitch({ label }: { label: string }) {
  const change = () => {
    const root = document.documentElement
    const chosen = root.dataset.theme
    const isDark = chosen
      ? chosen === 'dark'
      : window.matchMedia('(prefers-color-scheme: dark)').matches
    root.dataset.theme = isDark ? 'light' : 'dark'
    try {
      localStorage.setItem('theme', root.dataset.theme)
    } catch {
      // Private browsing: the choice lasts until the page is closed.
    }
  }
  return (
    <button
      type="button"
      onClick={change}
      aria-label={label}
      className="grid size-11 place-items-center"
    >
      <span className="on-light">
        <MoonIcon className="size-5" />
      </span>
      <span className="on-dark">
        <SunIcon className="size-5" />
      </span>
    </button>
  )
}
