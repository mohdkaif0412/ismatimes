import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3'
import type { Payload } from 'payload'
import { z } from 'zod'

import { env } from '../../env'

/**
 * deploy/backup.sh writes this small note into the photo storage after every backup. The backups
 * themselves are in another storage, and the website has no key for it: whoever breaks into the
 * website must not be able to reach them.
 */
const NOTE = 'db-backups/newest.json'
const HOUR = 3_600_000
const OLDEST = 26 * HOUR

const Note = z.object({
  time: z.iso.datetime().transform((text) => new Date(text)),
  bytes: z.number().int().nonnegative(),
  /** The size of the one before. */
  before: z.number().int().nonnegative().nullable(),
})
export type Backup = z.infer<typeof Note>
type Storage = { endpoint: string; region: string; bucket: string; id: string; secret: string }

const storage: Storage | null = env.S3_BUCKET
  ? {
      endpoint: env.S3_ENDPOINT!,
      region: env.S3_REGION!,
      bucket: env.S3_BUCKET,
      id: env.S3_ACCESS_KEY_ID!,
      secret: env.S3_SECRET_ACCESS_KEY!,
    }
  : null

/** The newest backup, or 'none'. Null without cloud storage, for example on your own computer. */
export async function readBackup(from: Storage | null = storage): Promise<Backup | 'none' | null> {
  if (!from) return null
  const client = new S3Client({
    endpoint: from.endpoint,
    region: from.region,
    forcePathStyle: true,
    credentials: { accessKeyId: from.id, secretAccessKey: from.secret },
    maxAttempts: 2,
  })
  try {
    const { Body } = await client.send(new GetObjectCommand({ Bucket: from.bucket, Key: NOTE }))
    return Note.parse(JSON.parse(await Body!.transformToString()))
  } catch (error) {
    if (error instanceof Error && error.name === 'NoSuchKey') return 'none'
    throw error
  } finally {
    client.destroy()
  }
}

export const megabytes = (bytes: number) => `${(bytes / 1_000_000).toFixed(1)} MB`

/** What is wrong with the backups, in one sentence, or null. */
export function backupProblem(backup: Backup | 'none', now: Date): string | null {
  if (backup === 'none') return 'There is no backup of the database yet.'
  const age = now.getTime() - backup.time.getTime()
  if (age > OLDEST) {
    return `The newest backup of the database is ${Math.floor(age / HOUR)} hours old. There should be one every night.`
  }
  if (backup.before && backup.bytes < backup.before / 2) {
    return `The newest backup of the database is much smaller (${megabytes(backup.bytes)}) than the one before (${megabytes(backup.before)}).`
  }
  return null
}

const store = globalThis as { __backups?: { next: number; failures: number } }
const watch = (store.__backups ??= { next: 0, failures: 0 })

type Report = (error: unknown, where: string) => Promise<boolean>
type Tools = { read?: typeof readBackup; report?: Report }

/** Loaded only when it is needed: it needs the settings, and the settings need this file. */
const sendAlert: Report = async (error, where) =>
  (await import('./report-error')).reportError(error, where)

/** Called every minute, but looks only once a day, and first when the website starts. */
export async function watchBackups(
  payload: Payload,
  now = new Date(),
  { read = readBackup, report = sendAlert }: Tools = {},
) {
  if (now.getTime() < watch.next) return
  watch.next = now.getTime() + 24 * HOUR
  // Until an alert really left, or while the storage does not answer, look again every hour.
  const soon = () => void (watch.next = now.getTime() + HOUR)
  let backup: Awaited<ReturnType<typeof readBackup>>
  try {
    backup = await read()
    watch.failures = 0
  } catch (error) {
    soon()
    // One bad moment of the storage is not worth an email. Three hours are.
    if (++watch.failures === 3) {
      const reason = error instanceof Error ? error.message : String(error)
      await report(
        new Error(`The note about the newest backup could not be read: ${reason}`),
        'Backup check',
      )
    }
    return
  }
  if (!backup) return
  // A website that was set up today has not seen a night yet.
  if (backup === 'none' && (await isNew(payload, now))) return
  const problem = backupProblem(backup, now)
  if (problem && !(await report(new Error(problem), 'Backup check'))) soon()
}

async function isNew(payload: Payload, now: Date) {
  const { docs } = await payload.find({
    collection: 'users',
    sort: 'createdAt',
    limit: 1,
    depth: 0,
    pagination: false,
  })
  return !docs[0] || now.getTime() - new Date(docs[0].createdAt).getTime() < OLDEST
}
