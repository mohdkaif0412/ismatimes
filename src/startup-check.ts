/** Stops the server, with a readable message, if a setting is missing or wrong. */
try {
  await import('./env')
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}

// Starts the clock for scheduled stories right away. Without this it would wait for the first
// visit to the newsroom. If the database is down, the public pages must still open.
if (process.env.NEXT_PHASE !== 'phase-production-build') {
  const [{ getPayload }, { default: config }] = await Promise.all([
    import('payload'),
    import('./payload.config'),
  ])
  getPayload({ config, cron: true }).catch((error: unknown) => {
    console.error('The scheduler could not start:', error instanceof Error ? error.message : error)
  })
}

export {}
