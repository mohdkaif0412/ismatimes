import Link from 'next/link'

import { cardTime } from '@/lib/time'
import type { Breaking } from '@/site/home'
import { TEXT, type Language } from '@/site/text'
import { CloseIcon } from './icons'
import { InlineScript } from './InlineScript'

/** Hides a bar that this reader has closed, before anything is drawn. */
const script = `try{var b=document.querySelector('[data-bar]');if(b&&sessionStorage.getItem('bar')===b.dataset.bar)b.hidden=true}catch(e){}`

export function BreakingBar({ breaking, language }: { breaking: Breaking; language: Language }) {
  const t = TEXT[language]
  return (
    <>
      <aside
        aria-label={t.breaking}
        data-bar={breaking.time ?? breaking.text}
        suppressHydrationWarning
        className="border-line bg-page border-b"
      >
        <div className="wrap flex min-h-12 items-center gap-3">
          <p className="text-live-text strong text-small flex shrink-0 items-center gap-2">
            <span
              className="bg-live size-2.5 rounded-full motion-safe:animate-pulse"
              aria-hidden="true"
            />
            {t.breaking}
          </p>
          {/* The newsroom writes one line for both languages. */}
          <p
            lang={/\p{Script=Devanagari}/u.test(breaking.text) ? 'hi' : 'en'}
            className="text-ui min-w-0 grow py-1.5 font-serif font-bold"
          >
            {breaking.href ? (
              <Link
                href={breaking.href}
                prefetch={false}
                className="headline-link clamp-2 focus-visible:-outline-offset-2"
              >
                {breaking.text}
              </Link>
            ) : (
              breaking.text
            )}
          </p>
          {breaking.time && (
            <time
              dateTime={breaking.time}
              data-ago={language}
              suppressHydrationWarning
              className="text-soft text-small shrink-0 max-md:hidden"
            >
              {cardTime(breaking.time, language)}
            </time>
          )}
          <button
            type="button"
            data-dismiss=""
            aria-label={t.dismiss}
            className="-mr-2.5 grid size-11 shrink-0 place-items-center"
          >
            <CloseIcon className="size-5" />
          </button>
        </div>
      </aside>
      <InlineScript code={script} />
    </>
  )
}
