import { inflateSync } from 'node:zlib'

/**
 * Looks for things in a PDF that a reader's computer would run, open or unpack. It does not follow
 * the file the way a viewer does, because a trick file shows every viewer something else. It searches
 * all bytes, and every packed part that can hold objects.
 */
export type PdfProblem = 'broken' | 'locked' | 'active'

const MOST_UNPACKED = 64 * 1024 * 1024
const MOST_PARTS = 10_000
const MOST_STARTS = 20

/** So long that they never appear by chance in the bytes of a photo. */
const ACTIVE =
  /\/(JavaScript|Launch|EmbeddedFiles?|FileAttachment|RichMedia\w*|SubmitForm|ImportData|GoToE|XFA)(?![\w.-])/
/** Short names, so they count only outside of photos and other packed parts. */
const ACTIVE_SHORT = /\/(JS|AA|EF)(?![\w.-])/
const LOCKED = /\/Encrypt(?![\w.-])/
/** Object parts are nearly always packed this one way. Other ways serve to hide something. */
const ODD_PACKING = /\/(ASCIIHexDecode|AHx|ASCII85Decode|A85|LZWDecode|LZW|RunLengthDecode|RL|Crypt|Predictor)(?![\w.-])/ // prettier-ignore

/** "/J#61vaScript" is another way to write "/JavaScript". */
const plain = (text: string) =>
  text.replace(/#([0-9a-fA-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))

export function pdfProblem(data: Buffer): PdfProblem | null {
  const file = data.toString('latin1')
  if (!file.startsWith('%PDF-')) return 'broken'

  // The end says where the list of objects begins. A file that was cut off has no such end.
  const start = /startxref\s+(\d{1,10})\s+%%EOF\s*$/.exec(file.slice(-2048).replace(/\0+$/, ''))
  if (!start) return 'broken'
  if (!/^\s*(xref\s|\d+\s+\d+\s+obj\b)/.test(file.slice(Number(start[1])).slice(0, 64))) {
    return 'broken'
  }

  /** Everything that is not inside a packed part, and the content of parts that hold objects. */
  const texts: string[] = []
  const parts: { content: string; first: number }[] = []
  let tries = 0
  let unpacked = 0
  let from = 0
  for (const { index } of file.matchAll(/(?<!end)stream(?=\r|\n)/g)) {
    // Inside the part before. Its bytes can look like anything.
    if (index < from) continue
    const head = plain(file.slice(from, index))
    texts.push(head)
    const begin = index + (file.startsWith('\r\n', index + 6) ? 8 : 7)
    const end = file.indexOf('endstream', begin)
    if (end < 0) return 'broken'
    from = end + 9

    const holdsObjects = /\/ObjStm(?![\w.-])/.test(head)
    if (!holdsObjects && !/\/First(?![\w.-])/.test(head)) continue
    if (holdsObjects && ODD_PACKING.test(head)) return 'active'
    // Neither packed nor said to hold objects: a photo after a table of contents, for example.
    const isPacked = (data[begin] & 15) === 8 && data.readUInt16BE(begin) % 31 === 0
    if (!isPacked && !holdsObjects) continue
    if (++tries > MOST_PARTS) return 'active'
    let content: string
    try {
      // To the end of the file: the packed bytes themselves say where they stop.
      const bytes = inflateSync(data.subarray(begin), {
        maxOutputLength: MOST_UNPACKED - unpacked,
      })
      unpacked += bytes.length
      content = plain(bytes.toString('latin1'))
    } catch (error) {
      if ((error as { code?: string }).code === 'ERR_BUFFER_TOO_LARGE') return 'active'
      if (!holdsObjects) continue
      if (/\/(FlateDecode|Fl)(?![\w.-])/.test(head)) return 'broken'
      content = plain(file.slice(begin, end))
    }
    texts.push(content)
    const first = /\/First\s+(\d{1,9})/.exec(head.slice(head.lastIndexOf('obj')))
    if (first) parts.push({ content, first: Number(first[1]) })
  }
  texts.push(plain(file.slice(from)))
  if (!texts.some((text) => /\/Root(?![\w.-])/.test(text))) return 'broken'

  const everything = [plain(file), ...texts]
  if (everything.some((text) => LOCKED.test(text))) return 'locked'
  if (everything.some((text) => ACTIVE.test(text))) return 'active'
  if (texts.some((text) => ACTIVE_SHORT.test(text))) return 'active'

  // Many programs write here which page to show first. Anything else would act without a click.
  let starts = 0
  for (const text of texts) {
    for (const { index } of text.matchAll(/\/OpenAction(?![\w.-])/g)) {
      if (++starts > MOST_STARTS) return 'active'
      const value = text.slice(index + 11, index + 2000).trimStart()
      const reference = /^(\d{1,10})\s+\d+\s+R\b/.exec(value)
      const meant = reference ? find(reference[1]) : [value]
      if (!meant.length || !meant.every((item) => isStartPage(item.trimStart()))) return 'active'
    }
  }
  return null

  /** Everything that is written in the file under this number. */
  function find(id: string): string[] {
    const found: string[] = []
    for (const text of texts) {
      for (const { index, 0: name } of text.matchAll(
        new RegExp(`(?<!\\d)${id}\\s+\\d+\\s+obj\\b`, 'g'),
      )) {
        if (found.push(text.slice(index + name.length, index + 2000)) > MOST_STARTS) return ['']
      }
    }
    // A packed part begins with pairs of numbers: which object, and where it stands.
    for (const { content, first } of parts) {
      const pairs = content.slice(0, first).match(/\d+/g) ?? []
      for (let i = 0; i + 1 < pairs.length; i += 2) {
        const place = first + Number(pairs[i + 1])
        if (pairs[i] === id && found.push(content.slice(place, place + 2000)) > MOST_STARTS) {
          return ['']
        }
      }
    }
    return found
  }
}

const isStartPage = (value: string) =>
  value.startsWith('[') ||
  value.startsWith('null') ||
  (value.startsWith('<<') && /\/S\s*\/GoTo(?![\w.-])/.test(value.slice(0, value.indexOf('>>') + 1)))
