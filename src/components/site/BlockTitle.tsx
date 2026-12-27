import Link from 'next/link'

import type { NavLink } from '@/site/shell'
import { TEXT, type Language } from '@/site/text'
import { NextIcon } from './icons'

type Props = {
  title: string
  href?: string
  language: Language
  /** Smaller parts of the same section, on the same row: Gaya, Patna, Arwal. */
  links?: NavLink[]
  linksLabel?: string
}

/** The usual heading. On a dark band it turns white by itself. */
export function BlockTitle({ title, href, language, links = [], linksLabel }: Props) {
  return (
    <div className="border-line mb-5 flex flex-wrap items-center gap-x-6 border-b pb-2 lg:mb-6">
      <h2 className="text-h2 before:bg-highlight flex items-center gap-3 before:h-[1.05em] before:w-1 before:shrink-0 before:rounded-full">
        {title}
      </h2>
      {links.length > 0 && (
        <nav
          aria-label={linksLabel}
          className="order-last -mx-1 w-full min-w-0 md:order-none md:w-auto md:grow"
        >
          <ul className="no-bar flex overflow-x-auto">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  prefetch={false}
                  className="text-ui text-soft hover:text-accent flex min-h-11 items-center px-2 whitespace-nowrap focus-visible:-outline-offset-3"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {href && <More title={title} href={href} language={language} className="ml-auto" />}
    </div>
  )
}

/** For ground reports and opinion: larger, in the middle, between two fine lines. */
export function FeatureTitle({ title, href, language }: Props) {
  return (
    <div className="mb-6 text-center lg:mb-8">
      <div className="before:border-line after:border-line flex items-center gap-5 before:grow before:border-t after:grow after:border-t">
        <h2 className="text-h1 after:bg-highlight after:mx-auto after:mt-2 after:block after:h-1 after:w-10 after:rounded-full">
          {title}
        </h2>
      </div>
      {href && <More title={title} href={href} language={language} className="justify-center" />}
    </div>
  )
}

export function More({
  title,
  href,
  language,
  className = '',
}: {
  title: string
  href: string
  language: Language
  className?: string
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      className={`group/more text-ui text-accent strong flex min-h-11 shrink-0 items-center gap-1.5 ${className}`}
    >
      <span className="underline-offset-4 group-hover/more:underline">{TEXT[language].more}</span>
      <span className="sr-only">: {title}</span>
      <NextIcon className="calm size-4 group-hover/more:translate-x-0.5" />
    </Link>
  )
}
