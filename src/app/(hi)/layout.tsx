import type { ReactNode } from 'react'

import { siteMetadata, SiteShell } from '@/components/site/Shell'
import { hindiFonts } from '@/site/fonts-hi'
import '@/styles/globals.css'

export const metadata = siteMetadata('hi')

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <SiteShell language="hi" fonts={hindiFonts}>
      {children}
    </SiteShell>
  )
}
