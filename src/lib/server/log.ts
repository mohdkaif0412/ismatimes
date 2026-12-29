import { withoutValues } from './no-values'

export type Level = 'info' | 'warn' | 'error'

/** Caddy gives every request a number and writes it into its own log too. See deploy/caddy. */
export function requestNumber(headers: Headers | Record<string, unknown> | undefined) {
  const number =
    headers instanceof Headers ? headers.get('x-request-id') : headers?.['x-request-id']
  return typeof number === 'string' && /^[\w-]{8,64}$/.test(number) ? number : undefined
}

/** An address for the log: nothing after the "?", and no key from the link for a new password. */
export const quietPath = (address: string) =>
  address.replace(/[?#].*$/, '').replace(/(\/new-password\/).+$/, '$1…')

/** A mail service repeats the reader's address in its answer. */
const noEmails = (text: string) => text.replace(/[^\s<>"':;,()]+@[^\s<>"':;,()]+/g, '…@…')

/** One line of JSON. JSON.stringify leaves out what is not there. */
export function logLine(
  level: Level,
  where: string,
  what: string,
  { error, request, now = Date.now() }: { error?: unknown; request?: string; now?: number } = {},
) {
  const clean = withoutValues(error)
  // Tells what the database did not like, for example 23505. Its own words could hold a value.
  const cause = clean instanceof Error ? (clean.cause as { code?: unknown } | undefined) : undefined
  const reason = clean instanceof Error ? clean.message || clean.name : clean && String(clean)
  return JSON.stringify({
    time: new Date(now).toISOString(),
    level,
    where,
    message: noEmails([what, reason].filter(Boolean).join(': ')),
    request,
    code: typeof cause?.code === 'string' ? cause.code : undefined,
    stack: clean instanceof Error ? noEmails(clean.stack ?? '') : undefined,
  })
}

/**
 * The only way our own code writes into the server log, so that one command finds every error.
 * See docs/DEPLOY.md, part 10. Never give it names, emails, addresses or search words.
 */
export function log(...line: Parameters<typeof logLine>) {
  console.error(logLine(...line))
}

const isLine = (thing: unknown) => typeof thing === 'string' && /^\{"time":".*\}$/.test(thing)

/**
 * For everything that others write with console.error, for example Next.js. On a server it becomes
 * a line like ours. On your own computer it stays easy to read. Private words are cut in both.
 */
export function cleanConsole(asLines = process.env.NODE_ENV === 'production') {
  const store = globalThis as { __cleanConsole?: boolean }
  if (store.__cleanConsole) return
  store.__cleanConsole = true
  const write = console.error
  console.error = (...things: unknown[]) => {
    if (isLine(things[0])) return write(things[0])
    const clean = things.map(withoutValues)
    if (!asLines) return write(...clean)
    const error = clean.find((thing) => thing instanceof Error)
    const words = clean.filter((thing) => typeof thing === 'string').join(' ')
    write(logLine('error', 'website', words.trim(), { error }))
  }
}
