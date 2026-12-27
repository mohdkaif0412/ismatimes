import config from '@payload-config'
import { getPayload } from 'payload'

import { HomePage } from '@/components/site/Home'
import { readHome } from '@/site/home'
import { readShell } from '@/site/shell'

// Kept ready-made and renewed at most once a minute, or at once when something is published.
export const revalidate = 60

export default async function HindiHome() {
  const payload = await getPayload({ config })
  const [home, shell] = await Promise.all([readHome(payload, 'hi'), readShell(payload, 'hi')])
  return <HomePage home={home} shell={shell} language="hi" />
}
