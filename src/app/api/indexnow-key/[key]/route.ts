import { env } from '@/env'

/**
 * Readers and search engines see this as /THE-KEY.txt: see next.config.ts. It proves to IndexNow that
 * the messages really come from this website. The key is public by design.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  if (!env.INDEXNOW_KEY || key !== env.INDEXNOW_KEY) return new Response(null, { status: 404 })
  return new Response(key, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
