import { defineConfig, devices } from '@playwright/test'

import { testEnv } from './tests/test-env'

const env = testEnv('ismatimes_e2e')

const project = (name: string, dependencies: string[] = [], file = name) => ({
  name,
  testMatch: `${file}.spec.ts`,
  use: devices['Desktop Chrome'],
  dependencies,
})

/** Tests the production build (run "build" first) on its own port and its own database. */
export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/setup.ts',
  forbidOnly: true,
  reporter: 'list',
  use: { baseURL: env.SITE_URL, trace: 'retain-on-failure' },
  // All files share one website and one database, so they run one after the other, in this order.
  workers: 1,
  // Each file names what it really needs, so that GitHub can run them in parts. See scripts/check.sh.
  projects: [
    project('public'),
    project('first-admin', [], 'admin'),
    // Also makes the accounts of the staff.
    project('newsroom', ['first-admin']),
    project('home', ['newsroom']),
    // Also makes the sample stories.
    project('story', ['newsroom']),
    project('colours', ['story']),
    project('looks', ['story']),
    project('back', ['story']),
    project('language', ['story']),
    project('site', ['story']),
    project('guide', ['story']),
    // Last, and with its own website: here the database stops answering.
    project('hanging'),
  ],
  webServer: {
    command: 'node_modules/.bin/next start -H localhost -p 3401',
    url: env.SITE_URL,
    env,
    reuseExistingServer: false,
    timeout: 30_000,
  },
})
