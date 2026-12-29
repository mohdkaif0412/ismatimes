import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { POST as contact } from '@/app/api/contact/route'
import { POST as confirm } from '@/app/api/newsletter/confirm/route'
import { POST as join } from '@/app/api/newsletter/join/route'
import { POST as stop } from '@/app/api/newsletter/stop/route'
import { POST as refresh } from '@/app/api/refresh/route'
import { POST as view } from '@/app/api/view/route'
import { env } from '@/env'
import { contentPolicy } from '@/lib/security-headers'
import { isAllowed } from '@/lib/server/limit'
import { readLink, signLink } from '@/lib/server/signed'
import { forgetUnconfirmed } from '@/lib/server/subscribers'
import { readHome } from '@/site/home'
import { isRobot, mostRead, saveViews, sourceOf } from '@/site/views'
import { newsletterMail, sendNewsletters, whatFailed } from '@/workflow/send-newsletters'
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
    const other = { ...good, subject: 'एक और बात' }
    expect(await result(contact(form('/api/contact', other, same)))).toBe('/form/too-many/')
  })
  it('counts a double press once, in one after the other and at the same moment', async () => {
    const before = await count()
    const twice = { ...good, subject: 'दो बार दबाया' }
    const same = { 'x-real-ip': '10.9.9.8' }
    const press = (fields = twice) => result(contact(form('/api/contact', fields, same)))
    // Seven presses: more than the limit for messages, but it is one message.
    const answers = await Promise.all(Array.from({ length: 6 }, () => press()))
    answers.push(await press({ ...twice, email: twice.email.toUpperCase() }))
    expect(new Set(answers)).toEqual(new Set(['/form/message-sent/']))
    expect(await count()).toBe(before + 1)
    // Another message from the same person is a new one. So is the same one after ten minutes.
    await press({ ...twice, message: `${twice.message} और एक बात।` })
    expect(await count()).toBe(before + 2)
    const later = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 11 * 60_000)
    await press()
    later.mockRestore()
    expect(await count()).toBe(before + 3)
  })
  it('a message that could not be saved can be sent again', async () => {
    const before = await count()
    const fields = { ...good, subject: 'पहली बार नहीं हुआ' }
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken = vi.spyOn(room.payload, 'create').mockRejectedValueOnce(new Error('off'))
    expect(await result(contact(form('/api/contact', fields)))).toBe('/form/failed/')
    broken.mockRestore()
    quiet.mockRestore()
    expect(await result(contact(form('/api/contact', fields)))).toBe('/form/message-sent/')
    expect(await count()).toBe(before + 1)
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

describe('newsletter, when emails fail', () => {
  const start = new Date('2026-12-28T06:00:00Z').getTime()
  const at = (minutes: number) => new Date(start + minutes * 60_000)
  const refused = (code: number, response: string) =>
    Object.assign(new Error('no'), { code: 'EENVELOPE', command: 'RCPT TO', responseCode: code, response }) // prettier-ignore
  const down = Object.assign(new Error('down'), { code: 'ESOCKET', syscall: 'connect' })
  /** A mock mail service. It keeps what arrived, and fails for whom the test says. */
  let arrived: string[] = []
  let fails: (to: string) => unknown = () => null
  let letter = 0
  let tried = 0

  beforeEach(async () => {
    arrived = []
    tried = 0
    fails = () => null
    vi.spyOn(room.payload, 'sendEmail').mockImplementation(async (mail) => {
      const to = String((mail as { to: string }).to)
      tried++
      const error = fails(to)
      if (error) throw error
      arrived.push(to)
    })
    const all = { id: { exists: true } }
    for (const collection of ['newsletters', 'subscribers'] as const) {
      expect((await room.payload.delete({ collection, where: all })).errors).toEqual([])
    }
    for (const name of ['a', 'b', 'c', 'd']) {
      await room.payload.create({
        collection: 'subscribers',
        data: {
          email: `${name}@example.com`,
          status: 'active',
          language: 'hi',
          consentAt: at(0).toISOString(),
        },
      })
    }
    const { id } = await room.draft('editor')
    await room.publish('editor', id)
    const made = await room.api('editor', 'POST', '/newsletters', {
      subject: 'जाँच', stories: [id], language: 'hi', send: true,
    }) // prettier-ignore
    expect(made.status, made.text).toBe(201)
    letter = made.json.doc.id
  })
  const send = (minutes: number, most?: number) => sendNewsletters(room.payload, most, at(minutes))
  const saved = () =>
    room.payload.findByID({
      collection: 'newsletters',
      id: letter,
      depth: 0,
      showHiddenFields: true,
    })
  const everybody = ['a', 'b', 'c', 'd'].map((name) => `${name}@example.com`)

  it('waits while the mail service is down, then reaches everybody once', async () => {
    fails = (to) => (to >= 'c' ? down : null)
    await send(0)
    expect(arrived).toEqual(everybody.slice(0, 2))
    expect(await saved()).toMatchObject({ status: 'sending', sentCount: 2, failedCount: 0 })
    fails = () => null
    await send(1)
    expect(arrived, 'too early to try again').toHaveLength(2)
    await send(6)
    await send(7)
    expect(arrived).toEqual(everybody)
    expect(await saved()).toMatchObject({ status: 'sent', sentCount: 4, failedCount: 0 })
  })

  it('waits longer each time, and never marks a newsletter as sent that nobody got', async () => {
    fails = () => down
    for (const minute of [0, 5, 14]) await send(minute)
    expect((await saved()).pauses).toBe(2)
    await send(15)
    expect(await saved()).toMatchObject({ status: 'sending', pauses: 3, sentCount: 0 })
  })

  it('tries one bad address three times, counts it, and does not hold up the others', async () => {
    fails = (to) => (to.startsWith('b') ? refused(550, '550 5.1.1 no such user') : null)
    await send(0)
    expect(arrived).toEqual(['a@example.com', 'c@example.com', 'd@example.com'])
    expect((await saved()).status).toBe('sending')
    await send(11)
    await send(12)
    expect(tried).toBe(5)
    await send(72)
    await send(73)
    const end = await saved()
    expect(end).toMatchObject({ status: 'sent', sentCount: 3, failedCount: 1 })
    expect(end.failedReaders).toHaveLength(1)
    expect(arrived).toHaveLength(3)
    expect(tried).toBe(6)
    // The panel shows the number to editors, and the people only to admins.
    const seen = async (who: 'editor' | 'admin') =>
      (await room.api(who, 'GET', `/newsletters/${letter}?depth=0`)).json
    expect((await seen('editor')).failedCount).toBe(1)
    expect((await seen('editor')).failedReaders).toBeUndefined()
    expect((await seen('admin')).failedReaders).toHaveLength(1)
  })

  it('a busy mailbox gets it on the second try', async () => {
    let first = true
    fails = (to) => {
      if (!to.startsWith('b') || !first) return null
      first = false
      return refused(450, '450 4.2.1 mailbox busy')
    }
    await send(0)
    await send(11)
    await send(12)
    expect([...arrived].sort()).toEqual(everybody)
    expect(await saved()).toMatchObject({ status: 'sent', sentCount: 4, failedCount: 0 })
  })

  it('never repeats an email that may have arrived', async () => {
    fails = (to) =>
      to.startsWith('b') ? Object.assign(new Error('closed'), { code: 'ECONNECTION' }) : null
    await send(0)
    fails = () => null
    await send(6)
    await send(7)
    expect(arrived).toEqual(['a@example.com', 'c@example.com', 'd@example.com'])
    expect(await saved()).toMatchObject({ status: 'sent', sentCount: 3, failedCount: 1 })
  })

  it('sends a long list in parts, and nobody twice', async () => {
    for (const minute of [0, 1, 2]) await send(minute, 2)
    expect(arrived).toEqual(everybody)
    expect((await saved()).status).toBe('sent')
  })

  it('two senders at the same moment still send once', async () => {
    await Promise.all([send(0), send(0), send(0)])
    await send(1)
    expect([...arrived].sort()).toEqual(everybody)
  })

  it('a reader who stopped it while waiting is not tried again', async () => {
    fails = (to) => (to.startsWith('b') ? refused(450, '450 busy') : null)
    await send(0)
    fails = () => null
    await room.payload.update({
      collection: 'subscribers',
      where: { email: { equals: 'b@example.com' } },
      data: { status: 'unsubscribed' },
    })
    await send(11)
    expect(arrived).not.toContain('b@example.com')
    expect((await saved()).status).toBe('sent')
  })

  it('knows a bad address from a mail service that does not work', () => {
    const cases: [object, string][] = [
      [refused(550, '550 5.1.1 unknown'), 'address'],
      [refused(552, '552 5.2.2 mailbox over quota'), 'address'],
      [refused(550, '550 <limit@example.com> unknown'), 'address'],
      [refused(550, '550 daily sending quota exceeded'), 'service'],
      [refused(421, '421 try later'), 'service'],
      [{ code: 'EENVELOPE', command: 'MAIL FROM', responseCode: 550 }, 'service'],
      [{ code: 'EAUTH', responseCode: 535 }, 'service'],
      [{ code: 'EDNS' }, 'service'],
      [{ code: 'ETIMEDOUT', timeoutType: 'CONNECT_TIMEOUT' }, 'service'],
      [{ code: 'EMESSAGE', responseCode: 451 }, 'service'],
      [{ code: 'EMESSAGE', responseCode: 550 }, 'address'],
      [{ code: 'ETIMEDOUT', timeoutType: 'SOCKET_TIMEOUT' }, 'unclear'],
      [{ code: 'ECONNECTION' }, 'unclear'],
      // A service with two addresses, and none of them answers.
      [{ code: 'ESOCKET', errors: [{ syscall: 'connect' }, { syscall: 'connect' }] }, 'service'],
      [{ code: 'ESOCKET', errors: [{ syscall: 'connect' }, { syscall: 'read' }] }, 'unclear'],
      [{ code: 'ESOCKET', errors: [] }, 'unclear'],
      [new Error('?'), 'unclear'],
    ]
    for (const [error, kind] of cases) expect(whatFailed(error), JSON.stringify(error)).toBe(kind)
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
  it('old links to stop still work after a change of the main key, other old links do not', () => {
    const [stop, confirm] = [signLink('stop', 7, 1), signLink('confirm', 7, 1)]
    const earlier = env.PAYLOAD_SECRET
    try {
      env.PAYLOAD_SECRET = 'the-new-main-key-0123456789-0123456789'
      expect(readLink('stop', stop)).toBeNull()
      env.PAYLOAD_SECRET_BEFORE = earlier
      expect(readLink('stop', stop)).toBe(7)
      expect(readLink('stop', stop.replace(/^7/, '8'))).toBeNull()
      expect(readLink('confirm', confirm)).toBeNull()
      // New links are made with the new key only.
      env.PAYLOAD_SECRET_BEFORE = undefined
      expect(readLink('stop', signLink('stop', 9, 1))).toBe(9)
    } finally {
      env.PAYLOAD_SECRET = earlier
      env.PAYLOAD_SECRET_BEFORE = undefined
    }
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
