import type { ReactNode } from 'react'

import type { Card } from '@/site/cards'
import type { NavLink } from '@/site/shell'
import { TEXT, type Language } from '@/site/text'
import { BlockTitle } from './BlockTitle'
import { StandardCard } from './cards'
import { Chips } from './Header'
import { Notice } from './Notice'

/** The 404 page: an apology, a search, the sections, and the newest stories. */
export function MissingPage({
  links,
  newest,
  language,
  children,
}: {
  links: NavLink[]
  newest: Card[]
  language: Language
  children: ReactNode
}) {
  const t = TEXT[language]
  return (
    <>
      <Notice heading="h1" title={t.missingTitle} text={t.missingText} code="404">
        {children}
      </Notice>
      <div className="wrap pt-9">
        {links.length > 0 && (
          <nav aria-label={t.allSections} className="mb-9">
            <Chips links={links} />
          </nav>
        )}
        {newest.length > 0 && (
          <section>
            <BlockTitle title={t.latest} language={language} />
            <ul className="grid gap-4 md:grid-cols-2 md:gap-6 lg:grid-cols-4">
              {newest.map((card) => (
                <li key={card.id}>
                  <StandardCard card={card} language={language} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  )
}
