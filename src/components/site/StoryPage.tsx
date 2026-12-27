import Link from 'next/link'

import { sectionPath, districtPath } from '@/lib/paths'
import { clock, fullTime, storyTime } from '@/lib/time'
import type { Card } from '@/site/cards'
import type { LiveUpdate, Story } from '@/site/story'
import { TEXT, type Language } from '@/site/text'
import { Ad } from './Ad'
import { BlockTitle } from './BlockTitle'
import { RowCard, TallCard } from './cards'
import { LiveRefresh } from './LiveRefresh'
import { Photo } from './Photo'
import { Caption, Figure, StoryBody } from './StoryBody'
import { CopyLink, ReadingLine, TextSize } from './StoryTools'
import { SupportBox } from './SupportBox'

/** The ad inside a story waits until the reader is well into it. */
const PARTS_BEFORE_AD = 4
const PARTS_NEEDED_FOR_AD = 7

export function StoryPage({
  story,
  url,
  related,
  newest,
}: {
  story: Story
  url: string
  related: Card[]
  newest: Card[]
}) {
  const { language, card, body, updates } = story
  const t = TEXT[language]
  // A paid story carries no other ads, so nobody confuses the two.
  const hasAds = card.label !== 'sponsored'
  const cut = hasAds && body.length >= PARTS_NEEDED_FOR_AD ? PARTS_BEFORE_AD : body.length
  const isLive = card.label === 'live'

  return (
    <>
      <ReadingLine story="story" />
      {isLive && <LiveRefresh />}
      {hasAds && <Ad place="article_top" language={language} />}
      <div className="wrap grid justify-center gap-x-14 pt-3 lg:grid-cols-[minmax(0,42.5rem)_minmax(0,24rem)] lg:pt-5">
        <article id="story" className="min-w-0">
          <StoryHead story={story} url={url} />
          <div className="text-story mt-6">
            <StoryBody nodes={body.slice(0, cut)} language={language} />
            {hasAds && <Ad place="article_middle" language={language} className="my-8" />}
            <StoryBody nodes={body.slice(cut)} language={language} />
            {updates.length > 0 && <Updates updates={updates} language={language} />}
          </div>
          <StoryEnd story={story} />
          {hasAds && <SupportBox language={language} className="mt-10" />}
        </article>

        <aside aria-label={t.latest} className="mt-12 min-w-0 lg:mt-10">
          {newest.length > 0 && (
            <>
              <BlockTitle title={t.latest} language={language} />
              <ol className="divide-line -mt-2 divide-y">
                {newest.map((item) => (
                  <li key={item.id} className="py-4">
                    <RowCard card={item} language={language} />
                  </li>
                ))}
              </ol>
            </>
          )}
          {hasAds && (
            <div className="sticky top-16 mt-8 hidden lg:block">
              <Ad place="article_side" language={language} />
            </div>
          )}
        </aside>
      </div>

      {hasAds && <Ad place="article_end" language={language} className="mt-12" />}
      {related.length > 0 && (
        <section className="wrap mt-12">
          <BlockTitle title={t.related} language={language} />
          <ul className="divide-line grid gap-x-8 divide-y md:grid-cols-2 md:gap-y-8 md:divide-y-0 lg:grid-cols-3">
            {related.map((item) => (
              <li key={item.id} className="py-4 first:pt-0 md:py-0">
                <div className="hidden md:block">
                  <TallCard
                    card={item}
                    language={language}
                    shape="wide"
                    sizes="(width >= 64rem) 390px, 45vw"
                  />
                </div>
                <div className="md:hidden">
                  <RowCard card={item} language={language} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

function StoryHead({ story, url }: { story: Story; url: string }) {
  const { card, language, district, authors, lead } = story
  const t = TEXT[language]
  const special = t.labels[card.label]
  const note = t.labelNotes[card.label]
  const crumbs = [
    { name: t.home, href: language === 'hi' ? '/' : '/en/' },
    ...(card.section ? [{ name: card.section.name, href: sectionPath(card.section.slug) }] : []),
    ...(card.section && district
      ? [{ name: district.name, href: districtPath(card.section.slug, district.slug) }]
      : []),
  ]
  const faces = authors.filter((author) => author.photo)

  return (
    <header>
      <nav aria-label={t.breadcrumb}>
        <ol className="text-small text-soft flex flex-wrap items-center">
          {crumbs.map(({ name, href }, index) => (
            <li key={href} className="flex items-center">
              {index > 0 && (
                <span aria-hidden="true" className="px-2">
                  /
                </span>
              )}
              <Link
                href={href}
                prefetch={false}
                className="hover:text-accent flex min-h-11 items-center hover:underline"
              >
                {name}
              </Link>
            </li>
          ))}
        </ol>
      </nav>

      {special && (
        <p className="bg-accent text-on-accent strong text-small mb-2 inline-flex items-center gap-2 px-3 py-0.5">
          {card.label === 'live' && (
            <span className="bg-on-accent size-2 rounded-full" aria-hidden="true" />
          )}
          {special}
        </p>
      )}
      {note && <p className="border-accent bg-paper text-ui mb-4 border-l-4 px-4 py-3">{note}</p>}
      <h1 className="text-title">{story.headline}</h1>
      {card.summary && <p className="text-soft text-h3 mt-3 font-sans">{card.summary}</p>}

      <div className="mt-5 flex items-center gap-3">
        {faces.slice(0, 2).map((author) => (
          <Photo
            key={author.href}
            picture={{ ...author.photo!, alt: '' }}
            shape="square"
            sizes="48px"
            className="w-12 shrink-0"
          />
        ))}
        <div className="text-ui">
          {authors.length > 0 && (
            <p>
              <span className="sr-only">{t.by}: </span>
              {authors.map((author, index) => (
                <span key={author.href}>
                  {index > 0 && ', '}
                  <Link
                    href={author.href}
                    prefetch={false}
                    className="strong hover:text-accent inline-block py-1 underline-offset-4 hover:underline"
                  >
                    {author.name}
                  </Link>
                  {author.jobTitle && <span className="text-soft">, {author.jobTitle}</span>}
                </span>
              ))}
            </p>
          )}
          <p className="text-small text-soft flex flex-wrap gap-x-4">
            {card.time && (
              <span>
                {t.published}: <time dateTime={card.time}>{fullTime(card.time, language)}</time>
              </span>
            )}
            {story.updatedAt && (
              <span className="text-ink">
                {t.updated}:{' '}
                <time dateTime={story.updatedAt}>{fullTime(story.updatedAt, language)}</time>
              </span>
            )}
            <span>{t.minutes(story.minutes)}</span>
          </p>
        </div>
      </div>

      <Share story={story} url={url} />
      {story.translation && (
        <p className="mt-3">
          <Link
            href={story.translation}
            prefetch={false}
            lang={language === 'hi' ? 'en' : 'hi'}
            hrefLang={language === 'hi' ? 'en' : 'hi'}
            className="link text-ui font-system inline-flex min-h-11 items-center"
          >
            {t.otherVersion}
          </Link>
        </p>
      )}
      {lead && (
        <div className="mt-5 max-md:-mx-4 max-md:[&_figcaption]:mx-4">
          <Figure shot={lead} first sizes="(width >= 48rem) 680px, 100vw" />
        </div>
      )}
    </header>
  )
}

/** Plain links, so sharing works without any code from WhatsApp, Facebook or X. */
function Share({ story, url }: { story: Story; url: string }) {
  const t = TEXT[story.language]
  const [link, title] = [encodeURIComponent(url), encodeURIComponent(story.headline)]
  const others = [
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${link}`],
    ['X', `https://x.com/intent/post?text=${title}&url=${link}`],
  ]
  return (
    <div className="border-line mt-5 flex flex-wrap items-center justify-between gap-3 border-y py-3 print:hidden">
      <ul aria-label={t.share} className="text-ui flex flex-wrap gap-2">
        <li>
          <a
            href={`https://wa.me/?text=${title}%0A${link}`}
            rel="noopener"
            target="_blank"
            className="bg-accent text-on-accent strong flex min-h-11 items-center px-4"
          >
            WhatsApp
          </a>
        </li>
        {others.map(([name, href]) => (
          <li key={name}>
            <a
              href={href}
              rel="noopener"
              target="_blank"
              className="border-line hover:border-accent flex min-h-11 items-center border px-4"
            >
              {name}
            </a>
          </li>
        ))}
        <li>
          <CopyLink url={url} label={t.copyLink} done={t.linkCopied} />
        </li>
      </ul>
      <TextSize label={t.textSize} names={t.textSizes} />
    </div>
  )
}

/** Newest first. Each update has its own address, so it can be shared. */
function Updates({ updates, language }: { updates: LiveUpdate[]; language: Language }) {
  const t = TEXT[language]
  const key = updates.filter((update) => update.isKey)
  return (
    <>
      {key.length > 0 && (
        <section className="border-accent bg-paper mt-8 border-t-4 p-5">
          <h2 className="text-h3">{t.keyUpdates}</h2>
          <ul className="mt-2 list-disc pl-5">
            {key.map((update) => (
              <li key={update.id}>
                <a href={`#${update.id}`} className="headline-link inline-block py-1">
                  {update.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="mt-10">
        <BlockTitle title={t.liveUpdates} language={language} />
        <ol className="border-line border-l-2">
          {updates.map((update) => (
            <li
              key={update.id}
              id={update.id}
              className="before:bg-accent target:bg-paper relative scroll-mt-20 pb-8 pl-6 before:absolute before:top-2.5 before:-left-[7px] before:size-3"
            >
              <p className="text-small text-accent strong">
                <time dateTime={update.time}>
                  {clock(update.time, language)}
                  <span className="text-soft font-sans font-normal">
                    {' '}
                    · {storyDay(update.time, language)}
                  </span>
                </time>
              </p>
              <h3 className="text-h3 mt-1">{update.title}</h3>
              {update.text && <p className="mt-2 whitespace-pre-line">{update.text}</p>}
              {update.shot && (
                <figure className="mt-4">
                  <Photo picture={update.shot.picture} sizes="(width >= 48rem) 650px, 90vw" />
                  <Caption {...update.shot} />
                </figure>
              )}
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}

const storyDay = (time: string, language: Language) => fullTime(time, language).split(',')[0]

function StoryEnd({ story }: { story: Story }) {
  const t = TEXT[story.language]
  const { sources, corrections, topics, authors, language } = story
  const profiles = authors.filter((author) => author.bio || author.photo)
  return (
    <footer className="mt-10 space-y-8">
      {sources.length > 0 && (
        <section>
          <h2 className="text-h4">{t.sources}</h2>
          <ul className="text-ui mt-2 list-disc space-y-1 pl-5">
            {sources.map((source, index) => (
              <li key={index}>
                {source.url ? (
                  <a href={source.url} rel="noopener nofollow" className="link">
                    {source.name}
                  </a>
                ) : (
                  source.name
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {corrections.length > 0 && (
        <section className="border-accent bg-paper border-l-4 p-5">
          <h2 className="text-h4">{t.corrections}</h2>
          <ul className="text-ui mt-2 space-y-2">
            {corrections.map((note, index) => (
              <li key={index}>
                {note.date && (
                  <time dateTime={note.date} className="strong">
                    {storyTime(note.date, language)}:{' '}
                  </time>
                )}
                {note.text}
              </li>
            ))}
          </ul>
        </section>
      )}
      {topics.length > 0 && (
        <nav aria-label={t.topics}>
          <ul className="flex flex-wrap gap-2">
            {topics.map(({ name, href }) => (
              <li key={href}>
                <Link
                  href={href}
                  prefetch={false}
                  className="border-line hover:border-accent hover:text-accent text-ui flex min-h-11 items-center border px-4"
                >
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {profiles.map((author) => (
        <section key={author.href} className="border-line flex gap-4 border-y py-5">
          {author.photo && (
            <Photo
              picture={{ ...author.photo, alt: '' }}
              shape="square"
              sizes="80px"
              className="w-20 shrink-0"
            />
          )}
          <div>
            <h2 className="text-h4">
              <span className="sr-only">{t.aboutWriter}: </span>
              <Link href={author.href} prefetch={false} className="headline-link">
                {author.name}
              </Link>
            </h2>
            {author.jobTitle && <p className="text-small text-soft">{author.jobTitle}</p>}
            {author.bio && <p className="text-ui mt-2">{author.bio}</p>}
          </div>
        </section>
      ))}
    </footer>
  )
}
