import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'

import { env } from '@/env'
import { addSamples, removeSamples } from '@/samples/run'
import { SAMPLE_VIDEO, DESK_STEPS, deskStory, SAMPLES } from '@/samples/stories'
import { readHome } from '@/site/home'
import { mostRead } from '@/site/views'
import { openNewsroom, photoFile, type Newsroom } from './newsroom'

let room: Newsroom
const rows = async <T = Record<string, never>>(sql: string) =>
  (await room.payload.db.pool.query(sql)).rows as T[]
const one = async (sql: string) => Number(Object.values((await rows(sql))[0])[0])

/** The whole database as text. The audit log only ever grows, and the site's clock ticks by itself. */
async function picture() {
  const names = await rows<{ name: string }>(
    `select tablename as name from pg_tables where schemaname = 'public'
     and tablename not in ('audit_log', 'payload_migrations') and tablename not like 'payload_jobs%' order by 1`,
  )
  const result: Record<string, string[]> = {}
  for (const { name } of names) {
    // Settings are saved again, so their time of saving changes and nothing else.
    const cleaned = `(to_jsonb(t) - 'updated_at' - 'version_updated_at' - 'version_created_at')::text`
    result[name] = (
      await rows<{ row: string }>(`select ${cleaned} as row from "${name}" t order by 1`)
    ).map(({ row }) => row)
  }
  return result
}
const files = () =>
  ['media', 'documents'].flatMap((folder) => {
    const path = `${env.UPLOAD_DIR}/${folder}`
    return existsSync(path) ? readdirSync(path).sort() : []
  })
const samples = () =>
  one(`select count(*) from articles where headline like 'नमूना:%' or headline like 'Sample:%'`)

beforeAll(async () => {
  room = await openNewsroom()
  const { payload } = room
  for (const [slug, name] of [
    ['delhi-ncr', 'Delhi'], ['jammu-kashmir', 'Kashmir'], ['world', 'World'], ['muslim-world', 'Muslim World'],
    ['opinion', 'Opinion'], ['video', 'Video'], ['articles', 'Articles'], ['press-release', 'Press'],
    ['sports', 'Sports'], ['tech', 'Tech'],
  ]) await payload.create({ collection: 'sections', data: { slug, name, nameEnglish: name } }) // prettier-ignore
  for (const slug of ['aurangabad', 'patna', 'arwal']) {
    await payload.create({
      collection: 'districts',
      data: { slug, name: slug, nameEnglish: slug, section: room.bihar.id },
    })
  }
  // Real things that look a little like samples.
  const real = await room.draft('editor', { headline: 'नमूना लेने गाँव पहुँची टीम' })
  await room.publish('editor', real.id)
  await payload.create({
    collection: 'contact-messages',
    data: { name: 'रीना', email: 'a@example.org', subject: 'नमूना: मेरा सवाल', message: 'असली' },
  })
  await payload.updateGlobal({
    slug: 'homepage',
    data: { blocks: [{ kind: 'latest' }, { kind: 'videos' }, { kind: 'most_read' }] },
  })
  await payload.updateGlobal({ slug: 'breaking-news', data: { enabled: false } })
  await payload.updateGlobal({ slug: 'reader-support', data: { textEnglish: 'Real words' } })
  await rows(`insert into site_views (day, kind, name, views)
    values ((now() at time zone 'Asia/Kolkata')::date, 'device', 'phone', 7),
           ((now() at time zone 'Asia/Kolkata')::date, 'source', 'google', 7)`)
}, 60_000)

it('a deleted photo leaves no copy on the disk, whatever its shape', async () => {
  const before = files()
  for (const [width, height] of [
    [1600, 900],
    [1000, 1500],
    [970, 120],
  ]) {
    // prettier-ignore
    const { id } = await room.payload.create({
      collection: 'media',
      data: { alt: 'जाँच', credit: 'जाँच' },
      file: await photoFile('copy.jpg', width, height),
    })
    expect(files().length).toBeGreaterThan(before.length)
    await room.payload.delete({ collection: 'media', id })
    expect(files()).toEqual(before)
  }
})

describe('sample data', () => {
  it('comes complete, stays the same the second time, and leaves without a trace', async () => {
    const before = await picture()
    const filesBefore = files()
    const { count, logins } = await addSamples(room.payload)
    expect(count).toBe(SAMPLES.length + DESK_STEPS.length)
    expect(await samples()).toBe(count)

    // Every section, district, kind of story and kind of block has its examples.
    const perSection = await rows<{ slug: string; count: string }>(
      `select s.slug, count(*) from articles a join sections s on s.id = a.section_id
       where a.slug like 'namuna-%' and a._status = 'published' and a.language = 'hi' group by 1`,
    )
    const count_ = Object.fromEntries(perSection.map((row) => [row.slug, Number(row.count)]))
    expect(count_.bihar).toBeGreaterThan(20)
    for (const slug of [
      'delhi-ncr',
      'jammu-kashmir',
      'india',
      'world',
      'muslim-world',
      'opinion',
    ]) {
      expect(count_[slug], slug).toBeGreaterThanOrEqual(6)
    }
    for (const slug of ['video', 'articles', 'press-release', 'sports', 'tech']) {
      expect(count_[slug], slug).toBeGreaterThanOrEqual(3)
    }
    const perDistrict = await rows<{ count: string }>(
      `select count(*) from articles where slug like 'namuna-%' and language = 'hi' and district_id is not null group by district_id`,
    )
    expect(perDistrict.map((row) => Number(row.count)).filter((n) => n >= 3)).toHaveLength(4)
    expect(await one(`select count(distinct label) from articles where slug like 'namuna-%'`)).toBe(
      8,
    )
    for (const block of [
      'image',
      'gallery',
      'quote',
      'factBox',
      'timeline',
      'table',
      'document',
      'embed',
      'relatedStory',
      'liveUpdate',
      'questions',
      'confirmed',
    ]) {
      // prettier-ignore
      const found = await one(
        `select count(*) from articles where slug like 'namuna-%' and body::text like '%"blockType": "${block}"%'`,
      )
      expect(found, block).toBeGreaterThan(0)
    }
    const perTopic = await rows<{ count: string }>(
      `select count(*) from articles_rels where path = 'topics' group by topics_id order by 1`,
    )
    expect(perTopic.map((row) => Number(row.count))).toEqual([2, 3, 3, 6])
    expect(await one(`select count(*) from articles where translation_id is not null`)).toBe(2)
    expect(
      (await rows<{ workflow: string }>(
        `select version_workflow as workflow from _articles_v where latest and version_slug like 'namuna-desk-%'`,
      )).map((row) => row.workflow).sort(),
    ).toEqual(['draft', 'draft', 'in_review', 'in_review', 'removed', 'scheduled']) // prettier-ignore
    const [bus] = await rows<{ workflow: string }>(
      `select workflow from articles where slug = 'namuna-bus-timings'`,
    )
    expect(bus.workflow).toBe('corrected')
    expect(await mostRead(room.payload, 'hi')).toHaveLength(5)
    expect(await mostRead(room.payload, 'en')).toHaveLength(5)
    expect((await readHome(room.payload, 'hi')).blocks.map(({ kind }) => kind)).toContain(
      'sponsored',
    )

    // The logins work, each with its own role, and their passwords are never the same twice.
    expect(new Set(logins.map(({ password }) => password)).size).toBe(4)
    for (const { email, password, role } of logins) {
      const { user } = await room.payload.login({ collection: 'users', data: { email, password } })
      expect(user?.role).toBe(role)
    }
    await rows(
      `delete from users_sessions s using users u where u.id = s._parent_id and u.email like 'namuna-%'`,
    )

    // A second run gives the same, not more.
    const totals = async () => {
      const now = await picture()
      return Object.fromEntries(Object.entries(now).map(([name, list]) => [name, list.length]))
    }
    const first = await totals()
    const firstFiles = files().length
    await removeSamples(room.payload)
    await addSamples(room.payload)
    expect(await totals()).toEqual(first)
    expect(files()).toHaveLength(firstFiles)

    const { left, log } = await removeSamples(room.payload)
    expect(left).toEqual([])
    expect(log).toBeGreaterThan(0)
    expect(await picture()).toEqual(before)
    expect(files()).toEqual(filesBefore)
  }, 180_000)

  it('keeps what somebody changed or wrote meanwhile', async () => {
    const { payload } = room
    await removeSamples(payload)
    const { logins } = await addSamples(payload)
    await payload.updateGlobal({ slug: 'homepage', data: { blocks: [{ kind: 'opinion' }] } })
    await payload.updateGlobal({
      slug: 'reader-support',
      data: { upiId: 'paper@bank', text: 'असली' },
    })
    const { user } = await payload.login({
      collection: 'users',
      data: { email: logins[0].email, password: logins[0].password },
    })
    const own = await payload.create({
      collection: 'articles',
      draft: true,
      user: { ...user!, collection: 'users' },
      data: { ...room.complete(), headline: 'असली ड्राफ़्ट' } as never,
    })
    const { left } = await removeSamples(payload)
    expect(left.join('\n')).toContain('homepage')
    expect(left.join('\n')).toContain('असली ड्राफ़्ट')
    expect(await samples()).toBe(0)
    const home = await payload.findGlobal({ slug: 'homepage', depth: 0 })
    expect(home.blocks?.map(({ kind }) => kind)).toEqual(['opinion'])
    const support = await payload.findGlobal({ slug: 'reader-support', depth: 0 })
    expect([support.upiId, support.text, support.enabled]).toEqual(['paper@bank', 'असली', true])
    expect((await room.latest(own.id)).headline).toBe('असली ड्राफ़्ट')
  }, 120_000)

  it('refuses to run anywhere but on the own computer', () => {
    // Everything a real server needs, so that nothing but our own lock can refuse.
    const server = {
      ...process.env,
      APP_ENV: 'staging',
      SITE_URL: 'https://staging.example.com',
      S3_ENDPOINT: 'https://photos.example.com',
      S3_REGION: 'auto',
      S3_BUCKET: 'none',
      S3_ACCESS_KEY_ID: 'none',
      S3_SECRET_ACCESS_KEY: 'none',
    }
    let output = ''
    try {
      execFileSync('node_modules/.bin/payload', ['sample-data'], { env: server, stdio: 'pipe' })
      expect.unreachable('it must not run')
    } catch (error) {
      output = String((error as { stdout?: Buffer }).stdout)
    }
    expect(output).toContain('only for your own computer')
  }, 60_000)
})

describe('the sample texts', () => {
  const all = [
    ...SAMPLES.map(({ key, headline, summary }) => ({ key, headline, summary })),
    ...DESK_STEPS.map((step) => ({ key: step as string, ...deskStory(step) })),
  ]
  it('say that they are samples, and hold no address, phone number or real email', () => {
    const words = new Set<string>()
    for (const { key, headline, summary } of all) {
      expect(headline, key).toMatch(/^(नमूना|Sample):/)
      if (summary) expect(summary, key).toMatch(/नमूना|नमूने|Sample|sample/)
      words.add(headline)
    }
    expect(words.size).toBe(all.length)
    const everything = JSON.stringify([
      SAMPLES.map((sample) => sample.body(() => '')),
      DESK_STEPS.map((step) => deskStory(step).parts),
    ])
    expect(everything).not.toMatch(/\d{7,}|@/)
    const videos = SAMPLES.filter(({ section }) => section === 'video')
    expect(videos.length).toBeGreaterThan(2)
    for (const { body } of videos) {
      expect(JSON.stringify(body(() => ''))).toContain(SAMPLE_VIDEO)
    }
    const links = everything.match(/https?:[^"\s]+/g) ?? []
    expect(
      links.every((link) => link === SAMPLE_VIDEO || link.startsWith('https://x.com/ismatimes/')),
    ).toBe(true)
  })
})
