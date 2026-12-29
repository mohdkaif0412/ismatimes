import config from '@payload-config'
import { getPayload } from 'payload'
import { z } from 'zod'

import { answer, readForm, TRAP } from '@/lib/server/form'
import { isAllowed } from '@/lib/server/limit'
import { log, requestNumber } from '@/lib/server/log'
import { canSendMail } from '@/lib/server/mail'
import { askToSubscribe } from '@/lib/server/subscribers'

const wish = z.object({
  email: z.email().max(200).toLowerCase(),
  language: z.enum(['hi', 'en']).catch('hi'),
})

export async function POST(request: Request) {
  if (!canSendMail) return answer('failed', request)
  if (!isAllowed('newsletter', request.headers, 5, 60)) return answer('too-many', request)
  const form = await readForm(request)
  if (!form) return answer('failed', request)
  if (form[TRAP]) return answer('check-email', request)
  const data = wish.safeParse(form)
  if (!data.success) return answer('incomplete', request)
  // Nobody can use our form to fill a stranger's inbox.
  if (!isAllowed(`newsletter ${data.data.email}`, new Headers(), 3, 24 * 60))
    return answer('check-email', request)
  try {
    await askToSubscribe(await getPayload({ config }), data.data.email, data.data.language)
    return answer('check-email', request)
  } catch (error) {
    log('error', 'Newsletter', 'A sign-up failed', {
      error,
      request: requestNumber(request.headers),
    })
    return answer('failed', request)
  }
}
