import config from '@payload-config'
import { getPayload } from 'payload'

import { isAllowed } from '@/lib/server/limit'
import { readMenu } from '@/site/menu'

/** For the panels under the main menu. A browser asks once for each page, when the mouse comes near. */
export async function GET(request: Request) {
  // Browsers keep nothing, so a removed story disappears here at once too.
  const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }
  if (!isAllowed('menu', request.headers, 120, 1)) {
    return Response.json({}, { status: 429, headers })
  }
  const language = new URL(request.url).searchParams.get('language') === 'en' ? 'en' : 'hi'
  return Response.json(await readMenu(await getPayload({ config }), language), { headers })
}
