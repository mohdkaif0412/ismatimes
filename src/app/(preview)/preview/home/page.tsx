import config from '@payload-config'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import { z } from 'zod'

import { atLeast } from '@/access/roles'
import { HomePage } from '@/components/site/Home'
import { HOME_BLOCKS } from '@/globals/home-blocks'
import { readHome, type HomeChoices } from '@/site/home'
import { readShell } from '@/site/shell'

export const dynamic = 'force-dynamic'

const id = z.number().int().positive()
const Choices = z.object({
  lead: id.nullable(),
  leadRelated: z.array(id).max(2),
  secondary: z.array(id).max(4),
  blocks: z
    .array(
      z.object({
        kind: z.enum(HOME_BLOCKS.map(({ value }) => value) as [string, ...string[]]),
        section: id.nullable(),
        picks: z.array(id).max(8),
        hidden: z.boolean(),
      }),
    )
    .max(20),
})

function read(text: string | undefined): HomeChoices | null {
  try {
    const result = Choices.safeParse(JSON.parse(text ?? ''))
    return result.success ? (result.data as HomeChoices) : null
  } catch {
    return null
  }
}

/** The homepage with choices that are not saved yet. Only for editors, and it changes nothing. */
export default async function HomeTrial({
  searchParams,
}: {
  searchParams: Promise<{ home?: string }>
}) {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  const choices = read((await searchParams).home)
  if (!atLeast(user, 'editor') || !choices) notFound()
  const [home, shell] = await Promise.all([
    readHome(payload, 'hi', choices),
    readShell(payload, 'hi'),
  ])
  return (
    <>
      <p className="brand-band text-ui px-4 py-3 text-center">
        प्रीव्यू: यह अभी सेव नहीं हुआ है और पाठकों को नहीं दिखता।
      </p>
      <main id="content">
        <HomePage home={home} shell={shell} language="hi" />
      </main>
    </>
  )
}
