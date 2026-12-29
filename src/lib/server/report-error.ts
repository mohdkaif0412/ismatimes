import config from '@payload-config'
import { getPayload } from 'payload'

import { env } from '../../env'
import { hasMail } from './mail'
import { log } from './log'
import { withoutValues } from './no-values'

const QUIET_MINUTES = 30
const store = globalThis as { __alerts?: { last: number; missed: number } }
const alerts = (store.__alerts ??= { last: 0, missed: 0 })

/**
 * Writes one line that is easy to search in the server log. Then at most one email in half an
 * hour, so a broken database does not fill the inbox. Addresses are cut before the "?", because
 * they could hold private words. False when the email did not leave, so an important one can be tried again.
 */
export async function reportError(
  error: unknown,
  where: string,
  { now = Date.now(), request }: { now?: number; request?: string } = {},
) {
  const clean = withoutValues(error)
  const message = clean instanceof Error ? clean.message : String(clean)
  log('error', where, '', { error: clean, request, now })
  if (!hasMail || !env.ALERT_EMAIL) return true
  if (now - alerts.last < QUIET_MINUTES * 60_000) {
    alerts.missed++
    return false
  }
  const { missed } = alerts
  Object.assign(alerts, { last: now, missed: 0 })
  try {
    const payload = await getPayload({ config })
    await payload.sendEmail({
      to: env.ALERT_EMAIL,
      subject: `ISMA TIMES: problem on the ${env.APP_ENV} website`,
      text: `${where}\n${message}${request ? `\nRequest number: ${request}` : ''}\n\nOther problems since the last email: ${missed}\nThe server log has the details.`,
    })
    return true
  } catch (failure) {
    log('error', 'Alert email', 'It was not sent', { error: failure })
    return false
  }
}
