import config from '@payload-config'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

import { BlockTitle, FeatureTitle } from '@/components/site/BlockTitle'
import {
  HorizontalCard,
  LeadCard,
  LiveChip,
  NumberedCard,
  OpinionCard,
  OverlayCard,
  StandardCard,
  TextCard,
} from '@/components/site/cards'
import { CookieNotice } from '@/components/site/CookieNotice'
import { Footer } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'
import { Hint } from '@/components/site/Notice'
import { SiteScripts } from '@/components/site/SiteScripts'
import { CardSkeleton } from '@/components/site/Skeleton'
import { env } from '@/env'
import type { Card } from '@/site/cards'
import { readNewest } from '@/site/lists'
import { PALETTE, PALETTES } from '@/site/palette'
import { readShell } from '@/site/shell'

export const dynamic = 'force-dynamic'

const NAMES = { gold: 'A. स्याही और सोना', blue: 'B. शाही नीला', green: 'C. गहरा हरा' }
type Props = { searchParams: Promise<{ palette?: string; theme?: string }> }

/** Every part of the design on one page, with real stories, in all three palettes. */
export default async function DesignPreview({ searchParams }: Props) {
  // Only on your own computer. On any server this address does not exist.
  if (env.APP_ENV !== 'development') notFound()
  const query = await searchParams
  const palette = PALETTES.find((name) => name === query.palette) ?? PALETTE
  const payload = await getPayload({ config })
  const [shell, stories] = await Promise.all([
    readShell(payload, 'hi'),
    readNewest(payload, 'hi', [], 14),
  ])
  if (stories.length < 14) return <Hint title="पहले खबरें चाहिए: कम से कम 14" />
  const [lead, ...rest] = stories
  const as = (card: Card, changes: Partial<Card>): Card => ({ ...card, ...changes })
  const props = { language: 'hi' as const }

  return (
    <div data-palette={palette} className="bg-page text-ink">
      <nav
        aria-label="रंग"
        className="brand-band sticky top-0 z-40 flex flex-wrap items-center gap-2 px-4 py-2"
      >
        {PALETTES.map((name) => (
          <a
            key={name}
            href={`?palette=${name}`}
            aria-current={name === palette ? 'true' : undefined}
            className="border-line text-ui aria-[current]:bg-highlight flex min-h-11 items-center rounded-full border px-4 aria-[current]:text-[#14171c]"
          >
            {NAMES[name]}
          </a>
        ))}
        <p className="text-small text-soft">
          यह पेज सिर्फ़ आपके कंप्यूटर पर है। लेबल दिखाने के लिए बदले गए हैं, खबरें असली हैं।
        </p>
      </nav>
      <Header shell={shell} language="hi" />
      <main id="content" className="wrap space-y-14 pt-8">
        <h1 className="sr-only">डिज़ाइन</h1>
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <LeadCard card={lead} {...props} sizes="640px" first />
          </div>
          <div className="grid gap-6 lg:col-span-3">
            <StandardCard card={rest[0]} {...props} />
            <StandardCard card={rest[1]} {...props} />
          </div>
          <div className="bg-paper rounded-card space-y-5 p-5 lg:col-span-3">
            {rest.slice(2, 7).map((card) => (
              <TextCard key={card.id} card={card} {...props} />
            ))}
          </div>
        </div>
        <section>
          <BlockTitle
            title="साधारण शीर्षक"
            href="/category/bihar/"
            links={shell.districts}
            {...props}
          />
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            <StandardCard card={as(rest[2], { label: 'press_release' })} {...props} />
            <StandardCard card={as(rest[3], { label: 'sponsored' })} {...props} />
            <StandardCard card={as(rest[4], { label: 'exclusive' })} {...props} />
            <StandardCard card={as(rest[5], { picture: null })} {...props} />
          </div>
        </section>
        <section>
          <FeatureTitle title="खास शीर्षक" {...props} />
          <div className="grid gap-6 lg:grid-cols-2">
            <OverlayCard card={as(rest[6], { label: 'ground_report' })} {...props} sizes="640px" />
            <OverlayCard card={as(rest[7], { label: 'live' })} {...props} sizes="640px" />
          </div>
        </section>
        <section className="grid gap-x-10 gap-y-7 lg:grid-cols-2">
          <HorizontalCard card={rest[8]} {...props} wide />
          <HorizontalCard card={rest[9]} {...props} />
          <NumberedCard card={rest[10]} {...props} number={1} />
          <OpinionCard card={as(rest[11], { label: 'opinion' })} {...props} />
          <div className="flex items-center gap-4">
            <LiveChip text="लाइव" />
          </div>
          <CardSkeleton />
          <Hint title="अभी यहाँ कोई खबर नहीं है" text="खाली जगह ऐसी दिखेगी।" />
          <CookieNotice language="hi" policy="/privacy-policy/" preview />
        </section>
      </main>
      <Footer shell={shell} language="hi" />
      <SiteScripts />
    </div>
  )
}
