import { createHash, randomBytes } from 'node:crypto'

/**
 * Remembers for a few minutes what was just sent, so that a double press on a button counts once.
 * Only a fingerprint with a secret that changes at every start is kept, never the words themselves.
 */
type Entry = { done: Promise<boolean>; until: number }
const store = globalThis as { __once?: { salt: Buffer; entries: Map<string, Entry> } }
const once = (store.__once ??= { salt: randomBytes(16), entries: new Map<string, Entry>() })

export const fingerprint = (parts: string[]) =>
  createHash('sha256').update(once.salt).update(JSON.stringify(parts)).digest('base64')

/** The result of the same thing sent before, also while that is still being saved. */
export function sentBefore(key: string, now = Date.now()) {
  const entry = once.entries.get(key)
  return entry && entry.until > now ? entry.done : undefined
}

/** Does the work and remembers it. When it fails it is forgotten, so the reader can try again. */
export function sendOnce(
  key: string,
  minutes: number,
  work: () => Promise<boolean>,
  now = Date.now(),
): Promise<boolean> {
  for (const [name, { until }] of once.entries) if (until <= now) once.entries.delete(name)
  const entry: Entry = { done: work().catch(() => false), until: now + minutes * 60_000 }
  once.entries.set(key, entry)
  return entry.done.then((isDone) => {
    if (!isDone && once.entries.get(key) === entry) once.entries.delete(key)
    return isDone
  })
}
