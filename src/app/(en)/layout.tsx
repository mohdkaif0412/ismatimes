import type { ReactNode } from 'react'

import { siteMetadata, SiteShell } from '@/components/site/Shell'
import { englishFonts } from '@/site/fonts-en'
import '@/styles/globals.css'

export const metadata = siteMetadata('en')

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <SiteShell language="en" fonts={englishFonts}>
      {children}
    </SiteShell>
  )
}
