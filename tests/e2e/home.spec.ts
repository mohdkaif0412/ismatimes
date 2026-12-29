import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

import { enter } from './accounts'

const headers = { Origin: 'http://localhost:3401' }

test('the homepage updates as soon as an editor changes something', async ({ page, browser }) => {
  const editor = await browser.newContext({ baseURL: headers.Origin })
  await enter(editor.request, 'editor@example.com')
  await page.goto('/')
  await expect(page.getByText('अभी-अभी की बड़ी खबर')).toHaveCount(0)
  const save = (data: object) =>
    editor.request.post('/api/globals/breaking-news', { headers, data })
  const expiresAt = new Date(Date.now() + 600_000).toISOString()
  expect((await save({ enabled: true, text: 'अभी-अभी की बड़ी खबर', expiresAt })).status()).toBe(200)
  await expect(async () => {
    await page.reload()
    await expect(page.getByText('अभी-अभी की बड़ी खबर')).toBeVisible({ timeout: 500 })
    // The story published by the scheduler in the earlier test is here too.
    await expect(page.getByRole('link', { name: 'अपने आप छपने वाली खबर' }).first()).toBeVisible({
      timeout: 500,
    })
  }).toPass({ timeout: 10_000 })
})

for (const path of ['/', '/en/', '/does-not-exist/']) {
  test(`${path} has no accessibility faults`, async ({ page }) => {
    await page.goto(path)
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze()
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([])
  })
}

for (const width of [320, 390, 768, 1024, 1440, 1920]) {
  test(`nothing sticks out sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    for (const path of ['/', '/en/', '/does-not-exist/']) {
      await page.goto(path)
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      expect(extra, path).toBeLessThanOrEqual(0)
    }
  })
}

test('the phone menu works with the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'सीधे खबरों पर जाएँ' })).toBeInViewport()
  const button = page.getByRole('button', { name: 'मेन्यू' })
  await button.focus()
  await page.keyboard.press('Enter')
  const menu = page.getByRole('dialog', { name: 'मेन्यू' })
  await expect(menu).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(button).toBeFocused()
})

test('the site stays white on a phone that is set to dark', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: headers.Origin, colorScheme: 'dark' })
  const page = await context.newPage()
  await page.goto('/')
  const colour = await page.evaluate(
    () => getComputedStyle(document.documentElement).backgroundColor,
  )
  expect(colour).toBe('rgb(255, 255, 255)')
})

test('dark colours come only by choice, are remembered, and stay readable', async ({ page }) => {
  await page.goto('/')
  const button = page.getByRole('button', { name: 'गहरा रंग' })
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  const colour = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)
  expect(await colour()).toBe('rgb(14, 20, 32)')
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze()
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([])
  await button.click()
  expect(await colour()).toBe('rgb(255, 255, 255)')
})

test('a reader can close the breaking bar, and it stays closed', async ({ page }) => {
  await page.goto('/')
  const bar = page.getByRole('complementary', { name: 'ब्रेकिंग' })
  await expect(bar).toBeVisible()
  await bar.getByRole('button', { name: 'पट्टी हटाएँ' }).click()
  await expect(bar).toBeHidden()
  await page.reload()
  await expect(bar).toBeHidden()
})

test('the page asks nothing from other websites', async ({ page }) => {
  const others = new Set<string>()
  page.on('request', (request) => {
    const { host, protocol } = new URL(request.url())
    if (protocol.startsWith('http') && host !== 'localhost:3401') others.add(host)
  })
  await page.goto('/', { waitUntil: 'networkidle' })
  expect([...others]).toEqual([])
})

test('each language loads only its own fonts early', async ({ request }) => {
  const early = async (path: string) =>
    [
      ...(await (await request.get(path)).text()).matchAll(
        /<link rel="preload"[^>]*href="([^"]+woff2)"/g,
      ),
    ].map((match) => match[1])
  const [hindi, english] = [await early('/'), await early('/en/')]
  expect(hindi).toHaveLength(2)
  expect(english).toHaveLength(2)
  expect(english.filter((file) => hindi.includes(file))).toEqual([])
})

test('the story picker shows the answer to the newest search, not to the slowest', async ({
  browser,
}) => {
  const editor = await browser.newContext({ baseURL: headers.Origin })
  await enter(editor.request, 'editor@example.com')
  const page = await editor.newPage()
  const answer = (headline: string) => ({
    json: { docs: [{ id: headline.length + 9000, headline }] },
  })
  let slowIsDone = () => {}
  const slow = new Promise<void>((resolve) => (slowIsDone = resolve))
  await page.route('**/api/articles?**', async (route) => {
    const words = new URL(route.request().url()).searchParams.get('where[headline][like]')
    if (words === 'first') {
      await new Promise((resolve) => setTimeout(resolve, 1500))
      // The browser has given up this question, so the answer may have nowhere to go.
      await route.fulfill(answer('Answer to the first')).catch(() => null)
      slowIsDone()
    } else if (words === 'second') await route.fulfill(answer('Answer to the second search'))
    else await route.continue()
  })
  await page.goto('/admin/globals/homepage')
  await page.locator('.it-picker button.it-button').first().click()
  const search = page.locator('dialog[open] input[type="search"]')
  await search.fill('first')
  await page.waitForRequest((request) => request.url().includes('=first'))
  await search.fill('second')
  const found = page.locator('dialog[open] ul')
  await expect(found).toContainText('Answer to the second search')
  await slow
  await page.waitForTimeout(200)
  await expect(found).toContainText('Answer to the second search')
  await expect(found).not.toContainText('Answer to the first')
  await editor.close()
})
