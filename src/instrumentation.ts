import type { Instrumentation } from 'next'

/** Runs once when the server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { cleanConsole } = await import('./lib/server/no-values')
  cleanConsole()
  await import('./startup-check')
}

/** Every error on the server is written down once, and the admin gets an email about it. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { reportError } = await import('./lib/server/report-error')
  await reportError(error, `${request.method} ${request.path.split('?')[0]} (${context.routePath})`)
}
