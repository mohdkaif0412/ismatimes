import config from '@payload-config'
import { getPayload } from 'payload'
import { z } from 'zod'

import { answer, readForm, TRAP } from '@/lib/server/form'
import { isAllowed } from '@/lib/server/limit'
import { hasMail } from '@/lib/server/mail'

const line = (most: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(most)
    .regex(/^[^\r\n]*$/)
const message = z.object({
  name: line(100),
  email: z.email().max(200),
  subject: line(150),
  message: z.string().trim().min(10).max(5000),
})

export async function POST(request: Request) {
  if (!isAllowed('contact', request.headers, 5, 60)) return answer('too-many', request)
  const form = await readForm(request)
  if (!form) return answer('failed', request)
  // A spam program thinks it worked and does not try again.
  if (form[TRAP]) return answer('message-sent', request)
  const data = message.safeParse(form)
  if (!data.success) return answer('incomplete', request)
  try {
    const payload = await getPayload({ config })
    await payload.create({ collection: 'contact-messages', data: data.data })
    if (hasMail) {
      const { email } = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
      // The message is safe in the newsroom already, so a mail problem does not matter here.
      if (email) {
        payload
          .sendEmail({
            to: email,
            replyTo: data.data.email,
            subject: `वेबसाइट से संदेश: ${data.data.subject}`,
            text: `${data.data.name} (${data.data.email})\n\n${data.data.message}`,
          })
          .catch((error: unknown) =>
            payload.logger.error({ err: error, msg: 'Contact email failed' }),
          )
      }
    }
    return answer('message-sent', request)
  } catch (error) {
    console.error(
      'A contact message was not saved:',
      error instanceof Error ? error.message : error,
    )
    return answer('failed', request)
  }
}
