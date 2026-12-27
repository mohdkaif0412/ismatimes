import type { PayloadRequest } from 'payload'

type Entry = {
  action: string
  collection: string
  id?: number | string
  title?: string | null
  details?: Record<string, unknown>
}

/** Writes one line in the audit log, in the same database transaction as the change itself. */
export async function audit(req: PayloadRequest, entry: Entry) {
  const user = req.user
  await req.payload.create({
    collection: 'audit-log',
    data: {
      action: entry.action,
      targetCollection: entry.collection,
      targetId: entry.id === undefined ? null : String(entry.id),
      targetTitle: entry.title?.slice(0, 300) ?? null,
      user: user?.id ?? null,
      // Kept as text too, so the record survives if the account is deleted.
      userName: user?.name ?? 'सिस्टम',
      details: entry.details && Object.keys(entry.details).length ? entry.details : null,
    },
    depth: 0,
    req,
  })
}
