import config from '@payload-config'
import { getPayload } from 'payload'

import { env } from '@/env'
import { robotsText } from '@/site/seo'

// Kept ready-made. Renewed at most once a minute, or at once after a change.
export const revalidate = 60
export const dynamic = 'force-static'

export async function GET() {
  const payload = await getPayload({ config })
  const settings = await payload.findGlobal({
    slug: 'site-settings',
    depth: 0,
    overrideAccess: false,
  })
  return new Response(robotsText(env.APP_ENV === 'production', Boolean(settings.allowAiTraining)), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
