import config from '@payload-config'
import { getPayload, handleEndpoints, type Payload } from 'payload'
import sharp from 'sharp'

import { ROLES, type Role } from '@/access/roles'
import type { Article, User } from '@/payload-types'

const password = 'Correct-Horse-27'

/** Only ever runs on the test database. */
export async function emptyDatabase(payload: Payload) {
  const { rows } = await payload.db.pool.query('select current_database() as name')
  // rights.test.ts makes its own database, fresh every time.
  if (rows[0].name === 'ismatimes_rights') return
  if (rows[0].name !== 'ismatimes_test') throw new Error('Not the test database')
  const { rows: tables } = await payload.db.pool.query(
    `select tablename from pg_tables where schemaname = 'public' and tablename <> 'payload_migrations'`,
  )
  const names = tables.map(({ tablename }) => `"${tablename}"`).join(', ')
  await payload.db.pool.query(`truncate ${names} restart identity cascade`)
}

export const photoFile = async (name = 'photo.jpg', width = 1600, height = 900) => {
  const data = await sharp({ create: { width, height, channels: 3, background: '#9f2b2c' } })
    .jpeg()
    .toBuffer()
  return { data, name, mimetype: 'image/jpeg', size: data.length }
}

/** A small newsroom: one person per role (two reporters and editors), and one of everything. */
export async function openNewsroom() {
  const payload = await getPayload({ config })
  await emptyDatabase(payload)

  const addUser = async (name: string, role: Role) => {
    const email = `${name}@example.com`
    const user = await payload.create({
      collection: 'users',
      data: { name, email, password, role },
    })
    const { token } = await payload.login({ collection: 'users', data: { email, password } })
    return { user: user as User, token: token! }
  }
  const people = {
    admin: await addUser('admin', 'admin'),
    reporter: await addUser('reporter', 'reporter'),
    reporter2: await addUser('reporter-two', 'reporter'),
    sub_editor: await addUser('sub-editor', 'sub_editor'),
    editor: await addUser('editor', 'editor'),
    editor2: await addUser('editor-two', 'editor'),
  }
  type Who = keyof typeof people

  const bihar = await payload.create({
    collection: 'sections',
    data: { name: 'बिहार', nameEnglish: 'Bihar', slug: 'bihar' },
  })
  const india = await payload.create({
    collection: 'sections',
    data: { name: 'देश', nameEnglish: 'India', slug: 'india' },
  })
  const gaya = await payload.create({
    collection: 'districts',
    data: { name: 'गया', nameEnglish: 'Gaya', slug: 'gaya', section: bihar.id },
  })
  const author = await payload.create({
    collection: 'authors',
    data: { name: 'डेस्क', nameEnglish: 'Desk', slug: 'desk' },
  })
  const photo = await payload.create({
    collection: 'media',
    data: { alt: 'लाल पट्टी', credit: 'ISMA TIMES' },
    file: await photoFile(),
  })

  /** Sends a request through the same code as the live web API. */
  const api = async (who: Who | null, method: string, path: string, body?: unknown) => {
    const isForm = body instanceof FormData
    const response = await handleEndpoints({
      config,
      request: new Request(`http://localhost:3401/api${path}`, {
        method,
        headers: {
          // Most tests read the Hindi messages. admin.test.ts checks the English ones.
          'Accept-Language': 'hi',
          ...(who && { Authorization: `JWT ${people[who].token}` }),
          ...(body !== undefined && !isForm && { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      }),
    })
    const text = await response.text()
    let json
    try {
      json = JSON.parse(text)
    } catch {
      json = null
    }
    return { status: response.status, json, text, headers: response.headers }
  }

  const complete = (extra: object = {}) => ({
    headline: 'गया में नया पुल खुला',
    summary: 'पुल खुलने से दो गाँव जुड़े।',
    label: 'news',
    section: bihar.id,
    authors: [author.id],
    leadImage: photo.id,
    language: 'hi',
    body: bodyText('पुल का काम पूरा हुआ।'),
    ...extra,
  })

  const draft = async (who: Who, extra: object = {}): Promise<Article> => {
    const { status, json } = await api(who, 'POST', '/articles?draft=true&depth=0', complete(extra))
    if (status !== 201) throw new Error(`Draft failed: ${JSON.stringify(json)}`)
    return json.doc
  }
  const step = (who: Who | null, id: number, action: string, extra: object = {}) =>
    api(who, 'POST', `/articles/${id}/workflow`, { action, ...extra })
  const save = (who: Who | null, id: number, data: object) =>
    api(who, 'PATCH', `/articles/${id}?draft=true&depth=0`, data)
  const publish = (who: Who | null, id: number, data: object = {}) =>
    api(who, 'PATCH', `/articles/${id}?depth=0`, { ...data, _status: 'published' })
  /** The newest saved version, as the server sees it. */
  const latest = (id: number) =>
    payload.findByID({ collection: 'articles', id, draft: true, depth: 0 })
  /** A story as our own pages read it for a visitor. The open address /api/articles is closed. */
  const asVisitor = async (id: number, draft = false): Promise<Article | undefined> =>
    (
      await payload.find({
        collection: 'articles',
        where: { id: { equals: id } },
        draft,
        overrideAccess: false,
      })
    ).docs[0]
  const visitorSees = async (id: number) => Boolean(await asVisitor(id))

  return {
    payload, people, api, complete, draft, step, save, publish, latest, visitorSees, asVisitor,
    bihar, india, gaya, author, photo,
  } // prettier-ignore
}

export type Newsroom = Awaited<ReturnType<typeof openNewsroom>>
export { ROLES }

export function bodyText(text: string): NonNullable<Article['body']> {
  return {
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr',
      children: [
        {
          type: 'paragraph',
          format: '',
          indent: 0,
          version: 1,
          direction: 'ltr',
          children: [
            { type: 'text', text, format: 0, style: '', mode: 'normal', detail: 0, version: 1 },
          ],
        },
      ],
    },
  }
}

export function bodyWithBlock(fields: object): NonNullable<Article['body']> {
  const body = bodyText('ऊपर का पैराग्राफ़')
  body.root.children.push({ type: 'block', version: 2, format: '', fields } as never)
  return body
}
