import { getPayload, type Payload, type SanitizedConfig } from 'payload'

import { env } from '../env'
import type { AdPlace } from '../lib/ad-places'
import type { Article } from '../payload-types'
import type { ArticleContext } from '../workflow/article-hooks'
import { drawAd, drawPicture } from './pictures'
import { SAMPLES, type Sample } from './stories'

/** Everything made here carries this mark, so that all of it can be found and removed. */
const MARK = 'namuna'
const NAME = 'नमूना'

/**
 * corepack pnpm sample-data          adds sample stories, ads and a sample support box
 * corepack pnpm sample-data remove   takes all of it away again
 */
export async function script(config: SanitizedConfig) {
  if (env.APP_ENV !== 'development') {
    console.log('Sample data is only for your own computer. Nothing was changed.')
    process.exit(1)
  }
  const payload = await getPayload({ config })
  await removeSamples(payload)
  if (process.argv.includes('remove')) {
    console.log('All sample data has been removed.')
  } else {
    const count = await addSamples(payload)
    console.log(`Added ${count} sample stories, the sample ads and the sample support box.`)
    console.log('To remove them: corepack pnpm sample-data remove')
  }
  process.exit(0)
}

export async function removeSamples(payload: Payload) {
  if (env.APP_ENV !== 'development') throw new Error('Sample data is only for development.')
  const { docs: stories } = await payload.find({
    collection: 'articles',
    where: { slug: { contains: `${MARK}-` } },
    pagination: false,
    depth: 0,
    select: { slug: true },
  })
  const ids = stories.filter(({ slug }) => slug?.startsWith(`${MARK}-`)).map(({ id }) => id)
  if (ids.length) {
    // The newsroom never deletes a story that was once published. Samples are the only exception,
    // so they are removed here directly, by their mark, and never through the newsroom's own rules.
    for (const statement of [
      'delete from redirects where article_id = any($1)',
      'delete from _articles_v where parent_id = any($1)',
      'delete from articles where id = any($1)',
    ]) {
      await payload.db.pool.query(statement, [ids])
    }
  }
  await payload.delete({ collection: 'ads', where: { advertiser: { contains: `${NAME}: ` } } })
  await payload.delete({ collection: 'authors', where: { slug: { contains: `${MARK}-` } } })
  await payload.delete({ collection: 'topics', where: { slug: { contains: `${MARK}-` } } })
  await payload.delete({ collection: 'media', where: { credit: { equals: NAME } } })
  const bar = await payload.findGlobal({ slug: 'breaking-news', depth: 0 })
  if (bar.text?.startsWith(`${NAME}: `)) {
    await payload.updateGlobal({
      slug: 'breaking-news',
      data: { enabled: false, text: null, article: null, expiresAt: null },
    })
  }
  const support = await payload.findGlobal({ slug: 'reader-support', depth: 0 })
  if (support.upiId === `${MARK}@example`) {
    await payload.updateGlobal({
      slug: 'reader-support',
      data: { enabled: false, upiId: null, text: null, textEnglish: null },
    })
  }
}

export async function addSamples(payload: Payload, samples: Sample[] = SAMPLES) {
  const now = Date.now()
  const pictures = new Map<string, number>()
  const picture = async (drawing: Sample['drawing'], palette: number) => {
    const key = `${drawing}-${palette}`
    if (!pictures.has(key)) {
      const { id } = await payload.create({
        collection: 'media',
        data: {
          alt: 'नमूने के लिए बनाया गया चित्र',
          caption: 'नमूना चित्र, असली फ़ोटो नहीं',
          credit: NAME,
        },
        file: await drawPicture(drawing, palette),
      })
      pictures.set(key, id)
    }
    return pictures.get(key)!
  }

  const { docs: sections } = await payload.find({
    collection: 'sections',
    pagination: false,
    depth: 0,
  })
  const { docs: desk } = await payload.find({
    collection: 'authors',
    where: { slug: { equals: 'isma-times-desk' } },
    limit: 1,
  })
  const author = async (number: string, english: string, palette: number) =>
    (
      await payload.create({
        collection: 'authors',
        data: {
          name: `${NAME} लेखक ${number}`,
          nameEnglish: `Sample Writer ${number}`,
          slug: `${MARK}-writer-${english}`,
          jobTitle: 'पद यहाँ आएगा',
          bio: 'यहाँ लेखक का सच्चा परिचय आएगा: कितने साल से पत्रकार हैं और किन विषयों पर लिखते हैं।',
          photo: await picture('hills', palette),
        },
      })
    ).id
  const authors = {
    one: await author('1', 'one', 1),
    two: await author('2', 'two', 4),
    desk: desk[0]?.id,
  }
  const topics = []
  for (const [name, english] of [
    ['नमूना विषय', 'one'],
    ['दूसरा नमूना विषय', 'two'],
  ]) {
    const topic = await payload.create({
      collection: 'topics',
      data: { name, nameEnglish: `Sample topic ${english}`, slug: `${MARK}-topic-${english}` },
    })
    topics.push(topic.id)
  }

  for (const sample of samples) {
    const firstPublishedAt = new Date(now - sample.hoursAgo * 3_600_000).toISOString()
    let next = 0
    const fill = async (value: unknown): Promise<unknown> => {
      if (value === 'photo') return picture((['hills', 'city', 'river'] as const)[next % 3], next++)
      if (Array.isArray(value)) {
        const result = []
        for (const item of value) result.push(await fill(item))
        return result
      }
      if (!value || typeof value !== 'object') return value
      const result: Record<string, unknown> = {}
      for (const [key, item] of Object.entries(value)) result[key] = await fill(item)
      return result
    }
    const children = []
    for (const part of sample.body((minutes) => new Date(now - minutes * 60_000).toISOString())) {
      children.push(
        toNode(
          typeof part === 'object' && 'block' in part
            ? { block: (await fill(part.block)) as object }
            : part,
        ),
      )
    }
    const context = { articleImport: { firstPublishedAt } } satisfies ArticleContext
    const { id } = await payload.create({
      collection: 'articles',
      context,
      data: {
        language: 'hi',
        slug: `${MARK}-${sample.key}`,
        headline: sample.headline,
        summary: sample.summary,
        label: sample.label,
        section: sections.find(({ slug }) => slug === sample.section)?.id,
        authors: authors[sample.author] ? [authors[sample.author]!] : [],
        topics: sample.topics ? topics : [],
        leadImage: await picture(sample.drawing, sample.palette),
        sources: sample.sources,
        body: {
          root: { type: 'root', format: '', indent: 0, version: 1, direction: 'ltr', children },
        } as Article['body'],
        _status: 'published',
      },
    })
    if (sample.label === 'explainer') {
      await payload.update({ collection: 'topics', id: topics[0], data: { mainExplainer: id } })
    }
    if (sample.label === 'live') {
      const bar = await payload.findGlobal({ slug: 'breaking-news', depth: 0 })
      if (!bar.enabled) {
        await payload.updateGlobal({
          slug: 'breaking-news',
          data: {
            enabled: true,
            text: `${NAME}: ब्रेकिंग न्यूज़ की पट्टी यहाँ दिखेगी`,
            article: id,
            expiresAt: new Date(now + 7 * 86_400_000).toISOString(),
          },
        })
      }
    }
    // Readers see these two only after an editor's work, so the sample fills them in directly.
    if (sample.isUpdated) {
      await payload.db.pool.query(
        'update articles set meaningfully_updated_at = $2 where id = $1',
        [id, new Date(now - 12 * 60_000).toISOString()],
      )
    }
    for (const [index, text] of (sample.corrections ?? []).entries()) {
      await payload.db.pool.query(
        `insert into articles_correction_notes (_order, _parent_id, id, text, date, published) values ($1, $2, $3, $4, $5, true)`,
        [index + 1, id, `${MARK}-${id}-${index}`, text, new Date(now).toISOString()],
      )
    }
  }

  await addAds(payload)
  const support = await payload.findGlobal({ slug: 'reader-support', depth: 0 })
  if (!support.upiId && !support.link) {
    await payload.updateGlobal({
      slug: 'reader-support',
      data: {
        enabled: true,
        // Not a real bank name, so nobody can send money to it.
        upiId: `${MARK}@example`,
        text: 'नमूना: पाठक यहाँ से अख़बार को आर्थिक सहयोग दे सकेंगे। अभी यह बटन काम नहीं करता।',
      },
    })
  }
  const homepage = await payload.findGlobal({ slug: 'homepage', depth: 0 })
  const blocks = homepage.blocks ?? []
  if (!blocks.some(({ kind }) => kind === 'sponsored')) {
    const place = blocks.findIndex(({ kind }) => kind === 'videos') + 1 || blocks.length
    await payload.updateGlobal({
      slug: 'homepage',
      data: {
        blocks: [...blocks.slice(0, place), { kind: 'sponsored' as const }, ...blocks.slice(place)],
      },
    })
  }
  return samples.length
}

async function addAds(payload: Payload) {
  const image = async (...drawing: Parameters<typeof drawAd>) =>
    (
      await payload.create({
        collection: 'media',
        data: { alt: `${drawing[2]}: ${drawing[3]}`, credit: NAME },
        file: await drawAd(...drawing),
      })
    ).id
  const ads: [AdPlace, string, string, number][] = [
    ['home_top', 'नमूना विज्ञापन', 'आपका विज्ञापन यहाँ', 4],
    ['home_side', 'नमूना विज्ञापन', 'आपकी दुकान यहाँ', 0],
    ['home_middle', 'नमूना विज्ञापन', 'आपका स्कूल यहाँ', 1],
    ['article_top', 'नमूना विज्ञापन', 'आपका विज्ञापन यहाँ', 3],
    ['article_middle', 'नमूना विज्ञापन', 'आपकी दुकान यहाँ', 4],
    ['article_side', 'नमूना विज्ञापन', 'आपकी संस्था यहाँ', 2],
    ['article_end', 'नमूना विज्ञापन', 'आपका विज्ञापन यहाँ', 0],
  ]
  for (const [place, title, line, palette] of ads) {
    const isBox = place.endsWith('side') || place === 'article_middle'
    const height = place === 'article_side' ? 600 : 250
    await payload.create({
      collection: 'ads',
      data: {
        advertiser: `${NAME}: ${place}`,
        place,
        image: isBox
          ? await image(300, height, title, line, palette)
          : await image(970, 120, title, line, palette),
        phoneImage: isBox ? null : await image(320, 100, title, line, palette),
        startsAt: new Date().toISOString(),
        endsAt: new Date(Date.now() + 365 * 86_400_000).toISOString(),
        active: true,
      },
    })
  }
}

function toNode(part: string | { h2: string } | { list: string[] } | { block: object }) {
  const base = { format: '', indent: 0, version: 1, direction: 'ltr' as const }
  const text = (value: string) => [
    { type: 'text', text: value, format: 0, style: '', mode: 'normal', detail: 0, version: 1 },
  ]
  if (typeof part === 'string') return { ...base, type: 'paragraph', children: text(part) }
  if ('h2' in part) return { ...base, type: 'heading', tag: 'h2', children: text(part.h2) }
  if ('list' in part) {
    return {
      ...base,
      type: 'list',
      tag: 'ul',
      listType: 'bullet',
      start: 1,
      children: part.list.map((item, index) => ({
        ...base,
        type: 'listitem',
        value: index + 1,
        children: text(item),
      })),
    }
  }
  return { type: 'block', version: 2, format: '', fields: part.block }
}
