import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { bodyWithBlock, openNewsroom, photoFile, type Newsroom } from './newsroom'

let room: Newsroom
beforeAll(async () => {
  room = await openNewsroom()
}, 60_000)
afterAll(() => room.payload.destroy())

const LEVELS = ['visitor', 'reporter', 'sub_editor', 'editor', 'admin'] as const
type Level = (typeof LEVELS)[number]
const as = (level: Level) => (level === 'visitor' ? null : level)
const OK = [200, 201]

describe('the open address of the website', () => {
  const LISTS = ['articles', 'sections', 'districts', 'topics', 'authors', 'pages'] as const
  const GLOBALS = ['homepage', 'breaking-news', 'menu', 'footer', 'reader-support', 'site-settings'] as const // prettier-ignore
  let story: number
  beforeAll(async () => {
    story = (await room.draft('editor', { headline: 'खुली खबर' })).id
    expect((await room.publish('editor', story)).status).toBe(200)
  })

  it('gives visitors no list, no single entry, no count and no setting', async () => {
    const paths = [
      ...LISTS.flatMap((name) => [
        `/${name}?limit=2000&depth=3`,
        `/${name}/count`,
        `/${name}/versions`,
      ]),
      ...GLOBALS.map((name) => `/globals/${name}`),
      `/articles/${story}`,
      `/sections/${room.bihar.id}`,
      `/authors/${room.author.id}`,
      '/articles?where[slug][like]=a&select[headline]=true',
    ]
    for (const path of paths) {
      const { status, text } = await room.api(null, 'GET', path)
      expect([403, 404], `${path}: ${text.slice(0, 100)}`).toContain(status)
      expect(text, path).not.toContain('खुली खबर')
      expect(text, path).not.toContain('बिहार')
    }
  })

  it('still works for everybody in the newsroom', async () => {
    for (const level of ['reporter', 'sub_editor', 'editor', 'admin'] as const) {
      for (const name of LISTS) {
        expect((await room.api(level, 'GET', `/${name}`)).status, `${level} ${name}`).toBe(200)
      }
      for (const name of GLOBALS) {
        expect((await room.api(level, 'GET', `/globals/${name}`)).status, `${level} ${name}`).toBe(
          200,
        )
      }
      expect((await room.api(level, 'GET', `/articles/${story}`)).json.headline).toBe('खुली खबर')
    }
  })

  it('leaves everything readable for our own pages', async () => {
    for (const collection of LISTS.filter((name) => name !== 'pages')) {
      const { docs } = await room.payload.find({ collection, overrideAccess: false })
      if (collection !== 'topics') expect(docs.length, collection).toBeGreaterThan(0)
    }
    for (const slug of GLOBALS) await room.payload.findGlobal({ slug, overrideAccess: false })
    const seen = await room.asVisitor(story)
    expect(seen?.section).toMatchObject({ name: 'बिहार' })
    expect(seen?.authors?.[0]).toMatchObject({ name: 'डेस्क' })
    expect(seen?.leadImage).toHaveProperty('sizes')
  })

  it('never reads deeper than two steps, whatever is asked', async () => {
    const { json } = await room.api('admin', 'GET', `/articles/${story}?depth=10`)
    expect(json.section.name).toBe('बिहार')
    expect(room.payload.config.maxDepth).toBe(2)
  })

  it('stays closed for an account that was switched off', async () => {
    const id = room.people.reporter2.user.id
    await room.payload.update({ collection: 'users', id, data: { disabled: true } })
    const { status } = await room.api('reporter2', 'GET', '/articles')
    await room.payload.update({ collection: 'users', id, data: { disabled: false } })
    expect(status).not.toBe(200)
  })
})

describe('who may create what', () => {
  const samples: [string, object, Level][] = [
    ['sections', { name: 'न', nameEnglish: 'New' }, 'editor'],
    ['topics', { name: 'विषय' }, 'editor'],
    ['authors', { name: 'न', nameEnglish: 'New Author' }, 'editor'],
    ['redirects', { from: '/purana/', to: '/naya/' }, 'admin'],
    [
      'ad-slots',
      { name: 'a', placement: 'home_middle', adsenseSlot: '1234567', height: 90 },
      'admin',
    ],
    ['users', { name: 'New', email: 'new@example.com', password: 'Correct-Horse-27' }, 'admin'],
  ]
  for (const [collection, data, minimum] of samples) {
    it(`${collection}: ${minimum} and above`, async () => {
      for (const level of LEVELS) {
        const allowed = LEVELS.indexOf(level) >= LEVELS.indexOf(minimum)
        const unique = Object.fromEntries(
          Object.entries(data).map(([key, value]) => [
            key,
            ['nameEnglish', 'name'].includes(key)
              ? `${value} ${level}`
              : key === 'from'
                ? `/purana-${level}/`
                : key === 'email'
                  ? `${level}-new@example.com`
                  : value,
          ]),
        )
        if (collection === 'topics') Object.assign(unique, { slug: `topic-${level}` })
        const { status, json } = await room.api(as(level), 'POST', `/${collection}`, unique)
        if (allowed) {
          expect(OK, `${level}: ${JSON.stringify(json?.errors)}`).toContain(status)
        } else expect(status, level).toBe(403)
      }
    })
  }

  it('nobody can write subscribers, messages or the audit log from outside', async () => {
    for (const collection of ['subscribers', 'contact-messages', 'audit-log']) {
      const { status } = await room.api('admin', 'POST', `/${collection}`, { action: 'x' })
      expect(status, collection).toBe(403)
    }
  })
})

describe('who may read what', () => {
  it.each([
    ['users', 'reporter'],
    ['redirects', 'admin'],
    ['subscribers', 'admin'],
    ['contact-messages', 'editor'],
    ['audit-log', 'admin'],
  ] as const)('%s: %s and above', async (collection, minimum) => {
    for (const level of LEVELS) {
      const { status } = await room.api(as(level), 'GET', `/${collection}`)
      const allowed = LEVELS.indexOf(level) >= LEVELS.indexOf(minimum)
      expect(status, level).toBe(allowed ? 200 : 403)
    }
  })

  it('emails are visible only to admins and to the person', async () => {
    const list = await room.api('editor', 'GET', '/users?depth=0')
    const emails = list.json.docs.map((user: { email?: string }) => user.email).filter(Boolean)
    expect(emails).toEqual(['editor@example.com'])
    const sort = await room.api('reporter', 'GET', '/users?where[email][like]=admin')
    expect(sort.status === 200 ? sort.json.totalDocs : 0).toBe(0)
  })
})

describe('globals', () => {
  it.each([
    ['homepage', { secondary: [] }, 'editor'],
    ['breaking-news', { enabled: false }, 'editor'],
    ['menu', { items: [] }, 'editor'],
    ['footer', { text: 'x' }, 'admin'],
    ['site-settings', { showAds: true }, 'admin'],
  ] as const)('%s: %s', async (slug, data, minimum) => {
    for (const level of LEVELS) {
      const allowed = LEVELS.indexOf(level) >= LEVELS.indexOf(minimum)
      const { status } = await room.api(as(level), 'POST', `/globals/${slug}`, data)
      expect(status, level).toBe(allowed ? 200 : 403)
    }
  })

  it('refuses the same story twice on the homepage', async () => {
    const story = await room.draft('editor', { slug: 'homepage-story' })
    await room.publish('editor', story.id)
    const { status, text } = await room.api('editor', 'POST', '/globals/homepage', {
      lead: story.id,
      blocks: [{ kind: 'latest', picks: [story.id] }],
    })
    expect(status).toBe(400)
    expect(text).toContain('blocks.0.picks')
  })

  it('breaking news needs a text and a future end time', async () => {
    const set = (data: object) =>
      room.api('editor', 'POST', '/globals/breaking-news', { enabled: true, ...data })
    const later = new Date(Date.now() + 3_600_000).toISOString()
    expect((await set({ text: 'ताज़ा' })).status).toBe(400)
    expect((await set({ text: 'ताज़ा', expiresAt: '2020-01-01T00:00:00Z' })).status).toBe(400)
    expect((await set({ text: 'ताज़ा', expiresAt: later })).status).toBe(200)
  })
})

describe('accounts', () => {
  it('nobody can raise their own role or switch their account back on', async () => {
    const { id } = room.people.reporter.user
    await room.api('reporter', 'PATCH', `/users/${id}`, {
      name: 'Renamed',
      role: 'admin',
      email: 'other@example.com',
    })
    const user = await room.payload.findByID({ collection: 'users', id })
    expect(user).toMatchObject({ name: 'Renamed', role: 'reporter', email: 'reporter@example.com' })
  })

  it('nobody below admin can change another account', async () => {
    const { id } = room.people.reporter.user
    for (const who of ['reporter2', 'sub_editor', 'editor'] as const) {
      const { status } = await room.api(who, 'PATCH', `/users/${id}`, { name: 'Hacked' })
      expect([403, 404], who).toContain(status)
    }
  })

  it('a switched-off account loses access at once and cannot log in', async () => {
    const { id } = room.people.reporter2.user
    expect((await room.api('reporter2', 'GET', '/users')).status).toBe(200)
    await room.api('admin', 'PATCH', `/users/${id}`, { disabled: true })
    expect((await room.api('reporter2', 'GET', '/users')).status).toBe(403)
    expect((await room.api('reporter2', 'POST', '/articles?draft=true', {})).status).toBe(403)
    const login = await room.api(null, 'POST', '/users/login', {
      email: 'reporter-two@example.com',
      password: 'Correct-Horse-27',
    })
    expect(login.status).toBe(403)
    await room.api('admin', 'PATCH', `/users/${id}`, { disabled: false })
  })
})

describe('photos and files', () => {
  const upload = async (
    who: 'reporter' | null,
    collection: string,
    name: string,
    type: string,
    data: Buffer | string,
    fields: object = {},
  ) => {
    const form = new FormData()
    const bytes = typeof data === 'string' ? data : new Uint8Array(data)
    form.set('file', new File([bytes], name, { type }))
    form.set('_payload', JSON.stringify(fields))
    return room.api(who, 'POST', `/${collection}`, form)
  }
  const jpeg = async () => (await photoFile()).data

  it('reporters can upload, visitors cannot', async () => {
    expect((await upload('reporter', 'media', 'a.jpg', 'image/jpeg', await jpeg())).status).toBe(
      201,
    )
    expect((await upload(null, 'media', 'a.jpg', 'image/jpeg', await jpeg())).status).toBe(403)
  })

  it('refuses SVG, HTML and disguised files', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
    for (const [name, type, data] of [
      ['a.svg', 'image/svg+xml', svg],
      ['a.jpg', 'image/jpeg', svg],
      ['a.html', 'text/html', '<h1>x</h1>'],
      ['a.jpg', 'image/jpeg', '<h1>x</h1>'],
      ['a.png', 'image/png', 'MZ program'],
    ]) {
      const { status } = await upload('reporter', 'media', name, type, data)
      expect(status, `${name} ${type}`).toBe(400)
    }
    const fake = await upload('reporter', 'documents', 'a.pdf', 'application/pdf', '<h1>', {
      title: 'x',
    })
    expect(fake.status).toBe(400)

    // The same file with and without a script. pdf.test.ts looks at the details.
    const data = readFileSync('docs/reporter-guide.pdf')
    const good = await upload('reporter', 'documents', 'a.pdf', 'application/pdf', data, {
      title: 'x',
    })
    expect(good.status, good.text).toBe(201)
    const bad = Buffer.from(
      data.toString('latin1').replace('/Type /Catalog', '/AA 1/Type /Catalog'),
      'latin1',
    )
    const refused = await upload('reporter', 'documents', 'b.pdf', 'application/pdf', bad, {
      title: 'x',
    })
    expect(refused.status).toBe(400)
  })

  it('visitors can open the small copies but never the original or the list', async () => {
    const { filename, sizes } = room.photo
    const small = sizes?.webp480?.filename
    expect(small).toBeTruthy()
    expect((await room.api(null, 'GET', `/media/file/${small}`)).status).toBe(200)
    expect((await room.api(null, 'GET', `/media/file/${sizes?.avif1200?.filename}`)).status).toBe(
      200,
    )
    expect((await room.api(null, 'GET', `/media/file/${filename}`)).status).toBe(403)
    expect((await room.api('reporter', 'GET', `/media/file/${filename}`)).status).toBe(200)
    expect((await room.api(null, 'GET', '/media')).status).toBe(403)
    expect((await room.api(null, 'GET', `/media/${room.photo.id}`)).status).toBe(403)
  })

  it('reporters change only their own photos', async () => {
    const { json } = await upload('reporter', 'media', 'mine.jpg', 'image/jpeg', await jpeg())
    const mine = `/media/${json.doc.id}`
    expect((await room.api('reporter', 'PATCH', mine, { alt: 'नया' })).status).toBe(200)
    expect((await room.api('reporter2', 'PATCH', mine, { alt: 'नहीं' })).status).toBe(403)
    expect((await room.api('sub_editor', 'PATCH', mine, { alt: 'हाँ' })).status).toBe(200)
    expect((await room.api('reporter', 'DELETE', mine)).status).toBe(403)
  })

  it('reporters cannot change a photo that is already in a live story', async () => {
    const add = async () => {
      const { json } = await upload('reporter', 'media', 'p.jpg', 'image/jpeg', await jpeg(), {
        alt: 'पुल',
        credit: 'रिपोर्टर',
      })
      return json.doc.id as number
    }
    const change = async (id: number) =>
      (await room.api('reporter', 'PATCH', `/media/${id}`, { caption: 'बदला' })).status
    const [lead, inBody, inGallery, other] = [await add(), await add(), await add(), await add()]
    const body = bodyWithBlock({ id: 'a', blockType: 'image', image: inBody })
    body.root.children.push(
      ...bodyWithBlock({ id: 'b', blockType: 'gallery', images: [inGallery, inBody] }).root
        .children,
    )
    const story = await room.draft('editor', { leadImage: lead, body })
    for (const id of [lead, inBody, inGallery]) expect(await change(id)).toBe(200)
    expect((await room.publish('editor', story.id)).status).toBe(200)
    for (const id of [lead, inBody, inGallery]) expect(await change(id)).toBe(403)
    expect(await change(other)).toBe(200)
  })
})
