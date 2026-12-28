import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/** YouTube is never really asked in a test. The list shows who would have been. */
async function watch(page: Page) {
  const asked: string[] = []
  await page.route(/youtube|ytimg|google/, (route) => {
    asked.push(route.request().url())
    return route.fulfill({ status: 200, contentType: 'text/html', body: 'player' })
  })
  return asked
}

test('on phones the first ad stands after the main story, on computers above it', async ({
  page,
}) => {
  const places = async () => {
    const ad = await page.getByRole('group', { name: 'विज्ञापन' }).first().boundingBox()
    const lead = await page.locator('main article').first().boundingBox()
    return { ad: ad!, lead: lead! }
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const phone = await places()
  expect(phone.ad.y).toBeGreaterThanOrEqual(phone.lead.y + phone.lead.height)
  expect(phone.ad.height).toBeGreaterThan(100)
  await page.setViewportSize({ width: 1440, height: 900 })
  const computer = await places()
  expect(computer.ad.y + computer.ad.height).toBeLessThanOrEqual(computer.lead.y)
})

for (const motion of ['no-preference', 'reduce'] as const) {
  test(`photos open over the whole screen and move with the keys, motion ${motion}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: motion })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    const row = page.getByRole('list', { name: 'तस्वीरों में खबर' })
    expect(await row.getByRole('listitem').count()).toBeGreaterThanOrEqual(3)
    await row.getByRole('link').first().click()

    const viewer = page.getByRole('dialog', { name: 'तस्वीरों में खबर' })
    await expect(viewer).toBeVisible()
    await expect(viewer.getByText(/^1 \/ \d+$/)).toBeVisible()
    const caption = viewer.locator('figcaption')
    await expect(caption.first()).toBeInViewport()
    await expect(caption.first()).toContainText('©')
    await page.keyboard.press('ArrowRight')
    await expect(viewer.getByText(/^2 \/ \d+$/)).toBeVisible()
    await expect(caption.nth(1)).toBeInViewport({ ratio: 0.9 })
    await page.keyboard.press('ArrowLeft')
    await expect(viewer.getByText(/^1 \/ \d+$/)).toBeVisible()
    const { violations } = await new AxeBuilder({ page }).include('dialog[open]').analyze()
    expect(violations.map(({ id }) => id)).toEqual([])
    await viewer.getByRole('button', { name: 'बंद करें' }).click()
    await expect(viewer).toBeHidden()

    const open = page.getByRole('button', { name: /पूरी स्क्रीन पर देखें/ }).first()
    await open.press('Enter')
    await expect(viewer).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(viewer).toBeHidden()
    await expect(open).toBeFocused()
  })
}

test('upright videos load YouTube only after a press', async ({ page }) => {
  const asked = await watch(page)
  await page.goto('/')
  const row = page.getByRole('list', { name: 'छोटे वीडियो' })
  await row.scrollIntoViewIfNeeded()
  await page.waitForTimeout(500)
  expect(asked).toEqual([])
  const box = (await row.getByRole('button').first().boundingBox())!
  expect(box.height / box.width).toBeCloseTo(16 / 9, 1)
  await row.getByRole('button').first().click()
  await expect(row.locator('iframe')).toHaveAttribute(
    'src',
    /^https:\/\/www\.youtube-nocookie\.com/,
  )
})

test('a ground report opens with a wide photo above its headline', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/namuna-ground-report/')
  const photo = (await page.locator('main figure picture').first().boundingBox())!
  const title = (await page.locator('h1').boundingBox())!
  expect(photo.width).toBeGreaterThan(1100)
  expect(photo.y + photo.height).toBeLessThan(title.y)
})
