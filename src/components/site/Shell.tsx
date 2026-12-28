import config from '@payload-config'
import type { Metadata } from 'next'
import { getPayload } from 'payload'
import type { ReactNode } from 'react'

import { env } from '@/env'
import { followChoice, linkIn } from '@/lib/other-language'
import { robots } from '@/lib/robots'
import { readBreaking } from '@/site/home'
import { readShell } from '@/site/shell'
import { SHARE_IMAGE } from '@/site/limits'
import { PALETTE } from '@/site/palette'
import { TEXT, type Language } from '@/site/text'
import { BreakingBar } from './BreakingBar'
import { CookieNotice } from './CookieNotice'
import { Footer } from './Footer'
import { GoogleTag } from './GoogleTag'
import { Header } from './Header'
import { ViewCounter } from './ViewCounter'
import { InlineScript } from './InlineScript'
import { SiteScripts } from './SiteScripts'

export const siteMetadata = (language: Language): Metadata => ({
  metadataBase: new URL(env.SITE_URL),
  title: { default: TEXT[language].siteTitle, template: '%s | ISMA TIMES' },
  description: TEXT[language].siteText,
  openGraph: {
    type: 'website',
    siteName: 'ISMA TIMES',
    title: TEXT[language].siteTitle,
    description: TEXT[language].siteText,
    images: [SHARE_IMAGE],
  },
  twitter: { card: 'summary_large_image' },
  icons: { icon: '/brand/icon.png', apple: '/brand/app-180.png' },
  manifest: '/manifest.webmanifest',
  robots,
})

/** Runs before the first paint: the reader's own text size, dark colours and district. */
const choices = `try{var d=document.documentElement.dataset;d.js='';var s=localStorage,t=s.getItem('text'),p=s.getItem('district');if(t)d.text=t;if(p)d.district=p;if(localStorage.getItem('theme')==='dark')d.theme='dark'}catch(e){}`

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
    <html lang={language} className={fonts} data-palette={PALETTE} suppressHydrationWarning>
      <body>
        {/* React moves this into the head. A page's own metadata could not add to it there. */}
        <link
          rel="alternate"
          type="application/rss+xml"
          title={TEXT[language].siteTitle}
          href={`${env.SITE_URL}${language === 'en' ? '/en' : ''}/feed/`}
        />
        <InlineScript code={followChoice + choices} />
        <a
          href="#content"
          className="bg-button text-on-button rounded-card fixed top-2 left-2 z-30 -translate-y-20 px-4 py-3 focus:translate-y-0"
        >
          {TEXT[language].skip}
        </a>
        <GoogleTag />
        <ViewCounter />
        <Header shell={shell} language={language} />
        {breaking && <BreakingBar breaking={breaking} language={language} />}
        <main id="content" tabIndex={-1} className="outline-none">
          {children}
        </main>
        <Footer shell={shell} language={language} />
        {env.APP_ENV === 'production' && (
          <CookieNotice
            language={language}
            policy={
              shell.trust.find(({ href }) => href === linkIn('/privacy-policy/', language))?.href
            }
          />
        )}
        <SiteScripts />
      </body>
    </html>
  )
}
