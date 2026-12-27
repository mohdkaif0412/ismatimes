import type { Card } from '@/site/cards'
import type { NavLink } from '@/site/shell'
import { TEXT, type Language } from '@/site/text'
import { BlockTitle } from './BlockTitle'
import { CardList, HorizontalCard, NumberedCard } from './cards'
import { NewsletterBox } from './forms'
import { Chips } from './Header'
import { SupportBox } from './SupportBox'

export type Side = { newest: Card[]; popular: Card[]; topics: NavLink[] }

/** The side column: most read (or the newest, until there is a count), topics, newsletter. */
export function Aside({
  side,
  language,
  children,
}: {
  side: Side
  language: Language
  children?: React.ReactNode
}) {
  const t = TEXT[language]
  const { newest, popular, topics } = side
  return (
    <div className="space-y-9">
      {popular.length > 0 ? (
        <section>
          <BlockTitle title={t.mostRead} language={language} />
          <CardList cards={popular} as="ol">
            {(card, index) => <NumberedCard card={card} language={language} number={index + 1} />}
          </CardList>
        </section>
      ) : (
        newest.length > 0 && (
          <section>
            <BlockTitle title={t.latest} language={language} />
            <CardList cards={newest.slice(0, 5)} as="ol">
              {(card) => <HorizontalCard card={card} language={language} />}
            </CardList>
          </section>
        )
      )}
      {topics.length > 0 && (
        <nav aria-label={t.topics}>
          <BlockTitle title={t.topics} language={language} />
          <Chips links={topics} />
        </nav>
      )}
      {children}
      <NewsletterBox language={language} />
      <SupportBox language={language} />
    </div>
  )
}
