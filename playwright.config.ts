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
  projects: [
    { name: 'public', testMatch: 'public.spec.ts', use: devices['Desktop Chrome'] },
    { name: 'first-admin', testMatch: 'admin.spec.ts', use: devices['Desktop Chrome'] },
    {
      name: 'newsroom',
      testMatch: 'newsroom.spec.ts',
      use: devices['Desktop Chrome'],
      dependencies: ['first-admin'],
    },
    {
      name: 'home',
      testMatch: 'home.spec.ts',
      use: devices['Desktop Chrome'],
      dependencies: ['newsroom'],
    },
    {
      name: 'story',
      testMatch: 'story.spec.ts',
      use: devices['Desktop Chrome'],
      dependencies: ['home'],
    },
    {
      name: 'colours',
      testMatch: 'colours.spec.ts',
      use: devices['Desktop Chrome'],
      dependencies: ['story'],
    },
    {
      name: 'looks',
      testMatch: 'looks.spec.ts',
      use: devices['Desktop Chrome'],
      dependencies: ['colours'],
    },
    {
      name: 'back',
      testMatch: 'back.spec.ts',
      use: devices['Desktop Chrome'],
      dependencies: ['looks'],
    },
    {
      name: 'language',
      testMatch: 'language.spec.ts',
      use: devices['Desktop Chrome'],
      dependencies: ['back'],
    },
    {
      name: 'site',
      testMatch: 'site.spec.ts',
      use: devices['Desktop Chrome'],
      dependencies: ['language'],
    },
    {
      name: 'guide',
      testMatch: 'guide.spec.ts',
      use: devices['Desktop Chrome'],
      dependencies: ['site'],
    },
    {
      // Last, and with its own website: here the database stops answering.
      name: 'hanging',
      testMatch: 'hanging.spec.ts',
      use: devices['Desktop Chrome'],
      dependencies: ['guide'],
    },
  ],
  webServer: {
    command: 'node_modules/.bin/next start -H localhost -p 3401',
    url: env.SITE_URL,
    env,
    reuseExistingServer: false,
    timeout: 30_000,
  },
})
