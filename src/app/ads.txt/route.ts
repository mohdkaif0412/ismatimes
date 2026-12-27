import { adsText } from '@/site/seo'

export const dynamic = 'force-static'

export const GET = () =>
  new Response(adsText, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
