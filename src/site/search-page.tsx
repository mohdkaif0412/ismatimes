import config from '@payload-config'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { getPayload } from 'payload'

import { BlockTitle } from '@/components/site/BlockTitle'
import {
  CardList,
  HorizontalCard,
  NumberedCard,
  OverlayCard,
  TextCard,
} from '@/components/site/cards'
import { SearchForm } from '@/components/site/forms'
import { Chips } from '@/components/site/Header'
import { Hint } from '@/components/site/Notice'
import { Pages } from '@/components/site/Pages'
import { homePath } from '@/lib/paths'
import { keep } from '@/lib/server/keep'
import { isAllowed } from '@/lib/server/limit'
import { readNewest, readPopular } from '@/site/lists'
import { PERIODS, SEARCH_PAGE, searchStories, type Period } from '@/site/search'
import { readShell } from '@/site/shell'
import { TEXT, type Language } from '@/site/text'

export type SearchProps = { searchParams: Promise<Record<string, string | string[] | undefined>> }

// Search pages stay out of Google, but robots.txt does not block them: Google must see this line.
export const searchMetadata = (language: Language): Metadata => ({
  title: TEXT[language].search,
  robots: { index: false, follow: true },
})

/** Top news on the left, the search in the middle, photos and most read on the right. */
export async function SearchPage({ searchParams, language }: SearchProps & { language: Language }) {
  const t = TEXT[language]
  const query = await searchParams
  const one = (name: string) => (typeof query[name] === 'string' ? query[name] : '')
  const text = one('q').normalize('NFC').trim().slice(0, 100)
  const period = one('period') in PERIODS ? (one('period') as Period) : undefined
  const sort = one('sort') === 'new' ? 'new' : undefined
  const page = Math.min(Math.max(Math.trunc(Number(one('page'))) || 1, 1), 200)

  const payload = await getPayload({ config })
  const shell = await readShell(payload, language)
  const sections = shell.sections.map(({ label, href }) => ({
    slug: href.split('/').at(-2)!,
    name: label,
  }))
  const section = sections.find(({ slug }) => slug === one('section'))?.slug
  const isTooFast = Boolean(text) && !isAllowed('search', await headers(), 40, 1)
  const result =
    text && !isTooFast
      ? await searchStories(payload, { text, section, period, sort, page }, language)
      : null

  const shown = result?.cards.map(({ id }) => id) ?? []
  // The same for every reader, so they are kept ready. What was found is never kept.
  const [popular, all] = await Promise.all([
    keep(`popular ${language}`, 60, () => readPopular(payload, language)),
    keep(`newest ${language}`, 60, () => readNewest(payload, language, [], 16 + SEARCH_PAGE)),
  ])
  const newest = all.filter(({ id }) => !shown.includes(id)).slice(0, 16)
  const top = newest.slice(0, 7)
  const middle = newest.slice(7, 12)
  const photos = newest.filter((card) => card.picture && !middle.includes(card)).slice(-3)
  const topics = shell.topics.length ? shell.topics : shell.districts

  const hrefOf = (number: number) =>
    `${homePath(language)}search/?${new URLSearchParams({
      q: text,
      ...(section && { section }),
      ...(period && { period }),
      ...(sort && { sort }),
      ...(number > 1 && { page: String(number) }),
    })}`
  const suggestions = (
    <>
      {topics.length > 0 && (
        <nav aria-label={t.topics} className="mt-7">
          <h2 className="text-small text-soft mb-2 font-sans font-normal">
            {shell.topics.length ? t.trending : t.inBihar}
          </h2>
          <Chips links={topics} />
        </nav>
      )}
      {middle.length > 0 && (
        <section className="mt-9">
          <BlockTitle title={t.moreStories} language={language} />
          <CardList cards={middle}>
            {(card) => <HorizontalCard card={card} language={language} wide />}
          </CardList>
        </section>
      )}
    </>
  )

  return (
    <div className="wrap grid gap-x-8 gap-y-12 pt-6 lg:grid-cols-12 lg:pt-9">
      <div className="min-w-0 lg:order-2 lg:col-span-6">
        <h1 className="text-title mb-4">{t.search}</h1>
        <SearchForm
          text={text}
          section={section}
          period={period}
          sort={sort}
          sections={sections}
          language={language}
        />
        {isTooFast && (
          <div className="mt-7">
            <Hint title={t.searchTooFast} />
          </div>
        )}
        {result && (
          <section className="mt-7">
            {result.total > 0 && !result.isGuess ? (
              <h2 className="border-line text-h4 border-b pb-3">
                {t.searchFound(text, result.total)}
              </h2>
            ) : (
              <Hint
                title={result.isGuess ? t.searchGuess(text) : t.searchNothing(text)}
                text={t.searchHelp}
              />
            )}
            <CardList cards={result.cards} as="ol" className="mt-5">
              {(card) => <HorizontalCard card={card} language={language} wide marked={text} />}
            </CardList>
            <Pages page={page} pages={result.pages} hrefOf={hrefOf} language={language} />
          </section>
        )}
        {(!result || result.total === 0) && suggestions}
      </div>
      <aside aria-label={t.latest} className="lg:order-1 lg:col-span-3">
        <BlockTitle title={t.latest} language={language} />
        <CardList cards={top} as="ol">
          {(card) => <TextCard card={card} language={language} />}
        </CardList>
      </aside>
      <aside aria-label={t.inPhotos} className="space-y-9 lg:order-3 lg:col-span-3">
        {photos.length > 0 && (
          <section>
            <BlockTitle title={t.inPhotos} language={language} />
            <ul className="space-y-4">
              {photos.map((card) => (
                <li key={card.id}>
                  <OverlayCard
                    card={card}
                    language={language}
                    hideSection
                    size="text-h4"
                    sizes="(width >= 64rem) 300px, 92vw"
                    className="aspect-4/3"
                  />
                </li>
              ))}
            </ul>
          </section>
        )}
        {popular.length > 0 && (
          <section>
            <BlockTitle title={t.mostRead} language={language} />
            <CardList cards={popular} as="ol">
              {(card, index) => <NumberedCard card={card} language={language} number={index + 1} />}
            </CardList>
          </section>
        )}
      </aside>
    </div>
  )
}
