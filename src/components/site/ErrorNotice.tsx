'use client'

import { TEXT, type Language } from '@/site/text'
import { buttonStyle, Notice } from './Notice'

export function ErrorNotice({ language, retry }: { language: Language; retry: () => void }) {
  const t = TEXT[language]
  return (
    <Notice heading="h1" title={t.errorTitle} text={t.errorText}>
      <button type="button" onClick={retry} className={buttonStyle}>
        {t.retry}
      </button>
    </Notice>
  )
}
