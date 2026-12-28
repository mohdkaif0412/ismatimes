import { createServer, type AddressInfo } from 'node:net'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { getPayload } from 'payload'
import { afterAll, expect, it, vi } from 'vitest'

import config from '@/payload.config'
import { withoutValues } from '@/lib/server/no-values'
import { reportError } from '@/lib/server/report-error'
import { databaseLimits, MAIL_LIMITS, within } from '@/lib/server/time-limits'
import { whatFailed } from '@/workflow/send-newsletters'
import { pausableDatabase } from '../pausable'

/** The real limits, only shorter, so that the test does not take minutes. */
const shorter = <T extends Record<string, number>>(limits: T | object, times: number) =>
  Object.fromEntries(Object.entries(limits as T).map(([name, time]) => [name, time / times])) as T

const closing: (() => unknown)[] = []
afterAll(() => Promise.all(closing.reverse().map((close) => close())))

it('only the running website has limits for the database', async () => {
  const limits = { connectionTimeoutMillis: 5_000, query_timeout: 15_000 }
  expect(databaseLimits('nodejs', undefined)).toMatchObject(limits)
  expect(databaseLimits('nodejs', 'phase-production-server')).toMatchObject(limits)
  expect(databaseLimits('nodejs', 'phase-production-build')).toEqual({})
  expect(databaseLimits(undefined, undefined)).toEqual({})
  // This test runs like a command, a database change or the import.
  const payload = await getPayload({ config })
  closing.push(() => payload.destroy())
  const { options } = payload.db.pool
  expect(options).not.toHaveProperty('query_timeout')
  expect(options).not.toHaveProperty('statement_timeout')
  const { rows } = await payload.db.pool.query('show statement_timeout')
  expect(rows).toEqual([{ statement_timeout: '0' }])
})

it('a database that hangs is given up, and works again afterwards', async () => {
  const database = await pausableDatabase(process.env.DATABASE_URL!)
  const short = shorter(databaseLimits('nodejs', undefined), 30)
  const { pool: ours } = (await getPayload({ config })).db
  const Pool = ours.constructor as new (options: typeof ours.options) => typeof ours
  const pool = new Pool({
    ...ours.options,
    connectionString: database.url,
    max: 1,
    ...short,
  })
  pool.on('error', () => {})
  closing.push(
    () => database.close(),
    () => pool.end(),
  )
  expect((await pool.query('select 1 as one')).rows).toEqual([{ one: 1 }])
  await expect(pool.query('select pg_sleep(2)')).rejects.toThrow(/timeout/)
  await pool.query('select 1')
  database.pause()
  await expect(pool.query('select 1')).rejects.toThrow('Query read timeout')
  await expect(pool.query('select 1')).rejects.toThrow(/timeout/)
  database.resume()
  expect((await pool.query('select 1 as one')).rows).toEqual([{ one: 1 }])
})

it('nobody waits longer than allowed', async () => {
  expect(await within(1000, Promise.resolve('fast'))).toBe('fast')
  await expect(within(20, new Promise(() => {}))).rejects.toThrow('No answer within')
})

/** A mail service that says nothing any more from a certain moment on. */
async function stuckMail(silentAt: 'start' | 'letter') {
  const server = createServer((line) => {
    line.on('error', () => {})
    if (silentAt === 'start') return
    let isLetter = false
    line.write('220 test\r\n')
    line.on('data', (data) => {
      const text = data.toString()
      if (isLetter) return
      if (/^DATA/i.test(text)) isLetter = true
      line.write(isLetter ? '354 go on\r\n' : '250 ok\r\n')
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  closing.push(() => server.close())
  const { port } = server.address() as AddressInfo
  const adapter = await nodemailerAdapter({
    defaultFromAddress: 'a@example.com',
    defaultFromName: 'Test',
    skipVerify: true,
    transportOptions: {
      host: '127.0.0.1',
      port,
      secure: false,
      ignoreTLS: true,
      ...shorter(MAIL_LIMITS, 50),
    },
  })
  return adapter({ payload: await getPayload({ config }) })
    .sendEmail({ to: 'b@example.com', subject: 'x', text: 'x' })
    .then(
      () => null,
      (error: unknown) => error,
    )
}

it('a mail service that hangs is understood correctly', async () => {
  const start = Date.now()
  // It never said hello: the letter is still here, so the same reader is first next time.
  expect(whatFailed(await stuckMail('start'))).toBe('service')
  // The whole letter was handed over, only the "thank you" is missing: never send it twice.
  expect(whatFailed(await stuckMail('letter'))).toBe('unclear')
  expect(Date.now() - start).toBeLessThan(8_000)
})

it('no search word, name or email gets into the log', async () => {
  const cause = Object.assign(new Error('duplicate key'), {
    detail: 'Key (email)=(asha@example.com) already exists.',
  })
  const fail = () =>
    Object.assign(
      new Error('Failed query: select $1\nparams: asha@example.com,गुप्त\nशब्द', { cause }),
      {
        params: ['asha@example.com'],
      },
    )
  const clean = withoutValues(fail())
  expect(clean.message).toBe('Failed query: select $1')
  expect(clean.stack).toContain('time-limits.test')
  const written = vi.spyOn(console, 'error').mockImplementation(() => {})
  await reportError(fail(), 'GET /search/')
  const { inspect } = await import('node:util')
  for (const text of [inspect(clean), String(written.mock.calls)]) {
    expect(text).toContain('Failed query')
    expect(text).not.toMatch(/asha|गुप्त|शब्द/)
  }
  written.mockRestore()
})
