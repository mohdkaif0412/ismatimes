/**
 * Keeps ready answers in the memory of the running website, so that many readers at once do not ask
 * the database the same thing. forgetKept() throws everything away: src/site/refresh.ts calls it for
 * every change, so a removed story is gone from here at the same moment.
 */
type Entry = { value: Promise<unknown>; until: number }
const store = globalThis as { __kept?: Map<string, Entry> }
const kept = (store.__kept ??= new Map<string, Entry>())

/** Readers who come while the answer is being made wait for the same one. A failure is not kept. */
export function keep<T>(
  key: string,
  seconds: number,
  make: () => Promise<T>,
  now = Date.now(),
): Promise<T> {
  const found = kept.get(key)
  if (found && found.until > now) return found.value as Promise<T>
  const entry: Entry = { value: make(), until: now + seconds * 1000 }
  kept.set(key, entry)
  entry.value.catch(() => {
    if (kept.get(key) === entry) kept.delete(key)
  })
  return entry.value as Promise<T>
}

/** An answer that is being made right now is dropped too: it may have been read before the change. */
export const forgetKept = () => kept.clear()
