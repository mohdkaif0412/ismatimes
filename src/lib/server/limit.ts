import { createHash, randomBytes } from 'node:crypto'

/**
 * Counts how often one visitor does something. It lives only in memory, with a secret that changes
 * at every start, so no list of visitors is ever stored.
 */
type Entry = { count: number; until: number }
const store = globalThis as { __limits?: { salt: Buffer; entries: Map<string, Entry> } }
const limits = (store.__limits ??= { salt: randomBytes(16), entries: new Map<string, Entry>() })
const MOST_ENTRIES = 50_000

/** The web server in front (Caddy) writes the real address into X-Real-IP. See docs/DEPLOY.md. */
const addressOf = (headers: Headers) => {
  const address = headers.get('x-real-ip') ?? 'local'
  // One home connection has millions of IPv6 addresses with the same first four parts.
  return address.includes(':') ? address.split(':').slice(0, 4).join(':') : address
}

/** True while the visitor stays within the limit. */
export function isAllowed(
  what: string,
  headers: Headers,
  most: number,
  minutes: number,
  now = Date.now(),
): boolean {
  const key = createHash('sha256')
    .update(limits.salt)
    .update(`${what}|${addressOf(headers)}`)
    .digest('base64')
  const entry = limits.entries.get(key)
  if (entry && entry.until > now) return ++entry.count <= most
  if (limits.entries.size >= MOST_ENTRIES) {
    for (const [name, { until }] of limits.entries) if (until <= now) limits.entries.delete(name)
    if (limits.entries.size >= MOST_ENTRIES) limits.entries.clear()
  }
  limits.entries.set(key, { count: 1, until: now + minutes * 60_000 })
  return true
}
