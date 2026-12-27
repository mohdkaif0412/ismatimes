import { expect, test, type APIRequestContext, type Browser } from '@playwright/test'
import sharp from 'sharp'

const site = 'http://localhost:3401'
const password = 'Correct-Horse-27'
const headers = { Origin: site }

test.describe.configure({ mode: 'serial' })

async function logIn(browser: Browser, email: string) {
  const context = await browser.newContext({
    baseURL: site,
    viewport: { width: 1440, height: 900 },
  })
  const response = await context.request.post('/api/users/login', {
    data: { email, password },
    headers,
  })
  expect(response.ok()).toBe(true)
  return context
}

async function firstId(request: APIRequestContext, path: string) {
  return (await (await request.get(path, { headers })).json()).docs[0].id as number
}

test('the starting structure exists exactly once', async ({ browser }) => {
  const { request } = await logIn(browser, 'first-admin@example.com')
  const count = async (path: string) => (await (await request.get(path)).json()).totalDocs
  expect(await count('/api/sections')).toBe(12)
  expect(await count('/api/districts')).toBe(4)
  expect(await count('/api/authors')).toBe(1)
  const home = await (await request.get('/api/globals/homepage')).json()
  expect(home.blocks).toHaveLength(13)

  for (const [name, role] of [
    ['reporter', 'reporter'],
    ['editor', 'editor'],
  ]) {
    const response = await request.post('/api/users', {
      data: { name, role, email: `${name}@example.com`, password },
      headers,
    })
    expect(response.status()).toBe(201)
  }
})

test('a reporter writes and submits, an editor publishes and removes, all with buttons', async ({
  browser,
}) => {
  test.setTimeout(90_000)
  const reporter = await logIn(browser, 'reporter@example.com')
  const photo = await sharp({
    create: { width: 1300, height: 800, channels: 3, background: 'gray' },
  })
    .jpeg()
    .toBuffer()
  const upload = await reporter.request.post('/api/media', {
    headers,
    multipart: {
      file: { name: 'a.jpg', mimeType: 'image/jpeg', buffer: photo },
      _payload: JSON.stringify({ alt: 'पुल', credit: 'ISMA TIMES' }),
    },
  })
  expect(upload.status()).toBe(201)

  const page = await reporter.newPage()
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/admin/collections/articles/create')
  await expect(page).toHaveURL(/\/articles\/\d+/)
  await page.locator('#field-headline').fill('ब्राउज़र से लिखी खबर')
  await page.locator('#field-summary').fill('यह जाँच के लिए है।')
  await expect(page.locator('#action-save')).toHaveCount(0)
  await expect(page.locator('.workflow-schedule, .workflow-remove')).toHaveCount(0)
  await page.locator('.workflow-submit').click()
  await expect(page.getByText('Status: In review')).toBeVisible()
  await expect(page.locator('#field-headline')).toBeDisabled()
  const id = Number(page.url().match(/articles\/(\d+)/)![1])

  await page.goto(`/preview/${id}/`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ब्राउज़र से लिखी खबर')
  await page.goto('/admin')
  await expect(page.getByRole('link', { name: 'My stories in review 1' })).toBeVisible()

  const editor = await logIn(browser, 'editor@example.com')
  const desk = await editor.newPage()
  desk.on('pageerror', (error) => errors.push(error.message))
  await desk.goto('/admin')
  await expect(desk.getByRole('link', { name: 'Waiting for review 1' })).toBeVisible()
  await desk.getByRole('link', { name: 'ब्राउज़र से लिखी खबर' }).first().click()

  // Publishing an incomplete story shows what is missing.
  await desk.locator('#action-save').click()
  // The list at the side counts what is missing, the empty text too.
  await expect(desk.getByRole('heading', { name: 'Before publishing 5 missing' })).toBeVisible()
  await expect(desk.getByText('Choose a section.').first()).toBeVisible()
  await editor.request.patch(`/api/articles/${id}?draft=true`, {
    headers,
    data: {
      label: 'news',
      section: await firstId(editor.request, '/api/sections?where[slug][equals]=bihar'),
      authors: [await firstId(editor.request, '/api/authors')],
      leadImage: (await upload.json()).doc.id,
    },
  })
  await desk.reload()
  await desk.locator('#action-save').click()
  await expect
    .poll(async () => (await browserVisitor(browser, id)).status(), { timeout: 10_000 })
    .toBe(200)

  await desk.reload()
  await desk.locator('.workflow-remove').click()
  await expect(desk.locator('.workflow-confirm')).toBeDisabled()
  await desk.locator('[name="workflow-note"]').fill('जाँच पूरी')
  await desk.locator('.workflow-confirm').click()
  await expect(desk.getByText('Status: Removed')).toBeVisible()
  expect((await browserVisitor(browser, id)).status()).toBe(404)
  expect(errors).toEqual([])
})

async function browserVisitor(browser: Browser, id: number) {
  const context = await browser.newContext({ baseURL: site })
  const response = await context.request.get(`/api/articles/${id}`)
  await context.close()
  return response
}

test('a visitor cannot open a preview', async ({ page }) => {
  expect((await page.goto('/preview/1/'))?.status()).toBe(404)
})

test('the running website publishes a scheduled story by itself', async ({ browser }) => {
  test.setTimeout(150_000)
  const { request } = await logIn(browser, 'editor@example.com')
  const created = await request.post('/api/articles?draft=true&depth=0', {
    headers,
    data: {
      headline: 'अपने आप छपने वाली खबर',
      summary: 'सारांश',
      language: 'hi',
      label: 'news',
      section: await firstId(request, '/api/sections'),
      authors: [await firstId(request, '/api/authors')],
      leadImage: await firstId(request, '/api/media'),
    },
  })
  const { id } = (await created.json()).doc
  const scheduled = await request.post(`/api/articles/${id}/workflow`, {
    headers,
    data: { action: 'schedule', publishAt: new Date(Date.now() + 5_000).toISOString() },
  })
  expect(scheduled.status()).toBe(200)
  expect((await browserVisitor(browser, id)).status()).toBe(404)
  await expect
    .poll(async () => (await browserVisitor(browser, id)).status(), {
      timeout: 130_000,
      intervals: [2_000],
    })
    .toBe(200)
})
