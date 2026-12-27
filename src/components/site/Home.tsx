import Link from 'next/link'
import { Fragment, type ReactNode } from 'react'

import { districtPath, sectionPath } from '@/lib/paths'
import { storyTime } from '@/lib/time'
import type { Card } from '@/site/cards'
import type { Home, HomeBlock } from '@/site/home'
import type { Shell } from '@/site/shell'
import { TEXT, type Language } from '@/site/text'
import { Ad } from './Ad'
import { BlockTitle } from './BlockTitle'
import { NewsletterBox } from './forms'
import { HeadlineLink, Kicker, PhotoLink, RowCard, TallCard, Time } from './cards'
import { buttonStyle, Notice } from './Notice'
import { Photo } from './Photo'
import { SupportBox } from './SupportBox'
import { VideoPlayer } from './VideoPlayer'

type Props = { language: Language }

export function HomePage({ home, shell, language }: Props & { home: Home; shell: Shell }) {
  const t = TEXT[language]
  // Each section gets a different simple layout, in turn, so the page has a rhythm.
  let turn = 0
  const sections = home.blocks.filter((block) => block.kind === 'section')
  // The ad stands after the second section, or after the last one if there are fewer.
  const adAfter = sections[Math.min(2, sections.length) - 1]
  return (
    <>
      <h1 className="sr-only">{t.siteTitle}</h1>
      <Ad place="home_top" language={language} />
      {home.lead ? (
        <Top home={home} lead={home.lead} language={language} />
      ) : (
        <Notice title={t.emptyTitle} text={t.emptyText} />
      )}
      {home.blocks.map((block, index) => {
        switch (block.kind) {
          case 'latest':
            return <Latest key={index} cards={block.cards} language={language} />
          case 'section':
            return (
              <Fragment key={index}>
                <SectionBlock block={block} turn={turn++} language={language} />
                {block === adAfter && (
                  <Ad place="home_middle" language={language} className="mt-12 lg:mt-16" />
                )}
              </Fragment>
            )
          case 'ground_reports':
            return <GroundReports key={index} cards={block.cards} language={language} />
          case 'opinion':
            return <Opinion key={index} cards={block.cards} language={language} />
          case 'videos':
            return <Videos key={index} cards={block.cards} language={language} />
          case 'sponsored':
            return <Sponsored key={index} cards={block.cards} language={language} />
          case 'most_read':
            return <MostRead key={index} cards={block.cards} language={language} />
          case 'sign_up':
            return (
              <Fragment key={index}>
                {shell.whatsapp && <WhatsApp link={shell.whatsapp} language={language} />}
                <div className="wrap mt-12 empty:hidden">
                  <NewsletterBox language={language} />
                </div>
              </Fragment>
            )
        }
      })}
    </>
  )
}

function Top({ home, lead, language }: Props & { home: Home; lead: Card }) {
  return (
    <div className="wrap grid gap-x-8 pt-5 lg:grid-cols-12 lg:pt-8">
      <div className="lg:border-line lg:col-span-8 lg:border-r lg:pr-8">
        <article>
          {lead.picture && (
            <div className="-mx-4 mb-4 md:mx-0 lg:mb-5">
              <PhotoLink
                card={lead}
                first
                sizes="(width >= 80rem) 810px, (width >= 64rem) 62vw, 100vw"
              />
            </div>
          )}
          <Kicker card={lead} language={language} />
          <h2 className="text-lead mt-1 text-balance">
            <HeadlineLink card={lead} />
          </h2>
          {lead.summary && <p className="text-soft mt-3 max-w-[62ch]">{lead.summary}</p>}
          <Byline card={lead} language={language} />
        </article>
        {home.related.length > 0 && (
          <ul className="border-line mt-5 grid gap-x-8 border-t md:grid-cols-2">
            {home.related.map((card) => (
              <li key={card.id} className="border-line border-b py-5 md:border-b-0">
                <RowCard card={card} language={language} hideSection />
              </li>
            ))}
          </ul>
        )}
      </div>
      <ul className="divide-line divide-y lg:col-span-4">
        {home.secondary.map((card, index) => (
          <li key={card.id} className={index === 0 ? 'py-5 lg:pt-0' : 'py-5'}>
            {index === 0 ? (
              <>
                <div className="hidden lg:block">
                  <TallCard card={card} language={language} shape="wide" sizes="390px" />
                </div>
                <div className="lg:hidden">
                  <RowCard card={card} language={language} />
                </div>
              </>
            ) : (
              <RowCard card={card} language={language} />
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Byline({ card, language }: Props & { card: Card }) {
  return (
    <p className="text-small text-soft mt-3 flex flex-wrap gap-x-3">
      {card.writers.length > 0 && (
        <span className="text-ink">{card.writers.map((writer) => writer.name).join(', ')}</span>
      )}
      {card.time && <time dateTime={card.time}>{storyTime(card.time, language)}</time>}
    </p>
  )
}

const Block = ({ children }: { children: ReactNode }) => (
  <section className="wrap mt-12 lg:mt-16">{children}</section>
)

/** Newest stories with small photos, beside the ad box and the readers' support box. */
function Latest({ cards, language }: Props & { cards: Card[] }) {
  return (
    <section className="border-line bg-paper mt-10 border-y py-8 lg:mt-12">
      <div className="wrap grid gap-x-10 gap-y-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <BlockTitle title={TEXT[language].latest} language={language} />
          <ol className="-mt-2 gap-x-8 md:columns-2">
            {cards.map((card, index) => (
              <li
                key={card.id}
                className={`border-line break-inside-avoid border-b py-4 ${index >= 6 ? 'max-md:hidden' : ''}`}
              >
                <RowCard card={card} language={language} />
              </li>
            ))}
          </ol>
        </div>
        <div className="space-y-6 lg:col-span-4">
          <Ad place="home_side" language={language} className="bg-page" />
          <SupportBox language={language} className="bg-page" />
        </div>
      </div>
    </section>
  )
}

type SectionProps = { block: Extract<HomeBlock, { kind: 'section' }>; language: Language }

function SectionBlock({ block, turn, language }: SectionProps & { turn: number }) {
  const { section, districts, cards } = block
  const Layout = districts.length ? MainLayout : LAYOUTS[turn % LAYOUTS.length]
  return (
    <Block>
      <BlockTitle
        title={section.name}
        href={sectionPath(section.slug, language)}
        language={language}
      />
      {districts.length > 0 && (
        <nav aria-label={`${section.name}: ${TEXT[language].districts}`} className="-mt-3 mb-5">
          <ul className="flex flex-wrap gap-x-6">
            {districts.map(({ slug, name }) => (
              <li key={slug}>
                <Link
                  href={districtPath(section.slug, slug, language)}
                  prefetch={false}
                  className="strong text-ui hover:text-accent flex min-h-11 items-center"
                >
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <Layout cards={cards} language={language} />
    </Block>
  )
}

type LayoutProps = { cards: Card[]; language: Language }

/** Bihar: the home region gets the most room. */
function MainLayout({ cards: [first, ...rest], language }: LayoutProps) {
  return (
    <div className="grid gap-x-8 lg:grid-cols-12">
      <div className="lg:col-span-6">
        <TallCard
          card={first}
          language={language}
          hideSection
          shape="wide"
          size="text-h1"
          sizes="(width >= 64rem) 600px, 92vw"
          summary
        />
      </div>
      <ul className="border-line divide-line mt-5 divide-y border-t lg:col-span-6 lg:mt-0 lg:grid lg:grid-cols-2 lg:gap-x-8 lg:divide-y-0 lg:border-t-0">
        {rest.map((card, index) => (
          <li
            key={card.id}
            className={`border-line py-4 lg:border-b ${index < 2 ? 'lg:pt-0' : ''} ${index >= 4 ? 'lg:border-b-0' : ''}`}
          >
            {index < 2 ? (
              <>
                <div className="hidden lg:block">
                  <TallCard card={card} language={language} hideSection size="text-h4" />
                </div>
                <div className="lg:hidden">
                  <RowCard card={card} language={language} hideSection />
                </div>
              </>
            ) : (
              <RowCard card={card} language={language} hideSection />
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** One story with a photo beside four in a list. */
function FeatureLayout({ cards: [first, ...rest], language }: LayoutProps) {
  return (
    <div className="grid gap-x-10 lg:grid-cols-12">
      <article className="lg:col-span-7">
        <PhotoLink card={first} sizes="(width >= 64rem) 710px, 92vw" className="mb-4" />
        <Kicker card={first} language={language} hideSection />
        <h3 className="text-h1">
          <HeadlineLink card={first} />
        </h3>
        <Time card={first} language={language} className="mt-2" />
      </article>
      <ul className="divide-line border-line mt-5 divide-y border-t lg:col-span-5 lg:mt-0 lg:border-t-0">
        {rest.map((card, index) => (
          <li key={card.id} className={index === 0 ? 'py-4 lg:pt-0' : 'py-4'}>
            <RowCard card={card} language={language} hideSection />
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Mostly words: a large headline and summary, a photo, and two short columns. */
function TextLayout({ cards: [first, ...rest], language }: LayoutProps) {
  return (
    <>
      <article className="grid gap-x-10 gap-y-3 md:grid-cols-2 lg:grid-cols-12">
        <div className="md:order-last lg:col-span-5">
          <PhotoLink
            card={first}
            shape="classic"
            sizes="(width >= 64rem) 500px, (width >= 48rem) 45vw, 92vw"
          />
        </div>
        <div className="lg:col-span-7">
          <Kicker card={first} language={language} hideSection />
          <h3 className="text-h1 lg:text-[2.25rem]">
            <HeadlineLink card={first} />
          </h3>
          {first.summary && (
            <p className="text-soft mt-3 line-clamp-4 max-w-[60ch]">{first.summary}</p>
          )}
          <Time card={first} language={language} className="mt-2" />
        </div>
      </article>
      <ul className="border-line divide-line mt-6 grid gap-x-8 divide-y border-t md:grid-cols-2 md:divide-y-0 lg:grid-cols-4">
        {rest.map((card) => (
          <li key={card.id} className="py-4">
            <RowCard card={card} language={language} hideSection photo={false} />
          </li>
        ))}
      </ul>
    </>
  )
}

/** Equal columns with photos. */
function ColumnsLayout({ cards, language }: LayoutProps) {
  return (
    <ul className="divide-line grid gap-x-8 divide-y md:grid-cols-2 md:gap-y-8 md:divide-y-0 lg:grid-cols-4">
      {cards.slice(0, 4).map((card) => (
        <li key={card.id} className="py-4 first:pt-0 md:py-0">
          <div className="hidden md:block">
            <TallCard card={card} language={language} hideSection />
          </div>
          <div className="md:hidden">
            <RowCard card={card} language={language} hideSection />
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Two larger stories, then the rest as lines. */
function PairLayout({ cards, language }: LayoutProps) {
  return (
    <div className="grid gap-x-8 gap-y-6 md:grid-cols-2 lg:grid-cols-12">
      {cards.slice(0, 2).map((card) => (
        <div key={card.id} className="lg:col-span-4">
          <TallCard
            card={card}
            language={language}
            hideSection
            shape="wide"
            sizes="(width >= 64rem) 400px, (width >= 48rem) 45vw, 92vw"
          />
        </div>
      ))}
      <ul className="divide-line border-line divide-y border-t md:col-span-2 lg:border-line lg:col-span-4 lg:border-t-0 lg:border-l lg:pl-8">
        {cards.slice(2).map((card, index) => (
          <li key={card.id} className={index === 0 ? 'py-4 lg:pt-0' : 'py-4'}>
            <RowCard card={card} language={language} hideSection />
          </li>
        ))}
      </ul>
    </div>
  )
}

const LAYOUTS = [PairLayout, FeatureLayout, TextLayout, ColumnsLayout]

function GroundReports({ cards: [first, ...rest], language }: LayoutProps) {
  return (
    <Block>
      <BlockTitle title={TEXT[language].groundReports} language={language} />
      <article className="bg-paper grid lg:grid-cols-12">
        <div className="lg:col-span-8">
          <PhotoLink card={first} sizes="(width >= 64rem) 820px, 92vw" />
        </div>
        <div className="p-5 lg:col-span-4 lg:self-end lg:p-8">
          <h3 className="text-h1">
            <HeadlineLink card={first} />
          </h3>
          {first.summary && <p className="text-soft mt-3 line-clamp-4">{first.summary}</p>}
          <Byline card={first} language={language} />
        </div>
      </article>
      {rest.length > 0 && (
        <ul className="mt-6 grid gap-x-8 gap-y-6 md:grid-cols-2">
          {rest.map((card) => (
            <li key={card.id}>
              <RowCard card={card} language={language} />
            </li>
          ))}
        </ul>
      )}
    </Block>
  )
}

/** The writer comes first: name and face, then the headline. */
function Opinion({ cards, language }: LayoutProps) {
  return (
    <Block>
      <BlockTitle
        title={TEXT[language].opinion}
        href={sectionPath('opinion', language)}
        language={language}
      />
      <ul className="divide-line grid gap-x-8 divide-y md:grid-cols-2 md:gap-y-8 md:divide-y-0 lg:grid-cols-4">
        {cards.map((card) => {
          const writer = card.writers[0]
          return (
            <li key={card.id} className="py-5 first:pt-0 md:py-0">
              <article>
                {writer && (
                  <div className="mb-3 flex min-h-14 items-center gap-3">
                    {writer.photo && (
                      <Photo
                        picture={{ ...writer.photo, alt: '' }}
                        shape="square"
                        sizes="56px"
                        className="w-14 shrink-0"
                      />
                    )}
                    <p className="strong text-ui">{writer.name}</p>
                  </div>
                )}
                <h3 className="text-h3">
                  <HeadlineLink card={card} />
                </h3>
                <Time card={card} language={language} className="mt-2" />
              </article>
            </li>
          )
        })}
      </ul>
    </Block>
  )
}

/** One player and a row of smaller videos. Pressing a small one opens its story. */
function Videos({ cards: [first, ...rest], language }: LayoutProps) {
  const t = TEXT[language]
  return (
    <section className="border-line bg-paper mt-12 border-y py-8 lg:mt-16 lg:py-10">
      <div className="wrap">
        <BlockTitle title={t.videos} href={sectionPath('video', language)} language={language} />
        <article className="grid items-center gap-x-10 gap-y-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            {first.videoId && (
              <VideoPlayer id={first.videoId} title={first.headline} label={t.playVideo}>
                {first.picture && (
                  <Photo
                    picture={{ ...first.picture, alt: '' }}
                    sizes="(width >= 64rem) 720px, 92vw"
                  />
                )}
              </VideoPlayer>
            )}
          </div>
          <div className="lg:col-span-5">
            <h3 className="text-h1">
              <HeadlineLink card={first} />
            </h3>
            {first.summary && <p className="text-soft mt-3 line-clamp-4">{first.summary}</p>}
            <Time card={first} language={language} className="mt-2" />
          </div>
        </article>
        {rest.length > 0 && (
          <ul className="divide-line border-line mt-6 grid gap-x-8 divide-y border-t md:grid-cols-2 md:gap-y-6 md:divide-y-0 md:pt-6 lg:grid-cols-4">
            {rest.map((card) => (
              <li key={card.id} className="py-4 md:py-0">
                <div className="hidden md:block">
                  <TallCard
                    card={card}
                    language={language}
                    hideSection
                    shape="wide"
                    size="text-h4"
                  />
                </div>
                <div className="md:hidden">
                  <RowCard card={card} language={language} hideSection />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

/** Paid stories, all in one place and clearly named. */
function Sponsored({ cards, language }: LayoutProps) {
  const t = TEXT[language]
  return (
    <Block>
      <BlockTitle title={t.sponsored} language={language} />
      <p className="text-small text-soft -mt-3 mb-5">{t.sponsoredNote}</p>
      <ColumnsLayout cards={cards} language={language} />
    </Block>
  )
}

/** Our own count of the last seven days. The number shows the place in the list. */
function MostRead({ cards, language }: LayoutProps) {
  return (
    <Block>
      <BlockTitle title={TEXT[language].mostRead} language={language} />
      <ol className="grid gap-x-8 gap-y-5 md:grid-cols-2 lg:grid-cols-5">
        {cards.map((card, index) => (
          <li key={card.id} className="flex gap-4 lg:block">
            <span
              aria-hidden="true"
              className="text-accent w-8 shrink-0 font-serif text-[2.25rem] leading-none font-semibold"
            >
              {index + 1}
            </span>
            <div className="lg:mt-3">
              <Kicker card={card} language={language} />
              <h3 className="text-h4">
                <HeadlineLink card={card} />
              </h3>
            </div>
          </li>
        ))}
      </ol>
    </Block>
  )
}

function WhatsApp({ link, language }: Props & { link: string }) {
  const t = TEXT[language]
  return (
    <Block>
      <div className="border-accent bg-paper flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-l-4 p-6">
        <p className="text-h3 font-serif font-semibold">{t.whatsappText}</p>
        <a href={link} className={buttonStyle}>
          {t.whatsapp}
        </a>
      </div>
    </Block>
  )
}
