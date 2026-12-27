import sharp from 'sharp'

/**
 * Drawn pictures for sample stories. Photos of real people must never stand beside made-up text,
 * so nothing here is a photo.
 */
const PALETTES = [
  ['#f3e2c0', '#d98e4a', '#9f2b2c', '#5c2a22'],
  ['#dfeae6', '#8db5a5', '#3f7a69', '#1f4a41'],
  ['#e6e4f0', '#a9a3cc', '#5f5796', '#332d5e'],
  ['#f6e3dc', '#e0a08a', '#b0533f', '#5f2a20'],
  ['#e0ecf5', '#94bcd8', '#3e7ca6', '#1d4666'],
]

const DRAWINGS = {
  hills: ([, light, mid, dark]: string[]) => `
    <circle cx="1180" cy="230" r="95" fill="${mid}" opacity=".55"/>
    <path d="M0 620 L320 330 L560 560 L860 260 L1240 600 L1600 400 V900 H0Z" fill="${light}"/>
    <path d="M0 720 Q400 560 800 700 T1600 640 V900 H0Z" fill="${mid}"/>
    <path d="M0 810 Q500 700 1000 800 T1600 760 V900 H0Z" fill="${dark}"/>`,
  city: ([, light, mid, dark]: string[]) =>
    Array.from({ length: 16 }, (_, i) => {
      const height = 220 + ((i * 137) % 330)
      const windows = Array.from(
        { length: Math.floor(height / 70) },
        (_, row) =>
          `<path d="M${i * 100 + 22} ${925 - height + row * 65}h18m18 0h18" stroke="${light}" stroke-width="22"/>`,
      ).join('')
      return `<rect x="${i * 100 + 4}" y="${900 - height}" width="92" height="${height}" fill="${i % 3 ? mid : dark}"/>${windows}`
    }).join(''),
  river: ([, light, mid, dark]: string[]) => `
    <path d="M0 520 H1600 V900 H0Z" fill="${light}"/>
    <path d="M620 520 Q900 640 700 740 T900 900 H1400 Q1000 760 1100 660 T900 520Z" fill="${mid}"/>
    <path d="M150 430 H1450 V462 H150Z M260 462 V640 M600 462 V560 M1000 462 V560 M1340 462 V640 M150 430 Q800 120 1450 430" fill="none" stroke="${dark}" stroke-width="20"/>`,
  page: ([, light, mid, dark]: string[]) => `
    <rect x="430" y="150" width="740" height="640" fill="#fff" stroke="${dark}" stroke-width="10"/>
    <path d="M490 240h620" stroke="${dark}" stroke-width="46"/>
    <rect x="490" y="310" width="290" height="210" fill="${mid}"/>
    <path d="M820 325h290m-290 60h290m-290 60h290m-290 60h200M490 590h620m-620 60h620m-620 60h420" stroke="${light}" stroke-width="18"/>`,
}
export type Drawing = keyof typeof DRAWINGS

/** Tall and small ones test what the page does with photos from a phone or an old story. */
export type Shape = 'wide' | 'tall' | 'small'
const SHAPES = {
  wide: { view: '0 0 1600 900', width: 1600, height: 900 },
  tall: { view: '350 0 600 900', width: 1000, height: 1500 },
  small: { view: '0 0 1600 900', width: 420, height: 236 },
}

export async function drawPicture(drawing: Drawing, palette: number, shape: Shape = 'wide') {
  const { view, width, height } = SHAPES[shape]
  const colours = PALETTES[palette % PALETTES.length]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="${width}" height="${height}"><rect width="1600" height="900" fill="${colours[0]}"/>${DRAWINGS[drawing](colours)}</svg>`
  return toFile(svg, `namuna-${drawing}-${shape}-${palette}.png`)
}

/** A made-up ad. The words say that it is a sample. */
export async function drawAd(
  width: number,
  height: number,
  title: string,
  line: string,
  palette: number,
) {
  const [paper, light, mid, dark] = PALETTES[palette % PALETTES.length]
  const isTall = height > width
  const size = Math.min(height * (isTall ? 0.09 : 0.3), width / (title.length * 0.62))
  const font =
    'font-family="Noto Sans Devanagari, Kohinoor Devanagari, sans-serif" text-anchor="middle"'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width * 2}" height="${height * 2}" viewBox="0 0 ${width} ${height}">
    <rect width="${width}" height="${height}" fill="${paper}"/>
    <path d="M0 ${height} V${height * 0.55} L${width * 0.22} ${height} Z" fill="${mid}"/>
    <path d="M${width} 0 V${height * 0.45} L${width * 0.78} 0 Z" fill="${light}"/>
    <rect x="1" y="1" width="${width - 2}" height="${height - 2}" fill="none" stroke="${dark}" stroke-width="2"/>
    <text x="${width / 2}" y="${height * 0.5}" font-size="${size}" font-weight="700" fill="${dark}" ${font}>${title}</text>
    <text x="${width / 2}" y="${height * 0.5 + size * 1.15}" font-size="${size * 0.52}" fill="${dark}" ${font}>${line}</text></svg>`
  return toFile(svg, `namuna-ad-${width}x${height}-${palette}.png`)
}

/** One page that says it is a sample. Written by hand, because only plain letters are needed. */
export function drawPdf() {
  const words = [
    'BT /F1 30 Tf 72 740 Td (SAMPLE - not a real document) Tj ET',
    'BT /F1 14 Tf 72 700 Td (This page only shows how a PDF looks inside a story.) Tj ET',
  ].join('\n')
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${words.length} >>\nstream\n${words}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let text = '%PDF-1.4\n'
  const starts = objects.map((object, index) => {
    const start = text.length
    text += `${index + 1} 0 obj\n${object}\nendobj\n`
    return start
  })
  const table = starts.map((start) => `${String(start).padStart(10, '0')} 00000 n \n`).join('')
  text += `xref\n0 6\n0000000000 65535 f \n${table}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${text.length}\n%%EOF\n`
  const data = Buffer.from(text, 'latin1')
  return { data, name: 'namuna.pdf', mimetype: 'application/pdf', size: data.length }
}

async function toFile(svg: string, name: string) {
  const data = await sharp(Buffer.from(svg)).png().toBuffer()
  return { data, name, mimetype: 'image/png', size: data.length }
}
