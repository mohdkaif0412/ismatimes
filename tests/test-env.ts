import { existsSync } from 'node:fs'

if (!process.env.DATABASE_URL && existsSync('.env')) process.loadEnvFile('.env')

/** Settings for tests. The database name is always replaced, so tests never use your real data. */
export function testEnv(database: 'ismatimes_test' | 'ismatimes_e2e', port = 3401) {
  if (!process.env.DATABASE_URL) throw new Error('No .env file yet. Run ./start.sh once first.')
  const url = new URL(process.env.DATABASE_URL)
  url.pathname = `/${database}`
  return {
    APP_ENV: 'development',
    SITE_URL: `http://localhost:${port}`,
    DATABASE_URL: url.toString(),
    PAYLOAD_SECRET: 'only-for-automated-tests-0123456789abcdef',
    UPLOAD_DIR: '.test-uploads',
  }
}
