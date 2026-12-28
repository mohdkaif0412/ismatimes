/**
 * A failed question to the database carries the values that were asked for: a search word, an email
 * address, a whole message. They must never reach the log or the alert email, so they are cut off.
 */
const cut = (text: string) => text.replace(/\n?params: [\s\S]*$/, '')

/** Changes the error itself, so whoever writes it down later cannot show the values either. */
export function withoutValues<T>(thing: T): T {
  if (typeof thing === 'string')
    return (thing.startsWith('Failed query:') ? cut(thing) : thing) as T
  if (!(thing instanceof Error)) return thing
  const error = thing as Error & { params?: unknown; detail?: unknown; where?: unknown }
  try {
    if (error.message.startsWith('Failed query:')) {
      const { message, stack } = error
      error.message = cut(message)
      error.stack = stack?.replace(message, () => error.message)
      delete error.params
    }
    // "Key (email)=(somebody@…) already exists."
    delete error.detail
    delete error.where
    if (error.cause) withoutValues(error.cause)
  } catch {
    // An error that cannot be changed is replaced as a whole.
    return new Error(error.name) as T
  }
  return thing
}

/** For everything that is written with console.error, also by Next.js itself. */
export function cleanConsole() {
  const store = globalThis as { __cleanConsole?: boolean }
  if (store.__cleanConsole) return
  store.__cleanConsole = true
  const write = console.error
  console.error = (...things: unknown[]) => write(...things.map(withoutValues))
}
