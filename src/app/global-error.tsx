'use client'

import { usePathname } from 'next/navigation'

import { ErrorNotice } from '@/components/site/ErrorNotice'
import { PALETTE } from '@/site/palette'
import '@/styles/globals.css'

/** When even the header and footer cannot be made, for example because the database hangs. */
export default function GlobalError({ retry }: { retry: () => void }) {
  const language = usePathname()?.match(/^\/en(\/|$)/) ? 'en' : 'hi'
  return (
    <html lang={language} data-palette={PALETTE}>
      <body>
        <main id="content">
          <ErrorNotice language={language} retry={retry} />
        </main>
      </body>
    </html>
  )
}
