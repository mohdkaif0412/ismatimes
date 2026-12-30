import type { Payload, TaskConfig } from 'payload'
import { ValidationError } from 'payload'

import { alone, LOCKS } from '../lib/server/alone'
import { watchBackups } from '../lib/server/backups'
import { log } from '../lib/server/log'
import { watchSpeed } from '../lib/server/speed'
import { forgetUnconfirmed } from '../lib/server/subscribers'
import { watchPib } from '../pib/bring'
import { ORIGIN_IDS, ORIGINS } from '../incoming/origins'
import { watchSource } from '../incoming/source'
import { SOURCES } from '../sources'
import type { ArticleContext } from './article-hooks'
import { sendNewsletters } from './send-newsletters'

const reasonOf = (error: unknown) => {
  if (error instanceof ValidationError) {
    return error.data.errors.map((item) => item.message).join(' ')
  }
  return error instanceof Error ? error.message : 'अनजान गलती'
}

/**
 * Publishes every story whose time has come. Safe to run again: finished stories are skipped. Only
 * one round works at a time, or two copies of the website could publish the same story.
 */
export async function publishDueStories(payload: Payload, now = new Date()) {
  const result = await alone(payload, LOCKS.stories, () => publishAll(payload, now))
  return result ?? { published: 0, failed: 0 }
}

async function publishAll(payload: Payload, now: Date) {
  const { docs } = await payload.find({
    collection: 'articles',
    draft: true,
    where: {
      and: [
        { workflow: { equals: 'scheduled' } },
        { publishAt: { less_than_equal: now.toISOString() } },
      ],
    },
    sort: 'publishAt',
    limit: 50,
    depth: 0,
    pagination: false,
  })

  const result = { published: 0, failed: 0 }
  for (const { id } of docs) {
    try {
      await payload.update({
        collection: 'articles',
        id,
        data: { _status: 'published' },
        context: { articleScheduler: 'publish' } satisfies ArticleContext,
      })
      result.published++
    } catch (error) {
      // Tell the editors why, instead of trying the same broken story every minute.
      result.failed++
      log('error', 'Clock', `Scheduled story ${id} was not published`, { error })
      await payload.update({
        collection: 'articles',
        id,
        draft: true,
        data: {},
        context: {
          articleScheduler: 'failed',
          articleNote: `Not published on time: ${reasonOf(error)}`,
        } satisfies ArticleContext,
      })
    }
  }
  return result
}

export const NEWSROOM_QUEUE = 'newsroom'

const STUCK_MINUTES = 5

/**
 * When the database or the server stops in the middle of the work, its note says "running" for ever,
 * and Payload would never start the next round: no scheduled story would come out any more. Both
 * parts of the work can safely run again, also if the old round should still be alive.
 */
export const freeStuckRounds = (payload: Payload) =>
  payload.db.pool.query(
    `delete from payload_jobs where processing and completed_at is null
     and task_slug = 'publishScheduled' and updated_at < now() - $1 * interval '1 minute'`,
    [STUCK_MINUTES],
  )

export const publishScheduledTask: TaskConfig = {
  slug: 'publishScheduled',
  schedule: [
    {
      cron: '* * * * *',
      queue: NEWSROOM_QUEUE,
      hooks: {
        beforeSchedule: async (args) => {
          await freeStuckRounds(args.req.payload)
          return args.defaultBeforeSchedule(args)
        },
      },
    },
  ],
  handler: async ({ req }) => {
    await publishDueStories(req.payload)
    await sendNewsletters(req.payload)
    await forgetUnconfirmed(req.payload)
    // Not waited for: a slow storage must not hold back a story.
    void watchBackups(req.payload).catch((error: unknown) =>
      log('error', 'Backup check', 'It did not run', { error }),
    )
    void watchSpeed().catch((error: unknown) =>
      log('error', 'Speed check', 'It did not run', { error }),
    )
    void watchPib(req.payload).catch((error: unknown) =>
      log('warn', 'PIB', 'The releases were not brought', { error }),
    )
    // Each on its own, so that one that fails never stops another.
    for (const id of ORIGIN_IDS) {
      const { name, setting } = ORIGINS[id]
      void watchSource(req.payload, SOURCES[id], setting).catch((error: unknown) =>
        log('warn', name, 'The stories were not brought', { error }),
      )
    }
    return { output: {} }
  },
}
