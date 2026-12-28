import Link from 'next/link'

import { districtPath, homePath } from '@/lib/paths'
import { clock, fullTime, storyTime } from '@/lib/time'
import type { Card, Picture } from '@/site/cards'
import { breakBefore, type LiveUpdate, type Story } from '@/site/story'
import { TEXT, type Language } from '@/site/text'
import { Ad } from './Ad'
import { AlsoRead } from './AlsoRead'
import { BlockTitle } from './BlockTitle'
import { CardList, Face, HorizontalCard, LiveChip, StandardCard } from './cards'
import { Crumbs } from './Crumbs'
import { Chips } from './Header'
import { SOCIAL_ICONS } from './icons'
import { Listen } from './Listen'
import { LiveRefresh } from './LiveRefresh'
import { quietButton } from './Notice'
import { Photo } from './Photo'
import { SaveButton } from './SaveButton'
import { Caption, Figure, StoryBody } from './StoryBody'
import { CopyLink, ReadingLine, TextSize } from './StoryTools'
import { SupportBox } from './SupportBox'

/** The ad inside a story waits until the reader is well into it. */
const PARTS_BEFORE_AD = 4
const PARTS_NEEDED_FOR_AD = 7
/** "Read this too" stands further down, and only in stories that are long enough for both. */
const PARTS_BEFORE_LINK = 7
const PARTS_NEEDED_FOR_LINK = 10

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
  const cut =
    hasAds && body.length >= PARTS_NEEDED_FOR_AD ? breakBefore(body, PARTS_BEFORE_AD) : body.length
  const isLive = card.label === 'live'
  const isGround = card.label === 'ground_report'
  // A small photo would look blurred over the whole width. Then the page stays as usual.
  const opening = isGround && story.lead && isWide(story.lead.picture) ? story.lead : null
  const blocks = body.map((node) => (node.type === 'block' ? (node.fields as object) : null))
  const inBody = {
    language,
    largeQuotes: isGround,
    mainGallery: blocks.find((fields) => fields && 'images' in fields),
  }
  // An editor may already have put a link into the text. Then we add no second one.
  const hasOwnLink = body.some(
    (node) =>
      node.type === 'block' && (node.fields as { blockType?: string }).blockType === 'relatedStory',
  )
  const needsLink = hasAds && !hasOwnLink && body.length >= PARTS_NEEDED_FOR_LINK
  const linkAt = breakBefore(body, PARTS_BEFORE_LINK)
  const [inside, others] = needsLink ? [related[0], related.slice(1)] : [undefined, related]
  const below = others.slice(0, 4)
  const more = others.slice(4).filter((item) => item.section?.slug === card.section?.slug)

  return (
    <>
      <ReadingLine story="story" />
      {isLive && <LiveRefresh />}
      {hasAds && <Ad place="article_top" language={language} />}
      {opening && (
        <div className="wrap mb-2 pt-4 max-md:px-0 max-md:pt-0 max-md:[&_figcaption]:mx-4 lg:pt-6">
          <figure>
            <Photo
              picture={opening.picture}
              sizes="(width >= 80rem) 1232px, 100vw"
              first
              className="md:rounded-card md:aspect-21/9"
            />
            <Caption {...opening} />
          </figure>
        </div>
      )}
      <div className="wrap grid justify-center gap-x-14 pt-2 lg:grid-cols-[minmax(0,42.5rem)_minmax(0,21rem)] lg:pt-4">
        <article id="story" className="min-w-0">
          <StoryHead story={opening ? { ...story, lead: null } : story} url={url} />
          <div data-voice="" className="text-story mt-7">
            <StoryBody nodes={body.slice(0, cut)} {...inBody} />
            {hasAds && (
              <Ad place="article_middle" language={language} className="rounded-card my-8" />
            )}
            {inside ? (
              <>
                <StoryBody nodes={body.slice(cut, linkAt)} {...inBody} />
                <AlsoRead card={inside} language={language} />
                <StoryBody nodes={body.slice(linkAt)} {...inBody} />
              </>
            ) : (
              <StoryBody nodes={body.slice(cut)} {...inBody} />
            )}
            {updates.length > 0 && <Updates updates={updates} language={language} />}
          </div>
          <StoryEnd story={story} />
          {hasAds && <SupportBox language={language} className="mt-9" />}
        </article>

        <aside aria-label={t.latest} className="mt-12 min-w-0 lg:mt-12">
          {newest.length > 0 && (
            <>
              <BlockTitle title={t.latest} language={language} />
              <CardList cards={newest} as="ol">
                {(item) => <HorizontalCard card={item} language={language} />}
              </CardList>
            </>
          )}
          {hasAds && (
            <div className="sticky top-20 mt-8 hidden lg:block">
              <Ad place="article_side" language={language} className="rounded-card" />
            </div>
          )}
        </aside>
      </div>

      {hasAds && <Ad place="article_end" language={language} className="mt-12" />}
      {below.length > 0 && (
        <section className="wrap mt-9 lg:mt-14 print:hidden">
          <BlockTitle title={t.related} language={language} />
          <ul className="grid gap-4 md:grid-cols-2 md:gap-6 lg:grid-cols-4">
            {below.map((item) => (
              <li key={item.id}>
                <StandardCard card={item} language={language} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {more.length > 0 && card.section && (
        <section className="wrap mt-9 lg:mt-14 print:hidden">
          <BlockTitle
            title={t.moreFrom(card.section.name)}
            href={card.section.href}
            language={language}
          />
          <ul className="grid gap-x-8 gap-y-5 md:grid-cols-2 lg:grid-cols-3">
            {more.map((item) => (
              <li key={item.id}>
                <HorizontalCard card={item} language={language} hideSection />
              </li>
            ))}
          </ul>
        </section>
      )}
      <PhoneShare story={story} url={url} />
    </>
  )
}

/** Large enough for the whole width of a computer, and lying, not standing. */
const isWide = ({ width, height }: Picture) => width >= 1200 && width > height

/** On phones: a slim bar at the bottom. The page keeps room for it, so it covers no text. */
function PhoneShare({ story, url }: { story: Story; url: string }) {
  const t = TEXT[story.language]
  const WhatsApp = SOCIAL_ICONS.WhatsApp
  return (
    <div className="h-14 lg:hidden print:hidden">
      <div className="border-line bg-page fixed inset-x-0 bottom-0 z-10 border-t pb-[env(safe-area-inset-bottom)]">
        <div className="flex h-14 items-center gap-2 px-4">
          <a
            href={shareLinks(story, url).whatsapp}
            rel="noopener"
            target="_blank"
            className="strong text-ui rounded-card flex min-h-11 grow items-center justify-center gap-2 bg-[#0b7a3e] text-white"
          >
            <WhatsApp className="size-5" /> WhatsApp
          </a>
          <CopyLink url={url} label={t.copyLink} done={t.linkCopied} />
        </div>
      </div>
    </div>
  )
}

function shareLinks(story: Story, url: string) {
  const [link, title] = [encodeURIComponent(url), encodeURIComponent(story.headline)]
  return {
    whatsapp: `https://wa.me/?text=${title}%0A${link}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${link}`,
    x: `https://x.com/intent/post?text=${title}&url=${link}`,
  }
}

/** Home / section / district */
export function storyCrumbs({ card, language, district }: Story) {
  const t = TEXT[language]
  return [
    { name: t.home, href: homePath(language) },
    ...(card.section ? [{ name: card.section.name, href: card.section.href }] : []),
    ...(card.section && district
      ? [{ name: district.name, href: districtPath(card.section.slug, district.slug, language) }]
      : []),
  ]
}

function StoryHead({ story, url }: { story: Story; url: string }) {
  const { card, language, authors, lead } = story
  const t = TEXT[language]
  const special = t.labels[card.label]
  const note = t.labelNotes[card.label]
  const isPaid = card.label === 'sponsored' || card.label === 'press_release'

  return (
    <header>
      <Crumbs crumbs={storyCrumbs(story)} language={language} />

      {card.label === 'live' ? (
        <div className="mb-2">
          <LiveChip text={special} />
        </div>
      ) : (
        special && (
          <p
            className={`strong text-small mb-2 ${isPaid ? 'text-soft inline-flex rounded-[4px] border border-current px-2 py-0.5' : 'text-accent'}`}
          >
            {special}
          </p>
        )
      )}
      {note && (
        <p className="border-line bg-paper rounded-card text-ui mb-4 border px-4 py-3">{note}</p>
      )}
      <h1 data-voice="" className="text-title">
        {story.headline}
      </h1>
      {card.summary && (
        <p data-voice="" className="text-soft mt-3 text-[1.125rem] md:text-[1.25rem]">
          {card.summary}
        </p>
      )}

      <div className="mt-5 flex items-center gap-3">
        <span className="flex -space-x-3">
          {authors.slice(0, 2).map((author) => (
            <Face
              key={author.href}
              photo={author.photo}
              sizes="48px"
              className="ring-page size-12 ring-2"
            />
          ))}
        </span>
        <div className="text-ui min-w-0">
          {authors.length > 0 && (
            <p>
              <span className="sr-only">{t.by}: </span>
              {authors.map((author, index) => (
                <span key={author.href}>
                  {index > 0 && ', '}
                  <Link
                    href={author.href}
                    prefetch={false}
                    className="strong hover:text-accent inline-block py-0.5 underline-offset-4 hover:underline"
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
        <div className="mt-6 max-md:-mx-4 max-md:[&_figcaption]:mx-4 md:[&_picture]:rounded-card">
          <Figure shot={lead} first sizes="(width >= 48rem) 680px, 100vw" />
        </div>
      )}
    </header>
  )
}

/** Plain links, so sharing works without any code from WhatsApp, Facebook or X. */
function Share({ story, url }: { story: Story; url: string }) {
  const t = TEXT[story.language]
  const links = shareLinks(story, url)
  const { WhatsApp, Facebook, X } = SOCIAL_ICONS
  const others = [
    { name: 'Facebook', href: links.facebook, Icon: Facebook, color: 'text-[#0866ff]' },
    { name: 'X', href: links.x, Icon: X, color: '' },
  ]
  return (
    <>
      <div className="border-line mt-5 flex flex-wrap items-center justify-between gap-2 border-y py-3 print:hidden">
        <ul aria-label={t.share} className="flex flex-wrap gap-2">
          <li>
            <a
              href={links.whatsapp}
              rel="noopener"
              target="_blank"
              className="strong text-ui rounded-card flex min-h-11 items-center gap-2 bg-[#0b7a3e] px-3 text-white md:px-4 hover:opacity-90"
            >
              <WhatsApp className="size-5" /> <span className="max-md:sr-only">WhatsApp</span>
            </a>
          </li>
          {others.map(({ name, href, Icon, color }) => (
            <li key={name}>
              <a
                href={href}
                rel="noopener"
                target="_blank"
                aria-label={name}
                className={`${quietButton} w-11 px-0!`}
              >
                <Icon className={`size-5 ${color}`} />
              </a>
            </li>
          ))}
          <li className="max-md:hidden">
            <CopyLink url={url} label={t.copyLink} done={t.linkCopied} />
          </li>
        </ul>
        <TextSize label={t.textSize} names={t.textSizes} />
      </div>
      {/* The save button keeps this row open, so nothing moves when the voice is found. */}
      <div className="border-line flex flex-wrap items-center gap-2 border-b py-3 print:hidden">
        <SaveButton
          id={story.card.id}
          label={t.save}
          headline={story.headline}
          text={t.save}
          className={quietButton}
        />
        <Listen
          story="story"
          language={story.language}
          labels={{
            listen: t.listen,
            pause: t.listenPause,
            go: t.listenGo,
            speed: t.listenSpeed,
            speeds: t.listenSpeeds,
          }}
        />
      </div>
    </>
  )
}

/** Newest first. Each update has its own address, so it can be shared. */
function Updates({ updates, language }: { updates: LiveUpdate[]; language: Language }) {
  const t = TEXT[language]
  const key = updates.filter((update) => update.isKey)
  return (
    <>
      {key.length > 0 && (
        <section className="border-line bg-paper rounded-card border-t-live mt-8 border border-t-4 p-5">
          <h2 className="text-h3">{t.keyUpdates}</h2>
          <ul className="mt-2 list-disc pl-5">
            {key.map((update) => (
              <li key={update.id}>
                <a href={`#${update.id}`} className="headline-link inline-block py-1 align-top">
                  {update.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="mt-10">
        <BlockTitle title={t.liveUpdates} language={language} />
        <ol className="border-line ml-1.5 border-l-2">
          {updates.map((update) => (
            <li
              key={update.id}
              id={update.id}
              className="before:bg-live before:ring-page target:bg-paper relative scroll-mt-20 pb-8 pl-6 before:absolute before:top-2 before:-left-[7px] before:size-3 before:rounded-full before:ring-4"
            >
              <p className="text-small text-live-text strong">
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
                  <Photo
                    picture={update.shot.picture}
                    sizes="(width >= 48rem) 650px, 90vw"
                    className="rounded-card"
                  />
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
        <section className="border-line bg-paper rounded-card border-l-highlight border border-l-4 p-5">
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
          <h2 className="text-small text-soft mb-2 font-sans font-normal">{t.topics}</h2>
          <Chips links={topics.map(({ name, href }) => ({ label: name, href }))} />
        </nav>
      )}
      {profiles.map((author) => (
        <section
          key={author.href}
          className="border-line bg-card rounded-card flex items-start gap-4 border p-5"
        >
          <Face photo={author.photo} sizes="80px" className="size-20" />
          <div>
            <h2 className="text-h4">
              <span className="sr-only">{t.aboutWriter}: </span>
              <Link href={author.href} prefetch={false} className="headline-link">
                {author.name}
              </Link>
            </h2>
            {author.jobTitle && <p className="text-small text-accent strong">{author.jobTitle}</p>}
            {author.bio && <p className="text-ui mt-1.5">{author.bio}</p>}
          </div>
        </section>
      ))}
    </footer>
  )
}
