import { env } from '../../env'

/** Shows the reader what happened, on a normal page. Works without JavaScript. */
export type FormResult =
  | 'message-sent'
  | 'check-email'
  | 'subscribed'
  | 'unsubscribed'
  | 'incomplete'
  | 'too-many'
  | 'old-link'
  | 'failed'

export const answer = (result: FormResult) =>
  new Response(null, { status: 303, headers: { Location: `/form/${result}/` } })

const MOST_BYTES = 20_000

/** The fields of a form that was sent from our own pages, or null. */
export async function readForm(request: Request): Promise<Record<string, string> | null> {
  if (request.headers.get('origin') !== new URL(env.SITE_URL).origin) return null
  if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded'))
    return null
  if (Number(request.headers.get('content-length') ?? MOST_BYTES + 1) > MOST_BYTES) return null
  return Object.fromEntries(new URLSearchParams(await request.text()))
}

/** People never see this field, but simple spam programs fill in every field they find. */
export const TRAP = 'website'
