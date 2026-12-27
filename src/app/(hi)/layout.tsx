import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import { env } from '@/env'
import { robots } from '@/lib/robots'
import '@/styles/globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(env.SITE_URL),
  title: 'ISMA TIMES',
  description: 'The Voice of the Oppressed and Deprived',
  robots,
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="hi">
      <body>{children}</body>
    </html>
  )
}
