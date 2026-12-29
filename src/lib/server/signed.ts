import { createHmac, timingSafeEqual } from 'node:crypto'

import { env } from '../../env'

type Purpose = 'confirm' | 'stop' | 'refresh'
const seal = (purpose: Purpose, text: string, main = env.PAYLOAD_SECRET) =>
  createHmac('sha256', main).update(`${purpose}:${text}`).digest('base64url')

/** A link that only we can make. It holds a number and the time when it stops working. */
export function signLink(purpose: Purpose, id: number, days: number, now = Date.now()): string {
  const text = `${id}.${Math.floor(now / 1000) + days * 86_400}`
  return `${text}.${seal(purpose, text)}`
}

/** The number inside a real link that still works, otherwise null. */
export function readLink(purpose: Purpose, token: unknown, now = Date.now()): number | null {
  if (typeof token !== 'string') return null
  const match = /^(\d{1,12})\.(\d{1,12})\.([\w-]{43})$/.exec(token)
  if (!match) return null
  const isSealedWith = (main?: string) =>
    timingSafeEqual(
      Buffer.from(seal(purpose, `${match[1]}.${match[2]}`, main)),
      Buffer.from(match[3]),
    )
  // Whoever wants to leave the newsletter must be able to, also with a link in an old email.
  const before = purpose === 'stop' ? env.PAYLOAD_SECRET_BEFORE : undefined
  if (!isSealedWith() && !(before && isSealedWith(before))) return null
  return Number(match[2]) * 1000 > now ? Number(match[1]) : null
}

/** Proves that a request to renew pages comes from our own server. */
export const refreshKey = () => seal('refresh', 'pages')
export function isRefreshKey(value: string | null): boolean {
  const [given, expected] = [Buffer.from(value ?? ''), Buffer.from(refreshKey())]
  return given.length === expected.length && timingSafeEqual(given, expected)
}
