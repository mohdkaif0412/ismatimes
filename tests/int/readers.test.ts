import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { POST as contact } from '@/app/api/contact/route'
import { POST as confirm } from '@/app/api/newsletter/confirm/route'
import { POST as join } from '@/app/api/newsletter/join/route'
import { POST as stop } from '@/app/api/newsletter/stop/route'
import { POST as refresh } from '@/app/api/refresh/route'
import { POST as view } from '@/app/api/view/route'
import { contentPolicy } from '@/lib/security-headers'
import { isAllowed } from '@/lib/server/limit'
import { readLink, signLink } from '@/lib/server/signed'
import { forgetUnconfirmed } from '@/lib/server/subscribers'
import { readHome } from '@/site/home'
import { isRobot, mostRead, saveViews, sourceOf } from '@/site/views'
import { newsletterMail, sendNewsletters } from '@/workflow/send-newsletters'
import { openNewsroom, type Newsroom } from './newsroom'

const SITE = 'http://localhost:3401'
const PHONE =
  'Mozilla/5.0 (Linux; Android 11; SM-A125F) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36'
let visitor = 0
const form = (
  path: string,
  fields: Record<string, string>,
  headers: Record<string, string> = {},
) => {
  const body = new URLSearchParams(fields).toString()
  return new Request(SITE + path, {
    method: 'POST',
    body,
    headers: {
      origin: SITE,
      'content-type': 'application/x-www-form-urlencoded',
      'content-length': String(body.length),
      'x-real-ip': `10.0.0.${++visitor}`,
      ...headers,
    },
  })
}
const result = async (response: Promise<Response>) => (await response).headers.get('location')

let room: Newsroom
beforeAll(async () => {
  room = await openNewsroom()
})

describe('contact form', () => {
  const good = {
    name: 'पाठक',
    email: 'a@example.com',
    subject: 'सुझाव',
    message: 'यह एक लंबा संदेश है।',
  }
  const count = async () => (await room.payload.count({ collection: 'contact-messages' })).totalDocs

  it('saves a complete message', async () => {
    expect(await result(contact(form('/api/contact', good)))).toBe('/form/message-sent/')
    expect(await count()).toBe(1)
  })
  it.each([
    ['an empty field', { ...good, name: ' ' }, '/form/incomplete/'],
    ['a wrong email', { ...good, email: 'nobody' }, '/form/incomplete/'],
    [
      'a second line in the subject',
      { ...good, subject: 'a\r\nBcc: x@example.com' },
      '/form/incomplete/',
    ],
    ['the hidden field', { ...good, website: 'http://spam' }, '/form/message-sent/'],
  ])('does not save %s', async (_name, fields, where) => {
    expect(await result(contact(form('/api/contact', fields)))).toBe(where)
    expect(await count()).toBe(1)
  })
  it('refuses forms from other websites', async () => {
    const from = { origin: 'https://evil.example' }
    expect(await result(contact(form('/api/contact', good, from)))).toBe('/form/failed/')
    expect(await count()).toBe(1)
  })
  it('stops a visitor who sends too many', async () => {
    const same = { 'x-real-ip': '10.9.9.9' }
    for (let i = 0; i < 5; i++) await contact(form('/api/contact', { ...good, name: '' }, same))
    expect(await result(contact(form('/api/contact', good, same)))).toBe('/form/too-many/')
  })
})

describe('newsletter', () => {
  const mails: { to: string; text: string; subject: string; headers?: Record<string, string> }[] =
    []
  beforeAll(() => {
    vi.spyOn(room.payload, 'sendEmail').mockImplementation(async (mail) => {
      mails.push(mail as never)
    })
  })
  beforeEach(() => void (mails.length = 0))
  const reader = async (email: string) =>
    (await room.payload.find({ collection: 'subscribers', where: { email: { equals: email } } }))
      .docs[0]
  const tokenIn = (text: string) => decodeURIComponent(/(?:confirm|stop)=([^\s]+)/.exec(text)![1])

  it('starts only after the reader confirms', async () => {
    expect(
      await result(join(form('/api/newsletter/join', { email: 'R@Example.com', language: 'hi' }))),
    ).toBe('/form/check-email/')
    expect(mails).toHaveLength(1)
    expect((await reader('r@example.com')).status).toBe('pending')
    expect((await reader('r@example.com')).consentAt).toBeTruthy()

    expect(await result(confirm(form('/x', { token: 'fake' })))).toBe('/form/old-link/')
    expect(await result(confirm(form('/x', { token: tokenIn(mails[0].text) })))).toBe(
      '/form/subscribed/',
    )
    expect((await reader('r@example.com')).status).toBe('active')
  })
  it('does not tell a stranger who is on the list', async () => {
    expect(await result(join(form('/api/newsletter/join', { email: 'r@example.com' })))).toBe(
      '/form/check-email/',
    )
    expect(mails).toHaveLength(0)
  })
  it('sends once to every active reader, with a one-click stop', async () => {
    const { id } = await room.draft('editor')
    await room.publish('editor', id)
    const created = await room.api('editor', 'POST', '/newsletters', {
      subject: 'आज की खबरें', stories: [id], language: 'hi', send: true, status: 'sent',
    }) // prettier-ignore
    expect(created.status, created.text).toBe(201)
    expect(created.json.doc.status).toBe('sending')
    await sendNewsletters(room.payload)
    await sendNewsletters(room.payload)
    expect(mails).toHaveLength(1)
    expect(mails[0].text).toContain('गया में नया पुल खुला')
    expect(mails[0].headers!['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click')
    const letter = await room.payload.findByID({
      collection: 'newsletters',
      id: created.json.doc.id,
    })
    expect([letter.status, letter.sentCount]).toEqual(['sent', 1])
    expect(
      (await room.api('editor', 'PATCH', `/newsletters/${letter.id}`, { send: true })).status,
    ).toBe(400)

    const link = /<(.+)>/.exec(mails[0].headers!['List-Unsubscribe'])![1]
    expect((await stop(new Request(link, { method: 'POST' }))).status).toBe(200)
    expect((await reader('r@example.com')).status).toBe('unsubscribed')
  })
  it('writes text safely into the email', () => {
    const story = { _status: 'published', headline: '<img src=x>', slug: 'a', language: 'hi' }
    const mail = newsletterMail({ language: 'hi', subject: 's', stories: [story] } as never, {
      id: 1,
      email: 'a@b.c',
    })
    expect(mail.html).not.toContain('<img')
  })
  it('forgets people who never confirmed', async () => {
    await join(form('/api/newsletter/join', { email: 'late@example.com' }))
    await forgetUnconfirmed(room.payload)
    expect(await reader('late@example.com')).toBeTruthy()
    await forgetUnconfirmed(room.payload, Date.now() + 8 * 86_400_000)
    expect(await reader('late@example.com')).toBeUndefined()
  })
  it('keeps the list closed for visitors and reporters', async () => {
    for (const who of [null, 'reporter', 'editor'] as const) {
      expect((await room.api(who, 'GET', '/subscribers')).status, String(who)).toBe(403)
    }
    expect((await room.api('reporter', 'POST', '/newsletters', { subject: 'x' })).status).toBe(403)
  })
})

describe('signed links', () => {
  it('work only for their purpose, unchanged, and in time', () => {
    const token = signLink('stop', 7, 1)
    expect(readLink('stop', token)).toBe(7)
    expect(readLink('confirm', token)).toBeNull()
    expect(readLink('stop', token.replace(/^7/, '8'))).toBeNull()
    expect(readLink('stop', token, Date.now() + 2 * 86_400_000)).toBeNull()
    expect(readLink('stop', undefined)).toBeNull()
  })
  it('keeps the page renewal address closed for others', async () => {
    const request = new Request(`${SITE}/api/refresh`, {
      method: 'POST',
      body: '"all"',
      headers: { 'x-refresh-key': 'guess' },
    })
    expect((await refresh(request)).status).toBe(404)
  })
})

describe('view counts', () => {
  const look = (path: string, headers: Record<string, string> = {}, from = '') => {
    const body = JSON.stringify({ path, from })
    return view(
      new Request(`${SITE}/api/view`, {
        method: 'POST',
        body,
        headers: {
          origin: SITE,
          'user-agent': PHONE,
          'content-length': String(body.length),
          'x-real-ip': `10.1.${visitor >> 8}.${visitor++ & 255}`,
          ...headers,
        },
      }),
    )
  }
  const viewsOf = async (id: number) =>
    Number(
      (
        await room.payload.db.pool.query(
          'select sum(views) as n from article_views where article_id = $1',
          [id],
        )
      ).rows[0].n,
    )

  it('counts people, not robots, staff or reloads', async () => {
    const { id } = await room.draft('editor', { slug: 'counted' })
    await room.publish('editor', id)
    await look('/counted/', {}, 'www.google.com')
    await look('/counted/', { 'x-real-ip': '10.7.7.7' })
    await look('/counted/', { 'x-real-ip': '10.7.7.7' })
    await look('/counted/', {
      'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    })
    await look('/counted/', { cookie: 'payload-token=abc' })
    await look('/counted/', { origin: 'https://evil.example' })
    await saveViews(room.payload)
    expect(await viewsOf(id)).toBe(2)
    const { rows } = await room.payload.db.pool.query(
      `select name, views from site_views where kind = 'source' order by name`,
    )
    expect(rows).toEqual([
      { name: 'direct', views: 1 },
      { name: 'google', views: 1 },
    ])
  })
  it('lists the most read stories only when there are enough real views', async () => {
    const ids: number[] = []
    for (const slug of ['one', 'two', 'three']) {
      const { id } = await room.draft('editor', { slug, headline: `खबर ${slug}` })
      await room.publish('editor', id)
      ids.push(id)
    }
    expect(await mostRead(room.payload, 'hi')).toEqual([])
    for (const [index, id] of ids.entries()) {
      await room.payload.db.pool.query(
        `insert into article_views values ($1, (now() at time zone 'Asia/Kolkata')::date, $2)`,
        [id, 10 + index],
      )
    }
    expect(await mostRead(room.payload, 'hi')).toEqual([...ids].reverse())
    await room.payload.updateGlobal({
      slug: 'homepage',
      data: { blocks: [{ kind: 'latest' }, { kind: 'most_read' }] },
    })
    const home = await readHome(room.payload, 'hi')
    const shown = [home.lead, ...home.related, ...home.secondary, ...home.blocks.flatMap((block) => ('cards' in block ? block.cards : []))]
      .filter((card) => card !== null).map((card) => card.id) // prettier-ignore
    expect(new Set(shown).size).toBe(shown.length)
    const block = home.blocks.find((item) => item.kind === 'most_read')
    expect(block && 'cards' in block && block.cards.map((card) => card.id)).toEqual(
      [...ids].reverse(),
    )
  })
  it('knows robots and sources', () => {
    expect(isRobot(PHONE)).toBe(false)
    for (const agent of [
      null,
      'curl/8',
      'WhatsApp/2.23.20.0 A some more text here',
      'Mozilla/5.0 HeadlessChrome/120.0.0.0',
    ]) {
      expect(isRobot(agent), String(agent)).toBe(true)
    }
    expect(
      ['www.google.co.in', 'l.facebook.com', 't.co', '', 'news.example', 'notgoogle.example'].map(
        sourceOf,
      ),
    ).toEqual(['google', 'facebook', 'x', 'direct', 'other', 'other'])
    for (const host of [
      'chatgpt.com',
      'chat.openai.com',
      'www.perplexity.ai',
      'gemini.google.com',
      'copilot.microsoft.com',
      'claude.ai',
    ]) {
      expect(sourceOf(host), host).toBe('ai')
    }
    expect(['notclaude.ai', 'news.google.com', 'www.microsoft.com'].map(sourceOf)).toEqual([
      'other',
      'google',
      'other',
    ])
  })
})

describe('protection', () => {
  it('counts each visitor alone, and starts again later', () => {
    const [a, b] = ['1.1.1.1', '2.2.2.2'].map((ip) => new Headers({ 'x-real-ip': ip }))
    expect([1, 2, 3].map(() => isAllowed('t', a, 2, 1))).toEqual([true, true, false])
    expect(isAllowed('t', b, 2, 1)).toBe(true)
    expect(isAllowed('t', a, 2, 1, Date.now() + 61_000)).toBe(true)
  })
  it('stops somebody who tries many passwords', async () => {
    const tries = []
    for (let i = 0; i < 22; i++) {
      tries.push(
        (
          await room.api(null, 'POST', '/users/login', {
            email: `guess${i}@example.com`,
            password: 'x',
          })
        ).status,
      )
    }
    expect(tries[0]).toBe(401)
    expect(tries.at(-1)).toBe(429)
  })
  it('opens Google addresses only on the live site, and never in the newsroom', () => {
    const policy = (isLiveSite: boolean, area: 'public' | 'newsroom') =>
      contentPolicy({ isLiveSite, isDev: false, area })
    expect(policy(true, 'public')).toContain('googletagmanager')
    expect(policy(true, 'newsroom')).not.toContain('google')
    expect(policy(false, 'public')).not.toContain('google')
    expect(policy(true, 'public')).not.toContain('unsafe-eval')
  })
})
