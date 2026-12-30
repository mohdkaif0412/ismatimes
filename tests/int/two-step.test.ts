import { Secret, TOTP } from 'otpauth'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { env } from '@/env'
import { lock, MOST_WRONG, secondStep, unlock } from '@/lib/server/second-step'

import { openNewsroom, type Newsroom } from './newsroom'

let room: Newsroom
beforeAll(async () => {
  room = await openNewsroom()
}, 60_000)
afterAll(() => room.payload.destroy())

/** Another limit, for many logins from one address, has its own test in readers.test.ts. */
beforeEach(() => {
  ;(globalThis as { __limits?: { entries: Map<string, unknown> } }).__limits?.entries.clear()
})

const password = 'Correct-Horse-27'
const login = (name: string, code?: string) =>
  room.api(null, 'POST', '/users/login', { email: `${name}@example.com`, password, code })
const dataOf = (answer: { json: { errors: { data: Record<string, string> }[] } }) =>
  answer.json.errors[0].data
/** Steps of 30 seconds from now. Codes work only once, so each use takes the next one. */
const code = (secret: string, steps = 0) =>
  new TOTP({ secret: Secret.fromBase32(secret.replaceAll(' ', '')) }).generate({
    timestamp: Date.now() + steps * 30_000,
  })
const forget = (name: string) =>
  room.payload.db.pool.query(
    `update second_steps set last_counter = 0, wrong = 0, locked_until = null
     where user_id = (select id from users where email = $1)`,
    [`${name}@example.com`],
  )
async function setUp(name: string) {
  const secret = dataOf(await login(name)).secret
  const used = code(secret)
  const done = await login(name, used)
  expect(done.status, done.text).toBe(200)
  return { secret, used, codes: done.json.user.backupCodes as string[] }
}

describe('two-step login', () => {
  it('keeps the secret locked', () => {
    expect(lock('ABC')).not.toBe(lock('ABC'))
    expect(unlock(lock('ABC'))).toEqual({ text: 'ABC', isOld: false })
    expect(() => unlock(lock('ABC').replace(/^.../, 'xyz'))).toThrow()
  })

  it('is required for editors and admins, and free for the others', async () => {
    for (const name of ['editor', 'admin']) {
      const answer = await login(name)
      expect(answer.status, name).toBe(403)
      expect(dataOf(answer).step).toBe('setup')
      expect(answer.headers.get('set-cookie')).toBeNull()
      expect(answer.text).not.toContain('token')
    }
    for (const name of ['reporter', 'sub-editor']) expect((await login(name)).status).toBe(200)
  })

  it('a wrong password never reaches the second step', async () => {
    const answer = await room.api(null, 'POST', '/users/login', {
      email: 'editor@example.com',
      password: 'wrong-password-1',
    })
    expect(answer.status).toBe(401)
    expect(answer.text).not.toContain('step')
  })

  it('gives ten backup codes once, and each code works one time', async () => {
    const { secret, used, codes } = await setUp('editor')
    expect(new Set(codes).size).toBe(10)
    // The same code again, seen over somebody's shoulder. Not made anew: it changes every 30 seconds.
    expect((await login('editor', used)).status).toBe(403)
    expect((await login('editor', code(secret, 1))).status).toBe(200)
    expect((await login('editor', codes[0].toUpperCase())).status).toBe(200)
    expect((await login('editor', codes[0])).status).toBe(403)
    expect(dataOf(await login('editor'))).toEqual({ step: 'code' })
  })

  it('starts the setup again when a code comes for a second step that an admin just removed', async () => {
    const answer = await login('editor-two', '123456')
    expect(dataOf(answer).step).toBe('setup')
    expect(dataOf(answer).qr).toContain('<svg')
  })

  it('stops guessing, also with many tries at once, and even with a right code then', async () => {
    await forget('editor')
    const tries = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        secondStep(room.payload).check(room.people.editor.user.id, `00000${i % 10}`),
      ),
    )
    expect(tries.filter((result) => result === 'wrong')).toHaveLength(MOST_WRONG)
    expect(tries.filter((result) => result === 'wait')).toHaveLength(12 - MOST_WRONG)
    const { codes } = await setUp('editor-two')
    expect((await login('editor-two', codes[1])).status).toBe(200)
    expect(dataOf(await login('editor', '123456')).result).toBe('wait')
    await forget('editor')
  })

  it('a new password by email does not go around it, and changes nothing without the code', async () => {
    const reset = async (data: object) => {
      const token = await room.payload.forgotPassword({
        collection: 'users',
        data: { email: 'editor-two@example.com' },
        disableEmail: true,
      })
      return room.api(null, 'POST', '/users/reset-password', { token, ...data })
    }
    const answer = await reset({ password: 'Another-Horse-28' })
    expect(answer.status).toBe(403)
    expect(dataOf(answer).step).toBe('code')
    expect(dataOf(await login('editor-two')).step).toBe('code')
  })

  it('nobody can read the secrets, and no list of users shows them', async () => {
    for (const who of ['admin', 'editor', 'reporter', null] as const) {
      expect((await room.api(who, 'GET', '/second-steps')).status).toBe(403)
    }
    const text = (await room.api('admin', 'GET', '/users?depth=2')).text
    expect(text).not.toMatch(/secret|pending|backup/i)
  })

  it('only another admin can remove a lost phone, which also ends old logins', async () => {
    const { id } = room.people.editor2.user
    expect((await room.api('editor', 'POST', `/second-step/reset/${id}`, {})).status).toBe(403)
    expect((await room.api(null, 'POST', `/second-step/reset/${id}`, {})).status).toBe(401)
    const own = room.people.admin.user.id
    expect((await room.api('admin', 'POST', `/second-step/reset/${own}`, {})).status).toBe(400)
    expect((await room.api('editor2', 'GET', '/users')).status).toBe(200)
    expect((await room.api('admin', 'POST', `/second-step/reset/${id}`, {})).status).toBe(200)
    expect((await room.api('editor2', 'GET', '/users')).status).toBe(403)
    expect(dataOf(await login('editor-two')).step).toBe('setup')
    const { docs } = await room.payload.find({
      collection: 'audit-log',
      where: { action: { equals: 'second_step_reset' } },
    })
    expect(docs).toHaveLength(1)
  })

  it('a reporter may switch it on and off, an editor cannot switch it off', async () => {
    const begin = await room.api('reporter', 'POST', '/second-step/begin', {})
    const secret = begin.json.secret as string
    expect((await login('reporter')).status, 'not on before the first right code').toBe(200)
    const done = await room.api('reporter', 'POST', '/second-step/confirm', { code: code(secret) })
    expect(done.json.codes).toHaveLength(10)
    expect(dataOf(await login('reporter')).step).toBe('code')
    expect((await room.api('reporter', 'POST', '/second-step/begin', {})).status).toBe(400)
    expect((await room.api('reporter', 'POST', '/second-step/off', { code: '1' })).status).toBe(403)
    const off = await room.api('reporter', 'POST', '/second-step/off', { code: code(secret, 1) })
    expect(off.status).toBe(200)
    expect((await login('reporter')).status).toBe(200)
    expect((await room.api('editor', 'POST', '/second-step/off', { code: '1' })).status).toBe(400)
  })

  it('goes on after a change of the main key, while the earlier one is still given', async () => {
    const id = room.people.admin.user.id
    const { secret, codes } = await setUp('admin')
    const stored = async () =>
      (await room.payload.db.pool.query('select secret from second_steps where user_id = $1', [id]))
        .rows[0].secret as string
    const earlier = env.PAYLOAD_SECRET
    const before = await stored()
    try {
      env.PAYLOAD_SECRET = 'the-new-main-key-0123456789-0123456789'
      expect(() => unlock(before)).toThrow()
      env.PAYLOAD_SECRET_BEFORE = earlier
      let steps = secondStep(room.payload)
      // A wrong code changes nothing, a right one locks the secret with the new key.
      expect(await steps.check(id, '000000')).toBe('wrong')
      expect(await stored()).toBe(before)
      expect(await steps.check(id, code(secret, 1))).toBe('ok')
      expect(await stored()).not.toBe(before)
      // A backup code from before works, and only once.
      expect(await steps.check(id, codes[0])).toBe('ok')
      expect(await steps.check(id, codes[0])).toBe('wrong')
      // Without the earlier key the app still works. Backup codes from before do not.
      env.PAYLOAD_SECRET_BEFORE = undefined
      steps = secondStep(room.payload)
      await forget('admin')
      expect(await steps.check(id, code(secret, 1))).toBe('ok')
      expect(await steps.check(id, codes[1])).toBe('wrong')
      const [fresh] = await steps.newCodes(id)
      expect(await steps.check(id, fresh)).toBe('ok')
    } finally {
      env.PAYLOAD_SECRET = earlier
      env.PAYLOAD_SECRET_BEFORE = undefined
    }
  })
})
