import { expect, test } from '@playwright/test'

test('Hindi and English pages have the right language', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi')
  await expect(page.locator('header').getByRole('link', { name: 'ISMA TIMES' })).toBeVisible()
  await page.goto('/en/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

test('this copy of the site asks search engines to stay away', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
})

for (const [path, lang] of [
  ['/does-not-exist/', 'hi'],
  ['/a/b/c/', 'hi'],
  [`/${encodeURIComponent('नहीं-है')}/`, 'hi'],
  ['/en/does-not-exist/', 'en'],
]) {
  test(`unknown address ${decodeURIComponent(path)} is a real 404`, async ({ page }) => {
    const response = await page.goto(path)
    expect(response?.status()).toBe(404)
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  })
}

test('public pages get a final slash, once, and keep their query', async ({ request }) => {
  const go = (path: string) => request.get(path, { maxRedirects: 0 })
  const hindi = encodeURIComponent('गया-खबर')
  for (const [from, to] of [
    ['/en', '/en/'],
    ['/en?a=1&b=2', '/en/?a=1&b=2'],
    [`/${hindi}`, `/${hindi}/`],
    ['/2025', '/2025/'],
  ]) {
    const response = await go(from)
    expect(response.status(), from).toBe(308)
    const target = new URL(response.headers().location, 'http://localhost:3401')
    expect(target.pathname + target.search, from).toBe(to)
  }
  expect((await go('/en/')).status()).toBe(200)
})

test('a tricky address cannot send visitors to another website', async ({ request }) => {
  const response = await request.get('http://localhost:3401//example.com', { maxRedirects: 0 })
  const location = response.headers().location
  if (location) expect(new URL(location, 'http://localhost:3401').host).toBe('localhost:3401')
})

test('files, health check and API are not redirected', async ({ request }) => {
  for (const [path, status] of [
    ['/brand/ismatimes-logo.png', 200],
    ['/healthz', 200],
    ['/api/users/me', 200],
    ['/api/users', 403],
    ['/api/articles?limit=2000&depth=3', 403],
    ['/api/sections', 403],
    ['/api/globals/site-settings', 403],
    ['/api/cards', 200],
    ['/api/menu', 200],
    ['/api/graphql', 404],
  ] as const) {
    const response = await request.get(path, { maxRedirects: 0 })
    expect(response.status(), path).toBe(status)
  }
})
