import { randomBytes } from 'node:crypto'
import path from 'node:path'
import { APIError, type CollectionBeforeOperationHook } from 'payload'
import sharp from 'sharp'

import { pdfProblem, type PdfProblem } from './pdf-safety'

const FORMATS = {
  jpeg: { extension: 'jpg', mimetype: 'image/jpeg' },
  png: { extension: 'png', mimetype: 'image/png' },
  webp: { extension: 'webp', mimetype: 'image/webp' },
  avif: { extension: 'avif', mimetype: 'image/avif' },
} as const

const refuse = (message: string) => new APIError(message, 400, undefined, true)

/** A random start makes it impossible to guess the address of a photo that is not published yet. */
function safeName(original: string, extension: string) {
  const base = path
    .parse(original)
    .name.normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return `${randomBytes(6).toString('hex')}${base && `-${base}`}.${extension}`
}

/** Looks inside the file, not at its name. Removes GPS and other hidden data from photos. */
export async function cleanPhoto(data: Buffer) {
  try {
    const image = sharp(data, { limitInputPixels: 60_000_000 })
    const info = await image.metadata()
    const format = info.format === 'heif' && info.compression === 'av1' ? 'avif' : info.format
    if (!(format in FORMATS)) throw new Error('format')
    const kind = format as keyof typeof FORMATS

    const hasHiddenData =
      info.exif || info.xmp || info.iptc || info.comments?.length || (info.orientation ?? 1) > 1
    // Turn the photo the right way up before dropping the data that says which way is up.
    const clean = hasHiddenData
      ? await image.rotate().keepIccProfile().toFormat(kind, { quality: 92 }).toBuffer()
      : await image.stats().then(() => data)
    return { data: clean, ...FORMATS[kind] }
  } catch {
    throw refuse('यह फ़ोटो नहीं चलेगी। JPG, PNG, WebP या AVIF फ़ोटो चुनें।')
  }
}

export const checkPhoto: CollectionBeforeOperationHook = async ({ operation, req }) => {
  if ((operation !== 'create' && operation !== 'update') || !req.file) return
  const file = req.file
  const { data, mimetype, extension } = await cleanPhoto(file.data)
  req.file = { ...file, data, mimetype, size: data.length, name: safeName(file.name, extension) }
}

const PDF_PROBLEMS: Record<PdfProblem, string> = {
  broken: 'यह PDF फ़ाइल खराब या अधूरी है। इसे दोबारा सेव या डाउनलोड करके चुनें।',
  locked: 'इस PDF पर पासवर्ड या ताला लगा है। बिना ताले वाली फ़ाइल चुनें।',
  active:
    'इस PDF में स्क्रिप्ट, अपने आप चलने वाली चीज़ या छिपी फ़ाइल है। इसे खोलकर "Print → Save as PDF" से नई फ़ाइल बनाएँ और वह चुनें।',
}

export const checkPdf: CollectionBeforeOperationHook = ({ operation, req }) => {
  if ((operation !== 'create' && operation !== 'update') || !req.file) return
  const file = req.file
  if (file.data.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw refuse('यह PDF फ़ाइल नहीं है।')
  }
  const problem = pdfProblem(file.data)
  if (problem) throw refuse(PDF_PROBLEMS[problem])
  req.file = { ...file, mimetype: 'application/pdf', name: safeName(file.name, 'pdf') }
}
