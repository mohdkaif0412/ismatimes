import { S3Client, paginateListObjectsV2 } from '@aws-sdk/client-s3'
import type { Payload } from 'payload'

import { env } from '../../env'

/** deploy/backup.sh puts a copy of the database into this folder of the photo storage every night. */
const FOLDER = 'db-backups/'
const HOUR = 3_600_000
const OLDEST = 26 * HOUR

export type Backup = { time: Date; bytes: number }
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

/** Newest first. Null without cloud storage, for example on your own computer. */
export async function readBackups(from: Storage | null = storage): Promise<Backup[] | null> {
  if (!from) return null
  const client = new S3Client({
    endpoint: from.endpoint,
    region: from.region,
    forcePathStyle: true,
    credentials: { accessKeyId: from.id, secretAccessKey: from.secret },
    maxAttempts: 2,
  })
  try {
    const found: Backup[] = []
    const pages = paginateListObjectsV2({ client }, { Bucket: from.bucket, Prefix: FOLDER })
    for await (const { Contents = [] } of pages) {
      for (const { Key, LastModified, Size } of Contents) {
        if (Key?.endsWith('.dump') && LastModified) {
          found.push({ time: LastModified, bytes: Size ?? 0 })
        }
      }
    }
    return found.sort((a, b) => b.time.getTime() - a.time.getTime())
  } finally {
    client.destroy()
  }
}

export const megabytes = (bytes: number) => `${(bytes / 1_000_000).toFixed(1)} MB`

/** What is wrong with the backups, in one sentence, or null. */
export function backupProblem([newest, earlier]: Backup[], now: Date): string | null {
  if (!newest) return 'There is no backup of the database in the photo storage.'
  const hours = Math.floor((now.getTime() - newest.time.getTime()) / HOUR)
  if (now.getTime() - newest.time.getTime() > OLDEST) {
    return `The newest backup of the database is ${hours} hours old. There should be one every night.`
  }
  if (earlier && newest.bytes < earlier.bytes / 2) {
    return `The newest backup of the database is much smaller (${megabytes(newest.bytes)}) than the one before (${megabytes(earlier.bytes)}).`
  }
  return null
}

const store = globalThis as { __backups?: { next: number; failures: number } }
const watch = (store.__backups ??= { next: 0, failures: 0 })

type Report = (error: unknown, where: string) => Promise<boolean>
type Tools = { read?: () => Promise<Backup[] | null>; report?: Report }

/** Loaded only when it is needed: it needs the settings, and the settings need this file. */
const sendAlert: Report = async (error, where) =>
  (await import('./report-error')).reportError(error, where)

/** Called every minute, but looks only once a day, and first when the website starts. */
export async function watchBackups(
  payload: Payload,
  now = new Date(),
  { read = readBackups, report = sendAlert }: Tools = {},
) {
  if (now.getTime() < watch.next) return
  watch.next = now.getTime() + 24 * HOUR
  // Until an alert really left, or while the storage does not answer, look again every hour.
  const soon = () => void (watch.next = now.getTime() + HOUR)
  let backups: Backup[] | null
  try {
    backups = await read()
    watch.failures = 0
  } catch (error) {
    soon()
    // One bad moment of the storage is not worth an email. Three hours are.
    if (++watch.failures === 3) {
      const reason = error instanceof Error ? error.message : String(error)
      await report(new Error(`The list of backups could not be read: ${reason}`), 'Backup check')
    }
    return
  }
  if (!backups) return
  // A website that was set up today has not seen a night yet.
  if (!backups.length && (await isNew(payload, now))) return
  const problem = backupProblem(backups, now)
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
