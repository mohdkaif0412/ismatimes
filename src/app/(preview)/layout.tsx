import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import { hindiFonts } from '@/site/fonts-hi'
import '@/styles/globals.css'

export const metadata: Metadata = {
  title: 'प्रीव्यू | ISMA TIMES',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="hi" className={hindiFonts}>
      <body>{children}</body>
    </html>
  )
}
