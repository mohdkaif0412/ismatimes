import { Noto_Sans_Devanagari, Noto_Serif_Devanagari } from 'next/font/google'

// Next.js copies these files into our own site while building. Readers never contact Google for them.
// Each family has its own matching Latin letters.
const serif = Noto_Serif_Devanagari({
  weight: '700',
  subsets: ['devanagari'],
  variable: '--serif',
  display: 'swap',
})
const sans = Noto_Sans_Devanagari({
  weight: '400',
  subsets: ['devanagari'],
  variable: '--sans',
  display: 'swap',
})
const sansBold = Noto_Sans_Devanagari({
  weight: '600',
  subsets: ['devanagari'],
  variable: '--sans-bold',
  display: 'swap',
  preload: false,
})

export const hindiFonts = `${serif.variable} ${sans.variable} ${sansBold.variable}`
