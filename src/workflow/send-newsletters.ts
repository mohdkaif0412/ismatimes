import type { Payload, Where } from 'payload'

import { env } from '../env'
import { articlePath } from '../lib/paths'
import { canSendMail, escapeHtml, mailHtml } from '../lib/server/mail'
import { oneClickStop, stopLink } from '../lib/server/subscribers'
import { idsOf } from '../lib/relation'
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
  const stop = stopLink(subscriber.id, letter.language)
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

/** What the mail library tells about an email that was not sent. */
type MailError = {
  code?: string
  command?: string
  responseCode?: number
  response?: string
  syscall?: string
  timeoutType?: string
  message?: string
  /** One for each address of the mail service, when none of them could be reached. */
  errors?: MailError[]
}

/**
 * "address": the server refused this one email, so only this reader is tried again.
 * "service": the mail service itself does not work, so everybody waits.
 * "unclear": the line broke while the email was on its way. It may have arrived, so it is never
 * sent again: one reader may miss it, but nobody gets it twice.
 */
export function whatFailed(problem: unknown): 'address' | 'service' | 'unclear' {
  const error = (problem ?? {}) as MailError
  // "Too many emails" is about us. "Mailbox over quota" is about one reader. Addresses may hold any word.
  const answer = `${error.response ?? error.message ?? ''}`.replace(/\S+@\S+/g, '')
  const isAboutUs =
    /\b(quota|limit|too many|rate)\b/i.test(answer) &&
    !/mailbox|recipient|\b[45]\.[12]\.\d/i.test(answer)
  const isPermanent = (error.responseCode ?? 0) >= 500 && error.responseCode !== 503
  if (error.code === 'EENVELOPE') {
    const isReader = !error.command || error.command === 'RCPT TO'
    return isReader && !isAboutUs && error.responseCode !== 421 ? 'address' : 'service'
  }
  if (error.code === 'EMESSAGE' && isPermanent && !isAboutUs) return 'address'
  const neverLeft =
    error.responseCode !== undefined ||
    error.syscall === 'connect' ||
    (Boolean(error.errors?.length) &&
      error.errors!.every(({ syscall }) => syscall === 'connect')) ||
    ['CONNECT_TIMEOUT', 'GREETING_TIMEOUT', 'UPGRADE_TIMEOUT'].includes(error.timeoutType ?? '') ||
    [
      'EDNS',
      'EAUTH',
      'ENOAUTH',
      'EOAUTH2',
      'ETLS',
      'EREQUIRETLS',
      'ECONFIG',
      'ECONNREFUSED',
    ].includes(error.code ?? '')
  return neverLeft ? 'service' : 'unclear'
}

const MINUTE = 60_000
/** A refused address is tried again after ten minutes and after an hour. Then we give up. */
const TRY_AGAIN = [10 * MINUTE, 60 * MINUTE]
/** So many refusals in a row are not a coincidence: then the service refuses us, not the readers. */
const MOST_REFUSED = 5
/** 5, 10, 20, 40 minutes, then every hour. */
const pauseFor = (pauses: number) => Math.min(60, 5 * 2 ** pauses) * MINUTE

type Waiting = { id: number; tries: number; at: string }
const LOCK = 20_261_228

/**
 * Sends the next part of the first newsletter that is in line. Called once a minute. Only one
 * sender works at a time, however many copies of the website run.
 */
export async function sendNewsletters(payload: Payload, most = PER_RUN, now = new Date()) {
  if (!canSendMail) return 0
  const client = await payload.db.pool.connect()
  try {
    const { rows } = await client.query('select pg_try_advisory_lock($1) as mine', [LOCK])
    if (!rows[0].mine) return 0
    try {
      return await sendNext(payload, most, now)
    } finally {
      await client.query('select pg_advisory_unlock($1)', [LOCK])
    }
  } finally {
    client.release()
  }
}

async function sendNext(payload: Payload, most: number, now: Date) {
  const { docs: letters } = await payload.find({
    collection: 'newsletters',
    where: { status: { equals: 'sending' } },
    sort: 'id',
    pagination: false,
    depth: 1,
    // Without this the note about the last reader stays hidden here too, and everybody gets it again.
    showHiddenFields: true,
  })
  // The mail service is the same for all, so when it is down every newsletter waits.
  if (letters.some(({ pausedUntil }) => pausedUntil && new Date(pausedUntil) > now)) return 0

  for (const letter of letters) {
    const save = (data: Partial<Newsletter>) =>
      payload.update({
        collection: 'newsletters',
        id: letter.id,
        data,
        depth: 0,
        context: { newsletterSender: true },
      })
    const find = async (where: Where, limit: number) => {
      const { docs } = await payload.find({
        collection: 'subscribers',
        where: {
          and: [{ status: { equals: 'active' } }, { language: { equals: letter.language } }, where],
        },
        sort: 'id',
        limit,
        pagination: false,
      })
      return docs
    }
    let waiting = (letter.retries as Waiting[] | null) ?? []
    const due = waiting.filter(({ at }) => new Date(at) <= now).slice(0, most)
    const again = due.length ? await find({ id: { in: due.map(({ id }) => id) } }, due.length) : []
    // Who stopped the newsletter in the meantime is not tried again.
    const gone = due.filter(({ id }) => !again.some((reader) => reader.id === id))
    if (gone.length) {
      waiting = waiting.filter((item) => !gone.includes(item))
      await save({ retries: waiting })
    }
    const room = most - again.length
    const fresh = room ? await find({ id: { greater_than: letter.lastSubscriber ?? 0 } }, room) : []
    if (!again.length && !fresh.length) {
      if (waiting.length || !room) continue
      await save({ status: 'sent', pausedUntil: null })
      return 0
    }

    let [sentCount, failedCount] = [letter.sentCount ?? 0, letter.failedCount ?? 0]
    const failed = idsOf(letter.failedReaders)
    let refused = 0
    let done = 0
    for (const reader of [...again, ...fresh]) {
      const before = { lastSubscriber: letter.lastSubscriber ?? 0, retries: waiting }
      const tries = waiting.find(({ id }) => id === reader.id)?.tries ?? 0
      waiting = waiting.filter(({ id }) => id !== reader.id)
      if (!tries) letter.lastSubscriber = reader.id
      // Noted before sending: after a crash one reader may miss it, but nobody gets it twice.
      await save({ lastSubscriber: letter.lastSubscriber, retries: waiting })
      try {
        await payload.sendEmail(newsletterMail(letter, reader))
        done++
        refused = 0
        await save({ sentCount: ++sentCount, pausedUntil: null, pauses: 0 })
        continue
      } catch (error) {
        const kind = whatFailed(error)
        payload.logger.error({
          err: error,
          msg: `Newsletter ${letter.id} was not sent to reader ${reader.id} (${kind})`,
        })
        const pauses = letter.pauses ?? 0
        const pause = {
          pausedUntil: new Date(now.getTime() + pauseFor(pauses)).toISOString(),
          pauses: pauses + 1,
        }
        if (kind === 'service') {
          // This email certainly did not leave, so the same reader is first in line next time.
          await save({ ...before, ...pause })
          return done
        }
        const wait = kind === 'address' ? TRY_AGAIN[tries] : undefined
        if (wait) {
          const at = new Date(now.getTime() + wait).toISOString()
          waiting = [...waiting, { id: reader.id, tries: tries + 1, at }]
        } else {
          failedCount++
          failed.push(reader.id)
        }
        const mustPause = kind === 'unclear' || ++refused >= MOST_REFUSED
        await save({
          retries: waiting,
          failedCount,
          failedReaders: failed,
          ...(mustPause && pause),
        })
        if (mustPause) return done
      }
    }
    return done
  }
  return 0
}
