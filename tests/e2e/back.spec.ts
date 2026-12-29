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

test('grey shapes stand where the stories will be, and nothing jumps', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await watchJumps(page)
  await page.goto('/')
  // Headlines of two lines, like nearly all real ones. The shapes have the size of those.
  const ids = await page.locator('main .save-button').evaluateAll((all) => {
    const long = all.filter((one) => one.getAttribute('aria-label')!.length > 65)
    return [...new Set(long.map((one) => Number(one.dataset.save)))].slice(0, 3)
  })
  expect(ids).toHaveLength(3)
  await page.evaluate((ids) => localStorage.setItem('saved', JSON.stringify(ids)), ids)
  await page.locator('.district-ask a').first().press('Enter')

  let open = () => {}
  let gate = Promise.resolve()
  const close = () => (gate = new Promise((resolve) => (open = resolve)))
  await page.route('**/api/cards**', async (route) => {
    await gate
    await route.continue()
  })
  for (const [path, waiting, count] of [
    ['/saved/', 'main [aria-busy="true"] li', 3],
    ['/', '.district-wait li:visible', 2],
  ] as const) {
    close()
    await page.goto(path)
    const shapes = page.locator(waiting)
    await expect(shapes).toHaveCount(count)
    const height = (await shapes.first().boundingBox())!.height
    open()
    await expect(shapes).toHaveCount(0)
    if (path === '/saved/') {
      const row = (await page.locator('main li').first().boundingBox())!.height
      expect(Math.abs(row - height)).toBeLessThan(6)
    }
    expect(await jumps(page)).toBeLessThan(0.05)
  }
})

test('saved stories follow the language of the page, and say so when they cannot', async ({
  page,
  request,
}) => {
  const idOf = async (path: string) => {
    await page.goto(path)
    return Number(await page.locator('#story .save-button').first().getAttribute('data-save'))
  }
  const pond = await idOf('/namuna-pond-cleaning/')
  const report = await idOf('/namuna-ground-report/')
  await page.evaluate((ids) => localStorage.setItem('saved', JSON.stringify(ids)), [pond, report])
  await page.goto('/en/saved/')
  const cards = page.locator('main article')
  await expect(cards).toHaveCount(2)
  await expect(cards.first().getByRole('link')).toHaveAttribute('href', /^\/en\//)
  await expect(cards.first()).not.toContainText('In Hindi')
  await expect(cards.last()).toContainText('In Hindi')
  // The list still holds the story that was saved, and its button removes that one.
  const saved = () => page.evaluate(() => localStorage.getItem('saved'))
  expect(await saved()).toBe(`[${pond},${report}]`)
  await cards.first().locator('.save-button').click()
  expect(await saved()).toBe(`[${report}]`)

  // Both languages saved: each story once, as it is.
  const { cards: found } = await (await request.get(`/api/cards?ids=${pond}&language=en`)).json()
  const english = await idOf(found[0].href)
  const both = await (await request.get(`/api/cards?ids=${pond},${english}&language=en`)).json()
  expect(new Set(both.cards.map(({ href }: { href: string }) => href)).size).toBe(2)
})

test('the bookmark in the menu is as small as its words', async ({ page }) => {
  await page.goto('/en/')
  await page.locator('[data-open="menu"]').first().click()
  const box = await page.locator('#menu a[href="/en/saved/"] svg').boundingBox()
  expect(box!.width).toBeLessThanOrEqual(24)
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
const mockVoice = (page: Page, voices: object[], silentAt = -1) =>
  page.addInitScript(
    ({ voices, silentAt }) => {
      const store = window as unknown as { said: { text: string; rate: number }[] }
      store.said = []
      let line: SpeechSynthesisUtterance[] = []
      const say = () => {
        const [words] = line
        if (!words) return
        store.said.push({ text: words.text, rate: words.rate })
        // Like a real voice that falls silent and tells nobody.
        if (store.said.length === silentAt) return
        setTimeout(() => {
          if (line[0] !== words) return
          line.shift()
          words.onend?.({} as SpeechSynthesisEvent)
          say()
        }, 60)
      }
      const speech = {
        getVoices: () => voices,
        addEventListener: () => {},
        removeEventListener: () => {},
        cancel: () => (line = []),
        speak(words: SpeechSynthesisUtterance) {
          line.push(words)
          if (line.length === 1) say()
        },
      }
      Object.defineProperty(window, 'speechSynthesis', { value: speech })
      window.SpeechSynthesisUtterance = class {
        constructor(public text: string) {}
      } as unknown as typeof SpeechSynthesisUtterance
    },
    { voices, silentAt },
  )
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
  expect(text).toContain('यह सिर्फ़ नमूने का पैराग्राफ़ है')
  // Signs are never read out, neither alone nor inside a sentence.
  for (const { text } of all) expect(text).toMatch(/^[\p{L}\p{M}\p{N}\s\u200C\u200D]+$/u)
  expect(text).toContain('किसी की कही हुई ज़रूरी बात')
  for (const silent of ['विज्ञापन', '©', 'यह भी पढ़ें', 'लाइव अपडेट का पेज', 'नमूना तालिका', 'नमूना गाँव']) {
    expect(text, silent).not.toContain(silent)
  }
})

test('a voice that falls silent is woken, and no word is lost', async ({ page }) => {
  await mockVoice(page, [{ lang: 'hi-IN', localService: true, name: 'mock' }], 3)
  await page.goto('/namuna-ground-report/')
  await page.getByRole('button', { name: 'खबर सुनें' }).click()
  await expect.poll(async () => (await said(page)).length).toBe(3)
  // The third piece is said again, and the story goes on to its end.
  await expect(page.getByRole('button', { name: 'खबर सुनें' })).toBeVisible({ timeout: 20_000 })
  const all = (await said(page)).map(({ text }) => text)
  expect(all[3]).toBe(all[2])
  expect(all.length).toBeGreaterThan(5)
})

test('the bar at the top keeps its sections in the middle, with the language beside them', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1288, height: 800 })
  await page.goto('/namuna-ground-report/')
  await page.evaluate(() => window.scrollTo(0, 900))
  const bar = page.locator('[data-stuck="true"]')
  await expect(bar.getByRole('link', { name: 'ISMA TIMES' })).toBeVisible()
  const box = (await bar.locator('nav > ul').boundingBox())!
  const width = await page.evaluate(() => document.documentElement.clientWidth)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(30)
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
