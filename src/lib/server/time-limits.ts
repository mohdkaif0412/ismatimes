/**
 * How long the running website waits for others. Without limits, a database that hangs would keep
 * every reader waiting without an end.
 */
const DATABASE = {
  /** For getting a free line to the database. */
  connectionTimeoutMillis: 5_000,
  /** For one question: the first makes us stop waiting, the second makes the database stop working. */
  query_timeout: 15_000,
  statement_timeout: 15_000,
}

/**
 * Only the website itself has them. Database changes, the import, backups and all other commands may
 * take as long as they need, and so may building the website.
 */
export const databaseLimits = (runtime: string | undefined, phase: string | undefined) =>
  runtime === 'nodejs' && phase !== 'phase-production-build' ? DATABASE : {}

/** For the mail service. A letter that is already on its way gets the longest time. */
export const MAIL_LIMITS = {
  dnsTimeout: 10_000,
  connectionTimeout: 10_000,
  greetingTimeout: 10_000,
  socketTimeout: 60_000,
}

/** Fails when the answer takes too long. The question itself goes on, but nobody waits for it. */
export async function within<T>(milliseconds: number, work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined
  const tooLate = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`No answer within ${milliseconds / 1000} seconds`)),
      milliseconds,
    )
  })
  try {
    return await Promise.race([work, tooLate])
  } finally {
    clearTimeout(timer)
  }
}
