import sharp from 'sharp'
import { expect, it } from 'vitest'

import { cleanPhoto } from '@/lib/upload-safety'

it('removes GPS data and turns the photo the right way up', async () => {
  const withGps = await sharp({
    create: { width: 60, height: 40, channels: 3, background: 'red' },
  })
    .withMetadata({ orientation: 6 })
    .withExif({ IFD0: { Make: 'SecretPhone' }, IFD3: { GPSLatitude: '24/1 47/1 0/1' } })
    .jpeg()
    .toBuffer()
  expect(withGps.includes('SecretPhone')).toBe(true)

  const { data, extension } = await cleanPhoto(withGps)
  const info = await sharp(data).metadata()
  expect(info.exif).toBeUndefined()
  expect(data.includes('SecretPhone')).toBe(false)
  expect([info.width, info.height, extension]).toEqual([40, 60, 'jpg'])
})

it('refuses broken photos', async () => {
  await expect(cleanPhoto(Buffer.from('not a photo'))).rejects.toThrow()
})
