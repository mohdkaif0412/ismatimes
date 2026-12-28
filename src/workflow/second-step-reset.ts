import { getPayload, type SanitizedConfig } from 'payload'

import { audit } from '../lib/audit'
import { secondStep } from '../lib/server/second-step'

/**
 * corepack pnpm second-step-reset name@example.com
 * For the only admin, who lost the phone and the backup codes. Needs access to the server itself.
 */
export async function script(config: SanitizedConfig) {
  const email = process.argv
    .slice(2)
    .find((word) => word.includes('@'))
    ?.toLowerCase()
  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'users',
    where: { email: { equals: email ?? '' } },
    limit: 1,
  })
  if (!docs[0]) {
    console.log(email ? 'There is no account with this email.' : 'Write the email behind the command.') // prettier-ignore
    process.exit(1)
  }
  await secondStep(payload).clear(docs[0].id)
  await audit({ payload, user: null } as never, {
    action: 'second_step_reset',
    collection: 'users',
    id: docs[0].id,
    title: docs[0].name,
  })
  console.log('Done. The next login asks to set up the authenticator app again.')
  process.exit(0)
}
