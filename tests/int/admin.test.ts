import config from '@payload-config'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

import { axisSteps, change, readPeriod, readReadership } from '@/admin/analytics'
import { hindiEditor } from '@/admin/hindi'
import { isHindi, say } from '@/admin/words'
import { proxy } from '@/proxy'
import { NextRequest } from 'next/server'
import { openNewsroom, type Newsroom } from './newsroom'

type Data = Record<string, unknown>
const keysOf = (value: unknown): unknown =>
  value && typeof value === 'object'
    ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, keysOf(item)]))
    : null

describe('two languages', () => {
  it('has English for every Hindi text on the newsroom screens', async () => {
    const missing = new Set<string>()
    const seen = new Set<unknown>()
    const walk = (value: unknown, path: string) => {
      if (!value || typeof value !== 'object' || seen.has(value)) return
      seen.add(value)
      for (const [key, item] of Object.entries(value as Data)) {
        if (typeof item === 'string') {
          const shown = ['label', 'singular', 'plural', 'group', 'description', 'placeholder', 'en']
          if (shown.includes(key) && isHindi(item)) missing.add(`${path}.${key}: ${item}`)
        } else walk(item, `${path}.${key}`)
      }
    }
    const { collections, globals, blocks } = await config
    walk(collections, 'collections')
    walk(globals, 'globals')
    walk(blocks, 'blocks')
    expect([...missing]).toEqual([])
  })

  it('has English for every message written in the newsroom code', () => {
    const folders = ['collections', 'globals', 'blocks', 'workflow', 'components/admin', 'fields']
    const files = folders.flatMap((folder) =>
      readdirSync(join('src', folder)).map((name) => join('src', folder, name)),
    )
    // Email texts for readers are not part of the panel.
    const texts = files
      .filter((file) => !file.endsWith('send-newsletters.ts'))
      .flatMap((file) =>
        [...readFileSync(file, 'utf8').matchAll(/(?<=[\s(,:?[{=])'((?:[^'\\\n]|\\.)*)'/g)].map(
          (m) => m[1],
        ),
      )
      .filter((text) => isHindi(text) && !/^(हिन्दी|न्यूज़लेटर बंद|अनजान गलती)/.test(text))
    expect(texts.length).toBeGreaterThan(200)
    expect([...new Set(texts.filter((text) => isHindi(say(text, 'en'))))]).toEqual([])
  })

  it('translates messages with changing parts', () => {
    expect(say('ज़्यादा से ज़्यादा 60 अक्षर लिखें। अभी 72 हैं।', 'en')).toBe(
      'At most 60 characters. Now there are 72.',
    )
    expect(say('"समीक्षा में" स्थिति में यह काम नहीं हो सकता।', 'en')).toBe(
      'This cannot be done while the status is "In review".',
    )
  })

  it('knows the same editor words in Hindi, and no menu group is mixed up', async () => {
    const { i18n, collections } = await config
    const translations = i18n.translations as unknown as Record<string, Data>
    expect(keysOf(hindiEditor.lexical)).toEqual(keysOf(translations.en.lexical))
    const { general } = (
      i18n.supportedLanguages as unknown as Record<string, { translations: Data }>
    ).hi.translations as { general: Record<string, string> }
    const groups = collections.map(({ admin }) => (admin.group as { hi?: string } | undefined)?.hi)
    expect(groups).not.toContain(general.globals)
    expect(groups).not.toContain(general.collections)
  })

  it('opens in English even in a Hindi browser, until somebody chooses', () => {
    const visit = (cookie?: string) =>
      proxy(
        new NextRequest('http://localhost:3401/admin/login', {
          headers: { 'accept-language': 'hi-IN,hi', ...(cookie && { cookie }) },
        }),
      )
    const first = visit()
    expect(first.headers.get('x-middleware-request-accept-language')).toBe('en')
    expect(first.cookies.get('payload-lng')?.value).toBe('en')
    expect(visit('payload-lng=hi').cookies.get('payload-lng')).toBeUndefined()
  })
})

describe('dashboard numbers', () => {
  let room: Newsroom
  beforeAll(async () => {
    room = await openNewsroom()
  })

  it('answers in the language of the panel', async () => {
    const { id } = await room.draft('reporter')
    const refuse = async (language: string) => {
      const { handleEndpoints } = await import('payload')
      const response = await handleEndpoints({
        config,
        request: new Request(`http://localhost:3401/api/articles/${id}/workflow`, {
          method: 'POST',
          headers: {
            Authorization: `JWT ${room.people.reporter.token}`,
            'Content-Type': 'application/json',
            'Accept-Language': 'hi',
            Cookie: `payload-lng=${language}`,
          },
          body: JSON.stringify({ action: 'remove', note: 'x' }),
        }),
      })
      return (await response.json()).errors[0].message
    }
    expect(await refuse('en')).toBe('You are not allowed to do this.')
    expect(await refuse('hi')).toBe('आपको यह काम करने की अनुमति नहीं है।')
  })

  it('adds up real views, and compares only with a complete earlier period', async () => {
    const { id } = await room.draft('editor')
    await room.publish('editor', id)
    const pool = room.payload.db.pool
    const today = `(now() at time zone 'Asia/Kolkata')::date`
    await pool.query(`insert into site_views values
      (${today}, 'device', 'phone', 30), (${today}, 'device', 'computer', 10), (${today}, 'source', 'google', 40),
      (${today} - 6, 'device', 'phone', 5), (${today} - 7, 'device', 'phone', 30)`)
    await pool.query(`insert into article_views values ($1, ${today}, 25)`, [id])
    const week = await readReadership(room.payload, 7)
    expect(week.days).toHaveLength(7)
    expect(week.days.map(({ views }) => views)).toEqual([5, 0, 0, 0, 0, 0, 40])
    expect(week.total).toBe(45)
    expect(week.before).toBeNull()
    expect(week.devices).toEqual([
      { name: 'phone', views: 35 },
      { name: 'computer', views: 10 },
    ])
    expect(week.sources).toEqual([{ name: 'google', views: 40 }])
    expect(week.sections).toEqual([{ name: 'bihar', views: 25 }])
    expect(week.top).toEqual([{ id, headline: 'गया में नया पुल खुला', section: 'bihar', views: 25 }])
    await pool.query(`insert into site_views values (${today} - 13, 'device', 'phone', 6)`)
    expect((await readReadership(room.payload, 7)).before).toBe(36)
  })

  it('uses honest changes and clean axis steps', () => {
    expect([change(45, 36), change(5, 0), change(5, null), change(1, 2)]).toEqual([
      25,
      null,
      null,
      -50,
    ])
    expect([axisSteps(0), axisSteps(3), axisSteps(37), axisSteps(1680)]).toEqual([
      [0, 1], [0, 1, 2, 3], [0, 10, 20, 30, 40], [0, 500, 1000, 1500, 2000],
    ]) // prettier-ignore
    expect([readPeriod('7'), readPeriod('5000'), readPeriod(undefined)]).toEqual([7, 30, 30])
  })

  it('gives lists only to the admin, safe for Excel', async () => {
    await room.payload.create({
      collection: 'contact-messages',
      data: { name: '=cmd()', email: 'a@example.com', subject: 'विषय "एक"', message: 'दो\nपंक्ति' },
    })
    for (const who of [null, 'reporter', 'editor'] as const) {
      expect((await room.api(who, 'GET', '/contact-messages/export')).status).toBe(403)
      expect((await room.api(who, 'GET', '/subscribers/export')).status).toBe(403)
    }
    const { status, text, headers } = await room.api('admin', 'GET', '/contact-messages/export')
    expect(status).toBe(200)
    expect(headers.get('content-disposition')).toMatch(/contact-messages-\d{4}-\d\d-\d\d\.csv/)
    expect(text).toContain(`"'=cmd()","a@example.com","विषय ""एक""","दो\nपंक्ति"`)
  })
})
