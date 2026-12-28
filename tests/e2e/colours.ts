import type { Page } from '@playwright/test'

/**
 * Reads the real colour of every text and of what lies behind it, as the browser paints them.
 * The accessibility checker skips what it is not sure about; white on white once slipped through.
 * Text on a photo is left out here, because its background is not one colour.
 */
export const colourFaults = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    type Colour = [number, number, number, number]
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const known = new Map<string, Colour>()
    const read = (text: string): Colour => {
      const found = known.get(text)
      if (found) return found
      context.clearRect(0, 0, 1, 1)
      context.fillStyle = text
      context.fillRect(0, 0, 1, 1)
      const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data
      const colour: Colour = [red, green, blue, alpha / 255]
      known.set(text, colour)
      return colour
    }
    const over = (top: Colour, below: Colour): Colour => [
      ...([0, 1, 2].map((i) => top[i] * top[3] + below[i] * (1 - top[3])) as [number, number, number]), // prettier-ignore
      1,
    ]
    const light = (colour: Colour) => {
      const [r, g, b] = colour.slice(0, 3).map((value) => {
        const part = value / 255
        return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    /** What lies behind, or null when it is a photo or a gradient. */
    const behind = (element: Element): Colour | null => {
      const layers: Colour[] = []
      for (let here: Element | null = element; here; here = here.parentElement) {
        const style = getComputedStyle(here)
        if (style.backgroundImage !== 'none') return null
        const colour = read(style.backgroundColor)
        if (colour[3] > 0) layers.push(colour)
        if (colour[3] === 1) break
        for (let other = here.previousElementSibling; other; other = other.previousElementSibling) {
          if (getComputedStyle(other).position === 'absolute' && other.clientHeight > 40)
            return null
        }
      }
      return layers.reduceRight<Colour>((below, layer) => over(layer, below), [255, 255, 255, 1])
    }

    const faults = new Set<string>()
    const name = '(ink|soft|page|card|paper|line|live|live-text|brand|accent|highlight|button|on-button|white|transparent|current)' // prettier-ignore
    const kinds = ['bg', 'text', 'border'].map((kind) => new RegExp(`^${kind}-${name}(/\\d+)?$`))
    for (const element of document.body.querySelectorAll('*')) {
      const classes = [...element.classList]
      for (const kind of kinds) {
        const same = classes.filter((item) => kind.test(item))
        if (same.length > 1) faults.add(`${same.join(' and ')} fight on one box`)
      }
      const words = [...element.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent!.trim())
        .join(' ')
        .trim()
      const box = element.getBoundingClientRect()
      if (!words || box.width < 2 || box.height < 2) continue
      if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue
      const style = getComputedStyle(element)
      const colour = read(style.color)
      const back = behind(element)
      if (!back || colour[3] === 0) continue
      const [a, b] = [light(over(colour, back)), light(back)]
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      const size = parseFloat(style.fontSize)
      const isLarge = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700)
      if (ratio < (isLarge ? 3 : 4.5)) {
        faults.add(`${ratio.toFixed(2)}:1 "${words.slice(0, 40)}" ${style.color}`)
      }
    }
    return [...faults]
  })
