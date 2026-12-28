import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const faults = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(({ id, nodes }) => [id, nodes[0].html])

/** How far the page jumped, the way Google measures it. */
const watchJumps = (page: Page) =>
  page.addInitScript(() => {
    const store = window as unknown as { jumps: number }
    store.jumps = 0
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as { value: number }[]) {
        store.jumps += entry.value
      }
    }).observe({ type: 'layout-shift', buffered: true })
  })
const jumps = (page: Page) => page.evaluate(() => (window as unknown as { jumps: number }).jumps)

for (const [path, title, change] of [
  ['/', 'मेरा ज़िला', 'ज़िला बदलें'],
  ['/en/', 'My district', 'Change district'],
]) {
  test(`${path} remembers the district on this phone only, and nothing jumps`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await watchJumps(page)
    await page.goto(path)
    const box = page.locator('section', { has: page.getByRole('heading', { name: title }) }).last()
    const height = (await box.boundingBox())!.height
    const first = box.getByRole('listitem').getByRole('link').first()
    const name = (await first.textContent())!
    await first.press('Enter')
    await expect(box.getByRole('article').first()).toBeVisible()
    await expect(box.getByRole('heading', { level: 2 })).toContainText(name)
    expect((await box.boundingBox())!.height).toBe(height)
    expect(await page.context().cookies()).toEqual([])

    await page.reload()
    await expect(box.getByRole('article').first()).toBeVisible()
    expect((await box.boundingBox())!.height).toBe(height)
    expect(await jumps(page)).toBeLessThan(0.05)
    await box.getByRole('button', { name: change }).click()
    await expect(box.getByRole('listitem').getByRole('link').first()).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('district'))).toBeNull()
  })
}

test('the district is a normal link without JavaScript, and never the same page for two readers', async ({
  browser,
}) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage()
  await page.goto('/')
  await expect(page.locator('.save-button').first()).toBeHidden()
  await page.locator('.district-ask a').first().click()
  await expect(page).toHaveURL(/\/category\/[a-z-]+\/[a-z-]+\/$/)
})

test('a story is saved with one press, listed, and removed again', async ({ page, request }) => {
  await page.goto('/')
  const button = page.locator('main article .save-button').first()
  const id = await button.getAttribute('data-save')
  await expect(button).toHaveAttribute('aria-pressed', 'false')
  await button.press('Enter')
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL('/')

  await page.goto('/namuna-ground-report/')
  await page
    .locator('#story')
    .getByRole('button', { name: /^बाद में पढ़ें: नमूना: ग्राउंड/ })
    .click()
  await page.goto('/saved/')
  await expect(page.locator('main article')).toHaveCount(2)
  await expect(page.locator('main article h2').first()).toContainText('ग्राउंड रिपोर्ट')
  expect(await faults(page)).toEqual([])
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)

  // A story that is not public any more disappears from the list and from the phone.
  await page.evaluate((id) => localStorage.setItem('saved', `[999999,${id}]`), id)
  await page.reload()
  await expect(page.locator('main article')).toHaveCount(1)
  expect(await page.evaluate(() => localStorage.getItem('saved'))).toBe(`[${id}]`)
  await page.getByRole('button', { name: 'पूरी सूची हटाएँ' }).click()
  await expect(page.getByText('अभी कोई खबर सहेजी नहीं है')).toBeVisible()
  expect(await (await request.get('/sitemap.xml')).text()).not.toContain('/saved/')
})

test('the cards of readers are never drafts, and odd questions get nothing', async ({
  request,
}) => {
  const ask = async (query: string) => (await request.get(`/api/cards?${query}`)).json()
  const all = await ask(`ids=${Array.from({ length: 100 }, (_, i) => i + 1).join()}`)
  expect(all.cards.length).toBeGreaterThan(0)
  for (const { href } of all.cards.slice(0, 5)) {
    expect((await request.get(href)).status(), href).toBe(200)
  }
  for (const odd of ['', "district=x'--", 'ids=a,-1,0', 'district=no-such-place']) {
    expect((await ask(odd)).cards, odd).toEqual([])
  }
})

/** A voice that only writes down what it is asked to say. */
const mockVoice = (page: Page, voices: object[]) =>
  page.addInitScript((voices) => {
    const store = window as unknown as { said: { text: string; rate: number }[] }
    store.said = []
    let now: SpeechSynthesisUtterance | null = null
    const speech = {
      getVoices: () => voices,
      addEventListener: () => {},
      removeEventListener: () => {},
      cancel: () => (now = null),
      speak(words: SpeechSynthesisUtterance) {
        now = words
        store.said.push({ text: words.text, rate: words.rate })
        setTimeout(() => now === words && words.onend?.({} as SpeechSynthesisEvent), 60)
      },
    }
    Object.defineProperty(window, 'speechSynthesis', { value: speech })
    window.SpeechSynthesisUtterance = class {
      constructor(public text: string) {}
    } as unknown as typeof SpeechSynthesisUtterance
  }, voices)
const said = (page: Page) =>
  page.evaluate(() => (window as unknown as { said: { text: string; rate: number }[] }).said)

test('a story is read aloud: only its own words, with pause and three speeds', async ({ page }) => {
  await mockVoice(page, [{ lang: 'hi-IN', localService: true, name: 'mock' }])
  await page.goto('/namuna-ground-report/')
  await page.getByRole('button', { name: 'खबर सुनें' }).click()
  await expect.poll(async () => (await said(page)).length).toBeGreaterThan(2)
  await page.getByRole('button', { name: 'रोकें' }).click()
  const paused = (await said(page)).length
  await page.waitForTimeout(300)
  expect(await said(page)).toHaveLength(paused)
  await page.getByRole('button', { name: 'आगे सुनें' }).click()
  await page.getByRole('button', { name: 'तेज़' }).click()
  await expect(page.getByRole('button', { name: 'तेज़' })).toHaveAttribute('aria-pressed', 'true')
  // At the end the button is back at the start.
  await expect(page.getByRole('button', { name: 'खबर सुनें' })).toBeVisible({ timeout: 15_000 })
  const all = await said(page)
  const text = all.map((piece) => piece.text).join(' ')
  expect(all.at(-1)!.rate).toBe(1.3)
  expect(Math.max(...all.map((piece) => piece.text.length))).toBeLessThanOrEqual(260)
  expect(text).toContain('यह सिर्फ़ नमूने का पैराग्राफ़ है।')
  expect(text).toContain('किसी की कही हुई ज़रूरी बात')
  for (const silent of ['विज्ञापन', '©', 'यह भी पढ़ें', 'लाइव अपडेट का पेज', 'नमूना तालिका', 'नमूना गाँव']) {
    expect(text, silent).not.toContain(silent)
  }
})

test('no listen button without a voice in the device itself', async ({ page }) => {
  await mockVoice(page, [
    { lang: 'en-US', localService: true, name: 'English' },
    { lang: 'hi-IN', localService: false, name: 'sent to a company' },
  ])
  await page.goto('/namuna-ground-report/')
  await expect(
    page.locator('#story').getByRole('button', { name: /^बाद में पढ़ें: नमूना: ग्राउंड/ }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'खबर सुनें' })).toHaveCount(0)
})

test('the site can be installed, and without internet it says so instead of showing old news', async ({
  page,
  request,
}) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json()
  for (const { src } of manifest.icons) expect((await request.get(src)).status(), src).toBe(200)
  await page.goto('/')
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    'href',
    '/manifest.webmanifest',
  )
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller) {
      await new Promise((done) =>
        navigator.serviceWorker.addEventListener('controllerchange', done, { once: true }),
      )
    }
  })
  await page.goto('/namuna-ground-report/')
  const kept = await page.evaluate(async () => {
    const names = await caches.keys()
    const lists = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()))
    return lists.flat().map(({ url }) => new URL(url).pathname)
  })
  expect(kept).toEqual(['/offline.html'])
  await page.context().setOffline(true)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'इंटरनेट नहीं है' })).toBeVisible()
  expect(await faults(page)).toEqual([])
  await page.context().setOffline(false)
})
