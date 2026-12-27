import config from '@payload-config'
import { getPayload } from 'payload'

export const dynamic = 'force-dynamic'

/** For uptime monitoring: 200 when the site and database work, otherwise 503. */
export async function GET() {
  const headers = { 'Cache-Control': 'no-store' }
  try {
    const payload = await getPayload({ config })
    await payload.db.pool.query('select 1')
    return Response.json({ status: 'ok' }, { headers })
  } catch (error) {
    console.error('Health check failed:', error instanceof Error ? error.message : error)
    return Response.json({ status: 'error' }, { status: 503, headers })
  }
}
