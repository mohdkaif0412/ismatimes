'use client'

import { useNav, usePreferences, useTheme, useTranslation } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { adminLanguage, say } from '../../admin/words'

const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'हिन्दी' },
] as const

/** English or Hindi. The choice is kept in this browser for a year. */
export function LanguageSwitch() {
  const { i18n, switchLanguage } = useTranslation()
  const [busy, setBusy] = useState(false)
  const current = adminLanguage(i18n.language)
  return (
    <div className="it-switch" role="group" aria-label="Language / भाषा">
      {LANGUAGES.map(({ code, name }) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={current === code}
          disabled={busy}
          aria-busy={busy}
          onClick={async () => {
            if (code === current) return
            setBusy(true)
            await switchLanguage?.(code as never)
            setBusy(false)
          }}
        >
          {name}
        </button>
      ))}
    </div>
  )
}

/** Light or dark. The choice is kept in this browser. */
function ThemeSwitch({ label }: { label: string }) {
  const { theme, setTheme } = useTheme()
  return (
    <button
      type="button"
      className="it-round"
      aria-label={label}
      title={label}
      aria-pressed={theme === 'dark'}
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
    >
      <span className="it-icon it-icon--theme" aria-hidden="true" />
    </button>
  )
}

export function HeaderActions() {
  const { i18n } = useTranslation()
  const { hydrated, setNavOpen } = useNav()
  const { getPreference } = usePreferences()
  // Payload closes the menu on screens up to 1440px. Most laptops are that size, so we open it
  // again, unless this person closed it.
  useEffect(() => {
    const isLaptop = () => matchMedia('(min-width: 1100px) and (max-width: 1440px)').matches
    if (!hydrated || !isLaptop()) return
    void getPreference<{ open?: boolean }>('nav').then((nav) => {
      // Asked again: the window may be narrow by the time the answer comes.
      if (nav?.open !== false && isLaptop()) setNavOpen(true)
    })
  }, [hydrated, getPreference, setNavOpen])
  return (
    <div className="it-actions">
      <a className="it-view-site" href="/" target="_blank" rel="noreferrer">
        {say('वेबसाइट देखें', adminLanguage(i18n.language))}
      </a>
      <ThemeSwitch label={say('गहरा रंग', adminLanguage(i18n.language))} />
      <LanguageSwitch />
    </div>
  )
}
