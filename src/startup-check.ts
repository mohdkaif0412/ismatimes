/** Stops the server, with a readable message, if a setting is missing or wrong. */
try {
  await import('./env')
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}

export {}
