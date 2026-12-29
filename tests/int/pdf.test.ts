import { readFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'

import { pdfProblem } from '@/lib/pdf-safety'

type Parts = { catalog?: string; objects?: string[]; packed?: string[]; trailer?: string }

/** Makes small PDF files by hand. The "scripts" in them are only words and do nothing. */
function pdf({ catalog = '', objects = [], packed = [], trailer = '' }: Parts = {}) {
  let text = '%PDF-1.7\n'
  const places: number[] = []
  const add = (body: string) => {
    places.push(text.length)
    text += `${places.length} 0 obj\n${body}\nendobj\n`
  }
  add(`<< /Type /Catalog /Pages 2 0 R ${catalog} >>`)
  add('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>')
  objects.forEach(add)
  packed.forEach((body) => add(pack(`50 0 ${body}`, 5)))
  const start = text.length
  const line = (place: number) => `${String(place).padStart(10, '0')} 00000 n \n`
  text += `xref\n0 ${places.length + 1}\n0000000000 65535 f \n${places.map(line).join('')}`
  text += `trailer\n<< /Size ${places.length + 1} /Root 1 0 R ${trailer} >>\nstartxref\n${start}\n%%EOF\n`
  return Buffer.from(text, 'latin1')
}
const stream = (dictionary: string, data: string) =>
  `<< ${dictionary} /Length ${data.length} >>\nstream\n${data}\nendstream`
const pack = (content: string, first: number, filter = '/Filter /FlateDecode') =>
  stream(
    `/Type /ObjStm /N 1 /First ${first} ${filter}`,
    deflateSync(Buffer.from(content, 'latin1')).toString('latin1'),
  )

const SCRIPT = '<< /S /JavaScript /JS (nothing) >>'

describe('PDF files', () => {
  it('ordinary ones are fine', () => {
    expect(pdfProblem(pdf())).toBeNull()
    expect(pdfProblem(readFileSync('docs/reporter-guide.pdf'))).toBeNull()
    // Which page to show first: a list, a jump, or a note that points to one of them.
    expect(pdfProblem(pdf({ catalog: '/OpenAction [3 0 R /Fit]' }))).toBeNull()
    expect(pdfProblem(pdf({ catalog: '/OpenAction << /S /GoTo /D [3 0 R /Fit] >>' }))).toBeNull()
    const jump = '<< /D [3 0 R /XYZ null null 1] /S /GoTo >>'
    expect(pdfProblem(pdf({ catalog: '/OpenAction 4 0 R', objects: [jump] }))).toBeNull()
    expect(pdfProblem(pdf({ catalog: '/OpenAction 50 0 R', packed: [jump] }))).toBeNull()
    // A normal link that somebody has to click.
    const link = '<< /Type /Annot /Subtype /Link /A << /S /URI /URI (https://example.com) >> >>'
    expect(pdfProblem(pdf({ objects: [link], packed: [link] }))).toBeNull()
  })

  it('a photo inside may hold any bytes', () => {
    const photo = stream('/Subtype /Image /Filter /DCTDecode', 'x/AA /JS /EF stream\n/First y')
    expect(pdfProblem(pdf({ objects: [photo] }))).toBeNull()
  })

  it.each<[string, Parts]>([
    ['a script', { objects: [SCRIPT] }],
    ['a script with a disguised name', { objects: ['<< /S /J#61va#53cript >>'] }],
    ['a script in a packed part', { packed: [SCRIPT] }],
    ['a disguised script in a packed part', { packed: ['<< /S /Java#53cript >>'] }],
    ['a script in a part with another packing', { objects: [pack(`50 0 ${SCRIPT}`, 5, '/Filter [/ASCIIHexDecode /FlateDecode]')] }], // prettier-ignore
    ['a script in a part that is not packed', { objects: [stream('/Type /ObjStm /N 1 /First 5', `50 0 ${SCRIPT}`)] }], // prettier-ignore
    ['a script hidden in the bytes of a photo', { objects: [stream('/Subtype /Image', `9 0 obj ${SCRIPT}`)] }], // prettier-ignore
    ['a remark that hides the kind of a part', { objects: [pack(`50 0 ${SCRIPT}`, 5).replace('>>\nstream', '% 1 0 obj\n>>\nstream')] }], // prettier-ignore
    ['an action when a page opens', { objects: ['<< /AA << /O 5 0 R >> >>'] }],
    ['an action in a packed part', { packed: ['<< /AA << /O 5 0 R >> >>'] }],
    ['a website that opens by itself', { catalog: '/OpenAction << /S /URI /URI (https://example.com) >>' }], // prettier-ignore
    ['the same through a note in a packed part', { catalog: '/OpenAction 50 0 R', packed: ['<< /S /URI /URI (https://example.com) >>'] }], // prettier-ignore
    ['a start action that is nowhere', { catalog: '/OpenAction 99 0 R' }],
    ['a program', { objects: ['<< /S /Launch /F (nothing) >>'] }],
    ['a file inside', { catalog: '/Names << /EmbeddedFiles 4 0 R >>' }],
    ['a file inside, in a packed part', { packed: ['<< /Type /Filespec /EF << /F 4 0 R >> >>'] }],
  ])('refuses %s', (_, parts) => {
    expect(pdfProblem(pdf(parts))).toBe('active')
  })

  it('refuses a password', () => {
    expect(pdfProblem(pdf({ trailer: '/Encrypt 4 0 R' }))).toBe('locked')
  })

  it('refuses a broken file', () => {
    const good = pdf()
    expect(pdfProblem(good.subarray(0, good.length - 40))).toBe('broken')
    expect(pdfProblem(Buffer.from('%PDF-1.7\nhello'))).toBe('broken')
    const moved = good.toString('latin1').replace(/startxref\n\d+/, 'startxref\n20')
    expect(pdfProblem(Buffer.from(moved, 'latin1'))).toBe('broken')
    const damaged = pack('50 0 << >>', 5).replace(/stream\n[^]{6}/, 'stream\n......')
    expect(pdfProblem(pdf({ objects: [damaged] }))).toBe('broken')
  })

  it('refuses a small file that unpacks to something huge, quickly', () => {
    const huge = deflateSync(Buffer.alloc(80 * 1024 * 1024)).toString('latin1')
    const bomb = pdf({
      objects: [stream('/Type /ObjStm /N 1 /First 5 /Filter /FlateDecode', huge)],
    })
    expect(bomb.length).toBeLessThan(200_000)
    expect(pdfProblem(bomb)).toBe('active')
  })

  it('is quick with the largest file, also with a nasty one', () => {
    const start = performance.now()
    for (const filling of [
      'stream\n',
      '/OpenAction ',
      '1 0 obj ',
      '#41',
      '/First 1 stream\nendstream ',
    ]) {
      pdfProblem(pdf({ objects: [filling.repeat(Math.floor(2e7 / filling.length))] }))
    }
    expect(performance.now() - start).toBeLessThan(15_000)
  })
})
