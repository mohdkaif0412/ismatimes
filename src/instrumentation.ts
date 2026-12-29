import type { Instrumentation } from 'next'

/** Runs once when the server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { cleanConsole } = await import('./lib/server/log')
  cleanConsole()
  await import('./startup-check')
}

/** Every error on the server is written down once, and the admin gets an email about it. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const [{ reportError }, { quietPath, requestNumber }] = await Promise.all([
    import('./lib/server/report-error'),
    import('./lib/server/log'),
  ])
  const where = `${request.method} ${quietPath(request.path)} (${context.routePath})`
  await reportError(error, where, { request: requestNumber(request.headers) })
}
