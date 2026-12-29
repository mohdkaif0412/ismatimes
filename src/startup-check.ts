/** Stops the server, with a readable message, if a setting is missing or wrong. */
try {
  await import('./env')
} catch (error) {
  // A list for a person, so not in one line like the log.
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`)
  process.exit(1)
}

// Starts the clock for scheduled stories right away. Without this it would wait for the first
// visit to the newsroom. If the database is down, the public pages must still open.
if (process.env.NEXT_PHASE !== 'phase-production-build') {
  const [{ getPayload }, { default: config }, { log }] = await Promise.all([
    import('payload'),
    import('./payload.config'),
    import('./lib/server/log'),
  ])
  getPayload({ config, cron: true }).catch((error: unknown) => {
    log('error', 'Clock', 'It could not start', { error })
  })
}

export {}
