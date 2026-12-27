import { expect, test } from '@playwright/test'

import { colourFaults } from './colours'

const PAGES = [
  '/',
  '/en/',
  '/search/?q=नमूना',
  '/category/bihar/',
  '/namuna-ground-report/',
  '/namuna-live/',
  '/contact-us/',
  '/does-not-exist/',
]

for (const theme of ['light', 'dark'] as const) {
  test(`every text can be read on its real background, ${theme}`, async ({ page }) => {
    test.setTimeout(60_000)
    await page.addInitScript((value) => localStorage.setItem('theme', value), theme)
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      for (const path of PAGES) {
        await page.goto(path)
        expect(await colourFaults(page), `${path} at ${width}`).toEqual([])
      }
    }
    // The number of the page where the reader is: it was white on white once.
    await page.goto('/search/?q=नमूना')
    const here = page.locator('[aria-current="page"]', { hasText: '1' }).last()
    await expect(here).toBeVisible()
    const colours = await here.evaluate((box) => {
      const { color, backgroundColor } = getComputedStyle(box)
      return [color, backgroundColor]
    })
    expect(colours).toEqual(
      theme === 'light'
        ? ['rgb(255, 255, 255)', 'rgb(15, 27, 45)']
        : ['rgb(20, 23, 28)', 'rgb(227, 167, 47)'],
    )
  })
}
