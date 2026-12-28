import type { Payload } from 'payload'

import { env } from '../../env'
import type { Language } from '../../site/text'
import { homePath } from '../paths'
import { mailHtml } from './mail'
import { signLink } from './signed'

const CONFIRM_DAYS = 3
const link = (step: 'confirm' | 'stop', id: number, days: number, language: Language) =>
  `${env.SITE_URL}${homePath(language)}newsletter/?${step}=${signLink(step, id, days)}`
export const stopLink = (id: number, language: Language = 'hi') => link('stop', id, 3650, language)
/** Mail programs use this address for their own "unsubscribe" button. */
export const oneClickStop = (id: number) =>
  `${env.SITE_URL}/api/newsletter/stop?token=${signLink('stop', id, 3650)}`

const WORDS = {
  hi: {
    subject: 'ISMA TIMES न्यूज़लेटर: कृपया पुष्टि करें',
    text: 'आपने (या किसी और ने) इस ईमेल से ISMA TIMES का न्यूज़लेटर माँगा है। शुरू करने के लिए नीचे का बटन दबाएँ।',
    button: 'हाँ, न्यूज़लेटर शुरू करें',
    footer: 'अगर आपने यह नहीं माँगा, तो कुछ न करें। पुष्टि के बिना आपको कोई न्यूज़लेटर नहीं आएगा।',
  },
  en: {
    subject: 'ISMA TIMES newsletter: please confirm',
    text: 'You (or somebody else) asked for the ISMA TIMES newsletter with this email address. Press the button to start.',
    button: 'Yes, start the newsletter',
    footer: 'If you did not ask for this, do nothing. You will not get any newsletter.',
  },
}

/** Step 1: remember the wish and ask for confirmation. Tells nobody who is already on the list. */
export async function askToSubscribe(payload: Payload, email: string, language: Language) {
  const now = new Date().toISOString()
  const { docs } = await payload.find({
    collection: 'subscribers',
    where: { email: { equals: email } },
    limit: 1,
    pagination: false,
  })
  if (docs[0]?.status === 'active') return
  const data = { status: 'pending' as const, language, consentAt: now }
  const { id } = docs[0]
    ? await payload.update({ collection: 'subscribers', id: docs[0].id, data })
    : await payload.create({ collection: 'subscribers', data: { ...data, email } })
  const words = WORDS[language]
  const url = link('confirm', id, CONFIRM_DAYS, language)
  await payload.sendEmail({
    to: email,
    subject: words.subject,
    text: `${words.text}\n\n${url}\n\n${words.footer}`,
    html: mailHtml(
      `<p>${words.text}</p><p><a href="${url}" style="display:inline-block;background:#9f2b2c;color:#fff;padding:12px 24px;text-decoration:none">${words.button}</a></p>`,
      words.footer,
    ),
  })
}

const change = async (payload: Payload, id: number, data: object) =>
  (
    await payload.update({
      collection: 'subscribers',
      where: { id: { equals: id } },
      data,
    })
  ).docs.length > 0

/** Step 2: only now does the newsletter start. */
export const confirmSubscriber = (payload: Payload, id: number) =>
  change(payload, id, {
    status: 'active',
    confirmedAt: new Date().toISOString(),
    unsubscribedAt: null,
  })
export const stopSubscriber = (payload: Payload, id: number) =>
  change(payload, id, { status: 'unsubscribed', unsubscribedAt: new Date().toISOString() })

/** People who never confirmed are forgotten after a week. */
export const forgetUnconfirmed = (payload: Payload, now = Date.now()) =>
  payload.delete({
    collection: 'subscribers',
    where: {
      and: [
        { status: { equals: 'pending' } },
        { consentAt: { less_than: new Date(now - 7 * 86_400_000).toISOString() } },
      ],
    },
  })
