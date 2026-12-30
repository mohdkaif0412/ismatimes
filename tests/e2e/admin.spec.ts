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

/** Hidden first, readable after a click on the eye, hidden after the next. Nothing typed is lost. */
async function tryEye(page: Page, field: string) {
  const input = page.locator(field)
  const eye = page.locator(`${field} + button`)
  await expect(input).toHaveAttribute('type', 'password')
  await expect(eye).toHaveAccessibleName('Show password')
  await input.fill('Typed-Before')
  await eye.click()
  await expect(input).toHaveAttribute('type', 'text')
  await expect(input).toBeFocused()
  await expect(eye).toHaveAccessibleName('Hide password')
  await page.keyboard.type('-And-After')
  await expect(input).toHaveValue('Typed-Before-And-After')
  // Still readable while typing.
  await expect(input).toHaveAttribute('type', 'text')
  await eye.press('Enter')
  await expect(input).toHaveAttribute('type', 'password')
  await expect(input).toHaveValue('Typed-Before-And-After')
}

/** Every page before the panel fits the window: nobody has to scroll to find the button. */
async function fitsWindow(page: Page) {
  const before = page.viewportSize()!
  for (const [width, height] of [
    [1440, 700],
    [1280, 600],
    [768, 1024],
    [390, 844],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    const tooBig = await page.evaluate(() => {
      const { scrollHeight, scrollWidth } = document.documentElement
      return [scrollWidth - innerWidth, scrollHeight - innerHeight].map((x) => Math.max(x, 0))
    })
    expect(tooBig, `${page.url()} at ${width} x ${height}`).toEqual([0, 0])
  }
  await page.setViewportSize(before)
}

/** The way to the login page ends only when the logout is done. Before that, login sends us back. */
async function logOut(page: Page) {
  await page.goto('/admin/logout')
  await expect(page).toHaveURL(/\/admin\/login/)
  await expect(page.locator('#field-email')).toBeVisible()
}

/** The title comes a moment after the page. One that never comes is still a failure. */
async function isAccessible(page: Page) {
  await expect(page).toHaveTitle(/ISMA TIMES/)
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id }) => id)).toEqual([])
}

test('first admin: create the account, log out, log in, open and save a page', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/admin\/create-first-user$/)

  await fitsWindow(page)
  // Only one email box can be seen.
  await expect(page.locator('#field-email:visible')).toHaveCount(1)
  await page.locator('#field-email:visible').fill(email)
  await page.locator('#field-name').fill('Test Admin')
  await tryEye(page, '#field-password')
  await tryEye(page, '#field-confirm-password')
  await submitNewPassword(page, 'short')
  await expect(page.getByText('at least 12').first()).toBeVisible()

  await submitNewPassword(page, password)
  await expect(page).toHaveURL(/\/admin\/?$/)

  const cookie = (await page.context().cookies()).find((item) => item.name === 'payload-token')
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax' })

  await logOut(page)
  await page.goto('/admin/forgot')
  await expect(page.locator('#field-email')).toBeVisible()
  await fitsWindow(page)
  await page.goto('/admin/login')
  await fitsWindow(page)
  await tryEye(page, '#field-password')
  await isAccessible(page)
  await page.locator('#field-email').fill(email)
  await page.locator('#field-password').fill(password)
  // A password that is readable is hidden again when the form is sent.
  await page.getByRole('button', { name: 'Show password' }).click()
  await page.locator('button[type="submit"]').click()
  await expect(page.locator('#field-password')).toHaveAttribute('type', 'password')

  // The password is right, but an admin does not get in without the second step.
  await expect(page.getByRole('img', { name: 'QR code for the app' })).toBeVisible()
  await page.goto('/admin/collections/users')
  await expect(page).toHaveURL(/\/admin\/login/)
  await page.locator('#field-email').fill(email)
  await page.locator('#field-password').fill(password)
  await page.locator('button[type="submit"]').click()
  const secret = (await page.locator('.it-two-step code').textContent())!.replaceAll(' ', '')
  await isAccessible(page)
  await page.locator('#field-code').fill('000000')
  await page.locator('button[type="submit"]').click()
  await expect(page.getByText('The code is not right.')).toBeVisible()
  await fitsWindow(page)
  await page.locator('#field-code').fill(codeOf(secret))
  await page.locator('button[type="submit"]').click()
  await expect(page.locator('.it-codes li')).toHaveCount(10)
  await fitsWindow(page)
  const [backup, ...others] = await page.locator('.it-codes code').allTextContents()
  remember(email, secret, others)
  const goOn = page.getByRole('button', { name: 'Continue' })
  await expect(goOn).toBeDisabled()
  await expect(goOn).toHaveAccessibleDescription('First tick the box above.')
  await page.getByLabel('I have saved the codes').check()
  await expect(page.getByText('First tick the box above.')).toHaveCount(0)
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page).toHaveURL(/\/admin\/collections\/users/)

  // A new account, and a new password for an account that exists.
  await page.goto('/admin/collections/users/create')
  // The round logo at the top is not cut off.
  const home = page.locator('.step-nav__home')
  expect(await home.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true)
  expect((await home.boundingBox())!.width).toBeGreaterThanOrEqual(24)
  await tryEye(page, '#field-password')
  await tryEye(page, '#field-confirm-password')
  await page.goto('/admin/account')
  await expect(page.getByLabel('Email')).toHaveCount(1)
  await expect(page.locator('#field-email')).toHaveValue(email)
  const size = page.viewportSize()!
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 800 })
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    await expect.poll(wide).toBeLessThanOrEqual(0)
  }
  await page.setViewportSize(size)
  await page.locator('#change-password').click()
  await tryEye(page, '#field-password')
  await tryEye(page, '#field-confirm-password')

  // Next time: the password, then a code. A backup code works too, but only once.
  for (const works of [true, false]) {
    await logOut(page)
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
  await logOut(page)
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
  await fitsWindow(page)
  await tryEye(page, '#field-password')
  await tryEye(page, '#field-confirm-password')
  await page.locator('#field-password').fill(password)
  await page.locator('#field-confirm-password').fill(password)
  await page.getByRole('button', { name: 'Change password' }).click()
  await isAccessible(page)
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
