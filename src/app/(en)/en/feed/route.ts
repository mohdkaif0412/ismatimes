import config from '@payload-config'
import { getPayload } from 'payload'

import { feed } from '@/site/seo'

// Kept ready-made. Renewed at most once a minute, or at once after a change.
export const revalidate = 60
export const dynamic = 'force-static'

export const GET = async () => feed(await getPayload({ config }), 'en')
