'use client'

import '@/styles/globals.css'

// Every page loads this file in advance, so it brings its own few words and nothing else.
const TEXT = {
  hi: {
    title: 'यह पेज अभी नहीं खुल पाया',
    text: 'थोड़ी देर बाद दोबारा कोशिश करें।',
    retry: 'दोबारा कोशिश करें',
  },
  en: {
    title: 'This page could not be opened',
    text: 'Please try again in a little while.',
    retry: 'Try again',
  },
}

/** When even the header and footer cannot be made, for example because the database hangs. */
export default function GlobalError({ retry }: { retry: () => void }) {
  const language = /^\/en(\/|$)/.test(globalThis.location?.pathname ?? '') ? 'en' : 'hi'
  const t = TEXT[language]
  return (
    <html lang={language} data-palette="gold">
      <body>
        <main id="content" className="brand-band">
          <div className="wrap py-12 lg:py-20">
            <h1 className="text-title">{t.title}</h1>
            <p className="text-soft mt-2">{t.text}</p>
            <button
              type="button"
              onClick={retry}
              className="strong text-ui bg-button text-on-button rounded-card mt-7 min-h-11 px-5"
            >
              {t.retry}
            </button>
          </div>
        </main>
      </body>
    </html>
  )
}
