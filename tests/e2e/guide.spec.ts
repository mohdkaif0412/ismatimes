import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'

import { ROLES, type Role } from '../../src/access/roles'
import { guidesFor } from '../../src/admin/guides'
import { enter } from './accounts'
import { colourFaults } from './colours'

const site = 'http://localhost:3401'
const headers = { Origin: site }
const COMPUTER = { width: 1440, height: 900 }
const PHONE = { width: 390, height: 780 }
const emailOf = (role: Role) => `guide-${role.replace('_', '-')}@example.com`

test.describe.configure({ mode: 'serial' })

const people = {} as Record<Role, BrowserContext>

async function logIn(browser: Browser, email: string) {
  const context = await browser.newContext({ baseURL: site, viewport: COMPUTER })
  await enter(context.request, email)
  return context
}

test.beforeAll(async ({ browser }) => {
  const admin = await logIn(browser, 'first-admin@example.com')
  for (const role of ROLES) {
    const answer = await admin.request.post('/api/users', {
      data: { name: `Guide ${role}`, role, email: emailOf(role), password: 'Correct-Horse-27' },
      headers,
    })
    expect(answer.status()).toBe(201)
    people[role] = await logIn(browser, emailOf(role))
  }
  await admin.close()
})

const title = (page: Page) => page.locator('#it-tour-title')

/** Walks through one guide and returns the steps that had nothing to point at. */
async function walk(page: Page, role: Role, id: string) {
  const guide = guidesFor({ role }).find((item) => item.id === id)!
  const faults: string[] = []
  await page.getByRole('button', { name: new RegExp(`: ${guide.title[1]}$`) }).click()
  for (const [index, step] of guide.steps.entries()) {
    await expect(title(page)).toHaveText(step.title[1])
    if ((step.field || step.show) && !step.sometimes) {
      const isLit = await page
        .locator(`.it-tour__light[data-on="true"][data-step="${index}"]`)
        .waitFor({ timeout: 10_000 })
        .then(() => true)
        .catch(() => false)
      if (!isLit) faults.push(`${role}, ${id}, step ${index + 1}: ${step.title[1]}`)
    }
    // The card must stay on the screen, whatever it points at.
    const card = (await page.locator('.it-tour__card').boundingBox())!
    const { width, height } = page.viewportSize()!
    const fits =
      card.x >= 0 && card.y >= 0 && card.x + card.width <= width && card.y + card.height <= height
    if (!fits) faults.push(`${role}, ${id}, step ${index + 1}: the card leaves the screen`)
    await page.locator('.it-tour__next').click()
  }
  await expect(page.locator('.it-tour')).toHaveCount(0)
  // Said only when it is kept, so the next page already knows it.
  await expect(page.getByText('Guide finished.')).toBeVisible()
  return faults
}

test('a new person is invited once, and the menu keeps the guide', async () => {
  const page = await people.reporter.newPage()
  await page.goto('/admin')
  await page.getByRole('button', { name: 'Start the guide' }).click()
  await expect(title(page)).toHaveText('Welcome to the newsroom')
  // The page behind cannot be used while a guide runs.
  await expect(page.locator('.it-write').click({ timeout: 800 })).rejects.toThrow()
  await page.keyboard.press('Escape')
  await expect(page.locator('.it-tour')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.it-dash h1')).toBeVisible()
  await expect(page.locator('.it-invite')).toHaveCount(0)
  await page.locator('#nav-guide').click()
  await expect(page).toHaveURL(/\/admin\/guide$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Onboarding guide')
  // The menu stays beside it, with this line marked.
  await expect(page.locator('#nav-guide')).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('.it-switch')).toBeVisible()
  await page.close()
})

for (const role of ROLES) {
  test(`${role}: every step of every guide points at something real`, async () => {
    test.setTimeout(240_000)
    const page = await people[role].newPage()
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('/admin/guide')
    const guides = guidesFor({ role })
    await expect(page.locator('.it-guides li')).toHaveCount(guides.length)
    const faults: string[] = []
    for (const { id } of guides) {
      faults.push(...(await walk(page, role, id)))
      await page.goto('/admin/guide')
    }
    expect(faults).toEqual([])
    expect(errors).toEqual([])
    await expect(page.getByText('✓ Done')).toHaveCount(guides.length)
    await page.close()
  })
}

test('repeating a guide leaves one empty draft at most, and publishes nothing', async () => {
  const page = await people.reporter.newPage()
  await page.goto('/admin/guide')
  expect(await walk(page, 'reporter', 'write')).toEqual([])
  const { docs } = await (
    await people.reporter.request.get('/api/articles?draft=true&depth=0&limit=100', { headers })
  ).json()
  const me = (await (await people.reporter.request.get('/api/users/me', { headers })).json()).user
    .id
  const own = docs.filter(({ createdBy }: { createdBy: number }) => createdBy === me)
  expect(own).toHaveLength(1)
  expect(own[0].workflow).toBe('draft')
  await page.close()
})

test('the list of missing things leads to the full story, and stands in rows', async () => {
  const page = await people.reporter.newPage()
  await page.goto('/admin/guide', { waitUntil: 'networkidle' })
  let arrive = () => {}
  const late = new Promise<void>((resolve) => (arrive = resolve))
  await page.route('**/_next/static/**/*.js', async (route) => {
    const response = await route.fetch()
    const body = await response.text()
    if (body.includes('ContentEditable__root')) await late
    await route.fulfill({ response, body })
  })
  await page.getByRole('button', { name: /: Write a story$/ }).click()
  await expect(page.locator('.it-tour__light[data-on="false"][data-step="0"]')).toBeAttached()
  await expect(page).toHaveURL(/\/articles\/\d+$/)
  await page.keyboard.press('Escape')
  const list = page.locator('section.it-check')
  const [heading, rows] = [list.locator('h3'), list.locator('ul').first()]
  const [above, below] = [(await heading.boundingBox())!, (await rows.boundingBox())!]
  expect(below.y).toBeGreaterThanOrEqual(above.y + above.height)
  await list.getByRole('button', { name: /^Full story/ }).click()
  // On a slow connection the text editor comes later than the list, and must still get the cursor.
  const editor = page.locator('.rich-text-lexical [contenteditable="true"]')
  await page.waitForTimeout(500)
  await expect(editor).toHaveCount(0)
  arrive()
  await expect(editor).toBeFocused()
  await page.unrouteAll({ behavior: 'wait' })
  await page.close()
})

test('it works on a phone, in Hindi and in the dark, and everything can be read', async () => {
  test.setTimeout(120_000)
  const page = await people.editor.newPage()
  await page.setViewportSize(PHONE)
  await page.goto('/admin/guide')
  expect(await walk(page, 'editor', 'tour')).toEqual([])
  await page.goto('/admin/guide')
  expect(await walk(page, 'editor', 'write')).toEqual([])

  await people.editor.addCookies([{ name: 'payload-lng', value: 'hi', url: site }])
  await page.goto('/admin/guide')
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => (document.documentElement.dataset.theme = value), theme)
    expect(await colourFaults(page)).toEqual([])
  }
  await page.getByRole('button', { name: /: खबर छापना$/ }).click()
  await expect(title(page)).toHaveText('पहले सूची देखें')
  const { violations } = await new AxeBuilder({ page }).include('.it-tour').analyze()
  expect(violations.map(({ id }) => id)).toEqual([])
  await page.close()
})
