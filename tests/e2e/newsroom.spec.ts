import { expect, test, type APIRequestContext, type Browser } from '@playwright/test'
import sharp from 'sharp'

import { enter } from './accounts'

const site = 'http://localhost:3401'
const password = 'Correct-Horse-27'
const headers = { Origin: site }

test.describe.configure({ mode: 'serial' })

async function logIn(browser: Browser, email: string) {
  const context = await browser.newContext({
    baseURL: site,
    viewport: { width: 1440, height: 900 },
  })
  await enter(context.request, email)
  return context
}

async function firstId(request: APIRequestContext, path: string) {
  return (await (await request.get(path, { headers })).json()).docs[0].id as number
}

test('the starting structure exists exactly once', async ({ browser }) => {
  const { request } = await logIn(browser, 'first-admin@example.com')
  const count = async (path: string) =>
    (await (await request.get(path, { headers })).json()).totalDocs
  expect(await count('/api/sections')).toBe(12)
  expect(await count('/api/districts')).toBe(4)
  expect(await count('/api/authors')).toBe(1)
  const home = await (await request.get('/api/globals/homepage', { headers })).json()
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
  await expect.poll(() => isPublic(browser, id), { timeout: 10_000 }).toBe(true)

  await desk.reload()
  await desk.locator('.workflow-remove').click()
  const confirm = desk.locator('.workflow-confirm')
  await expect(confirm).toBeDisabled()
  await expect(confirm).toHaveAccessibleDescription('First write the reason for removing it.')
  await expect(desk.getByText('First write the reason for removing it.')).toBeVisible()
  await desk.locator('[name="workflow-note"]').fill('जाँच पूरी')
  await expect(desk.getByText('First write the reason for removing it.')).toHaveCount(0)
  // While the server works, the button says so and cannot be pressed twice.
  await desk.route('**/workflow', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    await route.continue()
  })
  await confirm.click()
  await expect(confirm).toHaveText('Please wait…')
  await expect(confirm).toBeDisabled()
  await expect(desk.getByText('Status: Removed')).toBeVisible()
  expect(await isPublic(browser, id)).toBe(false)
  expect(errors).toEqual([])
})

/** What a reader's phone gets, without the kept copies of pages. */
async function isPublic(browser: Browser, id: number) {
  const context = await browser.newContext({ baseURL: site })
  const { cards } = await (await context.request.get(`/api/cards?ids=${id}`)).json()
  await context.close()
  return cards.length === 1
}

test('ticked PIB releases are published together, and a story without a photo says why not', async ({
  browser,
}) => {
  const editor = await logIn(browser, 'editor@example.com')
  const { request } = editor
  const section = await firstId(request, '/api/sections')
  const authors = [await firstId(request, '/api/authors')]
  const add = async (headline: string, label: string, body?: object) => {
    const url = 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1'
    const response = await request.post('/api/articles?draft=true', {
      headers,
      data: {
        headline,
        label,
        section,
        authors,
        summary: 'सारांश',
        body,
        sources: [{ name: 'PIB', url }],
      },
    })
    expect(response.status()).toBe(201)
    return (await response.json()).doc.id as number
  }
  const releases = [
    await add('साथ छपी पहली', 'press_release'),
    await add('साथ छपी दूसरी', 'press_release'),
  ]
  const news = await add('साथ छपी बिना फ़ोटो', 'news')

  const page = await editor.newPage()
  await page.goto(`/admin/collections/articles?search=${encodeURIComponent('साथ छपी')}`)
  await expect(page.locator('.table tbody tr')).toHaveCount(3)
  // The list says what is missing before anybody presses "Publish".
  await expect(page.locator('.it-story-cell__todo')).toHaveText(['Still missing: Main photo'])
  await expect(page.locator('.it-story-cell__ready')).toHaveCount(2)
  await page.locator('.table thead input[type="checkbox"]').click()
  const buttons = page.locator('.list-selection__button')
  for (const box of await buttons.evaluateAll((all) => all.map((el) => el.clientHeight))) {
    expect(box).toBeGreaterThanOrEqual(38)
  }
  await page.getByRole('button', { name: 'Publish', exact: true }).click()
  await page.getByRole('button', { name: 'Confirm' }).click()
  await expect(page.getByText('साथ छपी बिना फ़ोटो: Add a main photo.')).toBeVisible()
  await expect(page.locator('.stage--published')).toHaveCount(2)

  // A tab shows its stories at once, and the box of filters only when somebody opens it.
  await page.goto('/admin/collections/articles')
  await page.locator('.it-tabs nav a', { hasText: 'From PIB' }).click()
  await expect(page.locator('.it-bring button')).toBeVisible()
  await page.locator('.it-tabs nav a', { hasText: 'Free news' }).click()
  await expect(page.locator('.it-tabs nav a[aria-current]')).toHaveText('Free news')
  await expect(page.locator('.it-bring button')).toHaveText('Bring new stories now')
  await expect(page.getByText('साथ छपी')).toHaveCount(0)
  await page.locator('.it-tabs nav a', { hasText: 'From PIB' }).click()
  await expect(page.locator('.it-tabs nav a[aria-current]')).toHaveText('From PIB')
  await page.reload()
  const filters = page.locator('#toggle-list-filters')
  await expect(filters).toHaveAttribute('aria-expanded', 'false')
  await filters.click()
  await expect(page.locator('.where-builder input[value="pib.gov.in/"]')).toBeVisible()

  // One alone, on its own page: longer than our own headlines, and a table without a title.
  const table = { blockType: 'table', id: 'a1', rows: 'ज़िला | सड़कें\nगया | 12', hasHeader: true }
  const long = await add(`लंबी विज्ञप्ति ${'और लंबी '.repeat(30)}`.trim(), 'press_release', {
    root: {
      type: 'root',
      version: 1,
      format: '',
      indent: 0,
      direction: 'ltr',
      children: [{ type: 'block', version: 2, format: '', fields: table }],
    },
  })
  await page.goto(`/admin/collections/articles/${long}`)
  await page.locator('#action-save').click()
  await expect(page.locator('.workflow-panel .stage--published')).toBeVisible()

  // Leaves the website as it was, for the tests after this one.
  for (const id of [...releases, long]) {
    const removed = await request.post(`/api/articles/${id}/workflow`, {
      headers,
      data: { action: 'remove', note: 'जाँच पूरी' },
    })
    expect(removed.status()).toBe(200)
  }
  expect((await request.delete(`/api/articles/${news}`, { headers })).status()).toBe(200)
})

test('the second person in a story is warned, and can take over', async ({ browser }) => {
  const first = await logIn(browser, 'editor@example.com')
  const second = await logIn(browser, 'first-admin@example.com')
  const created = await first.request.post('/api/articles?draft=true&depth=0', {
    headers,
    data: { headline: 'दो लोग', language: 'hi' },
  })
  const { id } = (await created.json()).doc
  const address = `/admin/collections/articles/${id}`
  const writer = await first.newPage()
  await writer.goto(address)
  const saved = writer.waitForResponse((answer) => answer.url().includes('autosave=true'))
  await writer.locator('#field-headline').fill('पहले व्यक्ति की हेडलाइन')
  expect((await saved).status()).toBe(200)

  const other = await second.newPage()
  await other.goto(address)
  await expect(other.getByText('currently editing')).toBeVisible()
  await other.getByRole('button', { name: 'Take over' }).click()
  await expect(other.getByText('currently editing')).toBeHidden()
  await expect(other.locator('#field-headline')).toHaveValue('पहले व्यक्ति की हेडलाइन')
  const headline = async () =>
    (await (await second.request.get(`/api/articles/${id}?draft=true&depth=0`, { headers })).json())
      .headline
  // The page loads the newest text once more after that button.
  await expect(async () => {
    await other.locator('#field-headline').fill('दूसरे व्यक्ति की हेडलाइन')
    await expect.poll(headline, { timeout: 5000 }).toBe('दूसरे व्यक्ति की हेडलाइन')
  }).toPass({ timeout: 20_000 })

  // The first person is told, and cannot overwrite it.
  await writer.locator('#field-headline').fill('फिर पहला')
  await expect(writer.getByText('taken over').first()).toBeVisible()
  expect(await headline()).toBe('दूसरे व्यक्ति की हेडलाइन')
  await other.close()
  await writer.close()
  expect(
    (await second.request.delete(`/api/articles/${id}?overrideLock=true`, { headers })).status(),
  ).toBe(200)
})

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
  expect(await isPublic(browser, id)).toBe(false)
  await expect
    .poll(() => isPublic(browser, id), {
      timeout: 130_000,
      intervals: [2_000],
    })
    .toBe(true)
})
