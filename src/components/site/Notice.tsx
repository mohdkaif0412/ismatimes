import type { ReactNode } from 'react'

/** Empty, missing and error pages all look like this. */
export function Notice({
  title,
  text,
  heading: Heading = 'h2',
  children,
}: {
  title: string
  text: string
  heading?: 'h1' | 'h2'
  children?: ReactNode
}) {
  return (
    <div className="wrap py-20 lg:py-28">
      <div className="border-accent max-w-text border-t-4 pt-5">
        <Heading className="text-h1">{title}</Heading>
        <p className="text-soft mt-2">{text}</p>
        {children && <div className="mt-6">{children}</div>}
      </div>
    </div>
  )
}

export const buttonStyle = 'strong bg-accent text-on-accent inline-flex min-h-12 items-center px-6'
