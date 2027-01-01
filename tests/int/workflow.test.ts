import { translateErrors } from '@/admin/bilingual'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { NEWSROOM_QUEUE, publishDueStories } from '@/workflow/publish-scheduled'

import { bodyText, bodyWithBlock, openNewsroom, photoFile, type Newsroom } from './newsroom'

let room: Newsroom
beforeAll(async () => {
  room = await openNewsroom()
}, 60_000)
afterAll(() => room.payload.destroy())

const checklist = { namedSource: true, accusedResponse: true, identityProtected: true }
const inOneHour = () => new Date(Date.now() + 3_600_000).toISOString()
const inTwoHours = () => new Date(Date.now() + 7_200_000)

describe('reporters', () => {
  it('create a draft, submit it, and then cannot change it', async () => {
    const story = await room.draft('reporter')
    expect(story).toMatchObject({ workflow: 'draft', _status: 'draft' })
    expect(story.createdBy).toBe(room.people.reporter.user.id)
    expect((await room.save('reporter', story.id, { summary: 'नया सारांश' })).status).toBe(200)

    expect((await room.step('reporter', story.id, 'submit')).json.workflow).toBe('in_review')
    expect((await room.save('reporter', story.id, { summary: 'चुपके से' })).status).toBe(403)
    expect((await room.latest(story.id)).summary).toBe('नया सारांश')
  })

  it('cannot see, change or submit the draft of another reporter', async () => {
    const story = await room.draft('reporter')
    expect((await room.api('reporter2', 'GET', `/articles/${story.id}?draft=true`)).status).toBe(
      404,
    )
    expect((await room.save('reporter2', story.id, { headline: 'x' })).status).toBe(403)
    expect([403, 404]).toContain((await room.step('reporter2', story.id, 'submit')).status)
    const list = await room.api('reporter2', 'GET', '/articles?draft=true&limit=0')
    expect(list.json.docs.map((doc: { id: number }) => doc.id)).not.toContain(story.id)
    const versions = await room.api('reporter2', 'GET', '/articles/versions?limit=0')
    expect(versions.json.docs.map((doc: { parent: number }) => doc.parent)).not.toContain(story.id)
  })

  it('cannot publish in any way', async () => {
    const story = await room.draft('reporter')
    expect((await room.publish('reporter', story.id)).status).toBe(403)
    // The same, pretending to save a draft.
    expect((await room.save('reporter', story.id, { _status: 'published' })).status).toBe(403)
    // Publishing while creating.
    const created = await room.api('reporter', 'POST', '/articles', {
      ...room.complete(),
      _status: 'published',
    })
    expect(created.status).toBe(403)
    // A bulk update.
    await room.api('reporter', 'PATCH', `/articles?where[id][equals]=${story.id}`, {
      _status: 'published',
    })
    for (const action of ['approve', 'schedule', 'remove', 'reinstate', 'send_back']) {
      const { status } = await room.step('reporter', story.id, action, {
        note: 'x',
        publishAt: inOneHour(),
      })
      expect(status, action).toBe(403)
    }
    expect(await room.visitorSees(story.id)).toBe(false)
    expect((await room.latest(story.id))._status).toBe('draft')
  })

  it('cannot fake the fields that the server controls', async () => {
    const other = room.people.editor.user.id
    const fake = {
      workflow: 'published',
      createdBy: other,
      approvedBy: other,
      approvedFingerprint: 'x',
      firstPublishedAt: '2020-01-01T00:00:00Z',
      publishAt: '2020-01-01T00:00:00Z',
    }
    const story = await room.draft('reporter', fake)
    await room.save('reporter', story.id, fake)
    expect(await room.latest(story.id)).toMatchObject({
      workflow: 'draft',
      createdBy: room.people.reporter.user.id,
      approvedBy: null,
      approvedFingerprint: null,
      firstPublishedAt: null,
      publishAt: null,
    })
  })

  it('get their own byline automatically if they have a profile', async () => {
    const { user } = room.people.reporter2
    const author = await room.payload.create({
      collection: 'authors',
      data: {
        name: 'रिपोर्टर दो',
        nameEnglish: 'Reporter Two',
        slug: 'reporter-two',
        user: user.id,
      },
    })
    const story = await room.draft('reporter2', { authors: undefined })
    expect(story.authors).toEqual([author.id])
  })
})

describe('sub-editors', () => {
  it('edit any draft and any story in review, but nothing scheduled or live', async () => {
    const story = await room.draft('reporter')
    expect((await room.save('sub_editor', story.id, { summary: 'एक' })).status).toBe(200)
    await room.step('reporter', story.id, 'submit')
    expect((await room.save('sub_editor', story.id, { summary: 'दो' })).status).toBe(200)
    expect((await room.publish('sub_editor', story.id)).status).toBe(403)

    await room.step('editor', story.id, 'schedule', { publishAt: inOneHour() })
    expect((await room.save('sub_editor', story.id, { summary: 'तीन' })).status).toBe(403)
    expect((await room.publish('editor', story.id)).status).toBe(200)
    expect((await room.save('sub_editor', story.id, { summary: 'चार' })).status).toBe(403)
    expect((await room.step('sub_editor', story.id, 'remove', { note: 'x' })).status).toBe(403)
  })

  it('send a story back with a note, and the reporter can work again', async () => {
    const story = await room.draft('reporter')
    await room.step('reporter', story.id, 'submit')
    await room.step('sub_editor', story.id, 'send_back', { note: 'स्रोत जोड़ें' })
    expect(await room.latest(story.id)).toMatchObject({
      workflow: 'draft',
      workflowNote: 'स्रोत जोड़ें',
    })
    expect((await room.save('reporter', story.id, { summary: 'ठीक किया' })).status).toBe(200)
  })
})

describe('publishing', () => {
  it('is blocked until every required part is there', async () => {
    const empty = await room.api('editor', 'POST', '/articles?draft=true', { language: 'hi' })
    const { status, json } = await room.publish('editor', empty.json.doc.id)
    expect(status).toBe(400)
    const paths = json.errors[0].data.errors.map((error: { path: string }) => error.path)
    expect(paths.sort()).toEqual([
      'authors',
      'headline',
      'label',
      'leadImage',
      'section',
      'summary',
    ])
  })

  it.each(['headline', 'summary', 'label', 'authors', 'section', 'leadImage'])(
    'is blocked without %s, also for scheduling',
    async (field) => {
      const story = await room.draft('editor', { [field]: field === 'authors' ? [] : null })
      const published = await room.publish('editor', story.id)
      expect(published.status).toBe(400)
      expect(published.text).toContain(`"${field}"`)
      const scheduled = await room.step('editor', story.id, 'schedule', { publishAt: inOneHour() })
      expect(scheduled.status).toBe(400)
      expect(await room.visitorSees(story.id)).toBe(false)
    },
  )

  it('is blocked if the lead photo has no alt text or credit', async () => {
    const bare = await room.payload.create({
      collection: 'media',
      data: {},
      file: await photoFile('bare.jpg'),
    })
    const story = await room.draft('editor', { leadImage: bare.id })
    const { json } = await room.publish('editor', story.id)
    expect(json.errors[0].data.errors).toHaveLength(2)
  })

  it('is blocked for a wrong district, too many topics or a bad embed', async () => {
    const wrong = await room.draft('editor', { section: room.india.id, district: room.gaya.id })
    expect((await room.publish('editor', wrong.id)).status).toBe(400)

    const topics = []
    for (let i = 0; i < 6; i++) {
      const topic = await room.payload.create({
        collection: 'topics',
        data: { name: `विषय ${i}`, slug: `vishay-${i}` },
      })
      topics.push(topic.id)
    }
    const many = await room.draft('editor', { topics })
    expect((await room.publish('editor', many.id)).status).toBe(400)
    expect((await room.publish('editor', many.id, { topics: topics.slice(0, 5) })).status).toBe(200)

    const embed = (url: string) => bodyWithBlock({ id: 'a', blockType: 'embed', url })
    const bad = await room.draft('editor', { body: embed('https://evil.com/watch') })
    expect((await room.publish('editor', bad.id)).status).toBe(400)
    const good = embed('https://youtu.be/dQw4w9WgXcQ')
    expect((await room.publish('editor', bad.id, { body: good })).status).toBe(200)
  })

  it('works, makes an address, and hides newsroom details from visitors', async () => {
    const story = await room.draft('reporter')
    await room.step('reporter', story.id, 'submit')
    const { status } = await room.publish('editor', story.id)
    expect(status).toBe(200)
    const json = (await room.asVisitor(story.id))!
    expect(json.slug).toMatch(/^gaya-men-naya-pul-khula/)
    expect(json.firstPublishedAt).toBeTruthy()
    for (const field of [
      'createdBy', 'lastEditedBy', 'approvedBy', 'approvedFingerprint', 'workflow',
      'workflowNote', 'sensitiveKinds', 'sensitiveChecklist', 'scheduledBy',
    ]) expect(json, field).not.toHaveProperty(field) // prettier-ignore
  })

  it('two people cannot overwrite each other while one of them is writing', async () => {
    const { id } = await room.draft('editor')
    const write = (who: 'editor' | 'sub_editor', headline: string) =>
      room.api(who, 'PATCH', `/articles/${id}?draft=true&autosave=true&depth=0`, { headline })
    expect((await write('editor', 'पहला')).status).toBe(200)
    expect((await write('editor', 'दूसरा')).status).toBe(200)

    const refused = await write('sub_editor', 'किसी और का')
    expect(refused.status).toBe(423)
    expect(refused.json.errors[0].message).toMatch(/^Somebody else is writing here right now/)
    const inHindi = (await translateErrors({
      req: { i18n: { language: 'hi' } },
      result: {
        errors: [
          {
            message:
              'दूसरा: Document with ID 7 is currently locked by another user and cannot be updated.',
          },
        ],
      },
    } as never)) as { response: unknown }
    expect(JSON.stringify(inHindi.response)).toContain('"दूसरा: कोई और अभी इसमें लिख रहा है।')
    expect((await room.latest(id)).headline).toBe('दूसरा')
    // Also not by publishing from the list, and then the message names the story.
    const many = await room.api('admin', 'PATCH', `/articles?where[id][in][0]=${id}&depth=0`, {
      _status: 'published',
    })
    expect(many.json.errors[0].message).toMatch(/^दूसरा: Somebody else is writing here/)

    // Somebody who forgot to close the page holds nobody up for longer than five minutes.
    await room.payload.db.pool.query(
      `update payload_locked_documents set updated_at = now() - interval '6 minutes'`,
    )
    expect((await write('sub_editor', 'अब मेरी बारी')).status).toBe(200)
    // Saving with the button ends the work on it.
    expect((await room.save('sub_editor', id, { headline: 'पूरा' })).status).toBe(200)
    expect((await write('editor', 'फिर से')).status).toBe(200)
  })

  it('keeps later edits hidden from visitors until they are published', async () => {
    const story = await room.draft('editor')
    await room.publish('editor', story.id)
    await room.save('editor', story.id, { headline: 'गुप्त हेडलाइन' })
    for (const draft of [false, true]) {
      expect(JSON.stringify((await room.asVisitor(story.id, draft)) ?? null)).not.toContain('गुप्त')
    }
    const list = await room.payload.find({
      collection: 'articles',
      draft: true,
      pagination: false,
      overrideAccess: false,
    })
    expect(list.docs.length).toBeGreaterThan(0)
    expect(JSON.stringify(list.docs)).not.toContain('गुप्त')
    expect((await room.api(null, 'GET', '/articles/versions')).status).toBe(403)
  })

  it('visitors cannot search inside hidden fields', async () => {
    // Inside the server the question itself is refused.
    const where = { createdBy: { equals: room.people.editor.user.id } }
    await expect(
      room.payload.find({ collection: 'articles', where, overrideAccess: false }),
    ).rejects.toThrow()
  })
})

describe('the clock for scheduled stories', () => {
  const next = async () => {
    const { queued } = await room.payload.jobs.handleSchedules({ queue: NEWSROOM_QUEUE })
    return queued.length
  }
  const running = (minutes: number) =>
    room.payload.db.pool.query(
      `insert into payload_jobs (task_slug, queue, processing, meta, updated_at)
       values ('publishScheduled', $1, true, '{"scheduled": true}', now() - $2 * interval '1 minute')`,
      [NEWSROOM_QUEUE, minutes],
    )
  it('goes on after a round that was cut off in the middle, and waits for one that runs', async () => {
    await room.payload.db.pool.query('delete from payload_jobs')
    await running(1)
    expect(await next()).toBe(0)
    await room.payload.db.pool.query('delete from payload_jobs')
    await running(6)
    expect(await next()).toBe(1)
    await room.payload.db.pool.query('delete from payload_jobs')
  })
})

describe('scheduling', () => {
  it('really publishes when the time comes, and not before', async () => {
    const story = await room.draft('editor')
    const past = await room.step('editor', story.id, 'schedule', {
      publishAt: '2020-01-01T00:00:00Z',
    })
    expect(past.status).toBe(400)
    await room.step('editor', story.id, 'schedule', { publishAt: inOneHour() })
    expect((await room.latest(story.id)).workflow).toBe('scheduled')

    expect(await publishDueStories(room.payload)).toEqual({ published: 0, failed: 0 })
    expect(await room.visitorSees(story.id)).toBe(false)
    expect(await publishDueStories(room.payload, inTwoHours())).toEqual({ published: 1, failed: 0 })
    expect(await room.visitorSees(story.id)).toBe(true)
    expect(await room.latest(story.id)).toMatchObject({ workflow: 'published', publishAt: null })
    expect(await publishDueStories(room.payload, inTwoHours())).toEqual({ published: 0, failed: 0 })
  })

  it('publishes a story once, also when two copies of the website begin together', async () => {
    const story = await room.draft('editor')
    await room.step('editor', story.id, 'schedule', { publishAt: inOneHour() })
    const rounds = await Promise.all(
      [1, 2, 3].map(() => publishDueStories(room.payload, inTwoHours())),
    )
    expect(rounds.reduce((sum, { published }) => sum + published, 0)).toBe(1)
    const { rows } = await room.payload.db.pool.query(
      `select count(*)::int as n from audit_log
       where target_collection = 'articles' and target_id = $1::text and action = 'publish'`,
      [story.id],
    )
    expect(rows[0].n).toBe(1)
  })

  it('returns a broken story to review with the reason, and still publishes the others', async () => {
    const broken = await room.draft('editor')
    const fine = await room.draft('editor')
    for (const { id } of [broken, fine]) {
      await room.step('editor', id, 'schedule', { publishAt: inOneHour() })
    }
    await room.save('editor', broken.id, { summary: '' })
    expect(await publishDueStories(room.payload, inTwoHours())).toEqual({ published: 1, failed: 1 })
    const story = await room.latest(broken.id)
    expect(story.workflow).toBe('in_review')
    expect(story.workflowNote).toContain('सारांश')
    expect(await room.visitorSees(broken.id)).toBe(false)
    expect(await room.visitorSees(fine.id)).toBe(true)
  })
})

describe('sensitive stories', () => {
  const sensitive = { sensitiveKinds: ['crime'], sensitiveChecklist: checklist }

  it('need the checklist and a second person', async () => {
    const story = await room.draft('editor', { sensitiveKinds: ['crime'] })
    const { json } = await room.publish('editor', story.id)
    expect(json.errors[0].data.errors).toHaveLength(4)

    await room.save('editor', story.id, { sensitiveChecklist: checklist })
    expect((await room.publish('editor', story.id)).status).toBe(400)
    expect((await room.step('editor', story.id, 'approve')).status).toBe(403)
    expect((await room.step('sub_editor', story.id, 'approve')).status).toBe(403)
    expect((await room.step('editor2', story.id, 'approve')).status).toBe(200)
    expect((await room.publish('editor', story.id)).status).toBe(200)
  })

  it('lose the approval if the content changes afterwards', async () => {
    const story = await room.draft('reporter', sensitive)
    await room.step('reporter', story.id, 'submit')
    await room.step('editor', story.id, 'approve')
    expect((await room.latest(story.id)).approvedBy).toBe(room.people.editor.user.id)
    await room.save('sub_editor', story.id, { summary: story.summary })
    expect((await room.latest(story.id)).approvedBy).toBeTruthy()
    await room.save('sub_editor', story.id, { body: bodyText('नया आरोप') })
    expect((await room.latest(story.id)).approvedBy).toBeNull()
    expect((await room.publish('editor', story.id)).status).toBe(400)
    // Changing the text while pressing publish does not work either.
    await room.step('editor', story.id, 'approve')
    const sneaky = await room.publish('editor2', story.id, { headline: 'बदली हुई हेडलाइन' })
    expect(sneaky.status).toBe(400)
    expect((await room.publish('editor', story.id)).status).toBe(200)
  })

  it('cannot be approved by the person who last changed them', async () => {
    const story = await room.draft('reporter', sensitive)
    await room.save('editor', story.id, { summary: 'संपादक ने बदला' })
    expect((await room.step('editor', story.id, 'approve')).status).toBe(403)
    expect((await room.step('editor2', story.id, 'approve')).status).toBe(200)
  })

  it('are checked again when the scheduled time comes', async () => {
    const story = await room.draft('reporter', sensitive)
    await room.step('editor', story.id, 'approve')
    await room.step('editor', story.id, 'schedule', { publishAt: inOneHour() })
    await room.save('editor', story.id, { summary: 'मंज़ूरी के बाद बदला' })
    expect(await publishDueStories(room.payload, inTwoHours())).toEqual({ published: 0, failed: 1 })
    expect(await room.visitorSees(story.id)).toBe(false)
  })
})

describe('corrections and removal', () => {
  it('a correction is dated, public and permanent', async () => {
    const story = await room.draft('editor')
    await room.publish('editor', story.id)
    expect((await room.latest(story.id)).meaningfullyUpdatedAt).toBeNull()
    await room.publish('editor', story.id, { summary: 'वर्तनी ठीक की' })
    expect((await room.latest(story.id)).meaningfullyUpdatedAt).toBeNull()

    const text = 'पहले गाँव का नाम गलत छपा था।'
    await room.publish('editor', story.id, { correctionNotes: [{ text }] })
    const corrected = await room.latest(story.id)
    expect(corrected.workflow).toBe('corrected')
    expect(corrected.meaningfullyUpdatedAt).toBeTruthy()
    expect(corrected.correctionNotes?.[0]).toMatchObject({ text, published: true })
    const visitor = (await room.asVisitor(story.id))!
    expect(visitor.correctionNotes![0].text).toBe(text)
    expect(visitor.correctionNotes![0]).not.toHaveProperty('by')

    expect((await room.publish('editor', story.id, { correctionNotes: [] })).status).toBe(400)
    const { id } = corrected.correctionNotes![0]
    const changed = await room.publish('editor', story.id, {
      correctionNotes: [{ id, text: 'कुछ नहीं' }],
    })
    expect(changed.status).toBe(400)
  })

  it('removal needs a reason, hides the story at once, and can be undone', async () => {
    const story = await room.draft('editor')
    await room.publish('editor', story.id)
    expect((await room.step('editor', story.id, 'remove')).status).toBe(400)
    expect(await room.visitorSees(story.id)).toBe(true)
    expect((await room.step('editor', story.id, 'remove', { note: 'गलत जानकारी' })).status).toBe(
      200,
    )
    expect(await room.visitorSees(story.id)).toBe(false)
    expect((await room.publish('editor', story.id)).status).not.toBe(200)

    expect((await room.step('editor', story.id, 'reinstate')).json.workflow).toBe('draft')
    expect((await room.publish('editor', story.id)).status).toBe(200)
    expect(await room.visitorSees(story.id)).toBe(true)
  })

  it('a live story cannot be hidden without the removal step', async () => {
    const story = await room.draft('editor')
    await room.publish('editor', story.id)
    const path = `/articles/${story.id}`
    const attempts = [
      () => room.api('editor', 'PATCH', path, { _status: 'draft' }),
      () => room.api('editor', 'PATCH', `${path}?unpublishAllLocales=true`, {}),
      () =>
        room.api('editor', 'PATCH', `/articles?where[id][equals]=${story.id}`, {
          _status: 'draft',
        }),
      () => room.api('editor', 'DELETE', path),
      () => room.api('admin', 'DELETE', path),
    ]
    for (const [index, attempt] of attempts.entries()) {
      await attempt()
      expect(await room.visitorSees(story.id), `attempt ${index}`).toBe(true)
    }
  })

  it('restoring an old version brings back the text but skips no rule', async () => {
    const story = await room.draft('editor', { headline: 'पहली हेडलाइन' })
    await room.publish('editor', story.id)
    await room.publish('editor', story.id, {
      headline: 'दूसरी हेडलाइन',
      correctionNotes: [{ text: 'हेडलाइन सुधारी' }],
    })
    const { json } = await room.api(
      'editor',
      'GET',
      `/articles/versions?where[parent][equals]=${story.id}&sort=createdAt&limit=0`,
    )
    const old = json.docs.find(
      (doc: { version: { headline: string; _status: string } }) =>
        doc.version.headline === 'पहली हेडलाइन' && doc.version._status === 'published',
    )
    const restore = (who: 'reporter' | 'sub_editor' | 'editor') =>
      room.api(who, 'POST', `/articles/versions/${old.id}?draft=true`)
    for (const who of ['reporter', 'sub_editor'] as const) {
      expect([403, 404], who).toContain((await restore(who)).status)
    }
    expect((await restore('editor')).status).toBe(200)
    const restored = await room.latest(story.id)
    expect(restored.headline).toBe('पहली हेडलाइन')
    expect(restored.correctionNotes).toHaveLength(1)
    expect(restored.workflow).toBe('corrected')
  })
})

describe('addresses', () => {
  const redirect = async (from: string) =>
    (await room.payload.find({ collection: 'redirects', where: { from: { equals: from } } }))
      .docs[0]?.to

  it('two stories with the same headline get different addresses', async () => {
    const slugs = []
    for (let i = 0; i < 2; i++) {
      const story = await room.draft('editor', { headline: 'एक जैसी हेडलाइन' })
      await room.publish('editor', story.id)
      slugs.push((await room.latest(story.id)).slug)
    }
    expect(slugs[1]).toBe(`${slugs[0]}-2`)
  })

  it('a used or reserved address is refused', async () => {
    const first = await room.draft('editor', { slug: 'taken-address' })
    await room.publish('editor', first.id)
    for (const slug of ['taken-address', 'about-us', 'Admin']) {
      const { status } = await room.api('editor', 'POST', '/articles?draft=true', {
        ...room.complete({ slug }),
      })
      expect(status, slug).toBe(400)
    }
  })

  it('a changed address leaves a direct 301, with no chains or loops', async () => {
    const story = await room.draft('editor', { slug: 'address-one' })
    await room.publish('editor', story.id)
    // Not live yet, so no redirect yet.
    await room.save('editor', story.id, { slug: 'address-two' })
    expect(await redirect('/address-one/')).toBeUndefined()
    await room.publish('editor', story.id)
    expect(await redirect('/address-one/')).toBe('/address-two/')
    await room.publish('editor', story.id, { slug: 'address-three' })
    expect(await redirect('/address-one/')).toBe('/address-three/')
    expect(await redirect('/address-two/')).toBe('/address-three/')
    await room.publish('editor', story.id, { slug: 'address-one' })
    expect(await redirect('/address-one/')).toBeUndefined()
    expect(await redirect('/address-three/')).toBe('/address-one/')

    const other = await room.api('editor', 'POST', '/articles?draft=true', {
      ...room.complete({ slug: 'address-three' }),
    })
    expect(other.status).toBe(400)
  })

  it('moving a story to English, or renaming a section, also leaves a 301', async () => {
    const story = await room.draft('editor', { slug: 'moves-to-english' })
    await room.publish('editor', story.id)
    await room.publish('editor', story.id, { language: 'en' })
    expect(await redirect('/moves-to-english/')).toBe('/en/moves-to-english/')

    await room.api('editor', 'PATCH', `/sections/${room.bihar.id}`, { slug: 'bihar-news' })
    expect(await redirect('/category/bihar/')).toBe('/category/bihar-news/')
    expect(await redirect('/category/bihar/gaya/')).toBe('/category/bihar-news/gaya/')
    await room.api('editor', 'PATCH', `/sections/${room.bihar.id}`, { slug: 'bihar' })
  })
})

describe('the record of work', () => {
  it('lists every step with the person, and nobody can change it', async () => {
    const story = await room.draft('reporter')
    await room.step('reporter', story.id, 'submit')
    await room.publish('editor', story.id)
    await room.step('editor', story.id, 'remove', { note: 'कारण' })
    const { json } = await room.api(
      'admin',
      'GET',
      `/audit-log?where[targetId][equals]=${story.id}&where[targetCollection][equals]=articles&sort=createdAt`,
    )
    const lines = json.docs.map((line: { action: string; userName: string }) => [
      line.action,
      line.userName,
    ])
    expect(lines).toEqual([
      ['submit', expect.any(String)],
      ['publish', 'editor'],
      ['remove', 'editor'],
    ])
    const { id } = json.docs[0]
    expect((await room.api('admin', 'PATCH', `/audit-log/${id}`, { action: 'x' })).status).toBe(403)
    expect((await room.api('admin', 'DELETE', `/audit-log/${id}`)).status).toBe(403)
    await expect(room.payload.delete({ collection: 'audit-log', id })).rejects.toThrow()
    await expect(
      room.payload.update({ collection: 'audit-log', id, data: { action: 'x' } }),
    ).rejects.toThrow()
  })
})
