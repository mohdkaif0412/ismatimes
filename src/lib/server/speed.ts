import { createReadStream, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

/**
 * How fast the website answers, from the log of the web server in front (deploy/caddy/Caddyfile).
 * deploy/speed.sh runs this file without the rest of the website, so it imports nothing of ours.
 */
const FOLDER = '/logs'
const HOUR = 3_600_000
export const KINDS = ['pages', 'search', '/api', '/admin', 'files'] as const
type Kind = (typeof KINDS)[number]
type Request = { kind: Kind; seconds: number; isError: boolean }
export type Speed = { requests: number; p50: number; p95: number; errors: number }

export function kindOf(address: string): Kind {
  if (/^\/api(\/|$)/.test(address)) return '/api'
  if (/^\/admin(\/|$)/.test(address)) return '/admin'
  if (/^\/(en\/)?search\/?$/.test(address)) return 'search'
  if (/^\/(_next|brand|healthz)(\/|$)|\.[A-Za-z0-9]+$/.test(address)) return 'files'
  return 'pages'
}

/** All requests since that moment. Null when there is no log, for example on your own computer. */
export async function readRequests(since: number, folder = FOLDER): Promise<Request[] | null> {
  let names: string[]
  try {
    names = readdirSync(folder).filter((name) => /^access.*\.log$/.test(name))
  } catch {
    return null
  }
  const found: Request[] = []
  for (const name of names) {
    const file = join(folder, name)
    if (statSync(file).mtimeMs < since) continue
    for await (const text of createInterface({ input: createReadStream(file) })) {
      try {
        const line = JSON.parse(text)
        if (line.ts * 1000 < since || typeof line.duration !== 'number') continue
        const kind = kindOf(line.request.uri)
        found.push({ kind, seconds: line.duration, isError: line.status >= 500 })
      } catch {
        // Half a line, because it is being written right now.
      }
    }
  }
  return found
}

/** p50: half of all requests were faster than this. p95: 95 of 100 were. In seconds. */
export function speedOf(requests: Request[]): Speed {
  const times = requests.map(({ seconds }) => seconds).sort((a, b) => a - b)
  const at = (part: number) => times[Math.max(0, Math.ceil(times.length * part) - 1)] ?? 0
  const errors = requests.filter(({ isError }) => isError).length
  return { requests: times.length, p50: at(0.5), p95: at(0.95), errors }
}

export async function speedReport(folder = FOLDER, now = Date.now()) {
  const requests = await readRequests(now - 24 * HOUR, folder)
  if (!requests?.length) return 'There is no request in the log of the last 24 hours yet.'
  const row = (cells: (string | number)[]) =>
    cells.map((cell, index) => (index ? `${cell}`.padStart(10) : `${cell}`.padEnd(8))).join('')
  const line = (name: string, { requests, p50, p95, errors }: Speed) =>
    row([name, requests, ...(requests ? [`${p50.toFixed(2)} s`, `${p95.toFixed(2)} s`] : ['-', '-']), errors]) // prettier-ignore
  return [
    'The last 24 hours. Pages that Cloudflare answered by itself are not counted here.',
    '',
    row(['', 'requests', 'p50', 'p95', 'errors']),
    ...KINDS.map((kind) => line(kind, speedOf(requests.filter((item) => item.kind === kind)))),
    line('all', speedOf(requests)),
    '',
    'p50: half of the answers were faster than this. p95: 95 of 100 were faster.',
  ].join('\n')
}

const LEAST = 50
const SLOW = 1

/** What is wrong in this hour, in one sentence, or null. */
export function speedProblem({ requests, p95 }: Speed): string | null {
  if (requests < LEAST || p95 <= SLOW) return null
  return `The website is slow: in the last hour 5 of 100 answers took longer than ${p95.toFixed(1)} seconds (${requests} requests). Look at it with ./speed.sh`
}

const store = globalThis as { __speed?: { next: number } }
type Report = (error: unknown, where: string) => Promise<boolean>
const sendAlert: Report = async (error, where) =>
  (await import('./report-error')).reportError(error, where)

/** Called every minute, but looks once an hour, so there is at most one email in an hour. */
export async function watchSpeed(now = Date.now(), folder = FOLDER, report = sendAlert) {
  // The first look comes one hour after the start: a new start must not send the same email again.
  const watch = (store.__speed ??= { next: now + HOUR })
  if (now < watch.next) return
  watch.next = now + HOUR
  const requests = await readRequests(now - HOUR, folder)
  const problem = requests && speedProblem(speedOf(requests))
  if (problem) await report(new Error(problem), 'Speed check')
}
