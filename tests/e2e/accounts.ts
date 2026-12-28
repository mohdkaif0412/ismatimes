import { expect, type APIRequestContext } from '@playwright/test'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Secret, TOTP } from 'otpauth'

/** Plays the authenticator app of the test accounts. Each test file runs in its own process. */
const FILE = '.test-uploads/second-steps.json'
type Phone = { secret: string; counter: number; codes: string[] }
type Phones = Record<string, Phone>
const phones = (): Phones => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {})
const keep = (email: string, phone: Phone) => {
  mkdirSync('.test-uploads', { recursive: true })
  writeFileSync(FILE, JSON.stringify({ ...phones(), [email]: phone }))
}
const app = (secret: string) => new TOTP({ secret: Secret.fromBase32(secret.replaceAll(' ', '')) })

/** The code that the app shows right now. */
export const codeOf = (secret: string) => app(secret).generate()

/** After a setup by hand in the browser: the test keeps what a person would write down. */
export const remember = (email: string, secret: string, codes: string[]) =>
  keep(email, { secret, codes, counter: app(secret).counter() })

/** A code that was not used yet: from the app, or else the next backup code. */
export function takeCode(email: string): string | undefined {
  const phone = phones()[email]
  if (!phone) return undefined
  const counter = app(phone.secret).counter()
  const code = counter > phone.counter ? codeOf(phone.secret) : phone.codes.shift()
  keep(email, { ...phone, counter: Math.max(counter, phone.counter) })
  return code
}

/**
 * Logs in like a person: password and code together, and the setup at the very first time. A code
 * of the app works only once, so quick logins one after the other use up the backup codes.
 */
export async function enter(
  request: APIRequestContext,
  email: string,
  password = 'Correct-Horse-27',
) {
  // Every login comes from another connection, like people in different places. The limit for many
  // tries from one address is tested in tests/int/readers.test.ts.
  const address = `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250) + 1).join('.')}`
  const headers = { Origin: 'http://localhost:3401', 'X-Real-IP': address }
  const send = (code?: string) =>
    request.post('/api/users/login', { data: { email, password, ...(code && { code }) }, headers })
  let answer = await send(takeCode(email))
  if (answer.ok()) return
  const { step, secret } = (await answer.json()).errors[0].data ?? {}
  if (step === 'setup') {
    answer = await send(codeOf(secret))
    if (answer.ok()) remember(email, secret, (await answer.json()).user.backupCodes)
  }
  expect(answer.status(), await answer.text()).toBe(200)
}
