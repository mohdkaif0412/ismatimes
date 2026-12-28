import config from '@payload-config'
import { getPayload } from 'payload'

import { answer, readForm } from '@/lib/server/form'
import { readLink } from '@/lib/server/signed'
import { stopSubscriber } from '@/lib/server/subscribers'

/**
 * Two ways in: the button on our own page, and the "unsubscribe" button of mail programs, which
 * send the token in the address (RFC 8058). The signed token is the proof in both cases.
 */
export async function POST(request: Request) {
  const direct = new URL(request.url).searchParams.get('token')
  const id = readLink('stop', direct ?? (await readForm(request))?.token)
  if (id === null) return direct ? new Response(null, { status: 400 }) : answer('old-link', request)
  await stopSubscriber(await getPayload({ config }), id)
  return direct ? new Response(null, { status: 200 }) : answer('unsubscribed', request)
}
