import config from '@payload-config'
import { getPayload } from 'payload'

import { log } from '@/lib/server/log'
import { within } from '@/lib/server/time-limits'

export const dynamic = 'force-dynamic'

/** For uptime monitoring: 200 when the site and database work, otherwise 503. */
export async function GET() {
  const headers = { 'Cache-Control': 'no-store' }
  try {
    // The watcher and Docker give up after five seconds, so the answer must come before that.
    await within(
      3000,
      getPayload({ config }).then((payload) => payload.db.pool.query('select 1')),
    )
    return Response.json({ status: 'ok' }, { headers })
  } catch (error) {
    log('error', 'Health check', 'The database does not answer', { error })
    return Response.json({ status: 'error' }, { status: 503, headers })
  }
}
