import type { ReactNode } from 'react'

import { districtPath, sectionPath } from '@/lib/paths'
import type { Card } from '@/site/cards'
import type { Home, HomeBlock } from '@/site/home'
import type { Shell } from '@/site/shell'
import { TEXT, type Language } from '@/site/text'
import { Ad, hasAd } from './Ad'
import { Band } from './Band'
import { BlockTitle, FeatureTitle } from './BlockTitle'
import {
  CardList,
  CardPhoto,
  GroundCard,
  HorizontalCard,
  LeadCard,
  Meta,
  HeadlineLink,
  NumberedCard,
  OpinionCard,
  OverlayCard,
  Shell as CardShell,
  StandardCard,
  TextCard,
} from './cards'
import { MyDistrict } from './MyDistrict'
import { Hint } from './Notice'
import { Photo } from './Photo'
import { Slider } from './Slider'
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
      {home.lead && <Top home={home} lead={home.lead} latest={latest} language={language} />}
      {home.lead && shell.districts.length > 0 && (
        <MyDistrict
          districts={shell.districts.map(({ label, href }) => ({
            slug: href.split('/').at(-2)!,
            name: label,
            href,
          }))}
          language={language}
          labels={{
            title: t.myDistrict,
            ask: t.districtAsk,
            note: t.districtNote,
            change: t.districtChange,
            more: t.more,
            failed: t.errorText,
            save: t.save,
          }}
        />
      )}
      {!home.lead && (
        <>
          <Ad place="home_top" language={language} />
          <div className="wrap pt-10">
            <Hint title={t.emptyTitle} text={t.emptyText} />
          </div>
        </>
      )}
      {rows.map((row, index) => (
        <Row
          key={index}
          row={row}
          turn={row.kind === 'pair' ? pairs++ : 0}
          {...{ shell, language }}
        >
          {row === adAfter && (
            <Ad place="home_middle" language={language} className="mt-8 lg:mt-14" />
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
        return <Videos cards={row.cards} shorts={row.shorts} language={language} />
      case 'photo_stories':
        return <PhotoStories cards={row.cards} language={language} />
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

/** On phones a block shows one large story and two small ones. "See all" leads to the rest. */
const forWide = (index: number, most = 2) => (index >= most ? 'max-md:hidden' : '')

/**
 * The main story, two beside it, and the newest headlines with their times. On phones the ad
 * stands after the main story, on computers above everything. Its place is held in both.
 */
async function Top({
  home,
  lead,
  latest,
  language,
}: Props & { home: Home; lead: Card; latest: Card[] }) {
  const beside = home.secondary.slice(0, 2)
  // Only when an editor chose more than two.
  const below = home.secondary.slice(2)
  // One or two headlines would leave a tall empty box beside the main story. They stand below it.
  const isShort = latest.length < 3
  const main = isShort ? 'lg:col-span-8' : 'lg:col-span-6'
  const withAd = await hasAd('home_top')
  // The last row takes the room that is left, so nothing is pulled apart beside a tall column.
  const rows = withAd
    ? isShort
      ? 'lg:grid-rows-[auto_auto_auto_1fr]'
      : 'lg:grid-rows-[auto_auto_1fr]'
    : isShort
      ? 'lg:grid-rows-[auto_auto_1fr]'
      : 'lg:grid-rows-[auto_1fr]'
  const side = isShort ? 'lg:row-span-3' : 'lg:row-span-2'
  return (
    <div className={`wrap pt-4 lg:pt-6 ${withAd ? 'md:pt-0 lg:pt-0' : ''}`}>
      <div className={`grid gap-x-6 gap-y-7 lg:grid-flow-row-dense lg:grid-cols-12 ${rows}`}>
        <div className={`lg:col-start-1 ${main}`}>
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
        </div>
        {withAd && (
          <Ad
            place="home_top"
            language={language}
            className="max-md:-mx-4 md:order-first md:-mb-3 md:shadow-[0_0_0_100vmax_var(--paper)] md:[clip-path:inset(0_-100vmax)] lg:col-span-12 lg:-mb-1"
          />
        )}
        {home.related.length > 0 && (
          <ul
            className={`border-line grid content-start gap-x-6 gap-y-5 border-t pt-5 max-md:hidden md:grid-cols-2 lg:col-start-1 lg:-mt-1 ${main}`}
          >
            {home.related.map((card) => (
              <li key={card.id}>
                <HorizontalCard card={card} language={language} hideSection />
              </li>
            ))}
          </ul>
        )}
        <ul
          className={`grid content-start gap-4 md:grid-cols-2 md:gap-6 lg:grid-cols-1 ${side} ${isShort ? 'lg:col-span-4 lg:col-start-9' : 'lg:col-span-3 lg:col-start-7 lg:content-stretch'}`}
        >
          {beside.map((card) => (
            <li key={card.id}>
              <StandardCard card={card} language={language} summary />
            </li>
          ))}
        </ul>
        {latest.length > 0 && (
          <section
            className={`rounded-card bg-paper p-4 lg:p-5 ${isShort ? 'self-start lg:col-span-8 lg:col-start-1' : `self-start lg:col-span-3 lg:col-start-10 lg:h-full ${side}`}`}
          >
            <BlockTitle title={TEXT[language].latest} language={language} />
            <ol
              className={
                isShort
                  ? 'grid gap-x-6 gap-y-4 md:grid-cols-2'
                  : 'divide-line divide-y [&>li]:py-3 [&>li]:first:pt-0 [&>li]:last:pb-0'
              }
            >
              {latest.map((card, index) => (
                <li key={card.id} className={forWide(index, 3)}>
                  <TextCard card={card} language={language} />
                </li>
              ))}
            </ol>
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
  <section className="wrap mt-8 lg:mt-14">{children}</section>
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
          {rest.map((card, index) => (
            <li key={card.id} className={forWide(index)}>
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
      {pair.map(({ section, cards }, place) => {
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
                {/* On phones the neighbour looks different: headlines in two columns, no photos. */}
                {place === 1 && <TwoHeadlines cards={rest} language={language} />}
                <ul className={`divide-line mt-5 divide-y ${place === 1 ? 'max-md:hidden' : ''}`}>
                  {rest.slice(0, 3).map((card, index) => (
                    <li key={card.id} className={`py-4 first:pt-0 last:pb-0 ${forWide(index)}`}>
                      <HorizontalCard card={card} language={language} hideSection />
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                <OverlayCard
                  card={first}
                  language={language}
                  hideSection
                  sizes="(width >= 64rem) 620px, 92vw"
                  className={place === 1 ? 'aspect-video' : 'aspect-3/2 md:aspect-video'}
                />
                {place === 0 && <TwoHeadlines cards={rest} language={language} />}
                <ul
                  className={`mt-5 grid gap-x-6 gap-y-5 md:grid-cols-2 ${place === 0 ? 'max-md:hidden' : ''}`}
                >
                  {rest.slice(0, 4).map((card, index) => (
                    <li key={card.id} className={`border-line border-t pt-4 ${forWide(index)}`}>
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

/** Only on phones: two headlines side by side under the large story. */
const TwoHeadlines = ({ cards, language }: Cards) => (
  <ul className="mt-4 grid grid-cols-2 gap-x-4 md:hidden">
    {cards.slice(0, 2).map((card) => (
      <li key={card.id} className="border-line border-t pt-3">
        <TextCard card={card} language={language} />
      </li>
    ))}
  </ul>
)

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
            className="lg:border-line max-md:hidden lg:order-3 lg:col-span-3 lg:border-l lg:pl-6"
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

/** The strongest block of the page: one report over the whole width, two more below it. */
function GroundReports({ cards: [first, ...rest], language }: Cards) {
  return (
    <Block>
      <FeatureTitle title={TEXT[language].groundReports} language={language} />
      <GroundCard card={first} language={language} />
      {rest.length > 0 && (
        <ul className="mt-6 grid gap-x-10 gap-y-5 md:grid-cols-2">
          {rest.map((card, index) => (
            <li key={card.id} className={forWide(index, 1)}>
              <HorizontalCard card={card} language={language} hideSection />
            </li>
          ))}
        </ul>
      )}
    </Block>
  )
}

/** Stories with a photo gallery. Pressing one opens its photos over the whole screen. */
function PhotoStories({ cards, language }: Cards) {
  const t = TEXT[language]
  return (
    <Block>
      <BlockTitle title={t.photoStories} language={language} />
      <Slider label={t.photoStories}>
        {cards.map((card) => (
          <li key={card.id} className="w-64 shrink-0 snap-start lg:w-72">
            <CardShell className="">
              <CardPhoto
                card={{ ...card, videoId: null }}
                shape="square"
                sizes="288px"
                className="rounded-card"
              />
              <h3 className="text-h4 clamp-3 mt-3">
                <HeadlineLink card={{ ...card, href: `${card.href}#photos` }} />
              </h3>
            </CardShell>
          </li>
        ))}
      </Slider>
    </Block>
  )
}

function Opinion({ cards, language }: Cards) {
  return (
    <section className="bg-paper mt-8 py-7 lg:mt-14 lg:py-12">
      <div className="wrap">
        <FeatureTitle
          title={TEXT[language].opinion}
          href={sectionPath('opinion', language)}
          language={language}
        />
        <Slider grid="md:grid-cols-2 md:gap-6 xl:grid-cols-4">
          {cards.map((card) => (
            <li key={card.id} className="shrink-0 snap-start max-md:w-72">
              <OpinionCard card={card} language={language} />
            </li>
          ))}
        </Slider>
      </div>
    </section>
  )
}

/** One player and a list of smaller videos. Pressing a small one opens its story. */
function Videos({ cards: [first, ...rest], shorts, language }: Cards & { shorts: Card[] }) {
  const t = TEXT[language]
  return (
    <section className="brand-band mt-8 py-7 lg:mt-14 lg:py-12">
      <div className="wrap">
        <BlockTitle title={t.videos} href={sectionPath('video', language)} language={language} />
        {first && (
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
              <ul className="divide-line divide-y lg:col-span-5">
                {rest.map((card, index) => (
                  <li
                    key={card.id}
                    className={`py-4 first:pt-0 last:pb-0 ${forWide(index, shorts.length ? 0 : 2)}`}
                  >
                    <HorizontalCard card={card} language={language} hideSection />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {shorts.length > 0 && (
          <div className={first ? 'mt-8' : ''}>
            <h3 className="text-h3 mb-3">{t.shortVideos}</h3>
            <Slider label={t.shortVideos}>
              {shorts.map((card) => (
                <li key={card.id} className="w-32 shrink-0 snap-start md:w-52">
                  <VideoPlayer id={card.videoId!} title={card.headline} label={t.playVideo} upright>
                    {card.picture && (
                      <Photo
                        picture={{ ...card.picture, alt: '' }}
                        shape="own"
                        sizes="(width >= 48rem) 640px, 480px"
                        className="aspect-auto! h-full"
                      />
                    )}
                  </VideoPlayer>
                  <div className="group/card relative mt-2">
                    <h4 className="text-ui strong clamp-2 md:clamp-3">
                      <HeadlineLink card={card} />
                    </h4>
                  </div>
                </li>
              ))}
            </Slider>
          </div>
        )}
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
      <Slider grid="md:grid-cols-2 md:gap-6 lg:grid-cols-4">
        {cards.map((card) => (
          <li key={card.id} className="shrink-0 snap-start max-md:w-72">
            <StandardCard card={card} language={language} hideSection />
          </li>
        ))}
      </Slider>
    </Block>
  )
}

/** Our own count of the last seven days. The number shows the place in the list. */
function MostRead({ cards, language }: Cards) {
  return (
    <Block>
      <BlockTitle title={TEXT[language].mostRead} language={language} />
      <ol className="grid gap-x-8 gap-y-4 md:grid-cols-2 md:gap-y-6 lg:grid-cols-3 xl:grid-cols-5">
        {cards.map((card, index) => (
          <li key={card.id}>
            <NumberedCard card={card} language={language} number={index + 1} />
          </li>
        ))}
      </ol>
    </Block>
  )
}
