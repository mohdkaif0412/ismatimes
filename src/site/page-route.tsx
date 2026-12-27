import config from '@payload-config'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getPayload, type Payload } from 'payload'
import { cache } from 'react'

import { Face } from '@/components/site/cards'
import { Crumbs } from '@/components/site/Crumbs'
import { ContactForm } from '@/components/site/forms'
import { MailIcon, MegaphoneIcon, PenIcon } from '@/components/site/icons'
import { SectionLink } from '@/components/site/SectionLink'
import { StoryBody } from '@/components/site/StoryBody'
import { env } from '@/env'
import { AD_PLACES, AD_SIZES, type AdPlace } from '@/lib/ad-places'
import { authorPath } from '@/lib/paths'
import { robots } from '@/lib/robots'
import { toPicture } from './cards'
import { readPage, type FixedSlug } from './pages'
import { readShell, type Shell } from './shell'
import type { BodyNode } from './story'
import { TEXT } from './text'

const isLiveSite = env.APP_ENV === 'production'
const find = cache(async (slug: FixedSlug) =>
  readPage(await getPayload({ config }), slug, isLiveSite),
)

const FALLBACK: Partial<Record<FixedSlug, string>> = {
  'contact-us': 'संपर्क करें',
  advertise: 'विज्ञापन दें',
}

export async function pageMetadata(slug: FixedSlug): Promise<Metadata> {
  const found = await find(slug)
  if (!found) return {}
  const title = found.page?.title ?? FALLBACK[slug]!
  return {
    title,
    description: found.page?.seoDescription || `${title}: ISMA TIMES`,
    alternates: { canonical: `/${slug}/` },
    robots: found.isDraft ? { index: false } : robots,
  }
}

/** About, contact, team, policies and advertising. */
export async function PageRoute({ slug }: { slug: FixedSlug }) {
  const found = await find(slug)
  if (!found) notFound()
  const { page, isDraft } = found
  const t = TEXT.hi
  const shell = await readShell(await getPayload({ config }), 'hi')
  const hasForm = slug === 'contact-us' || slug === 'advertise'
  const title = page?.title ?? FALLBACK[slug]!
  return (
    <>
      <header className="border-line bg-paper border-b">
        <div className="wrap pt-2 pb-6 lg:pb-9">
          <Crumbs crumbs={[{ name: t.home, href: '/' }]} language="hi" />
          <h1
            lang={page?.language ?? 'hi'}
            className="text-title before:bg-highlight flex items-center gap-4 before:h-[0.95em] before:w-1.5 before:shrink-0 before:rounded-full"
          >
            {title}
          </h1>
        </div>
      </header>
      <div className="wrap grid gap-x-14 gap-y-10 pt-7 lg:grid-cols-[minmax(0,42.5rem)_minmax(0,1fr)] lg:pt-10">
        <div className="min-w-0">
          {isDraft && (
            <p className="border-line bg-paper rounded-card text-ui mb-6 border px-4 py-3">
              {t.draftPage}
            </p>
          )}
          {page && (
            <article lang={page.language} className="text-story">
              <StoryBody nodes={page.body.root.children as BodyNode[]} language="hi" />
            </article>
          )}
          {slug === 'team' && <Writers />}
          {slug === 'contact-us' && <ContactCards shell={shell} />}
          {slug === 'advertise' && <AdList />}
          {hasForm && (
            <section id="form" className="mt-10 scroll-mt-20">
              <h2 className="text-h2 mb-4">
                {slug === 'advertise' ? t.forms.askAd : t.forms.write}
              </h2>
              <ContactForm language="hi" subject={slug === 'advertise' ? 'विज्ञापन' : undefined} />
            </section>
          )}
        </div>
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <nav aria-label={t.usefulLinks} className="border-line bg-card rounded-card border p-5">
            <h2 className="text-h4 mb-2">{t.usefulLinks}</h2>
            <ul className="divide-line divide-y">
              {shell.trust.map(({ label, href }) => (
                <li key={href}>
                  <SectionLink
                    href={href}
                    className="text-ui hover:text-accent aria-[current]:text-accent aria-[current]:strong flex min-h-11 items-center"
                  >
                    {label}
                  </SectionLink>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
      </div>
    </>
  )
}

/** People with a real profile: at least a job title or a few words about them. The desk is no person. */
export async function readWriters(payload: Payload) {
  const { docs } = await payload.find({
    collection: 'authors',
    where: {
      and: [
        { slug: { not_equals: 'isma-times-desk' } },
        { or: [{ jobTitle: { exists: true } }, { bio: { exists: true } }] },
      ],
    },
    sort: 'name',
    depth: 1,
    pagination: false,
    overrideAccess: false,
  })
  return docs.filter(({ jobTitle, bio }) => jobTitle?.trim() || bio?.trim())
}

async function Writers() {
  const writers = await readWriters(await getPayload({ config }))
  if (!writers.length) return null
  return (
    <section className="mt-9">
      <h2 className="text-h2 mb-4">{TEXT.hi.ourWriters}</h2>
      <ul className="grid gap-4 md:grid-cols-2">
        {writers.map((writer) => (
          <li
            key={writer.id}
            className="group/card border-line bg-card rounded-card relative flex items-center gap-4 border p-4"
          >
            <Face photo={toPicture(writer.photo)} />
            <div className="min-w-0">
              <h3 className="text-h4">
                <Link
                  href={authorPath(writer.slug)}
                  prefetch={false}
                  className="card-link group-hover/card:text-accent"
                >
                  {writer.name}
                </Link>
              </h3>
              {writer.jobTitle && <p className="text-small text-soft">{writer.jobTitle}</p>}
              {writer.beat && <p className="text-small">{writer.beat}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Only details from the site settings, and only pages that exist. */
function ContactCards({ shell }: { shell: Shell }) {
  const t = TEXT.hi
  const corrections = shell.trust.find(({ href }) => href === '/corrections/')
  const cards = [
    {
      Icon: MailIcon,
      title: t.newsroom,
      text: t.newsroomText,
      links: [
        ...(shell.email ? [{ label: shell.email, href: `mailto:${shell.email}` }] : []),
        ...(shell.phone
          ? [{ label: shell.phone, href: `tel:${shell.phone.replace(/[^\d+]/g, '')}` }]
          : []),
      ],
    },
    {
      Icon: PenIcon,
      title: t.corrections,
      text: t.mistakeText,
      links: [...(corrections ? [corrections] : []), { label: t.reportMistake, href: '#form' }],
    },
    {
      Icon: MegaphoneIcon,
      title: t.ad,
      text: t.adText,
      links: [{ label: t.forms.askAd, href: '/advertise/' }],
    },
  ]
  return (
    <ul className="mt-8 grid gap-4 md:grid-cols-3">
      {cards.map(({ Icon, title, text, links }) => (
        <li key={title} className="border-line bg-card rounded-card min-w-0 border p-5">
          <span className="bg-brand text-highlight grid size-11 place-items-center rounded-full">
            <Icon className="size-5" />
          </span>
          <h2 className="text-h4 mt-3">{title}</h2>
          <p className="text-ui text-soft mt-1">{text}</p>
          {links.map(({ label, href }) => (
            <a
              key={href}
              href={href}
              className="text-ui text-accent strong mt-1 flex min-h-11 items-center break-all underline-offset-4 hover:underline"
            >
              {label}
            </a>
          ))}
        </li>
      ))}
    </ul>
  )
}

/** Taken from the same list that the website uses, so it is always right. */
function AdList() {
  const t = TEXT.hi.forms
  return (
    <section className="mt-10">
      <h2 className="text-h2">{t.adPlaces}</h2>
      <table className="text-ui border-line rounded-card mt-4 w-full overflow-hidden border text-left">
        <thead>
          <tr className="bg-brand text-white">
            <th scope="col" className="strong px-4 py-2.5">
              {t.place}
            </th>
            <th scope="col" className="strong px-4 py-2.5">
              {t.size}
            </th>
          </tr>
        </thead>
        <tbody>
          {(Object.keys(AD_PLACES) as AdPlace[]).map((place) => (
            <tr key={place} className="border-line even:bg-paper border-t align-top">
              <td className="px-4 py-2.5">{AD_PLACES[place].label.replace(/ \([^)]*\)/, '')}</td>
              <td className="px-4 py-2.5">{AD_SIZES[AD_PLACES[place].shape]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
