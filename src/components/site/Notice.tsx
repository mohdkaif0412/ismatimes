import type { ReactNode } from 'react'

import { Symbol } from './Logo'

/** Missing, error and result pages: our dark panel with the message, then a way forward. */
export function Notice({
  title,
  text,
  code,
  heading: Heading = 'h2',
  children,
}: {
  title: string
  text: string
  /** Large and pale behind the text, for example 404. */
  code?: string
  heading?: 'h1' | 'h2'
  children?: ReactNode
}) {
  return (
    <div className="brand-band relative overflow-hidden">
      <div className="wrap grid items-center gap-8 py-12 md:grid-cols-[minmax(0,1fr)_auto] lg:py-20">
        <div className="max-w-story">
          <Heading className="text-title">{title}</Heading>
          <p className="text-soft mt-2">{text}</p>
          {children && <div className="mt-7">{children}</div>}
        </div>
        <div aria-hidden="true" className="flex items-center gap-6 max-md:hidden lg:pr-16">
          {code && (
            <span className="outline-number font-serif text-[7rem] leading-none font-bold">
              {code}
            </span>
          )}
          <Symbol className="h-40" />
        </div>
      </div>
    </div>
  )
}

/** A quiet box for "nothing here yet" and for messages inside a page. */
export const Hint = ({ title, text }: { title: string; text?: string }) => (
  <div className="border-line bg-paper rounded-card border p-6" role="status">
    <h2 className="text-h3">{title}</h2>
    {text && <p className="text-soft mt-1">{text}</p>}
  </div>
)

export const buttonStyle =
  'strong text-ui bg-button text-on-button rounded-card calm inline-flex min-h-11 items-center justify-center gap-2 px-5 leading-normal hover:opacity-90 hang'
export const quietButton =
  'strong text-ui border-line bg-card rounded-card calm hover:border-accent hover:text-accent inline-flex min-h-11 items-center justify-center gap-2 border px-4 leading-normal hang'
export const chipStyle =
  'border-line bg-card text-ui calm hover:border-accent hover:text-accent aria-[current]:bg-button aria-[current]:border-button aria-[current]:text-on-button inline-flex min-h-11 items-center gap-2 rounded-full border px-4 leading-normal hang'
