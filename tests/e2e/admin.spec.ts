import { expect, test, type Page } from '@playwright/test'

const email = 'first-admin@example.com'
const password = 'Correct-Horse-27'

/** The form checks itself in the background after typing. A person never clicks before that ends. */
async function submitNewPassword(page: Page, value: string) {
  await page.locator('#field-password').fill(value)
  const formChecked = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && response.url().endsWith('/admin/create-first-user'),
  )
  await page.locator('#field-confirm-password').fill(value)
  await formChecked
  await page.locator('button[type="submit"]').click()
}

test('first admin: create the account, log out, log in, open and save a page', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/admin\/create-first-user$/)

  await page.locator('#field-email').fill(email)
  await page.locator('#field-name').fill('Test Admin')
  await submitNewPassword(page, 'short')
  await expect(page.getByText('at least 12').first()).toBeVisible()

  await submitNewPassword(page, password)
  await expect(page).toHaveURL(/\/admin\/?$/)

  const cookie = (await page.context().cookies()).find((item) => item.name === 'payload-token')
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax' })

  await page.goto('/admin/logout')
  await expect(page).toHaveURL(/\/admin\/(logout|login)/)
  await page.goto('/admin/login')
  await page.locator('#field-email').fill(email)
  await page.locator('#field-password').fill(password)
  await page.locator('button[type="submit"]').click()
  await expect(page).toHaveURL(/\/admin\/?$/)

  await page.goto('/admin/collections/users')
  await page.getByRole('table').getByRole('link', { name: 'Test Admin' }).click()
  await expect(page).toHaveURL(/\/admin\/collections\/users\/\d+$/)
  await page.locator('#field-name').fill('Changed Name')
  await page.locator('#action-save').click()
  await expect(page.getByText(/successfully/i).first()).toBeVisible()
  await page.reload()
  await expect(page.locator('#field-name')).toHaveValue('Changed Name')
})
