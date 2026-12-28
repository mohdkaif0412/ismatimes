import config from '@payload-config'
import { getPayload } from 'payload'

import { answer, readForm } from '@/lib/server/form'
import { readLink } from '@/lib/server/signed'
import { confirmSubscriber } from '@/lib/server/subscribers'

export async function POST(request: Request) {
  const id = readLink('confirm', (await readForm(request))?.token)
  if (id === null) return answer('old-link', request)
  const found = await confirmSubscriber(await getPayload({ config }), id)
  return answer(found ? 'subscribed' : 'old-link', request)
}
