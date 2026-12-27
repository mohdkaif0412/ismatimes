import { z } from 'zod'

import { isRefreshKey } from '@/lib/server/signed'
import { applyChange } from '@/site/refresh'

const body = z.union([z.literal('all'), z.array(z.string().startsWith('/')).max(5000)])

/** Only our own scheduler and scripts know the key. */
export async function POST(request: Request) {
  if (!isRefreshKey(request.headers.get('x-refresh-key'))) {
    return new Response('Not found', { status: 404 })
  }
  const change = body.safeParse(await request.json().catch(() => null))
  if (!change.success) return new Response('Bad request', { status: 400 })
  // Hundreds of stories at once: renewing everything is quicker.
  const all = change.data === 'all' || change.data.length > 100
  await applyChange(all ? 'all' : [...new Set(change.data as string[])])
  return Response.json({ ok: true })
}
