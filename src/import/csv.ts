import { writeFile } from 'node:fs/promises'

/** A cell that starts with = + - or @ could run as a formula in Excel, so it gets a quote mark. */
const cell = (value: unknown) => {
  const text = String(value ?? '')
  return `"${(/^[=+\-@\t]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`
}

export const toCsv = (header: string[], rows: unknown[][]) =>
  // The first character tells Excel that the file contains Hindi.
  `\uFEFF${[header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`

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
