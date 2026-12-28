import { expect, test } from '@playwright/test'
import { spawn } from 'node:child_process'

import { pausableDatabase } from '../pausable'
import { testEnv } from '../test-env'

const env = testEnv('ismatimes_e2e', 3404)

test('when the database hangs, everything still ends in time', async ({ page, request }) => {
  test.setTimeout(120_000)
  const database = await pausableDatabase(env.DATABASE_URL)
  const site = spawn('node_modules/.bin/next', ['start', '-H', 'localhost', '-p', '3404'], {
    env: { ...process.env, ...env, NODE_ENV: 'production', DATABASE_URL: database.url },
  })
  let log = ''
  site.stdout.on('data', (part) => (log += part))
  site.stderr.on('data', (part) => (log += part))
  const ask = async (path: string) => {
    const start = Date.now()
    const answer = await request.get(env.SITE_URL + path, { timeout: 60_000 })
    return { status: answer.status(), seconds: (Date.now() - start) / 1000 }
  }
  try {
    const works = async () => expect((await ask('/healthz')).status).toBe(200)
    await expect(works).toPass({ timeout: 30_000 })
    expect((await ask('/search/?q=namuna')).status).toBe(200)

    database.pause()
    const reader = page.goto(`${env.SITE_URL}/search/?q=gupt-shabd`, { timeout: 60_000 })
    const [health, cards, english] = await Promise.all([
      ask('/healthz'),
      ask('/api/cards?ids=1'),
      ask('/en/search/?q=gupt-shabd'),
    ])
    expect(health.status).toBe(503)
    expect(health.seconds).toBeLessThan(4)
    expect(cards.status).toBe(500)
    expect(cards.seconds).toBeLessThan(25)
    expect(english.status).toBe(500)
    expect(english.seconds).toBeLessThan(25)

    // The reader gets our own error page, in the language of the page.
    expect((await reader)?.status()).toBe(500)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('यह पेज अभी नहीं खुल पाया')
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi')
    await page.goto(`${env.SITE_URL}/en/search/?q=gupt-shabd`, { timeout: 60_000 })
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'This page could not be opened',
    )

    database.resume()
    await expect(works).toPass({ timeout: 20_000 })
    expect((await ask('/search/?q=namuna')).status).toBe(200)
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByRole('searchbox').first()).toBeVisible()

    expect(log).toContain('Failed query')
    expect(log).not.toContain('gupt')
    expect(log).not.toMatch(/params:/)
  } finally {
    site.kill()
    database.close()
  }
})
