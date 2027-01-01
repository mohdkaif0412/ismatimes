import AxeBuilder from '@axe-core/playwright'
import { expect, test, type APIRequestContext } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

import { enter, takeCode } from './accounts'

import { testEnv } from '../test-env'

const origin = 'http://localhost:3401'
const headers = { Origin: origin }
test.describe.configure({ mode: 'serial' })

const FIXED = [
  'about-us', 'contact-us', 'team', 'advertise', 'editorial-policy', 'corrections',
  'fact-check-policy', 'ownership', 'privacy-policy', 'terms',
] // prettier-ignore
const PAGES = [
  '/category/articles/',
  '/author/isma-times-desk/',
  '/search/?q=namuna',
  '/contact-us/',
  '/advertise/',
  '/form/message-sent/',
  '/newsletter/',
  '/newsletter/?stop=abc',
]

test('no link on the site leads to a missing page', async ({ request }) => {
  test.setTimeout(90_000)
  const seen = new Set(['/', '/en/'])
  const queue = [...seen]
  const missing: string[] = []
  for (let path; (path = queue.shift());) {
    const response = await request.get(path)
    if (response.status() !== 200) missing.push(`${response.status()} ${path}`)
    const html = await response.text()
    for (const [, href] of html.matchAll(/<a [^>]*href="(\/[^"#]*)"/g)) {
      const next = href.replaceAll('&amp;', '&')
      if (seen.has(next) || /^\/(admin|api)/.test(next)) continue
      seen.add(next)
      queue.push(next)
    }
  }
  expect(missing).toEqual([])
  expect(seen.size).toBeGreaterThan(20)
  for (const slug of FIXED) expect(seen, slug).toContain(`/${slug}/`)
})

test('the new pages have no accessibility faults and nothing sticks out', async ({ page }) => {
  test.setTimeout(60_000)
  for (const path of PAGES) {
    await page.setViewportSize({ width: 1280, height: 800 })
    expect((await page.goto(path))?.status(), path).toBe(200)
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze()
    expect(violations.map(({ id, nodes }) => `${path} ${id}: ${nodes[0].html}`)).toEqual([])
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      expect(extra, `${path} at ${width}`).toBeLessThanOrEqual(0)
    }
  }
})

test('the design page does not exist on a server', async () => {
  // It is for the owner's computer only. APP_ENV decides, so this reads the rule itself.
  const page = readFileSync('src/app/(preview)/design-preview/page.tsx', 'utf8')
  expect(page).toContain("if (env.APP_ENV !== 'development') notFound()")
})

test('addresses of lists follow the rules', async ({ request }) => {
  const go = (path: string) => request.get(path, { maxRedirects: 0 })
  for (const path of [
    '/category/nahi-hai/',
    '/category/bihar/nahi-hai/',
    '/category/bihar/page/99/',
    '/category/bihar/page/0/',
    '/category/bihar/gaya/extra/',
    '/tag/nahi-hai/',
    '/author/nahi-hai/',
    '/form/anything/',
    '/en/category/nahi-hai/',
  ]) {
    expect((await go(path)).status(), path).toBe(404)
  }
  const first = await go('/category/bihar/page/1/')
  expect(first.status()).toBe(308)
  expect(first.headers().location).toContain('/category/bihar/')
})

test('search works from the header, in Roman letters', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'खोजें' }).click()
  // The panel opens over the page. Without JavaScript the same link leads to the search page.
  await expect(page.getByRole('dialog', { name: 'खोजें' })).toBeVisible()
  await expect(page).toHaveURL(`${origin}/`)
  await page.getByRole('searchbox').fill('ground report')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('link', { name: /ग्राउंड रिपोर्ट में फ़ोटो/ }).first()).toBeVisible()
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
})

test('search shows its results without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto(`${origin}/search/?q=ground+report`)
  await expect(page.getByRole('link', { name: /ग्राउंड रिपोर्ट में फ़ोटो/ }).first()).toBeVisible()
  await context.close()
})

test('a reader can write to the newsroom, and the editor sees it', async ({ page, browser }) => {
  await page.goto('/contact-us/')
  const form = page.locator('#form')
  await form.getByLabel('आपका नाम').fill('सलमा')
  await form.getByLabel('ईमेल', { exact: true }).fill('salma@example.com')
  await form.getByLabel('विषय').fill('नल में पानी नहीं')
  await form.getByLabel('संदेश').fill('हमारे गाँव में तीन दिन से पानी नहीं आया है।')
  await form.getByRole('button', { name: 'संदेश भेजें' }).click()
  await expect(page.getByRole('heading', { name: 'संदेश मिल गया' })).toBeVisible()
  const { request } = await browser.newContext({ baseURL: origin })
  await login(request)
  const { docs } = await (await request.get('/api/contact-messages', { headers })).json()
  expect(docs[0].subject).toBe('नल में पानी नहीं')
})

test('a message sent twice arrives once, also without JavaScript', async ({ browser }) => {
  const plain = await browser.newContext({ baseURL: origin, javaScriptEnabled: false })
  const page = await plain.newPage()
  for (let press = 1; press <= 2; press++) {
    await page.goto('/contact-us/')
    const form = page.locator('#form')
    await form.getByLabel('आपका नाम').fill('रहीम')
    await form.getByLabel('ईमेल', { exact: true }).fill('rahim@example.com')
    await form.getByLabel('विषय').fill('दो बार दबाया')
    await form.getByLabel('संदेश').fill('यह संदेश दो बार भेजा गया है।')
    await form.getByRole('button', { name: 'संदेश भेजें' }).click()
    await expect(page.getByRole('heading', { name: 'संदेश मिल गया' })).toBeVisible()
  }
  await plain.close()
  const { request } = await browser.newContext({ baseURL: origin })
  await login(request)
  const { docs } = await (await request.get('/api/contact-messages?limit=50', { headers })).json()
  const subjects = docs.map(({ subject }: { subject: string }) => subject)
  expect(subjects.filter((subject: string) => subject === 'दो बार दबाया')).toHaveLength(1)
})

test('files for Google are complete', async ({ request }) => {
  const text = async (path: string) => {
    const response = await request.get(path)
    expect(response.status(), path).toBe(200)
    return response.text()
  }
  expect(await text('/robots.txt')).toBe('User-agent: *\nDisallow: /\n')
  expect(await text('/ads.txt')).toContain('pub-4452596205730725, DIRECT')
  expect(await text('/sitemap.xml')).toContain('/namuna-ground-report/</loc>')
  expect(await text('/news-sitemap.xml')).toContain('xmlns:news=')
  expect(await text('/feed/')).toContain('<rss version="2.0"')
  const html = await text('/namuna-ground-report/')
  const data = [...html.matchAll(/<script type="application\/ld\+json">(.+?)<\/script>/g)].map(
    ([, json]) => JSON.parse(json),
  )
  expect(data.map((item) => item['@type'])).toEqual(['NewsArticle', 'BreadcrumbList'])
  expect(data[0].datePublished).toMatch(/\+05:30$/)
  const live = await text('/namuna-live/')
  expect(live).toContain('"@type":"LiveBlogPosting"')
  expect(await text('/')).toContain('"@type":"NewsMediaOrganization"')
  expect(await text('/')).toContain('"@type":"WebSite"')
  expect(await text('/en/')).not.toContain('"@type":"WebSite"')
  // Every page names the feed of its own language, once, in the head, and has a share image.
  for (const [path, address] of [
    ['/', '/feed/'],
    ['/namuna-ground-report/', '/feed/'],
    ['/contact-us/', '/feed/'],
    ['/en/', '/en/feed/'],
  ]) {
    const [head] = (await text(path)).split('</head>')
    const feeds = [...head.matchAll(/type="application\/rss\+xml"[^>]*href="([^"]+)"/g)]
    expect(
      feeds.map((match) => match[1]),
      path,
    ).toEqual([origin + address])
    expect(head, path).toMatch(/og:image" content="[^"]+(share\.png|1200x630\.jpg)"/)
  }
  // No key is set here, so nobody can prove anything in our name.
  expect((await request.get('/0123456789abcdef.txt')).status()).toBe(404)
  expect(await text('/author/isma-times-desk/')).toContain('"@type":"ProfilePage"')
})

test('pages carry the protection headers and no Google code off the live site', async ({
  request,
}) => {
  const response = await request.get('/')
  const sent = response.headers()
  expect(sent['content-security-policy']).toContain("object-src 'none'")
  expect(sent['x-content-type-options']).toBe('nosniff')
  expect(sent['x-powered-by']).toBeUndefined()
  expect(await response.text()).not.toContain('googletagmanager')
  expect((await request.get('/admin')).headers()['x-robots-tag']).toBe('noindex')
  // With this header Chrome asks for every page twice on a first visit. Only the panel needs it.
  expect((await request.get('/')).headers()).not.toHaveProperty('critical-ch')
  expect((await request.get('/admin/login')).headers()).toHaveProperty('critical-ch')
})

test('a new story appears in its lists, and a removed one leaves them at once', async ({
  browser,
}) => {
  const { request } = await browser.newContext({ baseURL: origin })
  await login(request)
  const places = ['/category/articles/', '/feed/', '/sitemap.xml', '/news-sitemap.xml', '/']
  const shows = async (path: string) =>
    (await (await request.get(path)).text()).includes('nayi-suchi')
  for (const path of places) expect(await shows(path), path).toBe(false)

  const { docs } = await (
    await request.get('/api/articles?where[slug][equals]=namuna-opinion-1&depth=0', { headers })
  ).json()
  const { summary, body, section, authors, leadImage } = docs[0]
  body.root.children.push({
    type: 'block',
    version: 2,
    format: '',
    fields: { blockType: 'embed', url: 'https://youtu.be/dQw4w9WgXcQ' },
  })
  const made = await request.post('/api/articles?draft=true', {
    headers,
    data: {
      summary,
      body,
      section,
      authors,
      leadImage,
      language: 'hi',
      headline: 'नमूना नई सूची',
      slug: 'nayi-suchi',
      label: 'news',
      _status: 'draft',
    },
  })
  const { id } = (await made.json()).doc
  const published = await request.patch(`/api/articles/${id}`, {
    headers,
    data: { _status: 'published' },
  })
  expect(published.status(), await published.text()).toBe(200)
  await expect(async () => {
    for (const path of places) expect(await shows(path), path).toBe(true)
  }).toPass({ timeout: 10_000 })

  // A plain correction, without a new address, shows at once too.
  const page = await request.get('/nayi-suchi/')
  expect(page.status()).toBe(200)
  // The video can be reached without JavaScript, and nothing is loaded from YouTube.
  const html = await page.text()
  expect(html).toContain('href="https://www.youtube.com/watch?v=dQw4w9WgXcQ"')
  expect(html).not.toContain('<iframe')
  await request.patch(`/api/articles/${id}`, {
    headers,
    data: { summary: 'अभी सुधारा गया', _status: 'published' },
  })
  await expect(async () => {
    expect(await (await request.get('/nayi-suchi/')).text()).toContain('अभी सुधारा गया')
  }).toPass({ timeout: 10_000 })

  await request.post(`/api/articles/${id}/workflow`, {
    headers,
    data: { action: 'remove', note: 'जाँच' },
  })
  await expect(async () => {
    for (const path of places) expect(await shows(path), path).toBe(false)
    expect((await request.get('/nayi-suchi/')).status()).toBe(404)
  }).toPass({ timeout: 10_000 })
})

test('ready pages still open while the database is down', async ({ request }) => {
  const pages = ['/', '/category/articles/', '/namuna-ground-report/']
  for (const path of pages) await request.get(path)
  const require = createRequire(import.meta.resolve('@payloadcms/db-postgres'))
  const { Client } = require('pg')
  const url = new URL(testEnv('ismatimes_e2e').DATABASE_URL)
  url.pathname = '/ismatimes_test'
  const other = new Client({ connectionString: url.toString() })
  await other.connect()
  try {
    await other.query('alter database ismatimes_e2e with allow_connections false')
    await other.query(
      `select pg_terminate_backend(pid) from pg_stat_activity where datname = 'ismatimes_e2e'`,
    )
    expect((await request.get('/healthz')).status()).toBe(503)
    for (const path of pages) expect((await request.get(path)).status(), path).toBe(200)
  } finally {
    await other.query('alter database ismatimes_e2e with allow_connections true')
    await other.end()
  }
  await expect(async () => expect((await request.get('/healthz')).status()).toBe(200)).toPass()
})

async function login(request: APIRequestContext) {
  await enter(request, 'editor@example.com')
}

test('the panel is English first, can be Hindi, and its dashboard has no faults', async ({
  browser,
}) => {
  const context = await browser.newContext({ baseURL: origin, locale: 'hi-IN' })
  const page = await context.newPage()
  await page.goto('/admin/login')
  await page.locator('#field-email').fill('first-admin@example.com')
  await page.locator('#field-password').fill('Correct-Horse-27')
  await page.getByRole('button', { name: 'Log in' }).click()
  await page.locator('#field-code').fill(takeCode('first-admin@example.com')!)
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Welcome')
  for (const language of ['en', 'hi']) {
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      const { violations } = await new AxeBuilder({ page })
        .include('.it-dash')
        .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
        .analyze()
      expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([])
      // The side menu needs a moment to slide away after the window became smaller.
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), {
          message: `at ${width}`,
        })
        .toBeLessThanOrEqual(0)
    }
    if (language === 'hi') break
    await page.getByRole('button', { name: 'हिन्दी' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toContainText('नमस्ते')
  }
  await page.goto('/admin/collections/articles')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('खबरें')
})

/** What each role finds in the menu. The server refuses the rest anyway: see permissions.test.ts. */
const MENUS = {
  reporter: { sees: ['articles', 'mine', 'review', 'media'], not: ['global-homepage', 'sections', 'users'] },
  sub_editor: { sees: ['articles', 'review', 'media'], not: ['global-homepage', 'users'] },
  editor: { sees: ['global-homepage', 'global-breaking-news', 'sections', 'contact-messages'], not: ['users', 'redirects', 'ads'] },
  admin: { sees: ['global-homepage', 'users', 'redirects', 'ads', 'global-site-settings', 'audit-log'], not: [] },
} // prettier-ignore

test('every role gets its own menu, and the panel has no faults', async ({ browser }) => {
  test.setTimeout(90_000)
  const password = 'Correct-Horse-27'
  const boss = await browser.newContext({ baseURL: origin })
  await enter(boss.request, 'first-admin@example.com')
  const made = await boss.request.post('/api/users', {
    headers,
    data: { name: 'Sub', role: 'sub_editor', email: 'sub_editor@example.com', password },
  })
  expect(made.status()).toBe(201)

  for (const [role, { sees, not }] of Object.entries(MENUS)) {
    const context = await browser.newContext({
      baseURL: origin,
      viewport: { width: 1440, height: 900 },
    })
    const email = role === 'admin' ? 'first-admin@example.com' : `${role}@example.com`
    await enter(context.request, email)
    const page = await context.newPage()
    for (const path of ['/admin', '/admin/collections/articles', '/admin/collections/media']) {
      await page.goto(path)
      await expect(page.locator('#nav-articles')).toBeVisible()
      const { violations } = await new AxeBuilder({ page })
        .include('.nav')
        .include(path === '/admin' ? '.it-dash' : '.table')
        // Payload's own boxes for choosing rows have no name. That is not ours to change.
        .exclude('.table .checkbox-input')
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze()
      expect(violations.map(({ id, nodes }) => `${role} ${path} ${id}: ${nodes[0].html}`)).toEqual(
        [],
      )
    }
    for (const id of sees) await expect(page.locator(`#nav-${id}`), `${role} ${id}`).toBeVisible()
    for (const id of not) await expect(page.locator(`#nav-${id}`), `${role} ${id}`).toHaveCount(0)
    await context.close()
  }
})

test('an editor picks the main story by its photo and sees it before saving', async ({
  browser,
}) => {
  test.setTimeout(60_000)
  const context = await browser.newContext({
    baseURL: origin,
    viewport: { width: 1440, height: 900 },
  })
  await login(context.request)
  const page = await context.newPage()
  await page.goto('/admin/globals/homepage')
  await page.getByRole('button', { name: 'Choose a story' }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Choose a story' })
  await dialog.getByRole('searchbox').fill('एक्सक्लूसिव नहीं है')
  await expect(dialog.getByText('No story found.')).toBeVisible()
  await dialog.getByRole('searchbox').fill('ग्राउंड रिपोर्ट')
  await dialog.getByRole('button', { name: /ग्राउंड रिपोर्ट में फ़ोटो/ }).click()
  await expect(dialog).toBeHidden()

  const opened = context.waitForEvent('page')
  await page.getByRole('button', { name: 'Preview before saving' }).click()
  const trial = await opened
  await expect(trial.locator('main h2').first()).toContainText('ग्राउंड रिपोर्ट में फ़ोटो')
  const address = trial.url()
  // Readers cannot open it, and nothing was saved.
  const visitor = await browser.newContext()
  expect((await visitor.request.get(address)).status()).toBe(404)
  const saved = await (
    await context.request.get('/api/globals/homepage?depth=0', { headers })
  ).json()
  expect(saved.lead ?? null).toBeNull()
})

test('the checklist leads to what is missing, and the preview follows the typing', async ({
  browser,
}) => {
  test.setTimeout(60_000)
  const context = await browser.newContext({
    baseURL: origin,
    viewport: { width: 1600, height: 950 },
  })
  await login(context.request)
  const page = await context.newPage()
  await page.goto('/admin/collections/articles/create')
  await expect(page).toHaveURL(/\/articles\/\d+/)
  const list = page.getByRole('region', { name: 'Before publishing' })
  await list.getByRole('button', { name: /^Summary ?: missing$/ }).click()
  await expect(page.locator('#field-summary')).toBeFocused()
  await page.keyboard.type('पहला सारांश')
  await expect(list.getByRole('button', { name: /^Summary ?: ready$/ })).toBeVisible()
  await list.getByRole('button', { name: /^Main photo ?: missing$/ }).click()
  await expect(page.locator('#field-leadImage')).toBeVisible()

  await page.locator('#live-preview-toggler').click()
  const preview = page.frameLocator('iframe')
  await expect(preview.getByText('पहला सारांश')).toBeVisible({ timeout: 15_000 })
  await list.getByRole('button', { name: /^Headline ?: missing$/ }).click()
  await expect(page.locator('#field-headline')).toBeFocused()
  await page.keyboard.type('नई हेडलाइन')
  await expect(preview.getByRole('heading', { level: 1 })).toHaveText('नई हेडलाइन', {
    timeout: 15_000,
  })
})

test('an editor changes a policy page in the panel, and it is public only without gaps', async ({
  browser,
}) => {
  test.setTimeout(60_000)
  const context = await browser.newContext({
    baseURL: origin,
    viewport: { width: 1440, height: 900 },
  })
  await login(context.request)
  const find = '/api/pages?where[slug][equals]=terms&draft=true&depth=0'
  const [{ id }] = (await (await context.request.get(find, { headers })).json()).docs
  const english = async () => (await context.request.get('/en/terms/')).text()

  // Without an English text, that page shows the Hindi one and says so. Then the text comes back.
  const draft = `/api/pages/${id}?draft=true&depth=0`
  const { bodyEnglish } = await (await context.request.get(draft, { headers })).json()
  const setEnglish = (value: unknown) =>
    context.request.patch(draft, { headers, data: { bodyEnglish: value, _status: 'draft' } })
  expect((await setEnglish(null)).status()).toBe(200)
  await expect(async () => {
    expect(await english()).toContain('This text is only in Hindi so far.')
  }).toPass({ timeout: 15_000 })
  expect((await setEnglish(bodyEnglish)).status()).toBe(200)

  const page = await context.newPage()
  await page.goto(`/admin/collections/pages/${id}`)
  const text = page.locator('[data-field-path="body"] [contenteditable="true"]').first()
  // The editor hands its text to the form when the browser is idle. A press before that would save
  // the text without its last letters. Idle tasks run in their order, so ours comes after that one.
  const save = async () => {
    await page.evaluate(
      () =>
        new Promise<void>((done) => requestIdleCallback(() => requestIdleCallback(() => done()))),
    )
    await page.locator('#action-save').click()
  }

  await text.locator('h2').first().click()
  await page.keyboard.press('End')
  await page.keyboard.type(' (बदला शीर्षक)')
  await text.locator('li').first().click()
  await page.keyboard.press('End')
  await page.keyboard.type(' (बदली सूची)')
  // The editor lets a click fall through the link, so that it is edited and not followed.
  // While the text still moves, a click can miss the link. A person would click it again.
  await expect(async () => {
    await text.locator('a').first().click({ force: true })
    await page.locator('[data-field-path="body"] .link-editor .link-edit').click({ timeout: 2_000 })
  }).toPass({ timeout: 20_000 })
  const drawer = page.getByRole('dialog').filter({ has: page.locator('input[name="url"]') })
  await drawer.locator('input[name="url"]').fill('/team/')
  await drawer.locator('button[type="submit"]').click()
  await expect(drawer).toBeHidden()

  // One fact is still missing: the panel says which, and readers keep the draft notice.
  await save()
  await expect(
    page.getByText('This page cannot be published yet. First fill in:').first(),
  ).toBeVisible()
  const main = async () => (await (await context.request.get('/terms/')).text()).split('</main>')[0]
  expect(await main()).not.toContain('बदला शीर्षक')

  await text.locator('p', { hasText: 'NEEDS INPUT' }).click({ clickCount: 3 })
  await page.keyboard.type('ये नियम जाँच के दिन से लागू हैं।')
  await expect(text).not.toContainText('NEEDS INPUT')

  // The English page has the same gap, and it holds the page back too.
  await save()
  await expect(
    page.getByText('First fill in: date from which the terms apply').first(),
  ).toBeVisible()
  const boxEnglish = page
    .locator('[data-field-path="bodyEnglish"] [contenteditable="true"]')
    .first()
  await boxEnglish.locator('p', { hasText: 'NEEDS INPUT' }).click({ clickCount: 3 })
  await page.keyboard.type('These rules hold from today.')
  await expect(boxEnglish).not.toContainText('NEEDS INPUT')
  await save()
  await expect(async () => {
    const html = await main()
    for (const part of ['बदला शीर्षक', 'बदली सूची', 'href="/team/"', 'जाँच के दिन से']) {
      expect(html).toContain(part)
    }
    expect(html).not.toContain('NEEDS INPUT')
  }).toPass({ timeout: 15_000 })
  await expect(async () => {
    const html = await english()
    expect(html).toContain('These rules hold from today.')
    expect(html).not.toContain('This text is only in Hindi so far.')
    expect(html).not.toContain('बदला शीर्षक')
  }).toPass({ timeout: 15_000 })
  expect(await main()).toContain('बदला शीर्षक')
})

test('the footer: sections, lists that fold only on phones, contact and newest stories', async ({
  page,
}) => {
  await page.goto('/')
  const footer = page.locator('footer')
  const sections = footer.getByRole('navigation', { name: 'सभी सेक्शन' })
  await expect(sections.getByRole('link').first()).toBeVisible()
  await expect(footer.getByRole('link', { name: 'संपर्क करें' })).toBeVisible()
  await expect(footer.locator('article').first()).toBeVisible()
  const about = footer.getByRole('link', { name: 'हमारे बारे में' })
  await expect(about).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(about).toBeHidden()
  await footer.getByText('ISMA TIMES के बारे में').click()
  await expect(about).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).include('footer').analyze()
  expect(violations.map(({ id, nodes }) => [id, nodes[0].html])).toEqual([])
})

test('the logo stands in a circle in the header, the footer and the newsroom', async ({ page }) => {
  const isCircle = async (area: string) => {
    const logo = page.locator(`${area} span:has(> img[src*="symbol"]), ${area} span:has(> picture)`)
    const shape = await logo.first().evaluate((node) => {
      const { width, height } = node.getBoundingClientRect()
      return { wide: width === height, round: parseFloat(getComputedStyle(node).borderRadius) }
    })
    expect(shape.wide).toBe(true)
    expect(shape.round).toBeGreaterThanOrEqual(50)
  }
  await page.goto('/')
  await isCircle('header')
  await isCircle('footer')
  await page.goto('/admin/login')
  await isCircle('.it-login')
})

test('a link checker may ask whether a photo exists without downloading it', async ({
  request,
}) => {
  const html = await (await request.get('/')).text()
  const photo = html.match(/\/api\/media\/file\/[^" ]+\.webp/)?.[0]
  expect(photo).toBeTruthy()
  const asked = await request.head(photo!)
  expect(asked.status()).toBe(200)
  expect(asked.headers()['content-type']).toBe('image/webp')
  expect((await asked.body()).length).toBe(0)
  // Nobody learns more this way than by asking normally.
  for (const closed of ['/api/media/file/not-there.webp', '/api/users']) {
    const status = (await request.get(closed)).status()
    expect(status).toBeGreaterThanOrEqual(400)
    expect((await request.head(closed)).status()).toBe(status)
  }
})
