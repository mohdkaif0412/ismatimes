import type { ReactNode } from 'react'

import { districtPath, sectionPath } from '@/lib/paths'
import type { Card } from '@/site/cards'
import type { Home, HomeBlock } from '@/site/home'
import type { Shell } from '@/site/shell'
import { TEXT, type Language } from '@/site/text'
import { Ad } from './Ad'
import { Band } from './Band'
import { BlockTitle, FeatureTitle } from './BlockTitle'
import {
  CardList,
  HorizontalCard,
  LeadCard,
  Meta,
  HeadlineLink,
  NumberedCard,
  OpinionCard,
  OverlayCard,
  StandardCard,
  TextCard,
} from './cards'
import { Hint } from './Notice'
import { Photo } from './Photo'
import { SupportBox } from './SupportBox'
import { VideoPlayer } from './VideoPlayer'

type Props = { language: Language }
type Cards = Props & { cards: Card[] }
type Section = Extract<HomeBlock, { kind: 'section' }>
type Row = { kind: 'pair'; pair: [Section, Section] } | HomeBlock

/** Two sections next to each other in the list share one row, side by side. */
export function toRows(blocks: HomeBlock[]): Row[] {
  const rows: Row[] = []
  const canPair = (block?: HomeBlock): block is Section =>
    block?.kind === 'section' && !block.districts.length
  for (let index = 0; index < blocks.length; index++) {
    const [block, next] = [blocks[index], blocks[index + 1]]
    if (canPair(block) && canPair(next)) {
      rows.push({ kind: 'pair', pair: [block, next] })
      index++
    } else rows.push(block)
  }
  return rows
}

export function HomePage({ home, shell, language }: Props & { home: Home; shell: Shell }) {
  const t = TEXT[language]
  const latest = home.blocks.flatMap((block) => (block.kind === 'latest' ? block.cards : []))
  const rows = toRows(home.blocks.filter((block) => block.kind !== 'latest'))
  const isSection = (row: Row) => row.kind === 'pair' || row.kind === 'section'
  // The ad stands after the second row of sections, or after the last one if there are fewer.
  const adAfter = rows.filter(isSection).slice(0, 2).at(-1)
  let pairs = 0
  return (
    <>
      <h1 className="sr-only">{t.siteTitle}</h1>
      <Ad place="home_top" language={language} />
      {home.lead ? (
        <Top home={home} lead={home.lead} latest={latest} language={language} />
      ) : (
        <div className="wrap pt-10">
          <Hint title={t.emptyTitle} text={t.emptyText} />
        </div>
      )}
      {rows.map((row, index) => (
        <Row
          key={index}
          row={row}
          turn={row.kind === 'pair' ? pairs++ : 0}
          {...{ shell, language }}
        >
          {row === adAfter && (
            <Ad place="home_middle" language={language} className="mt-9 lg:mt-14" />
          )}
        </Row>
      ))}
    </>
  )
}

function Row({
  row,
  turn,
  shell,
  language,
  children,
}: Props & { row: Row; turn: number; shell: Shell; children: ReactNode }) {
  const content = (() => {
    switch (row.kind) {
      case 'pair':
        return <Pair pair={row.pair} style={turn % 2 ? 'overlay' : 'side'} language={language} />
      case 'section':
        return row.districts.length ? (
          <MainSection block={row} language={language} />
        ) : (
          <CentreSection block={row} language={language} />
        )
      case 'ground_reports':
        return <GroundReports cards={row.cards} language={language} />
      case 'opinion':
        return <Opinion cards={row.cards} language={language} />
      case 'videos':
        return <Videos cards={row.cards} language={language} />
      case 'sponsored':
        return <Sponsored cards={row.cards} language={language} />
      case 'most_read':
        return <MostRead cards={row.cards} language={language} />
      case 'sign_up':
        return <Band shell={shell} language={language} />
      default:
        return null
    }
  })()
  return (
    <>
      {content}
      {children}
    </>
  )
}

/** The main story, two beside it, and the newest headlines with their times. */
function Top({ home, lead, latest, language }: Props & { home: Home; lead: Card; latest: Card[] }) {
  const beside = home.secondary.slice(0, 2)
  // Only when an editor chose more than two.
  const below = home.secondary.slice(2)
  // One or two headlines would leave a tall empty box beside the main story. They stand below it.
  const isShort = latest.length < 3
  return (
    <div className="wrap pt-4 lg:pt-6">
      <div className="grid gap-x-6 gap-y-7 lg:grid-cols-12">
        <div className={isShort ? 'lg:col-span-8' : 'lg:col-span-6'}>
          <LeadCard
            card={lead}
            language={language}
            first
            sizes={
              isShort
                ? '(width >= 80rem) 846px, (width >= 64rem) 64vw, 100vw'
                : '(width >= 80rem) 628px, (width >= 64rem) 48vw, 100vw'
            }
          />
          {home.related.length > 0 && (
            <ul className="border-line mt-6 grid gap-x-6 gap-y-5 border-t pt-5 md:grid-cols-2">
              {home.related.map((card) => (
                <li key={card.id}>
                  <HorizontalCard card={card} language={language} hideSection />
                </li>
              ))}
            </ul>
          )}
        </div>
        <ul
          className={`grid gap-4 md:grid-cols-2 md:gap-6 lg:grid-cols-1 ${isShort ? 'lg:col-span-4 lg:self-start' : 'lg:col-span-3'}`}
        >
          {beside.map((card) => (
            <li key={card.id}>
              <StandardCard card={card} language={language} summary />
            </li>
          ))}
        </ul>
        {latest.length > 0 && (
          <section
            className={`rounded-card bg-paper p-4 lg:p-5 ${isShort ? 'lg:col-span-12' : 'self-start lg:col-span-3 lg:h-full'}`}
          >
            <BlockTitle title={TEXT[language].latest} language={language} />
            <CardList
              cards={latest}
              as="ol"
              className={
                isShort
                  ? 'gap-x-6 md:grid md:grid-cols-2 md:divide-y-0 md:[&>li]:py-0'
                  : '[&>li]:py-3'
              }
            >
              {(card) => <TextCard card={card} language={language} />}
            </CardList>
          </section>
        )}
      </div>
      {below.length > 0 && (
        <ul className="border-line mt-7 grid gap-x-6 gap-y-5 border-t pt-6 md:grid-cols-2">
          {below.map((card) => (
            <li key={card.id}>
              <HorizontalCard card={card} language={language} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const Block = ({ children }: { children: ReactNode }) => (
  <section className="wrap mt-9 lg:mt-14">{children}</section>
)

/** Bihar: the home region. One large story, four beside it, and the districts in the heading. */
function MainSection({ block, language }: Props & { block: Section }) {
  const { section, districts } = block
  const [first, ...rest] = block.cards
  return (
    <Block>
      <BlockTitle
        title={section.name}
        href={sectionPath(section.slug, language)}
        links={districts.map(({ slug, name }) => ({
          label: name,
          href: districtPath(section.slug, slug, language),
        }))}
        linksLabel={`${section.name}: ${TEXT[language].districts}`}
        language={language}
      />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <StandardCard
            card={first}
            language={language}
            hideSection
            shape="wide"
            size="text-h1"
            sizes="(width >= 64rem) 628px, 92vw"
            summary
            upright
          />
        </div>
        <ul className="grid gap-4 md:grid-cols-2 md:gap-6 lg:col-span-6">
          {rest.map((card) => (
            <li key={card.id}>
              <StandardCard card={card} language={language} hideSection shape="wide" />
            </li>
          ))}
        </ul>
      </div>
      <Extras language={language} />
    </Block>
  )
}

/** The box ad and the readers' support box share a row. Nothing shows when both are empty. */
const Extras = ({ language }: Props) => (
  <div className="mt-6 grid gap-6 empty:hidden md:grid-cols-2">
    <Ad place="home_side" language={language} className="rounded-card" />
    <SupportBox language={language} />
  </div>
)

/** Two sections side by side, each in its own column. */
function Pair({
  pair,
  style,
  language,
}: Props & { pair: [Section, Section]; style: 'side' | 'overlay' }) {
  return (
    <div className="wrap mt-9 grid gap-x-10 gap-y-9 lg:mt-14 lg:grid-cols-2">
      {pair.map(({ section, cards }) => {
        const [first, ...rest] = cards
        return (
          <section key={section.slug} className="min-w-0">
            <BlockTitle
              title={section.name}
              href={sectionPath(section.slug, language)}
              language={language}
            />
            {style === 'side' ? (
              <>
                <div>
                  <StandardCard
                    card={first}
                    language={language}
                    hideSection
                    shape="wide"
                    size="text-h3"
                    sizes="(width >= 64rem) 620px, 92vw"
                    upright
                  />
                </div>
                <CardList cards={rest.slice(0, 3)} className="mt-5">
                  {(card) => <HorizontalCard card={card} language={language} hideSection />}
                </CardList>
              </>
            ) : (
              <>
                <OverlayCard
                  card={first}
                  language={language}
                  hideSection
                  sizes="(width >= 64rem) 620px, 92vw"
                  className="aspect-4/3 md:aspect-video"
                />
                <ul className="mt-5 grid gap-x-6 gap-y-5 md:grid-cols-2">
                  {rest.slice(0, 4).map((card) => (
                    <li key={card.id} className="border-line border-t pt-4">
                      <TextCard card={card} language={language} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )
      })}
    </div>
  )
}

/** The largest story in the middle, two on its left, headlines on its right. */
function CentreSection({ block, language }: Props & { block: Section }) {
  const [first, ...rest] = block.cards
  return (
    <Block>
      <BlockTitle
        title={block.section.name}
        href={sectionPath(block.section.slug, language)}
        language={language}
      />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:order-2 lg:col-span-6">
          <LeadCard
            card={first}
            language={language}
            hideSection
            size="text-h1"
            sizes="(width >= 64rem) 628px, 100vw"
          />
        </div>
        <ul className="grid gap-4 md:grid-cols-2 md:gap-6 lg:order-1 lg:col-span-3 lg:grid-cols-1">
          {rest.slice(0, 2).map((card) => (
            <li key={card.id}>
              <StandardCard card={card} language={language} hideSection />
            </li>
          ))}
        </ul>
        {rest.length > 2 && (
          <CardList
            cards={rest.slice(2)}
            className="lg:border-line lg:order-3 lg:col-span-3 lg:border-l lg:pl-6"
          >
            {(card) => (
              <div className="group/card relative">
                <h3 className="text-h4 clamp-3">
                  <HeadlineLink card={card} />
                </h3>
                {card.summary && (
                  <p className="text-soft text-ui mt-1 line-clamp-3">{card.summary}</p>
                )}
                <Meta card={card} language={language} className="mt-1.5" />
              </div>
            )}
          </CardList>
        )}
      </div>
    </Block>
  )
}

function GroundReports({ cards, language }: Cards) {
  const [first, ...rest] = cards
  return (
    <Block>
      <FeatureTitle title={TEXT[language].groundReports} language={language} />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className={rest.length ? 'lg:col-span-6' : 'lg:col-span-12'}>
          <OverlayCard
            card={first}
            language={language}
            hideSection
            size="text-h1"
            sizes={rest.length ? '(width >= 64rem) 628px, 92vw' : '(width >= 80rem) 1280px, 92vw'}
            className="h-104 lg:h-120"
          />
        </div>
        {rest.map((card) => (
          <div key={card.id} className={rest.length === 1 ? 'lg:col-span-6' : 'lg:col-span-3'}>
            <OverlayCard
              card={card}
              language={language}
              hideSection
              size={rest.length === 1 ? 'text-h1' : 'text-h3'}
              sizes="(width >= 64rem) 628px, 92vw"
              className="h-88 lg:h-120"
            />
          </div>
        ))}
      </div>
    </Block>
  )
}

function Opinion({ cards, language }: Cards) {
  return (
    <section className="bg-paper mt-9 py-9 lg:mt-14 lg:py-12">
      <div className="wrap">
        <FeatureTitle
          title={TEXT[language].opinion}
          href={sectionPath('opinion', language)}
          language={language}
        />
        <ul className="grid gap-4 md:grid-cols-2 md:gap-6 xl:grid-cols-4">
          {cards.map((card) => (
            <li key={card.id}>
              <OpinionCard card={card} language={language} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/** One player and a list of smaller videos. Pressing a small one opens its story. */
function Videos({ cards: [first, ...rest], language }: Cards) {
  const t = TEXT[language]
  return (
    <section className="brand-band mt-9 py-9 lg:mt-14 lg:py-12">
      <div className="wrap">
        <BlockTitle title={t.videos} href={sectionPath('video', language)} language={language} />
        <div className="grid gap-x-8 gap-y-7 lg:grid-cols-12">
          <article className={rest.length ? 'lg:col-span-7' : 'lg:col-span-8'}>
            {first.videoId && (
              <VideoPlayer id={first.videoId} title={first.headline} label={t.playVideo}>
                {first.picture && (
                  <Photo
                    picture={{ ...first.picture, alt: '' }}
                    sizes="(width >= 64rem) 740px, 92vw"
                  />
                )}
              </VideoPlayer>
            )}
            <div className="group/card relative mt-4">
              <h3 className="text-h3">
                <HeadlineLink card={first} />
              </h3>
              <Meta card={first} language={language} className="mt-1.5" />
            </div>
          </article>
          {rest.length > 0 && (
            <CardList cards={rest} className="lg:col-span-5">
              {(card) => <HorizontalCard card={card} language={language} hideSection />}
            </CardList>
          )}
        </div>
      </div>
    </section>
  )
}

/** Paid stories, all in one place and clearly named. */
function Sponsored({ cards, language }: Cards) {
  const t = TEXT[language]
  return (
    <Block>
      <BlockTitle title={t.sponsored} language={language} />
      <p className="text-small text-soft -mt-2 mb-4">{t.sponsoredNote}</p>
      <ul className="grid gap-4 md:grid-cols-2 md:gap-6 lg:grid-cols-4">
        {cards.map((card) => (
          <li key={card.id}>
            <StandardCard card={card} language={language} hideSection />
          </li>
        ))}
      </ul>
    </Block>
  )
}

/** Our own count of the last seven days. The number shows the place in the list. */
function MostRead({ cards, language }: Cards) {
  return (
    <Block>
      <BlockTitle title={TEXT[language].mostRead} language={language} />
      <ol className="grid gap-x-8 gap-y-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {cards.map((card, index) => (
          <li key={card.id}>
            <NumberedCard card={card} language={language} number={index + 1} />
          </li>
        ))}
      </ol>
    </Block>
  )
}
