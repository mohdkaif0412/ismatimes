import type { Card, Picture } from './cards'
import { TEXT, type Language } from './text'

/** What a card needs that is drawn in the browser. Paid stories keep their name. */
export type SmallCard = {
  id: number
  href: string
  language: Language
  headline: string
  kicker: string
  time: string
  picture: Picture | null
}
export const MOST_SAVED = 100

export const toSmallCard = (card: Card, language: Language): SmallCard => ({
  id: card.id,
  href: card.href,
  language: card.language,
  headline: card.headline,
  kicker: TEXT[language].labels[card.label] ?? card.section?.name ?? '',
  time: card.time,
  picture: card.picture && { ...card.picture, alt: '' },
})
