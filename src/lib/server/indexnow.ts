import { env } from '../../env'

type Settings = Pick<typeof env, 'APP_ENV' | 'SITE_URL' | 'INDEXNOW_KEY'>

/** IndexNow passes the news on to Bing, Yandex and others. Google does not use it. */
const ADDRESS = 'https://api.indexnow.org/indexnow'
/** Lets the database finish first, and joins changes that belong together. */
const DELAY = 5_000
/** The same address again only after this time, as IndexNow asks. */
const REST = 10 * 60_000

const waiting = new Map<string, number>()
const sent = new Map<string, number>()
let timer: NodeJS.Timeout | null = null

/** Only the live website, and only when a key is set. */
export const isOn = ({ APP_ENV, INDEXNOW_KEY }: Settings) =>
  APP_ENV === 'production' && Boolean(INDEXNOW_KEY)

/** Remembers public addresses that are new, changed, moved or gone. Never waits, never fails. */
export function announce(paths: string[], settings: Settings = env, now = Date.now()) {
  if (!isOn(settings)) return
  for (const path of paths) {
    // Writes Hindi letters as an address needs them, and never throws, whatever the path holds.
    const url = new URL(path, settings.SITE_URL).href
    waiting.set(url, Math.max(now + DELAY, (sent.get(url) ?? -REST) + REST))
  }
  plan(settings, now)
}

function plan(settings: Settings, now: number) {
  if (timer) clearTimeout(timer)
  timer = null
  if (!waiting.size) return
  const next = Math.min(...waiting.values())
  timer = setTimeout(() => void sendDue(settings), Math.max(0, next - now))
  timer.unref()
}

/** Sends everything whose time has come. True when IndexNow accepted it. */
export async function sendDue(settings: Settings = env, now = Date.now()): Promise<boolean> {
  const urlList = [...waiting].filter(([, due]) => due <= now).map(([url]) => url)
  for (const url of urlList) {
    waiting.delete(url)
    sent.set(url, now)
  }
  for (const [url, time] of sent) if (time < now - REST) sent.delete(url)
  plan(settings, now)
  if (!urlList.length || !isOn(settings)) return false
  try {
    const response = await fetch(ADDRESS, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: new URL(settings.SITE_URL).host,
        key: settings.INDEXNOW_KEY,
        urlList,
      }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) throw new Error(`status ${response.status}`)
    return true
  } catch (error) {
    // Search engines find the change in the sitemap anyway.
    console.error('IndexNow was not told:', error instanceof Error ? error.message : error)
    return false
  }
}
