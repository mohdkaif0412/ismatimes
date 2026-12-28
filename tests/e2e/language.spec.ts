import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const choose = (page: Page, name: 'English' | 'हिन्दी') =>
  page
    .getByRole('list', { name: /^(Language|भाषा)$/ })
    .getByRole('link', { name })
    .first()
    .click()
const isIn = (page: Page, language: 'hi' | 'en') =>
  expect(page.locator('html')).toHaveAttribute('lang', language)
const path = (page: Page) => new URL(page.url()).pathname + new URL(page.url()).search

test('the choice of a language holds on every page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await choose(page, 'English')
  await expect(page).toHaveURL(/\/en\/$/)

  // From the footer, like a reader.
  await page.locator('footer').getByRole('link', { name: 'Contact us' }).click()
  await expect(page).toHaveURL(/\/en\/contact-us\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contact us')
  await expect(page.getByRole('button', { name: 'Send message' })).toBeVisible()

  // Typed or bookmarked Hindi addresses follow the choice too.
  for (const [typed, shown] of [
    ['/contact-us/', '/en/contact-us/'],
    ['/', '/en/'],
    ['/team/', '/en/team/'],
    ['/search/?q=pond', '/en/search/?q=pond'],
    ['/category/bihar/', '/en/category/bihar/'],
    ['/author/isma-times-desk/', '/en/author/isma-times-desk/'],
  ]) {
    await page.goto(typed)
    await expect.poll(() => path(page), typed).toBe(shown)
    await isIn(page, 'en')
  }

  // Back to Hindi: the same page, and it stays Hindi.
  await page.goto('/en/contact-us/')
  await choose(page, 'हिन्दी')
  await expect(page).toHaveURL(/3401\/contact-us\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('संपर्क करें')
  await page.goto('/en/team/')
  await expect.poll(() => path(page)).toBe('/team/')
})

test('a story opens in its own language, and the next page follows the choice', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/en/')
  await choose(page, 'English')
  await page.goto('/namuna-ground-report/')
  await isIn(page, 'hi')
  await page.locator('footer').getByRole('link', { name: 'संपर्क करें' }).click()
  await expect(page).toHaveURL(/\/en\/contact-us\/$/)
})

test('the switch keeps the search, and works on phones and without JavaScript', async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/search/?q=pond')
  await choose(page, 'English')
  await expect.poll(() => path(page)).toBe('/en/search/?q=pond')
  await expect(page.getByRole('searchbox').first()).toHaveValue('pond')

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/en/advertise/')
  await page.getByRole('button', { name: 'Menu' }).first().click()
  await page.locator('#menu').getByRole('link', { name: 'हिन्दी' }).click()
  await expect.poll(() => path(page)).toBe('/advertise/')

  const plain = await (await browser.newContext({ javaScriptEnabled: false })).newPage()
  await plain.goto('http://localhost:3401/contact-us/')
  await plain.locator('footer').getByRole('link', { name: 'English' }).click()
  await expect(plain).toHaveURL(/\/en\/contact-us\/$/)
})

test('an English form gets an English answer', async ({ page }) => {
  await page.goto('/en/contact-us/')
  const form = page.locator('#form')
  await form.getByLabel('Your name').fill('Salma')
  await form.getByLabel('Email', { exact: true }).fill('salma@example.com')
  await form.getByLabel('Subject').fill('No water')
  await form.getByLabel('Message').fill('There has been no water in our village for three days.')
  await form.getByRole('button', { name: 'Send message' }).click()
  await expect(page).toHaveURL(/\/en\/form\/message-sent\/$/)
  await expect(page.getByRole('heading', { name: 'We got your message' })).toBeVisible()
})

test('the new English pages speak English and have no faults', async ({ page }) => {
  test.setTimeout(90_000)
  for (const address of [
    '/en/contact-us/',
    '/en/advertise/',
    '/en/team/',
    '/en/about-us/',
    '/en/terms/',
    '/en/search/?q=pond',
    '/en/newsletter/',
    '/en/form/message-sent/',
    '/en/author/isma-times-desk/',
  ]) {
    // prettier-ignore
    expect((await page.goto(address))?.status(), address).toBe(200)
    await isIn(page, 'en')
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id, nodes }) => `${address} ${id}: ${nodes[0].html}`)).toEqual([])
    // Hindi words may stand only where the page says that they are Hindi.
    const hindi = await page.evaluate(() => {
      const found: string[] = []
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      for (let node; (node = walk.nextNode());) {
        const parent = node.parentElement!
        if (parent.closest('script, style, [lang="hi"]')) continue
        if (/[\u0900-\u097f]/.test(node.textContent ?? '')) found.push(node.textContent!)
      }
      return found
    })
    expect(hindi, address).toEqual([])
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      expect(over, `${address} ${width}`).toBeLessThanOrEqual(0)
    }
  }
  await page.goto('/en/contact-us/')
  await expect(page.locator('link[hreflang="hi"]')).toHaveAttribute('href', /3401\/contact-us\/$/)
})
