import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { createRequire } from 'node:module'

import { testEnv } from '../test-env'

import { codeOf, remember, takeCode } from './accounts'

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

  // The password is right, but an admin does not get in without the second step.
  await expect(page.getByRole('img', { name: 'QR code for the app' })).toBeVisible()
  await page.goto('/admin/collections/users')
  await expect(page).toHaveURL(/\/admin\/login/)
  await page.locator('#field-email').fill(email)
  await page.locator('#field-password').fill(password)
  await page.locator('button[type="submit"]').click()
  const secret = (await page.locator('.it-two-step code').textContent())!.replaceAll(' ', '')
  expect((await new AxeBuilder({ page }).analyze()).violations.map(({ id }) => id)).toEqual([])
  await page.locator('#field-code').fill('000000')
  await page.locator('button[type="submit"]').click()
  await expect(page.getByText('The code is not right.')).toBeVisible()
  await page.locator('#field-code').fill(codeOf(secret))
  await page.locator('button[type="submit"]').click()
  await expect(page.locator('.it-codes li')).toHaveCount(10)
  const [backup, ...others] = await page.locator('.it-codes code').allTextContents()
  remember(email, secret, others)
  await page.getByLabel('I have saved the codes').check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page).toHaveURL(/\/admin\/collections\/users/)

  // Next time: the password, then a code. A backup code works too, but only once.
  for (const works of [true, false]) {
    await page.goto('/admin/logout')
    await page.goto('/admin/login')
    await page.locator('#field-email').fill(email)
    await page.locator('#field-password').fill(password)
    await page.locator('button[type="submit"]').click()
    await page.locator('#field-code').fill(backup)
    await page.locator('button[type="submit"]').click()
    if (works) await expect(page).toHaveURL(/\/admin\/?$/)
    else await expect(page.getByText('The code is not right.')).toBeVisible()
  }

  // A new password by email: the link opens our own page, and the code is asked there too.
  await page.goto('/admin/logout')
  await page.request.post('/api/users/forgot-password', {
    headers: { Origin: 'http://localhost:3401' },
    data: { email },
  })
  const require = createRequire(import.meta.resolve('@payloadcms/db-postgres'))
  const { Client } = require('pg')
  const client = new Client({ connectionString: testEnv('ismatimes_e2e').DATABASE_URL })
  await client.connect()
  const { rows } = await client.query('select reset_password_token as token from users')
  await client.end()
  await page.goto(`/admin/new-password/${rows[0].token}`)
  await page.locator('#field-password').fill(password)
  await page.locator('#field-confirm-password').fill(password)
  await page.getByRole('button', { name: 'Change password' }).click()
  expect((await new AxeBuilder({ page }).analyze()).violations.map(({ id }) => id)).toEqual([])
  await page.locator('#field-code').fill(takeCode(email)!)
  await page.getByRole('button', { name: 'Continue' }).click()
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
