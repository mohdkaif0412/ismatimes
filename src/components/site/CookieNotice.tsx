import Link from 'next/link'

import { TEXT, type Language } from '@/site/text'
import { InlineScript } from './InlineScript'
import { buttonStyle } from './Notice'

/** Shown before the first paint only to readers who have not pressed OK yet. */
const script = `try{if(!localStorage.getItem('cookies'))document.querySelector('[data-cookies-bar]').hidden=false}catch(e){}`

/** Only where Google's code really runs: see GoogleTag. */
export function CookieNotice({
  language,
  policy,
  preview,
}: {
  language: Language
  /** Address of the privacy policy, when it is published. */
  policy?: string
  /** For the design page: always visible, inside the page. */
  preview?: boolean
}) {
  const t = TEXT[language]
  return (
    <>
      <div
        data-cookies-bar=""
        hidden={!preview}
        suppressHydrationWarning
        className={`brand-band border-line shadow-card rounded-card z-30 border p-4 ${preview ? '' : 'fixed inset-x-3 bottom-17 md:right-auto md:bottom-4 md:left-4 md:max-w-104 print:hidden'}`}
      >
        <p className="text-ui">
          {t.cookies}{' '}
          {policy && (
            <Link href={policy} prefetch={false} className="link">
              {t.cookiesMore}
            </Link>
          )}
        </p>
        <button type="button" data-cookies="" className={`${buttonStyle} mt-3`}>
          {t.cookiesOk}
        </button>
      </div>
      {!preview && <InlineScript code={script} />}
    </>
  )
}
