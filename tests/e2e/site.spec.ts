import AxeBuilder from '@axe-core/playwright'
import { expect, test, type APIRequestContext } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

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
  expect((await request.get('/nayi-suchi/')).status()).toBe(200)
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
  const response = await request.post('/api/users/login', {
    data: { email: 'editor@example.com', password: 'Correct-Horse-27' },
    headers,
  })
  expect(response.status()).toBe(200)
}

test('the panel is English first, can be Hindi, and its dashboard has no faults', async ({
  browser,
}) => {
  const context = await browser.newContext({ baseURL: origin, locale: 'hi-IN' })
  const page = await context.newPage()
  await page.goto('/admin/login')
  await page.locator('#field-email').fill('first-admin@example.com')
  await page.locator('#field-password').fill('Correct-Horse-27')
  await page.getByRole('button', { name: 'Login' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Welcome')
  for (const language of ['en', 'hi']) {
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      const { violations } = await new AxeBuilder({ page })
        .include('.it-dash')
        .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
        .analyze()
      expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([])
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      expect(extra, `at ${width}`).toBeLessThanOrEqual(0)
    }
    if (language === 'hi') break
    await page.getByRole('button', { name: 'हिन्दी' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toContainText('नमस्ते')
  }
  await page.goto('/admin/collections/articles')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('खबरें')
})
