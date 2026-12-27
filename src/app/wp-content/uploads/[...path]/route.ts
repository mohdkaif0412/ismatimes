import config from '@payload-config'
import { getPayload } from 'payload'

import { cleanPath } from '@/lib/paths'

const notFound = () => new Response('Not found', { status: 404 })

/** Old photo addresses, still used by Google and other websites, lead to our copy of the photo. */
export async function GET(request: Request) {
  const path = cleanPath(new URL(request.url).pathname)
  // WordPress made copies like photo-300x200.jpg. They all lead to the same photo.
  const original = path.replace(/-\d{2,4}x\d{2,4}(?=\.[a-z0-9]+$)/i, '')
  const scaled = original.replace(/(?=\.[a-z0-9]+$)/i, '-scaled')

  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'old-site',
    where: { oldPath: { in: [path, original, scaled] } },
    depth: 1,
    limit: 3,
    pagination: false,
  })
  const media = docs.map((doc) => doc.media).find((item) => item && typeof item === 'object')
  const url = media && typeof media === 'object' ? media.sizes?.webp1200?.url : null
  if (!url) return notFound()
  return new Response(null, {
    status: 301,
    headers: { Location: url, 'Cache-Control': 'public, max-age=86400' },
  })
}
