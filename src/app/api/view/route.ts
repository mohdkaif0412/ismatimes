import config from '@payload-config'
import { getPayload } from 'payload'
import { z } from 'zod'

import { env } from '@/env'
import { cleanPath } from '@/lib/paths'
import { isAllowed } from '@/lib/server/limit'
import { countView, isRobot, sourceOf } from '@/site/views'

const body = z.object({ path: z.string().max(700).startsWith('/'), from: z.string().max(255) })
const done = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })

/** Counts one page view. Robots, our own staff and repeated reloads are left out. */
export async function POST(request: Request) {
  const { headers } = request
  if (headers.get('origin') !== new URL(env.SITE_URL).origin) return done()
  const agent = headers.get('user-agent')
  if (isRobot(agent) || headers.get('cookie')?.includes('payload-token=')) return done()
  if (Number(headers.get('content-length') ?? 9999) > 1500) return done()
  let data: unknown
  try {
    data = JSON.parse(await request.text())
  } catch {
    return done()
  }
  const view = body.safeParse(data)
  if (!view.success) return done()
  const path = cleanPath(view.data.path)
  // The same reader opening the same page again within half an hour is one view.
  if (!isAllowed(`view ${agent} ${path}`, headers, 1, 30)) return done()
  if (!isAllowed('views', headers, 300, 60)) return done()
  countView(await getPayload({ config }), {
    path,
    source: sourceOf(view.data.from),
    device: /mobi|android/i.test(agent!) ? 'phone' : 'computer',
  })
  return done()
}
