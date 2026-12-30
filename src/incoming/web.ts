import type { Language } from './text'

/** Reads the websites of others: only their own https addresses, their rules, and their pace. */
const MOST_LETTERS = 8_000_000
const MOST_REDIRECTS = 5
const NAME = 'news-import'
/** Seconds between two pages, when the website does not ask for more. */
const PAUSE = 1
const LONGEST_PAUSE = 30
const RULES_FOR = 10 * 60_000

/** Why a source could not be read. The newsroom sees one of these in simple words. */
export type Reason = 'off' | 'no_answer' | 'refused' | 'different'
export class SourceError extends Error {
  constructor(
    public reason: Reason,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options)
  }
}

/** No list and no redirect can send us to another website. */
export function ownAddress(address: string, host: string, from = `https://${host}`): URL {
  const url = URL.canParse(address, from) ? new URL(address, from) : null
  if (url?.protocol !== 'https:' || url.hostname !== host || url.port || url.username) {
    throw new SourceError('different', `An address is not on https://${host}`)
  }
  return url
}

type Rules = { allow: boolean; path: string }[]

/** What robots.txt says to everybody, or to us by name. */
export function readRules(robots: string): { rules: Rules; pause: number } {
  const groups: { names: string[]; rules: Rules }[] = []
  let isNew = true
  let pause = PAUSE
  for (const line of robots.split(/\r?\n/)) {
    const [, field, value] = line.match(/^\s*([a-z-]+)\s*:\s*([^#]*)/i) ?? []
    const name = field?.toLowerCase()
    if (name === 'user-agent') {
      if (isNew) groups.push({ names: [], rules: [] })
      isNew = false
      groups.at(-1)!.names.push(value.trim().toLowerCase())
    } else if (name === 'allow' || name === 'disallow') {
      isNew = true
      if (value.trim()) groups.at(-1)?.rules.push({ allow: name === 'allow', path: value.trim() })
    } else if (name === 'crawl-delay') {
      // Some websites write it above all names. The longest one counts for us.
      pause = Math.min(Math.max(pause, Number(value) || 0), LONGEST_PAUSE)
    }
  }
  const forUs = groups.filter(({ names }) => names.includes(NAME))
  const chosen = forUs.length ? forUs : groups.filter(({ names }) => names.includes('*'))
  return { rules: chosen.flatMap(({ rules }) => rules), pause }
}

/** The longest rule that fits wins. */
export function mayRead(robots: string, path: string): boolean {
  const fits = (rule: string) => {
    const pattern = rule.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
    return new RegExp(`^${pattern}`).test(path)
  }
  const best = readRules(robots)
    .rules.filter((rule) => fits(rule.path))
    .sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow))[0]
  return best?.allow ?? true
}

async function get(address: string, host: string, language: Language) {
  let url = ownAddress(address, host)
  for (let i = 0; i <= MOST_REDIRECTS; i++) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': `${NAME}/1.0`, 'Accept-Language': language },
        redirect: 'manual',
        cache: 'no-store',
        signal: AbortSignal.timeout(20_000),
      })
      const next = response.headers.get('location')
      if (response.status >= 300 && response.status < 400 && next) {
        url = ownAddress(next, host, url.href)
        continue
      }
      const text = await response.text()
      if (text.length > MOST_LETTERS) throw new SourceError('different', 'The answer is too long')
      return { status: response.status, text }
    } catch (error) {
      if (error instanceof SourceError) throw error
      throw new SourceError('no_answer', `${host} did not answer`, { cause: error })
    }
  }
  throw new SourceError('different', `${host} sent us in circles`)
}

const known = new Map<string, { until: number; text: string }>()
/** When the next page of a website may be read. */
const turns = new Map<string, number>()

/** A website without this file allows everything. One that fails here is left alone. */
async function robotsOf(host: string, language: Language): Promise<string> {
  const kept = known.get(host)
  if (kept && Date.now() < kept.until) return kept.text
  const { status, text } = await get(`https://${host}/robots.txt`, host, language)
  if (status >= 500) throw new SourceError('no_answer', `robots.txt answered ${status}`)
  if (status === 401 || status === 403 || status === 429) {
    throw new SourceError('refused', `robots.txt answered ${status}`)
  }
  const robots = status === 200 ? text : ''
  known.set(host, { until: Date.now() + RULES_FOR, text: robots })
  return robots
}

/** Reads one page. Pages of the same website wait for each other, as long as it asks for. */
export async function readPage(address: string, host: string, language: Language) {
  const robots = await robotsOf(host, language)
  if (!mayRead(robots, ownAddress(address, host).pathname)) {
    throw new SourceError('refused', 'robots.txt does not allow this address')
  }
  const now = Date.now()
  const turn = Math.max(now, turns.get(host) ?? 0)
  turns.set(host, turn + readRules(robots).pause * 1000)
  if (turn > now) await new Promise((resolve) => setTimeout(resolve, turn - now))
  const { status, text } = await get(address, host, language)
  if (status >= 500) throw new SourceError('no_answer', `${host} answered ${status}`)
  if (status !== 200) throw new SourceError('refused', `${host} answered ${status}`)
  return text
}
