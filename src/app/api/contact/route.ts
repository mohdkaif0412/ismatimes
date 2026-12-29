import config from '@payload-config'
import { getPayload } from 'payload'
import { z } from 'zod'

import { answer, readForm, TRAP } from '@/lib/server/form'
import { isAllowed } from '@/lib/server/limit'
import { log, requestNumber } from '@/lib/server/log'
import { hasMail } from '@/lib/server/mail'
import { fingerprint, sendOnce, sentBefore } from '@/lib/server/once'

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
  const form = await readForm(request)
  // A spam program thinks it worked and does not try again.
  if (form?.[TRAP]) return answer('message-sent', request)
  const checked = form && message.safeParse(form)
  const data = checked?.data
  // The same message again within ten minutes is a second press on the button, not a new message.
  const key = data && fingerprint([data.email.toLowerCase(), data.name, data.subject, data.message])
  const before = key && sentBefore(key)
  if (before) return answer((await before) ? 'message-sent' : 'failed', request)

  if (!isAllowed('contact', request.headers, 5, 60)) return answer('too-many', request)
  if (!form) return answer('failed', request)
  if (!data || !key) return answer('incomplete', request)
  return answer(
    (await sendOnce(key, 10, () => save(data, requestNumber(request.headers))))
      ? 'message-sent'
      : 'failed',
    request,
  )
}

async function save(data: z.infer<typeof message>, request?: string): Promise<boolean> {
  try {
    const payload = await getPayload({ config })
    await payload.create({ collection: 'contact-messages', data })
    if (hasMail) {
      const { email } = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
      // The message is safe in the newsroom already, so a mail problem does not matter here.
      if (email) {
        payload
          .sendEmail({
            to: email,
            replyTo: data.email,
            subject: `वेबसाइट से संदेश: ${data.subject}`,
            text: `${data.name} (${data.email})\n\n${data.message}`,
          })
          .catch((error: unknown) =>
            log('error', 'Contact form', 'The email was not sent', { error, request }),
          )
      }
    }
    return true
  } catch (error) {
    log('error', 'Contact form', 'A message was not saved', { error, request })
    return false
  }
}
