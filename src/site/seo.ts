import type { Payload } from 'payload'

import { env } from '../env'
import { isLargeEnough, PHOTO_SHAPES } from '../lib/photo-shapes'
import type { Media } from '../payload-types'
import { ADSENSE_CLIENT } from './ads'
import { LEAST_FOR_GOOGLE } from './limits'
import { openPages } from './pages'
import type { Head } from '../components/site/ListPage'
import type { Story } from './story'
import { pageIn } from './page-english'
import { TEXT, type Language } from './text'

export const absolute = (path: string) =>
  /^https?:/.test(path) ? path : `${env.SITE_URL}${encodeURI(path)}`

/** 2026-12-27T11:30:00+05:30: the time as a clock in India shows it. */
export const indianTime = (value: string) =>
  `${new Date(new Date(value).getTime() + 19_800_000).toISOString().slice(0, 19)}+05:30`

const LOGO = `${env.SITE_URL}/brand/ismatimes-logo.png`
const PUBLISHER_ID = `${env.SITE_URL}/#publisher`

/** Names from schema.org, and the page that answers each. The editorial policy also holds our ethics. */
const POLICIES = {
  publishingPrinciples: 'editorial-policy',
  ethicsPolicy: 'editorial-policy',
  correctionsPolicy: 'corrections',
  verificationFactCheckingPolicy: 'fact-check-policy',
  ownershipFundingInfo: 'ownership',
} as const

/** Who publishes the site. Only facts from the newsroom settings. */
export async function publisherData(payload: Payload) {
  const [settings, open] = await Promise.all([
    payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: false }),
    // Published pages only, on every copy of the site: a draft proves nothing.
    openPages(payload, true),
  ])
  const policies = Object.entries(POLICIES).filter(([, slug]) => open.has(slug))
  const profiles = [settings.facebook, settings.instagram, settings.x, settings.youtube].filter(
    Boolean,
  )
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsMediaOrganization',
    '@id': PUBLISHER_ID,
    name: 'ISMA TIMES',
    url: `${env.SITE_URL}/`,
    logo: { '@type': 'ImageObject', url: LOGO, width: 377, height: 390 },
    ...(settings.email && { email: settings.email }),
    ...(settings.phone && { telephone: settings.phone }),
    ...(profiles.length && { sameAs: profiles }),
    ...Object.fromEntries(policies.map(([name, slug]) => [name, absolute(`/${slug}/`)])),
  }
}

/** Google takes the name of the site from here. It belongs on the main home page only. */
export const siteData = () => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${env.SITE_URL}/#website`,
  name: 'ISMA TIMES',
  url: `${env.SITE_URL}/`,
  publisher: { '@id': PUBLISHER_ID },
})

const TYPES: Record<string, string> = {
  opinion: 'OpinionNewsArticle',
  sponsored: 'AdvertiserContentArticle',
  live: 'LiveBlogPosting',
}

export function storyData(story: Story, image: Media | null) {
  const { card, updates } = story
  const url = absolute(card.href)
  const changed = story.updatedAt ?? card.time
  // All three shapes when the photo is large enough, otherwise what there is.
  const shapes = PHOTO_SHAPES.filter((shape) => image && isLargeEnough(image, shape))
    .map(({ name }) => image?.sizes?.[name])
    .filter((size) => size?.url)
  const others = [image?.sizes?.social, image?.sizes?.webp1200]
  const pictures = (shapes.length ? shapes : others).flatMap((size) =>
    size?.url ? [absolute(size.url)] : [],
  )
  return {
    '@context': 'https://schema.org',
    '@type': TYPES[card.label] ?? 'NewsArticle',
    mainEntityOfPage: url,
    url,
    headline: story.headline,
    description: story.description,
    inLanguage: story.language,
    ...(pictures.length && { image: pictures }),
    ...(card.time && { datePublished: indianTime(card.time), dateModified: indianTime(changed) }),
    ...(card.section && { articleSection: card.section.name }),
    ...(story.district && {
      contentLocation: { '@type': 'Place', name: story.district.name },
    }),
    ...(story.corrections.length && {
      correction: story.corrections.map((note) => ({
        '@type': 'CorrectionComment',
        text: note.text,
        ...(note.date && { datePublished: indianTime(note.date) }),
      })),
    }),
    ...(story.topics.length && { keywords: story.topics.map((topic) => topic.name) }),
    author: story.authors.map((author) => ({
      // The news desk, PIB and the free sources are not persons.
      '@type':
        /desk|\/(pib|un-news|global-voices|mongabay-india|mongabay-hindi|reserve-bank-of-india)\/$/.test(
          author.href,
        )
          ? 'Organization'
          : 'Person',
      name: author.name,
      url: absolute(author.href),
      ...(author.jobTitle && { jobTitle: author.jobTitle }),
    })),
    publisher: {
      '@type': 'NewsMediaOrganization',
      '@id': PUBLISHER_ID,
      name: 'ISMA TIMES',
      url: `${env.SITE_URL}/`,
      logo: { '@type': 'ImageObject', url: LOGO },
    },
    ...(card.label === 'live' &&
      card.time && {
        coverageStartTime: indianTime(card.time),
        liveBlogUpdate: updates.map((update) => ({
          '@type': 'BlogPosting',
          headline: update.title,
          articleBody: update.text || update.title,
          datePublished: indianTime(update.time),
          url: `${url}#${update.id}`,
        })),
      }),
  }
}

export const crumbData = (crumbs: { name: string; href: string }[], here: string) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [...crumbs, { name: here, href: null }].map(({ name, href }, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name,
    ...(href && { item: absolute(href) }),
  })),
})

/** "बिहार की राजनीति, शिक्षा" -> two subjects. */
const subjects = (beat: string) =>
  beat
    .split(/[,;|]/)
    .map((part) => part.trim())
    .filter(Boolean)

export const profileData = (head: Head) => ({
  '@context': 'https://schema.org',
  '@type': 'ProfilePage',
  mainEntity: {
    ...(/desk/.test(head.base)
      ? { '@type': 'Organization' }
      : {
          '@type': 'Person',
          worksFor: { '@type': 'NewsMediaOrganization', '@id': PUBLISHER_ID, name: 'ISMA TIMES' },
          ...(head.person?.beat && { knowsAbout: subjects(head.person.beat) }),
        }),
    name: head.title,
    url: absolute(head.base),
    ...(head.person?.jobTitle && { jobTitle: head.person.jobTitle }),
    ...(head.text && { description: head.text }),
    ...(head.person?.photo && { image: absolute(head.person.photo.fallback) }),
    ...(head.person?.links.length && { sameAs: head.person.links.map((link) => link.href) }),
  },
})

const xmlSafe = (text: string) =>
  text
    // Signs that are not allowed in XML at all.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`)
const xml = (body: string, type = 'application/xml') =>
  new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${body}`, {
    headers: { 'Content-Type': `${type}; charset=utf-8` },
  })

type Row = { path: string; time: string | null }

/** Every page that may appear in search engines, with the honest time of its last change. */
export async function sitemap(payload: Payload) {
  const { rows } = await payload.db.pool.query<Row>(
    `with live as (
       select id, slug, language, section_id, district_id, label::text as label,
              first_published_at as first,
              greatest(coalesce(meaningfully_updated_at, first_published_at),
                -- A new update in a live story is a change. An update dated in the future is not.
                case when label::text = 'live' then (
                  select max((node->'fields'->>'time')::timestamptz)
                  from jsonb_array_elements(body->'root'->'children') node
                  where node->'fields'->>'blockType' = 'liveUpdate'
                    and node->'fields'->>'time' ~ '^\\d{4}-\\d\\d-\\d\\dT'
                    and (node->'fields'->>'time')::timestamptz <= now()) end) as time
       from articles where _status = 'published' and slug is not null)
     select '/' as path, max(first) as time, 0 as rank from live where language = 'hi' having count(*) > 0
     union all select '/en/', max(first), 0 from live where language = 'en' having count(*) > 0
     union all
     select case l.language when 'en' then '/en' else '' end || '/category/' || s.slug || '/', max(l.first), 1
       from live l join sections s on s.id = l.section_id group by l.language, s.slug
     union all
     select case l.language when 'en' then '/en' else '' end || '/category/' || s.slug || '/' || d.slug || '/', max(l.first), 2
       from live l join sections s on s.id = l.section_id join districts d on d.id = l.district_id
       group by l.language, s.slug, d.slug having count(*) >= ${LEAST_FOR_GOOGLE.district}
     union all
     select '/tag/' || t.slug || '/', max(l.first), 3
       from topics t join articles_rels r on r.topics_id = t.id and r.path = 'topics' join live l on l.id = r.parent_id
       group by t.slug having count(*) >= ${LEAST_FOR_GOOGLE.tag}
     union all
     select '/author/' || a.slug || '/', max(l.first), 4
       from authors a join articles_rels r on r.authors_id = a.id and r.path = 'authors' join live l on l.id = r.parent_id
       group by a.slug
     union all select '/' || slug || '/', updated_at, 5 from pages where _status = 'published'
     union all select case language when 'en' then '/en/' else '/' end || slug || '/', time, 6 from live
     order by rank, time desc limit 50000`,
  )
  const { docs: pages } = await payload.find({
    collection: 'pages',
    where: { _status: { equals: 'published' } },
    pagination: false,
    depth: 0,
    overrideAccess: false,
  })
  const english = pages
    .filter((page) => pageIn(page.slug, page, 'en')?.isReady)
    .map((page) => ({ path: `/en/${page.slug}/`, time: page.updatedAt }))
  const urls = [...rows, ...english].map(
    ({ path, time }) =>
      `<url><loc>${xmlSafe(absolute(path))}</loc>${time ? `<lastmod>${indianTime(time)}</lastmod>` : ''}</url>`,
  )
  return xml(
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`,
  )
}

/** Google News: stories of the last two days, at most 1,000. Paid stories do not belong there. */
export async function newsSitemap(payload: Payload, now = Date.now()) {
  const { docs } = await payload.find({
    collection: 'articles',
    where: {
      and: [
        { _status: { equals: 'published' } },
        { firstPublishedAt: { greater_than: new Date(now - 2 * 86_400_000).toISOString() } },
        { label: { not_equals: 'sponsored' } },
      ],
    },
    sort: '-firstPublishedAt',
    limit: 1000,
    depth: 0,
    pagination: false,
    select: { slug: true, language: true, headline: true, firstPublishedAt: true },
    overrideAccess: false,
  })
  const urls = docs.map((story) => {
    const path = `${story.language === 'en' ? '/en' : ''}/${story.slug}/`
    return `<url><loc>${xmlSafe(absolute(path))}</loc><news:news><news:publication><news:name>ISMA TIMES</news:name><news:language>${story.language}</news:language></news:publication><news:publication_date>${indianTime(story.firstPublishedAt!)}</news:publication_date><news:title>${xmlSafe(story.headline ?? '')}</news:title></news:news></url>`
  })
  return xml(
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n${urls.join('\n')}\n</urlset>`,
  )
}

export async function feed(payload: Payload, language: Language) {
  const { docs } = await payload.find({
    collection: 'articles',
    where: {
      and: [
        { _status: { equals: 'published' } },
        { language: { equals: language } },
        { label: { not_equals: 'sponsored' } },
      ],
    },
    sort: '-firstPublishedAt',
    limit: 30,
    depth: 1,
    pagination: false,
    select: {
      slug: true,
      language: true,
      headline: true,
      summary: true,
      firstPublishedAt: true,
      section: true,
      authors: true,
    },
    overrideAccess: false,
  })
  const home = absolute(language === 'en' ? '/en/' : '/')
  const items = docs.map((story) => {
    const url = xmlSafe(absolute(`${language === 'en' ? '/en' : ''}/${story.slug}/`))
    const section = typeof story.section === 'object' ? story.section : null
    const authors = (story.authors ?? []).flatMap((author) =>
      typeof author === 'object' ? [language === 'hi' ? author.name : author.nameEnglish] : [],
    )
    return [
      `<item><title>${xmlSafe(story.headline ?? '')}</title><link>${url}</link><guid isPermaLink="true">${url}</guid>`,
      `<pubDate>${new Date(story.firstPublishedAt!).toUTCString()}</pubDate>`,
      `<description>${xmlSafe(story.summary ?? '')}</description>`,
      section &&
        `<category>${xmlSafe(language === 'hi' ? section.name : section.nameEnglish)}</category>`,
      ...authors.map((name) => `<dc:creator>${xmlSafe(name)}</dc:creator>`),
      '</item>',
    ]
      .filter(Boolean)
      .join('')
  })
  return xml(
    `<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${xmlSafe(TEXT[language].siteTitle)}</title><link>${home}</link><description>${xmlSafe(TEXT[language].siteText)}</description><language>${language}</language><atom:link href="${home}feed/" rel="self" type="application/rss+xml"/>\n${items.join('\n')}\n</channel></rss>`,
    'application/rss+xml',
  )
}

/**
 * Robots that collect text to train AI models. Names checked on 27 December 2026 in the official
 * documents of OpenAI, Anthropic, Common Crawl, Apple and Meta: see docs/seo-audit.md.
 */
export const AI_TRAINING_ROBOTS = [
  'GPTBot',
  'ClaudeBot',
  'CCBot',
  'Applebot-Extended',
  'meta-externalagent',
]

/**
 * These stay allowed, because they bring readers: search robots, and robots that open one page because
 * a person asked. They need no line of their own. A test makes sure that none is ever blocked.
 */
export const WELCOME_ROBOTS = [
  'Googlebot',
  'Bingbot',
  'OAI-SearchBot',
  'Claude-SearchBot',
  'PerplexityBot',
  'ChatGPT-User',
  'Claude-User',
  'Perplexity-User',
]

/**
 * Not a robot but a sign for Google: may Gemini train on our stories and use them in its answers?
 * It changes nothing in Google Search.
 */
const GEMINI = 'Google-Extended'

export function robotsText(
  isLiveSite: boolean,
  { training, gemini }: { training: boolean; gemini: boolean },
): string {
  if (!isLiveSite) return 'User-agent: *\nDisallow: /\n'
  const blocked = [...(training ? [] : AI_TRAINING_ROBOTS), ...(gemini ? [] : [GEMINI])]
  return [
    'User-agent: *',
    'Allow: /api/media/file/',
    'Disallow: /admin',
    'Disallow: /api/',
    'Disallow: /preview/',
    'Disallow: /form/',
    'Disallow: /en/form/',
    '',
    ...(blocked.length ? [...blocked.map((name) => `User-agent: ${name}`), 'Disallow: /', ''] : []),
    `Sitemap: ${env.SITE_URL}/sitemap.xml`,
    `Sitemap: ${env.SITE_URL}/news-sitemap.xml`,
    '',
  ].join('\n')
}

/** Tells advertisers that only Google may sell ads for this site. */
export const adsText = `google.com, ${ADSENSE_CLIENT.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`
