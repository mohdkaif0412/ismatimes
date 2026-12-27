import config from '@payload-config'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import { cache } from 'react'

import { Crumbs } from '@/components/site/Crumbs'
import { ContactForm } from '@/components/site/forms'
import { StoryBody } from '@/components/site/StoryBody'
import { env } from '@/env'
import { AD_PLACES, AD_SIZES, type AdPlace } from '@/lib/ad-places'
import { robots } from '@/lib/robots'
import { readPage, type FixedSlug } from './pages'
import { readShell } from './shell'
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
  return (
    <div className="wrap pt-3 lg:pt-5">
      <div className="max-w-story mx-auto">
        <Crumbs crumbs={[{ name: t.home, href: '/' }]} language="hi" />
        {isDraft && (
          <p className="border-accent bg-paper text-ui mb-5 border-l-4 px-4 py-3">{t.draftPage}</p>
        )}
        <article lang={page?.language ?? 'hi'}>
          <h1 className="text-title border-accent border-t-4 pt-4">
            {page?.title ?? FALLBACK[slug]}
          </h1>
          {page && (
            <div className="text-story mt-5">
              <StoryBody nodes={page.body.root.children as BodyNode[]} language="hi" />
            </div>
          )}
        </article>
        {hasForm && (
          <>
            {(shell.email || shell.phone) && (
              <dl className="border-line text-ui mt-8 grid gap-x-8 border-y py-4 md:grid-cols-2">
                {shell.email && (
                  <div>
                    <dt className="text-soft">{t.forms.email}</dt>
                    <dd>
                      <a
                        href={`mailto:${shell.email}`}
                        className="link inline-flex min-h-11 items-center"
                      >
                        {shell.email}
                      </a>
                    </dd>
                  </div>
                )}
                {shell.phone && (
                  <div>
                    <dt className="text-soft">{t.forms.phone}</dt>
                    <dd>
                      <a
                        href={`tel:${shell.phone.replace(/[^\d+]/g, '')}`}
                        className="link inline-flex min-h-11 items-center"
                      >
                        {shell.phone}
                      </a>
                    </dd>
                  </div>
                )}
              </dl>
            )}
            {slug === 'advertise' && <AdList />}
            <section className="mt-10">
              <h2 className="text-h2 mb-4">
                {slug === 'advertise' ? t.forms.askAd : t.forms.write}
              </h2>
              <ContactForm language="hi" subject={slug === 'advertise' ? 'विज्ञापन' : undefined} />
            </section>
          </>
        )}
      </div>
    </div>
  )
}

/** Taken from the same list that the website uses, so it is always right. */
function AdList() {
  const t = TEXT.hi.forms
  return (
    <section className="mt-10">
      <h2 className="text-h2">{t.adPlaces}</h2>
      <table className="text-ui mt-3 w-full text-left">
        <thead>
          <tr className="border-ink border-b-2">
            <th scope="col" className="strong py-2 pr-4">
              {t.place}
            </th>
            <th scope="col" className="strong py-2">
              {t.size}
            </th>
          </tr>
        </thead>
        <tbody>
          {(Object.keys(AD_PLACES) as AdPlace[]).map((place) => (
            <tr key={place} className="border-line border-b align-top">
              <td className="py-2.5 pr-4">{AD_PLACES[place].label.replace(/ \([^)]*\)/, '')}</td>
              <td className="py-2.5">{AD_SIZES[AD_PLACES[place].shape]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
