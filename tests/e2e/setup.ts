import { execFileSync } from 'node:child_process'

import { resetDatabase } from '../reset-database'
import { testEnv } from '../test-env'

export default function setup() {
  const env = testEnv('ismatimes_e2e')
  resetDatabase(env)
  // Twice, to prove that a second start adds nothing.
  for (let i = 0; i < 2; i++) {
    execFileSync('node_modules/.bin/payload', ['run', 'src/seed.ts'], {
      env: { ...process.env, ...env },
      stdio: ['ignore', 'ignore', 'inherit'],
    })
  }
}
