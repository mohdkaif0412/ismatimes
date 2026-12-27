import config from '@payload-config'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { getPayload } from 'payload'
import sharp from 'sharp'

import { env } from '../env'
import { cutOut, isLargeEnough, PHOTO_SHAPES, SHAPE_QUALITY } from '../lib/photo-shapes'
import { finishRefresh, refreshSite } from '../site/refresh'

type Row = {
  id: number
  filename: string
  width: number
  height: number
  x: number
  y: number
  made: string[]
}

/**
 * corepack pnpm photo-shapes: gives older main photos the shapes that new photos get by themselves.
 * It only adds files. Safe to stop and to repeat: finished photos are skipped.
 */
export async function script() {
  if (env.S3_BUCKET) {
    // The live site brings its photos in after this change, so they already have their shapes.
    console.log('Only for photos in the folder of this computer. Nothing was changed.')
    process.exit(0)
  }
  const payload = await getPayload({ config })
  const { pool } = payload.db
  const { rows } = await pool.query<Row>(
    `select m.id, m.filename, m.width::int, m.height::int,
            coalesce(m.focal_x, 50)::float as x, coalesce(m.focal_y, 50)::float as y,
            array_remove(array[${PHOTO_SHAPES.map(
              ({ name }) => `case when m.sizes_${name}_url is not null then '${name}' end`,
            ).join(', ')}], null) as made
     from media m where exists (select 1 from articles a where a.lead_image_id = m.id) order by m.id`,
  )
  const folder = path.resolve(env.UPLOAD_DIR, 'media')
  const result = { photos: 0, files: 0, bytes: 0, failed: 0 }
  for (const photo of rows) {
    const shapes = PHOTO_SHAPES.filter(
      (shape) => isLargeEnough(photo, shape) && !photo.made.includes(shape.name),
    )
    if (!shapes.length) continue
    try {
      const original = await readFile(path.join(folder, photo.filename))
      for (const shape of shapes) {
        const { resize, extract } = cutOut(photo, shape, photo)
        const data = await sharp(original)
          .resize({ ...resize, fit: 'fill' })
          .extract(extract)
          .jpeg({ quality: SHAPE_QUALITY })
          .toBuffer()
        const name = `${path.parse(photo.filename).name}-${shape.width}x${shape.height}.jpg`
        // "wx" refuses to replace a file. A file from a stopped run is simply used again.
        await writeFile(path.join(folder, name), data, { flag: 'wx' }).catch((error) => {
          if (error.code !== 'EEXIST') throw error
        })
        const column = `sizes_${shape.name}`
        await pool.query(
          `update media set ${column}_filename = $2, ${column}_url = $3, ${column}_width = $4,
             ${column}_height = $5, ${column}_filesize = $6, ${column}_mime_type = 'image/jpeg' where id = $1`,
          [photo.id, name, `/api/media/file/${name}`, shape.width, shape.height, data.length],
        )
        result.files++
        result.bytes += data.length
      }
      result.photos++
    } catch (error) {
      result.failed++
      console.error(photo.filename, error instanceof Error ? error.message : error)
    }
  }
  console.log(
    `${result.photos} photos, ${result.files} new files, ${(result.bytes / 1024 ** 2).toFixed(0)} MB, ${result.failed} failed`,
  )
  if (result.files) refreshSite()
  await finishRefresh()
  await payload.destroy()
  process.exit(0)
}
