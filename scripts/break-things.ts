/**
 * corepack pnpm build && corepack pnpm break-things
 *
 * Breaks one thing after the other on this computer and looks at the website meanwhile: the
 * database freezes, the database is off, the photo storage is off, the mail service is off, the disk
 * is full. Each time readers must still get the ready pages, nothing may be published or sent twice,
 * and everything must work again by itself.
 *
 * It has its own database, storage and mail service and never touches yours. It needs Docker and
 * about fifteen minutes, because the clock for scheduled stories is the real one.
 */
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, statfsSync, writeFileSync } from 'node:fs'
import { createServer, type IncomingMessage } from 'node:http'
import { createRequire } from 'node:module'
import { createServer as createTcpServer, type Socket } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createSecureContext, TLSSocket } from 'node:tls'

if (!process.env.APP_ENV && existsSync('.env')) process.loadEnvFile('.env')
if (process.env.APP_ENV !== 'development') {
  console.error('This script breaks things on purpose. It runs only where APP_ENV is development.')
  process.exit(1)
}
if (!existsSync('.next/BUILD_ID')) {
  console.error('First run: corepack pnpm build')
  process.exit(1)
}

const DATABASE = 'ismatimes-break-things'
const PORTS = { database: 5447, site: 3407, diskSite: 3408 }
const folder = mkdtempSync(path.join(tmpdir(), 'break-things-'))
const say = (text: string) => console.log(`${new Date().toTimeString().slice(0, 8)}  ${text}`)
const sleep = (seconds: number) => new Promise((resolve) => setTimeout(resolve, seconds * 1000))
const docker = (...words: string[]) =>
  execFileSync('docker', words, { stdio: ['ignore', 'pipe', 'ignore'] }).toString()

const problems: string[] = []
let scene = ''
function check(isRight: boolean, what: string) {
  say(`  ${isRight ? 'ok   ' : 'WRONG'} ${what}`)
  if (!isRight) problems.push(`${scene}: ${what}`)
}
/** Asks again and again until it is true. False when the time is over. */
async function until(seconds: number, isTrue: () => Promise<boolean>) {
  const end = Date.now() + seconds * 1000
  while (Date.now() < end) {
    if (await isTrue().catch(() => false)) return true
    await sleep(1)
  }
  return false
}

// ---- A photo storage that can be switched off. It knows only what the website uses. ----

const files = new Map<string, Buffer>()
async function bodyOf(request: IncomingMessage) {
  const parts: Buffer[] = []
  for await (const part of request) parts.push(part)
  const body = Buffer.concat(parts)
  if (!`${request.headers['content-encoding']}`.includes('aws-chunked')) return body
  // Each piece has its length in front.
  const pieces: Buffer[] = []
  for (let at = 0; at < body.length;) {
    const line = body.indexOf('\r\n', at)
    const length = parseInt(body.toString('latin1', at, line), 16)
    if (!length) break
    pieces.push(body.subarray(line + 2, line + 2 + length))
    at = line + 2 + length + 2
  }
  return Buffer.concat(pieces)
}
const storage = switchable(
  createServer(async (request, response) => {
    const name = decodeURIComponent(request.url!.split('?')[0])
    if (request.method === 'PUT') {
      files.set(name, await bodyOf(request))
      response.setHeader('ETag', '"1"')
    } else if (request.method === 'DELETE') {
      files.delete(name)
      response.statusCode = 204
    } else if (files.has(name)) {
      response.setHeader('Content-Length', files.get(name)!.length)
      response.setHeader('ETag', '"1"')
      if (request.method === 'GET') response.write(files.get(name))
    } else response.statusCode = 404
    response.end()
  }),
)

// ---- A mail service that can be switched off. It counts what arrived. ----

const arrived: { to: string; subject: string }[] = []
let mailTakes = 0
execFileSync(
  'openssl',
  ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost', '-keyout', 'key.pem', '-out', 'cert.pem'], // prettier-ignore
  { cwd: folder, stdio: 'ignore' },
)
const certificate = createSecureContext({
  key: readFileSync(path.join(folder, 'key.pem')),
  cert: readFileSync(path.join(folder, 'cert.pem')),
})
function talk(socket: Socket, isSafe = false) {
  let text = ''
  let mail: { to: string; body: string } | null = null
  let to = ''
  let login = 0
  const answer = (line: string) => socket.writable && socket.write(`${line}\r\n`)
  const onData = async (data: Buffer) => {
    text += data.toString('latin1')
    for (let end = text.indexOf('\r\n'); end >= 0; end = text.indexOf('\r\n')) {
      const line = text.slice(0, end)
      text = text.slice(end + 2)
      if (mail) {
        if (line !== '.') {
          mail.body += `${line}\n`
          continue
        }
        const done = mail
        mail = null
        await sleep(mailTakes)
        if (!socket.writable) return
        arrived.push({ to: done.to, subject: /^Subject: (.*)$/m.exec(done.body)?.[1] ?? '' })
        answer('250 ok')
      } else if (login) answer(login-- === 2 ? '334 UGFzc3dvcmQ6' : '235 ok')
      else if (/^EHLO/i.test(line)) {
        answer(isSafe ? '250-localhost\r\n250 AUTH PLAIN LOGIN' : '250-localhost\r\n250 STARTTLS')
      } else if (/^STARTTLS/i.test(line)) {
        answer('220 go')
        socket.off('data', onData)
        const safe = new TLSSocket(socket, { isServer: true, secureContext: certificate })
        safe.on('error', () => socket.destroy())
        return talk(safe, true)
      } else if (/^AUTH LOGIN$/i.test(line)) {
        login = 2
        answer('334 VXNlcm5hbWU6')
      } else if (/^AUTH/i.test(line)) answer('235 ok')
      else if (/^RCPT TO:<(.*)>/i.test(line)) {
        to = /<(.*)>/.exec(line)![1]
        answer('250 ok')
      } else if (/^DATA/i.test(line)) {
        mail = { to, body: '' }
        answer('354 go')
      } else if (/^QUIT/i.test(line)) socket.end('221 bye\r\n')
      else answer('250 ok')
    }
  }
  socket.on('data', onData)
}
const mailService = switchable(
  createTcpServer((socket) => {
    socket.on('error', () => socket.destroy())
    socket.write('220 localhost\r\n')
    talk(socket)
  }),
)

/** "off" closes the door and every open line, like a service that is down. */
function switchable(server: ReturnType<typeof createTcpServer>) {
  const lines = new Set<Socket>()
  server.on('connection', (socket) => {
    lines.add(socket)
    socket.on('close', () => lines.delete(socket))
  })
  let port = 0
  return {
    get port() {
      return port
    },
    on: () =>
      new Promise<void>((resolve) =>
        server.listen(port, 'localhost', () => {
          port = (server.address() as { port: number }).port
          resolve()
        }),
      ),
    off: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve())
        for (const line of lines) line.destroy()
      }),
  }
}

// ---- The website ----

const sites: ChildProcess[] = []
const logs: Record<number, string> = {}
let diskImage = ''
const settings = (port: number) => ({
  PATH: process.env.PATH!,
  HOME: process.env.HOME!,
  NODE_ENV: 'production',
  NEXT_TELEMETRY_DISABLED: '1',
  APP_ENV: 'development',
  SITE_URL: `http://localhost:${port}`,
  DATABASE_URL: `postgres://ismatimes:only-for-breaking@127.0.0.1:${PORTS.database}/ismatimes`,
  PAYLOAD_SECRET: 'only-for-breaking-things-0123456789abcdef',
  NODE_EXTRA_CA_CERTS: path.join(folder, 'cert.pem'),
  SMTP_HOST: 'localhost',
  SMTP_PORT: String(mailService.port),
  SMTP_USER: 'website',
  SMTP_PASS: 'only-for-breaking',
  MAIL_FROM: 'news@example.com',
})
const cloud = () => ({
  S3_ENDPOINT: `http://localhost:${storage.port}`,
  S3_REGION: 'auto',
  S3_BUCKET: 'photos',
  S3_ACCESS_KEY_ID: 'key',
  S3_SECRET_ACCESS_KEY: 'only-for-breaking',
})
function startSite(port: number, extra: Record<string, string>) {
  const site = spawn('node_modules/.bin/next', ['start', '-H', 'localhost', '-p', String(port)], {
    env: { ...settings(port), ...extra } as never,
  })
  logs[port] = ''
  site.stdout.on('data', (part) => (logs[port] += part))
  site.stderr.on('data', (part) => (logs[port] += part))
  site.on('exit', (code) => {
    if (!isOver) check(false, `the website on port ${port} stopped (${code})`)
  })
  sites.push(site)
}
let isOver = false

let token = ''
type Answer = { status: number; seconds: number; text: string; json: any } // eslint-disable-line @typescript-eslint/no-explicit-any
/** Never throws. No answer in time counts as status 0. */
async function ask(
  address: string,
  { port = PORTS.site, method = 'GET', body, wait = 60 }: { port?: number; method?: string; body?: unknown; wait?: number } = {}, // prettier-ignore
): Promise<Answer> {
  const start = Date.now()
  const { pathname, search } = new URL(address, 'http://localhost')
  const isForm = body instanceof FormData
  const answer = { status: 0, seconds: 0, text: '', json: null }
  try {
    const response = await fetch(`http://localhost:${port}${pathname}${search}`, {
      method,
      signal: AbortSignal.timeout(wait * 1000),
      headers: {
        Origin: `http://localhost:${port}`,
        ...(pathname.startsWith('/api/') && token && { Authorization: `JWT ${token}` }),
        ...(body !== undefined && !isForm && { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    })
    answer.status = response.status
    answer.text = await response.text()
    answer.json = JSON.parse(answer.text)
  } catch {
    // The status says enough.
  }
  return { ...answer, seconds: (Date.now() - start) / 1000 }
}

const { Client } = createRequire(createRequire(import.meta.url).resolve('@payloadcms/db-postgres'))('pg') // prettier-ignore
async function sql(text: string, values: unknown[] = []) {
  const client = new Client({
    connectionString: settings(0).DATABASE_URL,
    connectionTimeoutMillis: 3000,
  })
  await client.connect()
  try {
    return (await client.query(text, values)).rows
  } finally {
    await client.end()
  }
}

const sharp = createRequire(import.meta.url)('sharp')
async function upload(port = PORTS.site) {
  const noise = { type: 'gaussian', mean: 128, sigma: 40 }
  const data = await sharp({ create: { width: 1600, height: 900, channels: 3, background: '#888', noise } }).jpeg().toBuffer() // prettier-ignore
  const form = new FormData()
  form.set('file', new File([data], 'photo.jpg', { type: 'image/jpeg' }))
  form.set('_payload', JSON.stringify({ alt: 'जाँच', credit: 'ISMA TIMES' }))
  return ask('/api/media?depth=0', { port, method: 'POST', body: form })
}
const countPhotos = async () => (await sql('select count(*)::int as n from media'))[0].n as number

let photo = 0
let section = 0
let author = 0
async function draft(headline: string) {
  const text = { type: 'text', text: 'यह केवल जाँच है।', format: 0, detail: 0, mode: 'normal', style: '', version: 1 } // prettier-ignore
  const block = { type: 'paragraph', children: [text], direction: 'ltr', format: '', indent: 0, version: 1 } // prettier-ignore
  const {
    json,
    status,
    text: message,
  } = await ask('/api/articles?draft=true&depth=0', {
    method: 'POST',
    body: {
      headline, summary: 'जाँच की खबर।', label: 'news', language: 'hi',
      section, authors: [author], leadImage: photo,
      body: { root: { type: 'root', children: [block], direction: 'ltr', format: '', indent: 0, version: 1 } },
    }, // prettier-ignore
  })
  if (status !== 201) throw new Error(`No draft: ${status} ${message.slice(0, 300)}`)
  return json.doc.id as number
}
async function schedule(headline: string, seconds: number) {
  const id = await draft(headline)
  const publishAt = new Date(Date.now() + seconds * 1000).toISOString()
  const body = { action: 'schedule', publishAt }
  const { status, text } = await ask(`/api/articles/${id}/workflow`, { method: 'POST', body })
  if (status !== 200) throw new Error(`Not scheduled: ${text.slice(0, 300)}`)
  return id
}
const timesPublished = async (id: number) =>
  (
    await sql(
      `select count(*)::int as n from audit_log
       where target_collection = 'articles' and target_id = $1::text and action = 'publish'`,
      [id],
    )
  )[0].n as number

async function newsletter(subject: string, story: number) {
  const { status, text, json } = await ask('/api/newsletters?depth=0', {
    method: 'POST',
    body: { subject, stories: [story], language: 'hi', send: true },
  })
  if (status !== 201) throw new Error(`No newsletter: ${text.slice(0, 300)}`)
  return json.doc.id as number
}
const isSent = async (id: number) =>
  (await sql('select status from newsletters where id = $1', [id]))[0].status === 'sent'
const got = (subject: string) =>
  arrived.filter((mail) => mail.subject === subject).map(({ to }) => to)
const READERS = 6

let story: Answer['json']
const PAGES = () => ['/', '/en/', '/category/bihar/', `/${story.slug}/`]
/**
 * A reader opened these pages since the last change, so they are ready. A page that nobody opened
 * since then has to be made first, and nobody can make it while the database is off.
 */
const openPages = async (port = PORTS.site) => {
  for (const page of PAGES()) await ask(page, { port })
}

async function readyPages(port = PORTS.site) {
  const answers = await Promise.all(PAGES().map((page) => ask(page, { port, wait: 10 })))
  const slowest = Math.max(...answers.map(({ seconds }) => seconds))
  const isRight = answers.every(({ status }) => status === 200) && slowest < 3
  const hasStory = answers[3].text.includes(story.headline)
  check(
    isRight && hasStory,
    `readers get the ready pages (${answers.map(({ status }) => status).join(' ')}, slowest ${slowest.toFixed(1)} s)`,
  )
}
const healthy = async (port = PORTS.site) =>
  (await ask('/healthz', { port, wait: 5 })).status === 200

async function onlyOnce(id: number, seconds: number) {
  await until(seconds, async () => (await timesPublished(id)) > 0)
  // Two more rounds of the clock, to see whether it happens again.
  await sleep(45)
  const times = await timesPublished(id)
  check(times === 1, `the scheduled story was published once (${times})`)
}

// ---- The five scenes ----

async function databaseFrozen() {
  const id = await schedule('डेटाबेस जमने के समय की खबर', 15)
  await openPages()
  docker('pause', DATABASE)
  try {
    await readyPages()
    const health = await ask('/healthz')
    check(
      health.status === 503 && health.seconds < 5,
      'the watcher is told that something is wrong',
    )
    const save = ask('/api/articles?draft=true', { method: 'POST', body: { headline: 'जाँच' } })
    await sleep(25)
    await readyPages()
    const { status, seconds } = await save
    check(status >= 500 && seconds < 40, `saving ends with an error, not never (${status}, ${seconds.toFixed(0)} s)`) // prettier-ignore
  } finally {
    docker('unpause', DATABASE)
  }
  check(await until(40, () => healthy()), 'the website is healthy again by itself')
  await onlyOnce(id, 420)
}

async function databaseOff() {
  const id = await schedule('डेटाबेस बंद होने के समय की खबर', 100)
  // The worst moment: in the middle of a newsletter.
  mailTakes = 3
  const letter = await newsletter('Database off', story.id)
  check(await until(120, async () => got('Database off').length >= 2), 'a newsletter is on its way')
  await openPages()
  docker('kill', DATABASE)
  try {
    await readyPages()
    check((await ask('/healthz')).status === 503, 'the watcher is told that something is wrong')
    await sleep(25)
    await readyPages()
  } finally {
    docker('start', DATABASE)
    mailTakes = 0
  }
  check(await until(60, () => healthy()), 'the website is healthy again by itself')
  await onlyOnce(id, 420)
  check(await until(120, () => isSent(letter)), 'the newsletter went on by itself')
  const to = got('Database off')
  check(new Set(to).size === to.length, `nobody got it twice (${to.length} emails)`)
  // The one email that was on its way at that second may be missing. That is the rule.
  check(
    to.length >= READERS - 1,
    `at most one of ${READERS} readers missed it (${to.length} emails)`,
  )
}

async function storageOff() {
  const file = story.leadImage.sizes.webp480.url as string
  check((await ask(file)).status === 200, 'a photo opens before')
  const before = await countPhotos()
  await storage.off()
  try {
    await readyPages()
    const { status, seconds } = await ask(file)
    check(status >= 400 && seconds < 30, `a photo ends with an error, not never (${status}, ${seconds.toFixed(0)} s)`) // prettier-ignore
    const failed = await upload()
    check(failed.status >= 400 && failed.seconds < 60, `an upload is refused (${failed.status}, ${failed.seconds.toFixed(0)} s)`) // prettier-ignore
    check((await countPhotos()) === before, 'no photo is listed that does not exist')
    check(await healthy(), 'everything else works')
  } finally {
    await storage.on()
  }
  check((await ask(file)).status === 200, 'the photo opens again')
  const again = await upload()
  check(again.status === 201, `an upload works again (${again.status})`)
}

async function mailOff() {
  await mailService.off()
  let letter = 0
  try {
    letter = await newsletter('Mail off', story.id)
    const paused = async () =>
      (await sql('select paused_until from newsletters where id = $1', [letter]))[0].paused_until
    check(await until(120, async () => Boolean(await paused())), 'the newsletter waits')
    await readyPages()
    check(await healthy(), 'everything else works')
    check(!(await isSent(letter)), 'it does not say that it was sent')
  } finally {
    await mailService.on()
  }
  // It would try again after five minutes. The test does not wait that long.
  await sql('update newsletters set paused_until = now() where id = $1', [letter])
  check(await until(150, () => isSent(letter)), 'it goes on by itself')
  const to = got('Mail off')
  check(to.length === READERS && new Set(to).size === READERS, `each of ${READERS} readers got it once (${to.length} emails)`) // prettier-ignore
}

async function diskFull(disk: string) {
  const port = PORTS.diskSite
  const first = await upload(port)
  check(first.status === 201, `an upload works before (${first.status})`)
  const before = await countPhotos()
  const filler = path.join(disk, 'filler')
  const { bavail, bsize } = statfsSync(disk)
  writeFileSync(filler, Buffer.alloc(Math.max(0, bavail * bsize - 200_000)))
  try {
    const failed = await upload(port)
    check(failed.status >= 400, `an upload is refused (${failed.status})`)
    check((await countPhotos()) === before, 'no photo is listed that does not exist')
    await readyPages(port)
    check(await healthy(port), 'everything else works')
  } finally {
    rmSync(filler)
  }
  const again = await upload(port)
  check(again.status === 201, `an upload works again (${again.status})`)
  const file = again.json?.doc?.sizes?.webp480?.url
  check(Boolean(file) && (await ask(file, { port })).status === 200, 'and the photo opens')
}

// ---- Setting up, running, tidying up ----

/** A very small disk, so that it can be filled without harm. Only a Mac makes one without a password. */
function smallDisk() {
  if (process.platform !== 'darwin') return null
  diskImage = path.join(folder, 'disk')
  execFileSync('hdiutil', ['create', '-quiet', '-size', '30m', '-fs', 'HFS+', '-volname', 'break-things', `${diskImage}.dmg`]) // prettier-ignore
  execFileSync('hdiutil', ['attach', '-quiet', '-nobrowse', '-mountpoint', diskImage, `${diskImage}.dmg`]) // prettier-ignore
  return diskImage
}

function tidyUp() {
  if (isOver) return
  isOver = true
  for (const site of sites) site.kill()
  for (const command of [
    () => docker('rm', '-f', DATABASE),
    () => diskImage && execFileSync('hdiutil', ['detach', '-quiet', '-force', diskImage]),
    () => rmSync(folder, { recursive: true, force: true }),
  ]) {
    try {
      command()
    } catch {
      // It was not there.
    }
  }
}
process.on('exit', tidyUp)
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => process.exit(1))

const only = process.argv.slice(2)
const failure = await (async () => {
  say('Setting up a database, a storage, a mail service and two websites...')
  await Promise.all([storage.on(), mailService.on()])
  docker('run', '-d', '--name', DATABASE, '-e', 'POSTGRES_USER=ismatimes', '-e', 'POSTGRES_PASSWORD=only-for-breaking', '-e', 'POSTGRES_DB=ismatimes', '-p', `127.0.0.1:${PORTS.database}:5432`, 'postgres:18.7-alpine') // prettier-ignore
  if (!(await until(60, async () => Boolean(await sql('select 1'))))) throw new Error('No database')
  const env = { ...settings(PORTS.site), ...cloud() } as never
  for (const words of [['migrate'], ['run', 'src/seed.ts']]) {
    execFileSync('node_modules/.bin/payload', words, {
      env,
      stdio: ['ignore', 'ignore', 'inherit'],
    })
  }
  const disk = smallDisk()
  startSite(PORTS.site, cloud())
  if (disk) startSite(PORTS.diskSite, { UPLOAD_DIR: disk })
  if (!(await until(60, () => healthy()))) throw new Error('The website does not start')

  // The very first account may log in without the second step.
  const person = { email: 'admin@example.com', name: 'Admin', password: 'Only-For-Breaking-27' }
  token = (await ask('/api/users/first-register', { method: 'POST', body: person })).json?.token
  if (!token) throw new Error('No login')
  photo = (await upload()).json.doc.id
  section = (await sql(`select id from sections where slug = 'bihar'`))[0].id
  author = (await sql('select id from authors limit 1'))[0].id
  const id = await draft('हमेशा खुलने वाली खबर')
  const published = await ask(`/api/articles/${id}?depth=0`, { method: 'PATCH', body: { _status: 'published' } }) // prettier-ignore
  if (published.status !== 200) throw new Error(`Not published: ${published.text.slice(0, 300)}`)
  story = (await ask(`/api/articles/${id}?depth=1`)).json
  await sql(
    `insert into subscribers (email, status, language, consent_at)
     select 'reader' || n || '@example.com', 'active', 'hi', now() from generate_series(1, $1::int) n`,
    [READERS],
  )
  for (const port of [PORTS.site, ...(disk ? [PORTS.diskSite] : [])]) {
    await until(30, () => healthy(port))
    await openPages(port)
  }

  const scenes: [string, () => Promise<void>][] = [
    ['storage', storageOff],
    ['disk', async () => (disk ? diskFull(disk) : say('  LEFT OUT: works only on a Mac'))],
    ['mail', mailOff],
    ['frozen', databaseFrozen],
    ['off', databaseOff],
  ]
  for (const [name, play] of scenes) {
    if (only.length && !only.includes(name)) continue
    scene = name
    say(`${{ storage: 'Photo storage off', disk: 'Disk full', mail: 'Mail service off', frozen: 'Database frozen', off: 'Database off' }[name]}`) // prettier-ignore
    await play()
  }
})().then(
  () => null,
  (error: Error) => error,
)
if (failure) {
  problems.push(`${scene || 'setting up'}: ${failure.message}`)
  console.log(logs[PORTS.site]?.slice(-3000))
}
say(problems.length ? `PROBLEMS:\n  ${problems.join('\n  ')}` : 'All right: nothing was lost or done twice.') // prettier-ignore
process.exit(problems.length ? 1 : 0)
