import type { Payload } from 'payload'

import { env } from '../env'
import { articlePath } from '../lib/paths'
import { canSendMail, escapeHtml, mailHtml } from '../lib/server/mail'
import { oneClickStop, stopLink } from '../lib/server/subscribers'
import type { Article, Newsletter } from '../payload-types'

/** Mail services block senders that are too fast. */
const PER_RUN = 60

const WORDS = {
  hi: { read: 'पूरी खबर पढ़ें', stop: 'न्यूज़लेटर बंद करें' },
  en: { read: 'Read the story', stop: 'Stop this newsletter' },
}

export function newsletterMail(letter: Newsletter, subscriber: { id: number; email: string }) {
  const words = WORDS[letter.language]
  const stories = letter.stories.filter(
    (story): story is Article => typeof story === 'object' && story._status === 'published',
  )
  const parts = stories.map((story) => ({
    url: `${env.SITE_URL}${encodeURI(articlePath({ slug: story.slug!, language: story.language }))}`,
    headline: story.headline ?? '',
    summary: story.summary ?? '',
  }))
  const stop = stopLink(subscriber.id)
  return {
    to: subscriber.email,
    subject: letter.subject,
    text: [
      letter.intro,
      ...parts.map((part) => `${part.headline}\n${part.summary}\n${part.url}`),
      `${words.stop}: ${stop}`,
    ]
      .filter(Boolean)
      .join('\n\n'),
    html: mailHtml(
      (letter.intro ? `<p>${escapeHtml(letter.intro).replace(/\n/g, '<br>')}</p>` : '') +
        parts
          .map(
            (part) =>
              `<div style="border-top:1px solid #dedad2;padding:16px 0"><a href="${escapeHtml(part.url)}" style="color:#141414;font-size:19px;line-height:1.4;font-weight:600;text-decoration:none">${escapeHtml(part.headline)}</a><p style="margin:6px 0;color:#57534c">${escapeHtml(part.summary)}</p><a href="${escapeHtml(part.url)}" style="color:#9f2b2c">${words.read}</a></div>`,
          )
          .join(''),
      `<a href="${stop}" style="color:#57534c">${words.stop}</a>`,
    ),
    headers: {
      'List-Unsubscribe': `<${oneClickStop(subscriber.id)}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  }
}

/** Sends the next part of every newsletter that is in line. Called once a minute. */
export async function sendNewsletters(payload: Payload, most = PER_RUN) {
  if (!canSendMail) return 0
  const { docs } = await payload.find({
    collection: 'newsletters',
    where: { status: { equals: 'sending' } },
    sort: 'id',
    limit: 1,
    depth: 1,
  })
  const [letter] = docs
  if (!letter) return 0
  const { docs: readers } = await payload.find({
    collection: 'subscribers',
    where: {
      and: [
        { status: { equals: 'active' } },
        { language: { equals: letter.language } },
        { id: { greater_than: letter.lastSubscriber ?? 0 } },
      ],
    },
    sort: 'id',
    limit: most,
    pagination: false,
  })
  const save = (data: Partial<Newsletter>) =>
    payload.update({
      collection: 'newsletters',
      id: letter.id,
      data,
      context: { newsletterSender: true },
    })
  let sent = letter.sentCount ?? 0
  for (const reader of readers) {
    // Noted before sending: after a crash one reader may miss it, but nobody gets it twice.
    await save({ lastSubscriber: reader.id })
    try {
      await payload.sendEmail(newsletterMail(letter, reader))
      await save({ sentCount: ++sent })
    } catch (error) {
      payload.logger.error({ err: error, msg: `Newsletter ${letter.id} failed for one reader` })
    }
  }
  if (readers.length < most) await save({ status: 'sent' })
  return readers.length
}
