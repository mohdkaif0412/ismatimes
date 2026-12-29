import type { Payload } from 'payload'

/** Each number belongs to one kind of work. */
export const LOCKS = { newsletters: 20_261_228, stories: 20_261_229 }

/**
 * Does the work only when nobody else is doing it, however many copies of the website run.
 * Otherwise null. The database opens the lock by itself when the one who holds it is gone.
 */
export async function alone<T>(payload: Payload, lock: number, work: () => Promise<T>) {
  const client = await payload.db.pool.connect()
  try {
    const { rows } = await client.query('select pg_try_advisory_lock($1) as mine', [lock])
    if (!rows[0].mine) return null
    try {
      return await work()
    } finally {
      await client.query('select pg_advisory_unlock($1)', [lock])
    }
  } finally {
    client.release()
  }
}
