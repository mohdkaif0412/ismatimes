import { execFileSync } from 'node:child_process'

/** Empties a test database and builds it again from the migration files. */
export function resetDatabase(env: Record<string, string>) {
  if (!/\/ismatimes_(test|e2e)$/.test(env.DATABASE_URL)) {
    throw new Error('Refusing to reset a database that is not a test database.')
  }
  execFileSync('node_modules/.bin/payload', ['migrate:fresh', '--force-accept-warning'], {
    env: { ...process.env, ...env },
    stdio: ['ignore', 'ignore', 'inherit'],
  })
}
