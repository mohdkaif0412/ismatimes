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
/** The database is saved every hour, the photos every night. */
const OLDEST = 3 * HOUR
const OLDEST_PHOTOS = 26 * HOUR

const Note = z.object({
  time: z.iso.datetime().transform((text) => new Date(text)),
  bytes: z.number().int().nonnegative(),
  /** The size of the last nightly one before it. */
  before: z.number().int().nonnegative().nullable(),
  photos: z.iso.datetime().transform((text) => new Date(text)),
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
    return `The newest backup of the database is ${Math.floor(age / HOUR)} hours old. There should be one every hour.`
  }
  const photos = now.getTime() - backup.photos.getTime()
  if (photos > OLDEST_PHOTOS) {
    return `The photos were last saved ${Math.floor(photos / HOUR)} hours ago. This should happen every night.`
  }
  if (backup.before && backup.bytes < backup.before / 2) {
    return `The newest backup of the database is much smaller (${megabytes(backup.bytes)}) than the one before (${megabytes(backup.before)}).`
  }
  return null
}

const store = globalThis as { __backups?: { next: number; failures: number; quietUntil: number } }
const watch = (store.__backups ??= { next: 0, failures: 0, quietUntil: 0 })

type Report = (error: unknown, where: string) => Promise<boolean>
type Tools = { read?: typeof readBackup; report?: Report }

/** Loaded only when it is needed: it needs the settings, and the settings need this file. */
const sendAlert: Report = async (error, where) =>
  (await import('./report-error')).reportError(error, where)

/** Called every minute, but looks only once an hour. One email a day is enough. */
export async function watchBackups(
  payload: Payload,
  now = new Date(),
  { read = readBackup, report = sendAlert }: Tools = {},
) {
  if (now.getTime() < watch.next) return
  watch.next = now.getTime() + HOUR
  let problem: string | null
  try {
    const backup = await read()
    if (!backup) return
    watch.failures = 0
    // A website that was set up today may still be without one.
    if (backup === 'none' && (await isNew(payload, now))) return
    problem = backupProblem(backup, now)
  } catch (error) {
    // One bad moment of the storage is not worth an email. Three hours are.
    if (++watch.failures < 3) return
    problem = `The note about the newest backup could not be read: ${error instanceof Error ? error.message : error}`
  }
  if (!problem) watch.quietUntil = 0
  else if (now.getTime() >= watch.quietUntil && (await report(new Error(problem), 'Backup check')))
    watch.quietUntil = now.getTime() + 24 * HOUR
}

async function isNew(payload: Payload, now: Date) {
  const { docs } = await payload.find({
    collection: 'users',
    sort: 'createdAt',
    limit: 1,
    depth: 0,
    pagination: false,
  })
  return !docs[0] || now.getTime() - new Date(docs[0].createdAt).getTime() < OLDEST_PHOTOS
}
