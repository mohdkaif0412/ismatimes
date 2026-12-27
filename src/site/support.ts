import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { cache } from 'react'

import type { Language } from './text'

export type Support = { text: string | null; upiId: string | null; href: string }

export async function chooseSupport(payload: Payload, language: Language): Promise<Support | null> {
  const data = await payload.findGlobal({ slug: 'reader-support', depth: 0, overrideAccess: false })
  if (!data.enabled || (!data.upiId && !data.link)) return null
  const text = (language === 'hi' ? data.text : data.textEnglish) || null
  if (!data.upiId) return { text, upiId: null, href: data.link! }
  // Opens the reader's own UPI app. The amount is always the reader's choice.
  const name = encodeURIComponent(data.payeeName || 'ISMA TIMES')
  return {
    text,
    upiId: data.upiId,
    href: `upi://pay?pa=${encodeURIComponent(data.upiId)}&pn=${name}&cu=INR`,
  }
}

export const readSupport = cache(async (language: Language) =>
  chooseSupport(await getPayload({ config }), language),
)
