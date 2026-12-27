import { writeFile } from 'node:fs/promises'

/** A cell that starts with = + - or @ could run as a formula in Excel, so it gets a quote mark. */
const cell = (value: unknown) => {
  const text = String(value ?? '')
  return `"${(/^[=+\-@\t]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`
}

export const toCsv = (header: string[], rows: unknown[][]) =>
  // The first character tells Excel that the file contains Hindi.
  `\uFEFF${[header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`

/** Reads a list back, also after Excel saved it. Every row becomes { column name: value }. */
export function fromCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[]]
  const cells = text
    .replace(/^\uFEFF/, '')
    .matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)
  for (const [all, quoted, plain, end] of cells) {
    if (!all && !end) break
    const value = quoted === undefined ? plain : quoted.replace(/""/g, '"')
    rows.at(-1)!.push(value.replace(/^'(?=[=+\-@])/, '').trim())
    if (end !== ',') rows.push([])
  }
  const [header, ...lines] = rows.filter((row) => row.some(Boolean))
  return lines.map((row) => Object.fromEntries(header.map((name, i) => [name, row[i] ?? ''])))
}

/** Never overwrites a list that a person may already have filled in. */
export async function writeNewCsv(file: string, header: string[], rows: unknown[][]) {
  try {
    await writeFile(file, toCsv(header, rows), { flag: 'wx' })
    return true
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false
    throw error
  }
}
