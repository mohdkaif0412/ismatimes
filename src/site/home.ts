import type { Payload, Where } from 'payload'

import { idOf, idsOf } from '../lib/relation'
import type { Homepage } from '../payload-types'
import { cardFields, toCard, type Card } from './cards'
import type { Language } from './text'
import { MOST_READ, mostRead } from './views'

export type District = { slug: string; name: string }
export type HomeBlock =
  | {
      kind: 'latest' | 'ground_reports' | 'opinion' | 'sponsored' | 'most_read' | 'photo_stories'
      cards: Card[]
    }
  | { kind: 'videos'; cards: Card[]; shorts: Card[] }
  | {
      kind: 'section'
      section: { slug: string; name: string }
      districts: District[]
      cards: Card[]
    }
  | { kind: 'sign_up' }
export type Home = { lead: Card | null; related: Card[]; secondary: Card[]; blocks: HomeBlock[] }

const HOW_MANY = { latest: 7, section: 6, ground_reports: 3, opinion: 4, videos: 5, sponsored: 4 }
/** A section with one or two stories looks abandoned, so it waits until there are three. */
const LEAST = { latest: 1, section: 3, ground_reports: 1, opinion: 2, videos: 1, sponsored: 1 }
/** A smaller photo looks blurred as the main one. */
const LEAD_PHOTO_WIDTH = 1000
const SHORTS = 8
const PHOTO_STORIES = 8
/** Fewer than three look like a mistake, not like a row. */
const LEAST_PHOTO_STORIES = 3

/** Opinion has its own block. Press releases and paid stories reach the top only by an editor's choice. */
const isNews: Where = { label: { not_in: ['press_release', 'sponsored', 'opinion'] } }
const hasVideo: Where = { and: [{ videoId: { exists: true } }, isNews] }
const isOpinion: Where = {
  or: [{ label: { equals: 'opinion' } }, { 'section.slug': { equals: 'opinion' } }],
}

/**
 * Puts the homepage together. Editors' choices come first, the newest stories fill the rest.
 * Every story goes through take(), which never gives out the same story twice.
 */
export type HomeChoices = Pick<Homepage, 'lead' | 'leadRelated' | 'secondary' | 'blocks'>

export async function readHome(
  payload: Payload,
  language: Language,
  /** What an editor is trying out. Without it, the saved homepage. */
  unsaved?: HomeChoices,
): Promise<Home> {
  const [settings, { docs: sections }, { docs: districts }] = await Promise.all([
    unsaved ?? payload.findGlobal({ slug: 'homepage', depth: 0, overrideAccess: false }),
    payload.find({ collection: 'sections', pagination: false, depth: 0, overrideAccess: false }),
    payload.find({
      collection: 'districts',
      pagination: false,
      depth: 0,
      sort: 'order',
      overrideAccess: false,
    }),
  ])
  // Editors arrange the Hindi homepage. The English one uses the same order, filled with the newest.
  const isHindi = language === 'hi'
  const blocks = (settings.blocks ?? []).filter((block) => !block.hidden)
  const picks = (value: unknown) => (isHindi ? idsOf(value) : [])

  // A story chosen for one place must not be used up earlier by an automatic place.
  const reserved = new Set([
    ...picks(settings.lead ? [settings.lead] : []),
    ...picks(settings.leadRelated),
    ...picks(settings.secondary),
    ...blocks.flatMap((block) => picks(block.picks)),
  ])
  const read = async (where: Where, limit: number) => {
    const { docs } = await payload.find({
      collection: 'articles',
      where: {
        and: [{ _status: { equals: 'published' } }, { language: { equals: language } }, where],
      },
      sort: '-firstPublishedAt',
      limit,
      depth: 2,
      pagination: false,
      select: cardFields,
      overrideAccess: false,
    })
    return docs.map((story) => toCard(story, language))
  }

  // The top and the sections would use up the newest ground reports, and their block would disappear.
  // So the newest one with a photo waits for it, unless an editor chose it for another place.
  const groundBlock = blocks.find((block) => block.kind === 'ground_reports')
  let ground = groundBlock ? await newestGroundReport(picks(groundBlock.picks)) : null
  // The most read stories keep their place in their own list, so other lists do not use them up.
  const popular = blocks.some((block) => block.kind === 'most_read')
    ? (await mostRead(payload, language)).filter((id) => id !== ground)
    : []
  for (const id of popular) reserved.add(id)
  if (ground) reserved.add(ground)
  const used = new Set<number>()

  async function take(count: number, where: Where, chosen: number[] = []): Promise<Card[]> {
    const fresh = chosen.filter((id) => !used.has(id))
    const found = fresh.length ? await read({ id: { in: fresh } }, fresh.length) : []
    // In the order the editor chose. A story that was removed since then is simply missing.
    const cards = fresh.flatMap((id) => found.find((card) => card.id === id) ?? []).slice(0, count)
    if (cards.length < count) {
      const taken = [...used, ...reserved]
      const free: Where = taken.length ? { id: { not_in: taken } } : {}
      cards.push(...(await read({ and: [where, free] }, count - cards.length)))
    }
    for (const card of cards) used.add(card.id)
    return cards
  }

  const chosenLead = picks(settings.lead ? [settings.lead] : [])
  let [lead = null] = chosenLead.length
    ? await take(1, {}, chosenLead)
    : [
        ...(await take(1, {
          and: [{ 'leadImage.width': { greater_than_equal: LEAD_PHOTO_WIDTH } }, isNews],
        })),
        ...(used.size ? [] : await take(1, {})),
      ]
  // A homepage needs a main story first. This happens only when there is hardly any other story.
  if (!lead && ground) {
    ;[lead = null] = await take(1, {}, [ground])
    ground = null
  }
  const related = lead
    ? await take(
        2,
        lead.section
          ? { and: [isNews, { 'section.slug': { equals: lead.section.slug } }] }
          : isNews,
        picks(settings.leadRelated),
      )
    : []
  const beside = picks(settings.secondary)
  const secondary = await take(Math.max(2, beside.length), isNews, beside)

  // Chosen right after the top, or the sections would use these stories up one by one.
  const galleries = (await withGallery(payload, language)).filter(
    (id) => !used.has(id) && !reserved.has(id),
  )
  const photoStories =
    galleries.length < LEAST_PHOTO_STORIES
      ? []
      : (
          await take(
            Math.min(PHOTO_STORIES, galleries.length),
            {},
            galleries.slice(0, PHOTO_STORIES),
          )
        ).filter((card) => card.picture)

  const ready: HomeBlock[] = []
  for (const block of blocks) {
    const { kind, section: sectionId } = block
    // Editors' choices first, then the ground report that was kept back.
    const chosen = [...picks(block.picks), ...(ground && block === groundBlock ? [ground] : [])]
    if (kind === 'sign_up') {
      ready.push({ kind })
      continue
    }
    if (kind === 'most_read') {
      const cards = popular.length ? await read({ id: { in: popular } }, MOST_READ) : []
      const free = popular.flatMap(
        (id) => cards.find((card) => card.id === id && !used.has(id)) ?? [],
      )
      for (const card of free) used.add(card.id)
      if (free.length >= 3) ready.push({ kind, cards: free })
      continue
    }

    if (kind === 'section') {
      const section = sections.find((item) => item.id === idOf(sectionId))
      if (!section) continue
      const where: Where = { section: { equals: section.id } }
      if (!(await isEnough(LEAST.section, where, chosen))) continue
      const here = districts.filter((district) => idOf(district.section) === section.id)
      ready.push({
        kind,
        section: { slug: section.slug, name: isHindi ? section.name : section.nameEnglish },
        districts: here.map(({ slug, name, nameEnglish }) => ({
          slug,
          name: isHindi ? name : nameEnglish,
        })),
        cards: await take(here.length ? 5 : HOW_MANY.section, where, chosen),
      })
      continue
    }

    const where: Where = {
      latest: { label: { not_in: ['sponsored', 'opinion'] } },
      ground_reports: { label: { equals: 'ground_report' } },
      opinion: isOpinion,
      videos: hasVideo,
      sponsored: { label: { equals: 'sponsored' } },
    }[kind]
    if (!(await isEnough(LEAST[kind], where, chosen))) continue
    if (kind === 'videos') {
      const wide: Where = { and: [where, { videoUpright: { not_equals: true } }] }
      const upright: Where = { and: [where, { videoUpright: { equals: true } }] }
      const all = [...(await take(HOW_MANY.videos, wide, chosen)), ...(await take(SHORTS, upright))]
      ready.push({
        kind,
        cards: all.filter((card) => !card.videoUpright),
        shorts: all.filter((card) => card.videoUpright),
      })
      continue
    }
    ready.push({ kind, cards: await take(HOW_MANY[kind], where, chosen) })
  }

  // Comes by itself when there are enough stories with a gallery. It stands beside the videos.
  if (photoStories.length >= LEAST_PHOTO_STORIES) {
    const at = ready.findIndex(({ kind }) => ['videos', 'most_read', 'sign_up'].includes(kind))
    ready.splice(at < 0 ? ready.length : at, 0, { kind: 'photo_stories', cards: photoStories })
  }
  return { lead, related, secondary, blocks: ready }

  async function newestGroundReport(chosen: number[]): Promise<number | null> {
    // An editor has filled the whole block: nothing needs to be kept back.
    const full = HOW_MANY.ground_reports
    if (chosen.length >= full && (await read({ id: { in: chosen } }, full)).length === full) {
      return null
    }
    const [card] = await read(
      {
        and: [
          { label: { equals: 'ground_report' } },
          { leadImage: { exists: true } },
          ...(reserved.size ? [{ id: { not_in: [...reserved] } }] : []),
        ],
      },
      1,
    )
    return card?.id ?? null
  }

  async function isEnough(least: number, where: Where, chosen: number[]) {
    const taken = [...used, ...reserved].filter((id) => !chosen.includes(id))
    const { totalDocs } = await payload.count({
      collection: 'articles',
      where: {
        and: [
          { _status: { equals: 'published' } },
          { language: { equals: language } },
          chosen.length ? { or: [where, { id: { in: chosen } }] } : where,
          ...(taken.length ? [{ id: { not_in: taken } }] : []),
        ],
      },
      overrideAccess: false,
    })
    return totalDocs >= least
  }
}

/** The newest stories with a photo gallery in their text. More than needed: some are already used. */
async function withGallery(payload: Payload, language: Language): Promise<number[]> {
  const { rows } = await payload.db.pool.query(
    `select id from articles
     where _status = 'published' and language = $1
       and coalesce(label::text, 'news') not in ('sponsored', 'press_release', 'opinion')
       and lead_image_id is not null
       and body @? '$.root.children[*].fields ? (@.blockType == "gallery")'
     order by first_published_at desc nulls last limit 40`,
    [language],
  )
  return rows.map((row: { id: number }) => row.id)
}

export type Breaking = { text: string; href: string | null; time: string | null }

/** The breaking bar disappears by itself when its time is over. */
export async function readBreaking(payload: Payload, now = new Date()): Promise<Breaking | null> {
  const bar = await payload.findGlobal({ slug: 'breaking-news', depth: 1, overrideAccess: false })
  // Sample text is for the newsroom only. Readers never see it.
  if (bar.text?.startsWith('नमूना')) return null
  if (!bar.enabled || !bar.text || !bar.expiresAt || new Date(bar.expiresAt) <= now) return null
  const story = bar.article && typeof bar.article === 'object' ? bar.article : null
  const isLive = story?._status === 'published' && story.slug
  return {
    text: bar.text,
    href: isLive ? toCard(story, story.language).href : null,
    time: bar.updatedAt ?? null,
  }
}
