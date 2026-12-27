import { randomBytes } from 'node:crypto'
import { getPayload, type Payload, type SanitizedConfig } from 'payload'

import { ROLES, type Role } from '../access/roles'
import { env } from '../env'
import type { AdPlace } from '../lib/ad-places'
import type { Article, Homepage, User } from '../payload-types'
import type { ArticleContext } from '../workflow/article-hooks'
import { drawAd, drawPdf, drawPicture, type Shape } from './pictures'
import { DESK_STEPS, deskStory, SAMPLES, type Part, type Sample } from './stories'

/** Everything made here carries this mark, so that all of it can be found and removed. */
const MARK = 'namuna'
const NAME = 'नमूना'

/**
 * corepack pnpm sample-data          adds sample stories, people, messages, ads and page views
 * corepack pnpm sample-data remove   takes all of it away again
 */
export async function script(config: SanitizedConfig) {
  if (env.APP_ENV !== 'development') {
    console.log('Sample data is only for your own computer. Nothing was changed.')
    process.exit(1)
  }
  const payload = await getPayload({ config })
  if (process.argv.includes('remove')) {
    const { left, log } = await removeSamples(payload)
    console.log('All sample data has been removed.')
    for (const line of left) console.log(`Left alone: ${line}`)
    console.log(`The record of work cannot be erased. It keeps ${log} lines about sample items.`)
  } else {
    const { totalDocs: people } = await payload.count({
      collection: 'users',
      where: { email: { not_like: `${MARK}-` } },
    })
    if (!people) {
      console.log('First open /admin and create your own account. Nothing was changed.')
      process.exit(1)
    }
    await removeSamples(payload)
    const { count, logins } = await addSamples(payload)
    console.log(`Added ${count} sample stories, and sample people, messages, ads and page views.`)
    console.log(
      'Logins for trying each role. They are shown only now, and work only on this computer:',
    )
    for (const { role, email, password } of logins) {
      console.log(`  ${role.padEnd(10)}  ${email.padEnd(32)}  ${password}`)
    }
    console.log('To remove everything: corepack pnpm sample-data remove')
  }
  process.exit(0)
}

type Blocks = NonNullable<Homepage['blocks']>
type Bar = {
  enabled: boolean
  text: string | null
  article: number | null
  expiresAt: string | null
}
type Support = {
  enabled: boolean
  upiId: string | null
  text: string | null
  textEnglish: string | null
}
type Views = { day: string; kind: string; name: string; views: number }[]
/** What was there before, and what exactly was added. Kept in the database until the removal. */
type Memory = {
  stories: number[]
  views: Views
  homepage?: { before: Blocks; after: Blocks; versions: number[] }
  bar?: { before: Bar; after: Bar }
  support?: { before: Support; after: Support }
}
const MEMORY = 'sample-data'

/** Compares two settings by what an editor sees, without row numbers. */
const same = (one: unknown, two: unknown) => {
  const plain = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(plain)
    if (!value || typeof value !== 'object') return value ?? null
    return Object.entries(value)
      .filter(
        ([key, item]) => key !== 'id' && item !== null && item !== undefined && item !== false,
      )
      .filter(([, item]) => !Array.isArray(item) || item.length)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, item]) => [key, plain(item)])
  }
  return JSON.stringify(plain(one)) === JSON.stringify(plain(two))
}

const readBlocks = async (payload: Payload): Promise<Blocks> =>
  (await payload.findGlobal({ slug: 'homepage', depth: 0 })).blocks ?? []
async function readBar(payload: Payload): Promise<Bar> {
  const bar = await payload.findGlobal({ slug: 'breaking-news', depth: 0 })
  return {
    enabled: bar.enabled ?? false,
    text: bar.text ?? null,
    article: (bar.article as number | null) ?? null,
    expiresAt: bar.expiresAt ?? null,
  }
}
async function readSupport(payload: Payload): Promise<Support> {
  const support = await payload.findGlobal({ slug: 'reader-support', depth: 0 })
  return {
    enabled: support.enabled ?? false,
    upiId: support.upiId ?? null,
    text: support.text ?? null,
    textEnglish: support.textEnglish ?? null,
  }
}

/** Changes the homepage blocks and tells which entries this made in the homepage's history. */
async function saveBlocks(payload: Payload, blocks: Blocks): Promise<number[]> {
  const ids = async () =>
    (await payload.db.pool.query<{ id: number }>('select id from _homepage_v')).rows.map(
      ({ id }) => id,
    )
  const before = await ids()
  await payload.updateGlobal({ slug: 'homepage', data: { blocks } })
  return (await ids()).filter((id) => !before.includes(id))
}

export async function removeSamples(payload: Payload) {
  if (env.APP_ENV !== 'development') throw new Error('Sample data is only for development.')
  const query = (sql: string, values: unknown[] = []) => payload.db.pool.query(sql, values)
  const memory = await payload.kv.get<Memory>(MEMORY)
  const left: string[] = []

  // The mark finds them too, in case an earlier run was interrupted.
  const { rows } = await query(
    `select id from articles where id = any($1)
       or (slug like $2 and (headline like '${NAME}:%' or headline like 'Sample:%'))`,
    [memory?.stories ?? [], `${MARK}-%`],
  )
  const stories = rows.map((row) => row.id as number)

  // First the settings, while the sample stories they point to still exist.
  if (memory?.homepage) {
    const { before, after, versions } = memory.homepage
    let own = versions
    if (same(await readBlocks(payload), after)) {
      own = [...versions, ...(await saveBlocks(payload, before))]
    } else {
      left.push('the homepage, because somebody changed it after the sample data came')
    }
    await query('delete from _homepage_v where id = any($1)', [own])
  }
  const bar = await readBar(payload)
  if (memory?.bar && same(bar, memory.bar.after)) {
    await payload.updateGlobal({ slug: 'breaking-news', data: memory.bar.before })
  } else if (bar.text?.startsWith(`${NAME}: `)) {
    await payload.updateGlobal({
      slug: 'breaking-news',
      data: { enabled: false, text: null, article: null, expiresAt: null },
    })
  }
  const support = await readSupport(payload)
  if (memory?.support && same(support, memory.support.after)) {
    await payload.updateGlobal({ slug: 'reader-support', data: memory.support.before })
  } else if (support.upiId === `${MARK}@example`) {
    await payload.updateGlobal({
      slug: 'reader-support',
      data: { enabled: false, upiId: null, text: null, textEnglish: null },
    })
  }

  const clear = async (
    collection: Parameters<Payload['delete']>[0]['collection'],
    where: Parameters<Payload['delete']>[0]['where'],
  ) => {
    const { errors } = (await payload.delete({ collection, where: where! })) as {
      errors: { message: string }[]
    }
    if (errors.length) throw new Error(`${collection}: ${errors[0].message}`)
  }
  await clear('newsletters', { subject: { contains: `${NAME}: ` } })

  // The newsroom never deletes a story that was once published. Samples are the only exception,
  // so they are removed here directly, by their mark, and never through the newsroom's own rules.
  // Their search entries, page views and links go with them.
  for (const statement of [
    'delete from redirects where article_id = any($1)',
    'delete from _articles_v where parent_id = any($1)',
    'delete from articles where id = any($1)',
  ]) {
    await query(statement, [stories])
  }
  await query('delete from redirects where "from" like $1 or "to" like $1', [`%/${MARK}-%`])
  // The site counts all views of a day together, so exactly the invented part is taken off again.
  await query(
    `update site_views s set views = s.views - v.views
     from jsonb_to_recordset($1::jsonb) as v(day date, kind text, name text, views int)
     where s.day = v.day and s.kind = v.kind and s.name = v.name`,
    [JSON.stringify(memory?.views ?? [])],
  )
  await query('delete from site_views where views <= 0')

  await clear('ads', { advertiser: { contains: `${NAME}: ` } })
  const marked = { slug: { contains: `${MARK}-` }, name: { contains: NAME } }
  await clear('authors', { and: [{ slug: marked.slug }, { name: marked.name }] })
  await clear('topics', { and: [{ slug: marked.slug }, { name: marked.name }] })
  await clear('media', { credit: { equals: NAME } })
  await clear('documents', { title: { contains: `${NAME}: ` } })
  await clear('contact-messages', {
    and: [{ subject: { contains: `${NAME}: ` } }, { email: { contains: '@example.com' } }],
  })
  await clear('subscribers', { email: { contains: `${MARK}-reader-` } })

  const logins = ROLES.map(emailOf)
  const { rows: written } = await query(
    `select a.id, coalesce(a.headline, '') as headline from articles a
     join users u on u.id = a.created_by_id where u.email = any($1)`,
    [logins],
  )
  for (const { id, headline } of written) {
    left.push(`story ${id} "${headline}", which was written with a sample login`)
  }
  const { rows: photos } = await query(
    `select count(*)::int as count from media m join users u on u.id = m.uploaded_by_id
     where u.email = any($1)`,
    [logins],
  )
  if (photos[0].count) left.push(`${photos[0].count} photos, uploaded with a sample login`)
  await clear('users', { email: { in: logins } })
  await payload.kv.delete(MEMORY)
  const { rows: log } = await query(
    `select count(*)::int as count from audit_log
     where target_title like '%${NAME}%' or target_title like 'Sample:%' or user_name like '${NAME}%'`,
  )
  return { left, log: log[0].count as number }
}

const emailOf = (role: Role) => `${MARK}-${role.replace('_', '-')}@example.com`
const ROLE_NAMES: Record<Role, string> = {
  reporter: `${NAME} रिपोर्टर`,
  sub_editor: `${NAME} उप-संपादक`,
  editor: `${NAME} संपादक`,
  admin: `${NAME} एडमिन`,
}

export async function addSamples(payload: Payload, samples: Sample[] = SAMPLES) {
  if (env.APP_ENV !== 'development') throw new Error('Sample data is only for development.')
  const now = Date.now()
  const memory: Memory = { stories: [], views: [] }
  // Saved after every step, so that an interrupted run can be cleaned up too.
  const remember = () => payload.kv.set(MEMORY, memory)

  const pictures = new Map<string, number>()
  const picture = async (
    drawing: Parameters<typeof drawPicture>[0],
    palette: number,
    shape: Shape = 'wide',
  ) => {
    const key = `${drawing}-${palette % 5}-${shape}`
    if (!pictures.has(key)) {
      const { id } = await payload.create({
        collection: 'media',
        data: {
          alt: 'नमूने के लिए बनाया गया चित्र',
          caption: 'नमूना चित्र, असली फ़ोटो नहीं',
          credit: NAME,
        },
        file: await drawPicture(drawing, palette, shape),
      })
      pictures.set(key, id)
    }
    return pictures.get(key)!
  }

  const logins: { role: Role; email: string; password: string }[] = []
  const people = {} as Record<Role, User>
  for (const role of ROLES) {
    const login = { role, email: emailOf(role), password: randomBytes(15).toString('base64url') }
    people[role] = (await payload.create({
      collection: 'users',
      data: { name: ROLE_NAMES[role], email: login.email, password: login.password, role },
    })) as User
    logins.push(login)
  }
  const as = (role: Role) => ({ ...people[role], collection: 'users' as const })

  const all = { pagination: false, depth: 0 } as const
  const { docs: sections } = await payload.find({ collection: 'sections', ...all })
  const { docs: districts } = await payload.find({ collection: 'districts', ...all })
  const { docs: desk } = await payload.find({
    collection: 'authors',
    where: { slug: { equals: 'isma-times-desk' } },
    limit: 1,
  })
  const author = async (number: string, english: string, more: object) =>
    (
      await payload.create({
        collection: 'authors',
        data: {
          name: `${NAME} लेखक ${number}`,
          nameEnglish: `Sample Writer ${number}`,
          slug: `${MARK}-writer-${english}`,
          ...more,
        },
      })
    ).id
  const about = {
    jobTitle: 'पद यहाँ आएगा',
    bio: 'यहाँ लेखक का सच्चा परिचय आएगा: कितने साल से पत्रकार हैं और किन विषयों पर लिखते हैं।',
  }
  const one = await author('1', 'one', { ...about, photo: await picture('hills', 1) })
  const authors = {
    one,
    two: await author('2', 'two', { ...about, photo: await picture('hills', 4) }),
    // One with nothing but a name, and one without a photo.
    three: await author('3', 'three', {}),
    four: await author('4', 'four', about),
    desk: desk[0]?.id ?? one,
  }
  const topics = {} as Record<'one' | 'two' | 'three' | 'four', number>
  for (const [english, name] of [
    ['one', 'नमूना विषय'],
    ['two', 'दूसरा नमूना विषय'],
    ['three', 'तीसरा नमूना विषय'],
    ['four', 'चौथा नमूना विषय'],
  ] as const) {
    const topic = await payload.create({
      collection: 'topics',
      data: { name, nameEnglish: `Sample topic ${english}`, slug: `${MARK}-topic-${english}` },
    })
    topics[english] = topic.id
  }
  const { id: document } = await payload.create({
    collection: 'documents',
    data: { title: `${NAME}: दस्तावेज़ ऐसा दिखेगा` },
    file: drawPdf(),
  })

  const made = new Map<string, number>()
  for (const sample of samples) {
    const firstPublishedAt = new Date(now - sample.hoursAgo * 3_600_000).toISOString()
    let next = 0
    const fill = async (value: unknown): Promise<unknown> => {
      if (value === 'photo') return picture((['hills', 'city', 'river'] as const)[next % 3], next++)
      if (value === 'tall photo') return picture('river', 2, 'tall')
      if (value === 'small photo') return picture('hills', 3, 'small')
      if (value === 'sample document') return document
      if (typeof value === 'string' && value.startsWith('story:')) return made.get(value.slice(6))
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
    const parts: Part[] = []
    for (const part of sample.body((minutes) => new Date(now - minutes * 60_000).toISOString())) {
      parts.push(
        typeof part === 'object' && 'block' in part
          ? { block: (await fill(part.block)) as Record<string, unknown> }
          : part,
      )
    }
    const { id } = await payload.create({
      collection: 'articles',
      context: { articleImport: { firstPublishedAt } } satisfies ArticleContext,
      data: {
        language: sample.language ?? 'hi',
        slug: `${MARK}-${sample.key}`,
        headline: sample.headline,
        summary: sample.summary,
        label: sample.label,
        section: sections.find(({ slug }) => slug === sample.section)?.id,
        district: districts.find(({ slug }) => slug === sample.district)?.id,
        authors: [...new Set(sample.authors.map((writer) => authors[writer]))],
        topics: sample.topics?.map((topic) => topics[topic]) ?? [],
        leadImage: sample.drawing && (await picture(sample.drawing, sample.palette, sample.shape)),
        translation: sample.translationOf ? made.get(sample.translationOf) : null,
        sources: sample.sources,
        body: bodyOf(parts),
        _status: 'published',
      },
    })
    made.set(sample.key, id)
    memory.stories.push(id)
    if (sample.label === 'explainer') {
      await payload.update({ collection: 'topics', id: topics.one, data: { mainExplainer: id } })
    }
    // Later changes to a live story go through the same steps as an editor's work.
    if (sample.isUpdated || sample.corrections) {
      await payload.update({
        collection: 'articles',
        id,
        user: as('editor'),
        data: {
          majorUpdate: sample.isUpdated ?? false,
          correctionNotes: sample.corrections?.map((text) => ({ text })) ?? [],
          _status: 'published',
        },
      })
    }
  }
  await remember()

  const [bihar] = sections.filter(({ slug }) => slug === 'bihar')
  for (const [index, step] of DESK_STEPS.entries()) {
    const { headline, summary, parts } = deskStory(step)
    const { id } = await payload.create({
      collection: 'articles',
      draft: true,
      user: as('reporter'),
      data: {
        language: 'hi',
        slug: `${MARK}-desk-${step}`,
        headline,
        summary,
        label: 'news',
        section: bihar?.id ?? sections[0]?.id,
        authors: [authors.one],
        leadImage: await picture('city', index),
        body: bodyOf(parts),
        ...(step === 'sensitive' && {
          sensitiveKinds: ['minors'],
          sensitiveChecklist: { namedSource: true, accusedResponse: true, identityProtected: true },
        }),
        _status: 'draft',
      },
    })
    memory.stories.push(id)
    await remember()
    const go = (role: Role, context: ArticleContext) =>
      payload.update({
        collection: 'articles',
        id,
        draft: context.articleAction !== 'remove',
        user: as(role),
        data: { _status: 'draft' },
        context,
      })
    if (step === 'draft') continue
    await go('reporter', { articleAction: 'submit' })
    if (step === 'back') {
      await go('sub_editor', {
        articleAction: 'send_back',
        articleNote: `${NAME}: दूसरे व्यक्ति से भी बात करें और फिर भेजें।`,
      })
    }
    if (step === 'scheduled') {
      const publishAt = new Date(now + 730 * 86_400_000).toISOString()
      await go('editor', { articleAction: 'schedule', articlePublishAt: publishAt })
    }
    if (step === 'removed') {
      await payload.update({
        collection: 'articles',
        id,
        user: as('editor'),
        data: { _status: 'published' },
      })
      await go('editor', { articleAction: 'remove', articleNote: `${NAME}: हटाने का कारण` })
    }
  }

  await addReaders(payload, made)
  const live = samples.find(({ label }) => label === 'live')
  const bar = await readBar(payload)
  if (!bar.enabled && live) {
    memory.bar = {
      before: bar,
      after: {
        enabled: true,
        text: `${NAME}: ब्रेकिंग न्यूज़ की पट्टी यहाँ दिखेगी`,
        article: made.get(live.key)!,
        expiresAt: new Date(now + 7 * 86_400_000).toISOString(),
      },
    }
    await remember()
    await payload.updateGlobal({ slug: 'breaking-news', data: memory.bar.after })
  }

  await addAds(payload)
  const support = await payload.findGlobal({ slug: 'reader-support', depth: 0 })
  if (!support.upiId && !support.link) {
    const before = await readSupport(payload)
    const after = {
      ...before,
      enabled: true,
      // Not a real bank name, so nobody can send money to it.
      upiId: `${MARK}@example`,
      text: 'नमूना: पाठक यहाँ से अख़बार को आर्थिक सहयोग दे सकेंगे। अभी यह बटन काम नहीं करता।',
    }
    memory.support = { before, after }
    await remember()
    await payload.updateGlobal({ slug: 'reader-support', data: after })
  }
  const blocks = await readBlocks(payload)
  if (!blocks.some(({ kind }) => kind === 'sponsored')) {
    const place = blocks.findIndex(({ kind }) => kind === 'videos') + 1 || blocks.length
    const after = [
      ...blocks.slice(0, place),
      { kind: 'sponsored' as const },
      ...blocks.slice(place),
    ]
    // Remembered first: if the run stops here, the old order can still be put back.
    memory.homepage = { before: blocks, after, versions: [] }
    await remember()
    memory.homepage.versions = await saveBlocks(payload, after)
    await remember()
  }

  memory.views = await addViews(
    payload,
    samples.map(({ key }) => made.get(key)!),
  )
  await remember()
  return { count: memory.stories.length, logins }
}

const bodyOf = (parts: Part[]) =>
  ({
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr',
      children: parts.map(toNode),
    },
  }) as Article['body']

/** Messages, newsletter readers and a newsletter that nobody has sent. */
async function addReaders(payload: Payload, made: Map<string, number>) {
  const messages = [
    ['सलमा', 'नल का पानी', 'यह नमूना संदेश है। हमारे मोहल्ले में पानी सुबह देर से आता है। क्या इस पर खबर होगी?'],
    ['रवि', 'खबर में सुधार', 'यह नमूना संदेश है। मेले वाली खबर में दिन गलत लिखा है। कृपया देख लें।'],
    ['Asha', 'Praise', 'This is a sample message. I liked the story about the old letters.'],
  ]
  for (const [index, [name, subject, message]] of messages.entries()) {
    await payload.create({
      collection: 'contact-messages',
      data: {
        name: `${NAME} ${name}`,
        email: `${MARK}-reader-${index + 1}@example.com`,
        subject: `${NAME}: ${subject}`,
        message,
        handled: index === 2,
      },
    })
  }
  const time = new Date().toISOString()
  for (const [index, status] of (['active', 'pending', 'unsubscribed'] as const).entries()) {
    await payload.create({
      collection: 'subscribers',
      data: {
        // Mail to example.com never reaches anybody. The name is reserved for examples.
        email: `${MARK}-reader-${index + 1}@example.com`,
        language: index === 2 ? 'en' : 'hi',
        status,
        consentAt: time,
        confirmedAt: status === 'pending' ? null : time,
        unsubscribedAt: status === 'unsubscribed' ? time : null,
      },
    })
  }
  const stories = [...made.values()].slice(0, 4)
  await payload.create({
    collection: 'newsletters',
    data: {
      subject: `${NAME}: इस हफ़्ते की खबरें`,
      intro: 'यह नमूना न्यूज़लेटर है। इसे भेजा नहीं गया है।',
      language: 'hi',
      stories,
      status: 'draft',
    },
  })
}

/** Thirty days of invented page views. Only sample stories get them, so real stories stay true. */
async function addViews(payload: Payload, stories: number[]): Promise<Views> {
  const split = (total: number, shares: [string, number][]) => {
    let rest = total
    return shares.map(([name, share], index): [string, number] => {
      const views = index === shares.length - 1 ? rest : Math.floor(total * share)
      rest -= views
      return [name, views]
    })
  }
  const days = Array.from({ length: 30 }, (_, day) => day)
  const read = days.flatMap((day) =>
    stories.map((id, index) => ({
      id,
      day,
      // The same numbers every time: more for some stories, more at the weekend, slowly growing.
      views: Math.round((8 + ((index * 37) % 90)) * (1.25 - day / 60) * (day % 7 < 2 ? 1.3 : 1)),
    })),
  )
  await payload.db.pool.query(
    `insert into article_views (article_id, day, views)
     select v.id, (now() at time zone 'Asia/Kolkata')::date - v.day, v.views
     from jsonb_to_recordset($1::jsonb) as v(id int, day int, views int)`,
    [JSON.stringify(read)],
  )
  const kinds = days.flatMap((day) => {
    const onStories = read.filter((row) => row.day === day).reduce((sum, row) => sum + row.views, 0)
    const home = Math.round(onStories * 0.3)
    const list = Math.round(onStories * 0.12)
    const total = onStories + home + list
    return [
      ...split(total, [['computer', 0.18], ['phone', 0]]).map((row) => ['device', ...row]),
      ...split(total, [
        ['google', 0.34], ['whatsapp', 0.27], ['facebook', 0.12], ['ai', 0.03],
        ['x', 0.02], ['other', 0.04], ['direct', 0],
      ]).map((row) => ['source', ...row]),
      ['page', 'home', home], ['page', 'list', list], ['page', 'page', onStories],
    ].map(([kind, name, views]) => ({ day, kind, name, views })) // prettier-ignore
  })
  const { rows } = await payload.db.pool.query(
    `with new as (
       select (now() at time zone 'Asia/Kolkata')::date - v.day as day, v.kind, v.name, v.views
       from jsonb_to_recordset($1::jsonb) as v(day int, kind text, name text, views int)),
     saved as (
       insert into site_views (day, kind, name, views) select * from new
       on conflict (day, kind, name) do update set views = site_views.views + excluded.views)
     select day::text, kind, name, views from new`,
    [JSON.stringify(kinds)],
  )
  return rows as Views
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

function toNode(part: Part) {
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
