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
import { Header } from './Header'

export const siteMetadata = (language: Language): Metadata => ({
  metadataBase: new URL(env.SITE_URL),
  title: { default: TEXT[language].siteTitle, template: '%s | ISMA TIMES' },
  description: 'The Voice of the Oppressed and Deprived',
  icons: { icon: '/brand/icon.png', apple: '/brand/icon.png' },
  robots,
})

/** Runs before the first paint, so a reader who chose dark never sees a white flash. */
const themeScript = `try{var t=localStorage.getItem('theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t}catch(e){}`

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
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <a
          href="#content"
          className="bg-ink text-page fixed top-2 left-2 z-30 -translate-y-20 px-4 py-3 focus:translate-y-0"
        >
          {TEXT[language].skip}
        </a>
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
