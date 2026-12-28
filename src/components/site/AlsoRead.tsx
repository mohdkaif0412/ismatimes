import type { Card } from '@/site/cards'
import { TEXT, type Language } from '@/site/text'
import { HorizontalCard } from './cards'

/** A link to another story, inside the text. */
export const AlsoRead = ({ card, language }: { card: Card; language: Language }) => (
  <section
    data-no-voice=""
    className="border-line bg-paper rounded-card border-l-highlight my-8 border border-l-4 p-4 md:p-5 print:hidden"
  >
    <p className="text-accent text-small strong mb-2">{TEXT[language].alsoRead}</p>
    <HorizontalCard card={card} language={language} hideSection />
  </section>
)
