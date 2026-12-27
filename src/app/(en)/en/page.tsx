import config from '@payload-config'
import { getPayload } from 'payload'

import { HomePage } from '@/components/site/Home'
import { JsonLd } from '@/components/site/JsonLd'
import { readHome } from '@/site/home'
import { publisherData } from '@/site/seo'
import { readShell } from '@/site/shell'

export const metadata = {
  alternates: { canonical: '/en/', types: { 'application/rss+xml': '/en/feed/' } },
}

// Kept ready-made and renewed at most once a minute, or at once when something is published.
export const revalidate = 60

export default async function EnglishHome() {
  const payload = await getPayload({ config })
  const [home, shell] = await Promise.all([readHome(payload, 'en'), readShell(payload, 'en')])
  return (
    <>
      <JsonLd data={await publisherData(payload)} />
      <HomePage home={home} shell={shell} language="en" />
    </>
  )
}
