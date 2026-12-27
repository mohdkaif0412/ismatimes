import { defineConfig, devices } from '@playwright/test'

import { testEnv } from './tests/test-env'

const env = testEnv('ismatimes_e2e')

/** Tests the production build (run "build" first) on its own port and its own database. */
export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/setup.ts',
  forbidOnly: true,
  reporter: 'list',
  use: { baseURL: env.SITE_URL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node_modules/.bin/next start -H localhost -p 3401',
    url: env.SITE_URL,
    env,
    reuseExistingServer: false,
    timeout: 30_000,
  },
})
