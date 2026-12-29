import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  hkdfSync,
  randomBytes,
  randomInt,
} from 'node:crypto'
import { Secret, TOTP } from 'otpauth'
import type { Payload } from 'payload'
import { renderSVG } from 'uqr'

import { env } from '../../env'

/**
 * The second step of the login: a code from an authenticator app, or a one-time backup code.
 * Everything is written with single SQL lines outside the login's own transaction. A wrong code
 * undoes the login, and the count of wrong codes must survive that.
 */
type Row = {
  secret: string | null
  pending: string | null
  backup_codes: string[] | null
}

const key = (use: string, main = env.PAYLOAD_SECRET) =>
  Buffer.from(hkdfSync('sha256', main, 'second-step', use, 32))

/** The secret of the app is stored locked. A copy of the database alone does not open it. */
export function lock(text: string): string {
  const nonce = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key('secret'), nonce)
  const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
  return Buffer.concat([nonce, cipher.getAuthTag(), body]).toString('base64')
}
const openWith = (value: string, main?: string) => {
  const data = Buffer.from(value, 'base64')
  const decipher = createDecipheriv('aes-256-gcm', key('secret', main), data.subarray(0, 12))
  decipher.setAuthTag(data.subarray(12, 28))
  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString('utf8')
}
/** Tells whether the earlier main key was needed, so that the caller can lock it again. */
export function unlock(value: string): { text: string; isOld: boolean } {
  try {
    return { text: openWith(value), isOld: false }
  } catch (error) {
    if (!env.PAYLOAD_SECRET_BEFORE) throw error
    return { text: openWith(value, env.PAYLOAD_SECRET_BEFORE), isOld: true }
  }
}

const totp = (secret: string, email = '') =>
  new TOTP({ issuer: 'ISMA TIMES', label: email, secret: Secret.fromBase32(secret) })

const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'
const HOW_MANY_CODES = 10
const newCode = () => {
  const letters = Array.from({ length: 10 }, () => LETTERS[randomInt(LETTERS.length)]).join('')
  return `${letters.slice(0, 5)}-${letters.slice(5)}`
}
/** Long random codes need no slow hash. The key makes a stolen list useless. */
const seal = (code: string, main?: string) =>
  createHmac('sha256', key('backup', main))
    .update(code.toLowerCase().replace(/[^a-z0-9]/g, ''))
    .digest('base64url')

export const MOST_WRONG = 5
export const WAIT_MINUTES = 15

export function secondStep(payload: Payload) {
  const before = env.PAYLOAD_SECRET_BEFORE
  const ask = async <T extends object>(sql: string, values: unknown[]) =>
    (await payload.db.pool.query<T>(sql, values)).rows

  const read = async (user: number) =>
    (await ask<Row>('select secret, pending, backup_codes from second_steps where user_id = $1', [user]))[0] // prettier-ignore

  /** Counts the try before looking at the code, so many tries at once do not help. */
  async function mayTry(user: number) {
    const rows = await ask(
      `update second_steps set
         wrong = case when locked_until is not null then 1 else coalesce(wrong, 0) + 1 end,
         locked_until = case when locked_until is null and coalesce(wrong, 0) + 1 >= $2
           then now() + $3 * interval '1 minute' end
       where user_id = $1 and (locked_until is null or locked_until < now())
       returning user_id`,
      [user, MOST_WRONG, WAIT_MINUTES],
    )
    return rows.length > 0
  }

  /** A code of the app works once: a later one must belong to a later half minute. */
  async function isFromApp(user: number, locked: string, code: string) {
    const token = code.replace(/\s/g, '')
    if (!/^\d{6}$/.test(token)) return false
    const now = totp(unlock(locked).text)
    const delta = now.validate({ token, window: 1 })
    if (delta === null) return false
    const rows = await ask(
      `update second_steps set last_counter = $2
       where user_id = $1 and coalesce(last_counter, 0) < $2 returning user_id`,
      [user, now.counter() + delta],
    )
    return rows.length > 0
  }

  /** Codes made before a change of the main key are known only by a seal of the earlier key. */
  const isBackup = async (user: number, code: string) =>
    (
      await ask(
        `update second_steps set backup_codes = backup_codes - $2::text[]
         where user_id = $1 and backup_codes ?| $2::text[] returning user_id`,
        [user, [seal(code), ...(before ? [seal(code, before)] : [])]],
      )
    ).length > 0

  /** After a right code: a secret that was locked with the earlier main key gets the new one. */
  async function lockAgain(user: number, locked: string) {
    if (!before) return
    const { text, isOld } = unlock(locked)
    if (!isOld) return
    await ask('update second_steps set secret = $2 where user_id = $1 and secret = $3', [
      user,
      lock(text),
      locked,
    ])
  }

  const forgive = (user: number) =>
    ask('update second_steps set wrong = 0, locked_until = null where user_id = $1', [user])

  async function newCodes(user: number) {
    const codes = Array.from({ length: HOW_MANY_CODES }, newCode)
    await ask('update second_steps set backup_codes = $2::jsonb where user_id = $1', [
      user,
      JSON.stringify(codes.map((code) => seal(code))),
    ])
    return codes
  }

  return {
    async state(user: number) {
      const row = await read(user)
      return {
        on: Boolean(row?.secret),
        begun: Boolean(row?.pending),
        left: row?.backup_codes?.length ?? 0,
      }
    },

    /** A new secret that counts only after the first right code. */
    async begin(user: number, email: string) {
      const secret = new Secret({ size: 20 }).base32
      await ask(
        `insert into second_steps (user_id, pending) values ($1, $2)
         on conflict (user_id) do update set pending = $2, updated_at = now()`,
        [user, lock(secret)],
      )
      const uri = totp(secret, email).toString()
      return { secret: secret.match(/.{1,4}/g)!.join(' '), qr: renderSVG(uri, { border: 2 }) }
    },

    /** Switches the second step on. Gives the backup codes, or why it did not work. */
    async confirm(user: number, code: string): Promise<string[] | 'wrong' | 'wait'> {
      const row = await read(user)
      if (!row?.pending || row.secret) return 'wrong'
      if (!(await mayTry(user))) return 'wait'
      if (!(await isFromApp(user, row.pending, code))) return 'wrong'
      await ask(
        `update second_steps set secret = pending, pending = null, enabled_at = now()
         where user_id = $1`,
        [user],
      )
      await lockAgain(user, row.pending)
      await forgive(user)
      return newCodes(user)
    },

    async check(user: number, code: string): Promise<'ok' | 'wrong' | 'wait'> {
      const row = await read(user)
      if (!row?.secret) return 'wrong'
      if (!(await mayTry(user))) return 'wait'
      if (!(await isFromApp(user, row.secret, code)) && !(await isBackup(user, code)))
        return 'wrong'
      await lockAgain(user, row.secret)
      await forgive(user)
      return 'ok'
    },

    newCodes,

    /** For somebody who lost the phone: the next login sets it up again. Ends every open login. */
    async clear(user: number, endLogins = true) {
      await ask('delete from second_steps where user_id = $1', [user])
      if (endLogins) await ask('delete from users_sessions where _parent_id = $1', [user])
    },
  }
}
