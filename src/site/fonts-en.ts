import { Noto_Sans, Noto_Serif } from 'next/font/google'

// Next.js copies these files into our own site while building. Readers never contact Google for them.
// The Latin letters of the same Noto design. With the Hindi families here, Next.js would also
// load the large Hindi files early on English pages.
const serif = Noto_Serif({
  weight: '700',
  subsets: ['latin'],
  variable: '--serif',
  display: 'swap',
})
const sans = Noto_Sans({
  weight: '400',
  subsets: ['latin'],
  variable: '--sans',
  display: 'swap',
})
const sansBold = Noto_Sans({
  weight: '600',
  subsets: ['latin'],
  variable: '--sans-bold',
  display: 'swap',
  preload: false,
})

export const englishFonts = `${serif.variable} ${sans.variable} ${sansBold.variable}`
