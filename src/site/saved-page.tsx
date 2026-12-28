import type { Metadata } from 'next'

import { SavedList } from '@/components/site/SavedList'
import { TEXT, type Language } from './text'

/** Every reader sees something else here, so it stays out of Google. */
export const savedMetadata = (language: Language): Metadata => ({
  title: TEXT[language].savedTitle,
  robots: { index: false, follow: false },
})

export function SavedPage({ language }: { language: Language }) {
  const t = TEXT[language]
  return (
    <div className="wrap pt-8 pb-4 lg:pt-12">
      <h1 className="text-title">{t.savedTitle}</h1>
      <p className="text-soft mt-2 mb-6">{t.savedNote}</p>
      <SavedList
        language={language}
        labels={{
          empty: t.savedEmpty,
          how: t.savedHow,
          failed: t.errorText,
          clear: t.savedClear,
          save: t.save,
          onlyIn: t.onlyIn,
        }}
      />
      <noscript>{t.savedNoScript}</noscript>
    </div>
  )
}
