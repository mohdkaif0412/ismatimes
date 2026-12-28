/** Stories a reader saved: only their numbers, only on this phone. Newest first. */
const KEY = 'saved'
const MOST = 100

export function readSaved(): number[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(list) ? list.filter(Number.isSafeInteger).slice(0, MOST) : []
  } catch {
    return []
  }
}

export function writeSaved(ids: number[]) {
  try {
    if (ids.length) localStorage.setItem(KEY, JSON.stringify(ids.slice(0, MOST)))
    else localStorage.removeItem(KEY)
  } catch {
    // Private browsing: nothing can be kept.
  }
  markSaved()
}

export function toggleSaved(id: number) {
  const ids = readSaved()
  writeSaved(ids.includes(id) ? ids.filter((other) => other !== id) : [id, ...ids])
}

/** Shows on every save button whether its story is saved. */
export function markSaved() {
  const ids = new Set(readSaved().map(String))
  document.querySelectorAll<HTMLElement>('button[data-save]').forEach((button) => {
    button.setAttribute('aria-pressed', String(ids.has(button.dataset.save!)))
  })
}
