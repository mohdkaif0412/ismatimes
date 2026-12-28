import config from '@payload-config'
import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { getPayload, type Payload, type Where } from 'payload'
import { cache } from 'react'

import { JsonLd } from '@/components/site/JsonLd'
import { ListPage, type Head } from '@/components/site/ListPage'
import { linkIn } from '@/lib/other-language'
import {
  authorPath,
  cleanPath,
  districtPath,
  homePath,
  pagePath,
  sectionPath,
  topicPath,
} from '@/lib/paths'
import { idOf } from '@/lib/relation'
import { robots } from '@/lib/robots'
import { toPicture } from './cards'
import { LEAST_FOR_GOOGLE, SHARE_IMAGE } from './limits'
import {
  readExplainer,
  readList,
  readListPath,
  readNewest,
  readPopular,
  sectionWhere,
} from './lists'
import { crumbData, profileData } from './seo'
import { readShell } from './shell'
import { findRedirect, readable } from './story'
import { TEXT, type Language } from './text'

type Kind = 'category' | 'tag' | 'author'
const one = async <T extends 'sections' | 'districts' | 'topics' | 'authors'>(
  payload: Payload,
  collection: T,
  where: Where,
) =>
  (
    await payload.find({
      collection,
      where,
      limit: 1,
      depth: 1,
      pagination: false,
      overrideAccess: false,
    })
  ).docs[0]

/** Finds out what an address like /category/bihar/gaya/ means. */
async function readHead(
  payload: Payload,
  kind: Kind,
  names: string[],
  language: Language,
): Promise<{ head: Head; where: Where; explainer?: number | null } | null> {
  const [slug, second, ...more] = names
  if (more.length || (kind !== 'category' && second)) return null
  const named = (item: { name: string; nameEnglish?: string | null }) =>
    language === 'hi' ? item.name : item.nameEnglish || item.name
  // An English page never shows a Hindi description. It then has the general line.
  const described = (item: { description?: string | null; descriptionEnglish?: string | null }) =>
    (language === 'hi' ? item.description : item.descriptionEnglish) || null
  const home = { name: TEXT[language].home, href: homePath(language) }

  if (kind === 'tag') {
    const topic = await one(payload, 'topics', { slug: { equals: slug } })
    if (!topic) return null
    return {
      where: { topics: { in: [topic.id] } },
      explainer: idOf(topic.mainExplainer),
      head: {
        kind,
        title: named(topic),
        text: readable(topic.description, language),
        base: topicPath(topic.slug, language),
        crumbs: [home],
      },
    }
  }
  if (kind === 'author') {
    const author = await one(payload, 'authors', { slug: { equals: slug } })
    if (!author) return null
    return {
      where: { authors: { in: [author.id] } },
      head: {
        kind,
        title: named(author),
        text: readable(author.bio, language),
        base: authorPath(author.slug, language),
        crumbs: [home],
        person: {
          jobTitle: readable(author.jobTitle, language),
          beat: readable(author.beat, language),
          photo: toPicture(author.photo),
          links: (author.links ?? []).map(({ label, url }) => ({ label, href: url })),
        },
      },
    }
  }

  const section = await one(payload, 'sections', { slug: { equals: slug } })
  if (!section) return null
  const { docs: districts } = await payload.find({
    collection: 'districts',
    where: { section: { equals: section.id } },
    sort: 'order',
    depth: 0,
    pagination: false,
    overrideAccess: false,
  })
  const base = sectionPath(section.slug, language)
  const links = districts.map((item) => ({
    label: named(item),
    href: districtPath(section.slug, item.slug, language),
  }))
  if (!second) {
    return {
      where: sectionWhere(section),
      head: {
        kind,
        title: named(section),
        text: described(section),
        base,
        crumbs: [home],
        districts: links,
      },
    }
  }
  const district = districts.find((item) => item.slug === second)
  if (!district || idOf(district.section) !== section.id) return null
  return {
    where: { and: [{ section: { equals: section.id } }, { district: { equals: district.id } }] },
    head: {
      kind,
      title: named(district),
      text: described(district),
      isDistrict: true,
      base: districtPath(section.slug, district.slug, language),
      crumbs: [home, { name: named(section), href: base }],
      districts: links,
    },
  }
}

const read = cache(async (kind: Kind, address: string, language: Language) => {
  const path = readListPath(address.split('/'))
  if (!path) return null
  const payload = await getPayload({ config })
  const found = await readHead(payload, kind, path.names, language)
  if (!found) return null
  // Sections have one page for each language. Hindi topics and writers show the stories of both
  // languages. The English page shows the English ones, or everything while there are none yet.
  const count = async () => (await readList(payload, found.where, 1, language, language))?.total
  const only = kind === 'category' || (language === 'en' && (await count())) ? language : undefined
  const list = await readList(payload, found.where, path.page, language, only)
  if (!list) return null
  const [explainer, newest, popular, { topics }] = await Promise.all([
    readExplainer(payload, list.page === 1 ? (found.explainer ?? null) : null, language),
    readNewest(
      payload,
      language,
      list.cards.map((card) => card.id),
    ),
    readPopular(payload, language),
    readShell(payload, language),
  ])
  return { ...found, list, explainer, side: { newest, popular, topics } }
})

type Input = { kind: Kind; path: string[]; language: Language }

export async function listMetadata({ kind, path, language }: Input): Promise<Metadata> {
  const found = await read(kind, path.join('/'), language)
  if (!found) return {}
  const { head, list } = found
  const t = TEXT[language]
  const title = `${t.listTitle[kind](head.title)}${list.page > 1 ? `, ${t.page} ${list.page}` : ''}`
  const description = head.text || t.listText[kind](head.title)
  const url = encodeURI(pagePath(head.base, list.page))
  const isThin = list.total < LEAST_FOR_GOOGLE[head.isDistrict ? 'district' : kind]
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: isThin ? { index: false, follow: true } : robots,
    openGraph: {
      type: kind === 'author' ? 'profile' : 'website',
      title,
      description,
      url,
      siteName: 'ISMA TIMES',
      images: [SHARE_IMAGE],
    },
  }
}

export async function ListRoute({ kind, path, language }: Input) {
  const found = await read(kind, path.join('/'), language)
  if (!found) {
    const place = readListPath(path)
    if (place) {
      // The newsroom notes a new name of a topic or writer once, for the Hindi address.
      const start = `${language === 'en' && kind === 'category' ? '/en' : ''}/${kind}/`
      const to = await findRedirect(
        await getPayload({ config }),
        cleanPath(`${start}${place.names.join('/')}/`),
      )
      if (to) permanentRedirect(encodeURI(linkIn(to, language)))
    }
    notFound()
  }
  // /category/bihar/page/1/ is the same page as /category/bihar/
  if (path.at(-2) === 'page' && found.list.page === 1) permanentRedirect(encodeURI(found.head.base))
  const { head } = found
  return (
    <>
      {kind === 'author' && <JsonLd data={profileData(head)} />}
      <JsonLd data={crumbData(head.crumbs, head.title)} />
      <ListPage {...found} language={language} />
    </>
  )
}
