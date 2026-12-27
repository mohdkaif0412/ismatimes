import config from '@payload-config'
import type { Metadata } from 'next'
import { getPayload } from 'payload'
import type { ReactNode } from 'react'

import { env } from '@/env'
import { robots } from '@/lib/robots'
import { readBreaking } from '@/site/home'
import { readShell } from '@/site/shell'
import { TEXT, type Language } from '@/site/text'
import { BreakingBar } from './BreakingBar'
import { Footer } from './Footer'
import { GoogleTag } from './GoogleTag'
import { Header } from './Header'
import { ViewCounter } from './ViewCounter'
import { InlineScript } from './InlineScript'

export const siteMetadata = (language: Language): Metadata => ({
  metadataBase: new URL(env.SITE_URL),
  title: { default: TEXT[language].siteTitle, template: '%s | ISMA TIMES' },
  description: TEXT[language].siteText,
  openGraph: {
    type: 'website',
    siteName: 'ISMA TIMES',
    title: TEXT[language].siteTitle,
    description: TEXT[language].siteText,
    images: ['/brand/ismatimes-logo.png'],
  },
  icons: { icon: '/brand/icon.png', apple: '/brand/icon.png' },
  robots,
})

/** Runs before the first paint, so a reader who chose larger text never sees the page move. */
const textScript = `try{var t=localStorage.getItem('text');if(t)document.documentElement.dataset.text=t}catch(e){}`

/** The frame around every public page. Hindi and English pages each have their own <html>. */
export async function SiteShell({
  language,
  fonts,
  children,
}: {
  language: Language
  fonts: string
  children: ReactNode
}) {
  const payload = await getPayload({ config })
  const [shell, breaking] = await Promise.all([readShell(payload, language), readBreaking(payload)])
  return (
    <html lang={language} className={fonts} suppressHydrationWarning>
      <body>
        <InlineScript code={textScript} />
        <a
          href="#content"
          className="bg-accent text-on-accent fixed top-2 left-2 z-30 -translate-y-20 px-4 py-3 focus:translate-y-0"
        >
          {TEXT[language].skip}
        </a>
        <GoogleTag />
        <ViewCounter />
        <Header shell={shell} language={language} />
        {breaking && <BreakingBar breaking={breaking} label={TEXT[language].breaking} />}
        <main id="content" tabIndex={-1} className="outline-none">
          {children}
        </main>
        <Footer shell={shell} language={language} />
      </body>
    </html>
  )
}
