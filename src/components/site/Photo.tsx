import { preload } from 'react-dom'

import type { Picture } from '@/site/cards'
import { Symbol } from './Logo'

type Props = {
  picture: Picture
  /** How wide the photo is on screen, so phones download a small file. */
  sizes: string
  /** "own" keeps the photo's shape, except that very tall photos are cut to 4:5. */
  shape?: 'wide' | 'classic' | 'square' | 'own'
  /** Only for the main photo at the top of a page. */
  first?: boolean
  className?: string
}
export const SHAPES = {
  wide: 'aspect-video',
  classic: 'aspect-3/2',
  square: 'aspect-square',
  own: '',
}

export function Photo({ picture, sizes, shape = 'wide', first = false, className = '' }: Props) {
  // Named at the top of the page, so that slow phones start this download before the fonts.
  if (first) {
    preload(picture.fallback, {
      as: 'image',
      type: 'image/avif',
      imageSrcSet: picture.avif,
      imageSizes: sizes,
      fetchPriority: 'high',
    })
  }
  return (
    <picture
      className={`bg-line block overflow-hidden ${SHAPES[shape]} ${className}`}
      style={
        shape === 'own' ? { aspectRatio: Math.max(0.8, picture.width / picture.height) } : undefined
      }
    >
      <source type="image/avif" srcSet={picture.avif} sizes={sizes} />
      <img
        src={picture.fallback}
        srcSet={picture.webp}
        sizes={sizes}
        alt={picture.alt}
        width={picture.width}
        height={picture.height}
        loading={first ? 'eager' : 'lazy'}
        fetchPriority={first ? 'high' : 'auto'}
        decoding={first ? 'auto' : 'async'}
        className="size-full object-cover"
        style={{ objectPosition: picture.focus }}
      />
    </picture>
  )
}

/** Instead of a photo: our own dark panel with the gold stroke, never a grey box. */
export function NoPhoto({
  shape = 'classic',
  className = '',
}: {
  shape?: keyof typeof SHAPES
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      className={`bg-brand relative block overflow-hidden ${SHAPES[shape]} ${className}`}
    >
      <Symbol className="absolute inset-0 m-auto h-3/5 max-h-24" />
    </span>
  )
}
