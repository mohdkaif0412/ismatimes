import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'

import { enter } from './accounts'

import { testEnv } from '../test-env'

test.beforeAll(() => {
  execFileSync('node_modules/.bin/payload', ['sample-data'], {
    env: { ...process.env, ...testEnv('ismatimes_e2e') },
    stdio: ['ignore', 'ignore', 'inherit'],
  })
})
test.describe.configure({ mode: 'serial' })

const PAGES = [
  '/namuna-ground-report/',
  '/namuna-live/',
  '/namuna-sponsored-1/',
  '/namuna-opinion-1/',
  '/namuna-explainer/',
  '/tag/namuna-topic-one/',
]

test('story pages have no accessibility faults and nothing sticks out', async ({ page }) => {
  for (const path of PAGES) {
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

test('the whole story is in the page that search engines receive', async ({ request }) => {
  const html = await (await request.get('/namuna-ground-report/')).text()
  for (const text of [
    'ग्राउंड रिपोर्ट में फ़ोटो',
    'नमूना लेखक 1',
    'नमूना गाँव 2',
    'नमूना सुधार',
    'नमूना स्रोत',
  ]) {
    expect(html, text).toContain(text)
  }
  expect(html).toMatch(/<link rel="canonical" href="[^"]+\/namuna-ground-report\/"/)
  expect(html).toContain('wa.me/?text=')
})

test('answers and open questions are plain text in the page, and the topic starts with them', async ({
  request,
  page,
}) => {
  const html = await (await request.get('/namuna-explainer/')).text()
  expect(html).toContain('सवाल-जवाब</h2>')
  expect(html).toContain('नमूना सवाल: यह बदलाव कब से लागू है?</h3>')
  expect(html).toContain('नमूना जवाब: 1 जनवरी 2020 से।')
  expect(html).toContain('क्या पक्का है, क्या नहीं</h2>')
  expect(html).not.toContain('FAQPage')
  const topic = await (await request.get('/tag/namuna-topic-one/')).text()
  expect(topic).toContain('पहले यह समझें')
  expect(topic).toContain('नमूना बात 1: सबसे ज़रूरी तथ्य')
  // The story stands at the top, so the list below does not repeat it.
  await page.goto('/tag/namuna-topic-one/')
  const link = 'a[href="/namuna-explainer/"]'
  await expect(page.locator(`main article.border-l-highlight ${link}`)).toHaveCount(1)
  await expect(page.locator(`main .lg\\:col-span-8 ${link}`)).toHaveCount(0)
})

test('paid stories say so at the top and carry no other ads', async ({ page }) => {
  await page.goto('/namuna-sponsored-1/')
  await expect(page.getByText('यह विज्ञापन है। इसे छापने के लिए पैसे लिए गए हैं।')).toBeInViewport()
  await expect(page.getByRole('group', { name: 'विज्ञापन' })).toHaveCount(0)
  await page.goto('/namuna-ground-report/')
  await expect(page.getByRole('group', { name: 'विज्ञापन' }).first()).toBeVisible()
})

test('larger text is remembered, and the page does not jump', async ({ page }) => {
  await page.goto('/namuna-ground-report/')
  const size = () =>
    page
      .locator('.story p')
      .first()
      .evaluate((node) => parseFloat(getComputedStyle(node).fontSize))
  const before = await size()
  expect(before).toBe(20)
  const button = page.getByRole('button', { name: 'अक्षर सबसे बड़े' })
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  expect(await size()).toBeCloseTo(26)
  await page.reload()
  expect(await size()).toBeCloseTo(26)
  await expect(button).toHaveAttribute('aria-pressed', 'true')
})

test('live updates are newest first and can be linked to', async ({ page }) => {
  await page.goto('/namuna-live/')
  const titles = await page.locator('li[id^="update-"] h3').allTextContents()
  expect(titles.map((title) => title.match(/\d/)?.[0])).toEqual(['4', '3', '2', '1'])
  await page.getByRole('link', { name: /नमूना अपडेट 1/ }).click()
  await expect(page.locator('li[id^="update-"]').last()).toBeInViewport()
})

test('on paper there is the story, and no menu, buttons or other stories', async ({ page }) => {
  await page.goto('/namuna-ground-report/')
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('h1')).toBeVisible()
  await expect(page.locator('.story').first()).toBeVisible()
  // Sources, corrections and the reporter belong to the story, so they are printed too.
  await expect(page.locator('article footer')).toBeVisible()
  await expect(page.locator('footer:not(article footer)')).toHaveCount(1)
  const notOnPaper = 'nav, aside, footer:not(article footer), button, [href="#content"]'
  for (const part of await page.locator(notOnPaper).all()) await expect(part).toBeHidden()
})

test('a story page asks nothing from other websites', async ({ page }) => {
  const others = new Set<string>()
  page.on('request', (request) => {
    const { host, protocol } = new URL(request.url())
    if (protocol.startsWith('http') && host !== 'localhost:3401') others.add(host)
  })
  await page.goto('/namuna-ground-report/', { waitUntil: 'networkidle' })
  expect([...others]).toEqual([])
})

test('a changed address leads on, a correction shows at once, a removed story is a 404', async ({
  browser,
}) => {
  const origin = 'http://localhost:3401'
  const context = await browser.newContext({ baseURL: origin })
  const { request } = context
  const headers = { Origin: origin }
  await enter(request, 'editor@example.com')
  const found = await request.get('/api/articles?where[slug][equals]=namuna-explainer&depth=0', {
    headers,
  })
  const { id } = (await found.json()).docs[0]
  expect((await request.get('/namuna-explainer/')).status()).toBe(200)

  const slug = 'namuna-नया-पता'
  const saved = await request.patch(`/api/articles/${id}`, {
    headers,
    data: { slug, summary: 'सुधारा हुआ सारांश', _status: 'published' },
  })
  expect(saved.status()).toBe(200)
  await expect(async () => {
    const old = await request.get('/namuna-explainer/', { maxRedirects: 0 })
    expect(old.status()).toBe(308)
    expect(decodeURI(old.headers().location)).toContain(`/${slug}/`)
    expect(await (await request.get(encodeURI(`/${slug}/`))).text()).toContain('सुधारा हुआ सारांश')
  }).toPass({ timeout: 10_000 })

  // Lists that are kept ready show the new address, and lose the story with the pages.
  const lists = async () => {
    const pages = await Promise.all(['/search/', '/api/menu'].map((path) => request.get(path)))
    const text = (await Promise.all(pages.map((page) => page.text()))).join('')
    // Hindi letters stand in addresses as they are, or written with percent signs.
    return text.replace(/(%[0-9A-F]{2})+/gi, (part) => {
      try {
        return decodeURIComponent(part)
      } catch {
        return part
      }
    })
  }
  await expect(async () => {
    expect(await lists()).toContain(slug)
  }).toPass({ timeout: 10_000 })
  const removed = await request.post(`/api/articles/${id}/workflow`, {
    headers,
    data: { action: 'remove', note: 'जाँच' },
  })
  expect(removed.status()).toBe(200)
  await expect(async () => {
    expect((await request.get(encodeURI(`/${slug}/`))).status()).toBe(404)
    expect(await lists()).not.toContain('नया-पता')
  }).toPass({ timeout: 10_000 })
})
