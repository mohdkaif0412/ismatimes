import type { Picture } from '@/site/cards'

type Props = {
  picture: Picture
  /** How wide the photo is on screen, so phones download a small file. */
  sizes: string
  shape?: 'wide' | 'classic' | 'square'
  /** Only for the main photo at the top of a page. */
  first?: boolean
  className?: string
}
const SHAPES = { wide: 'aspect-video', classic: 'aspect-3/2', square: 'aspect-square' }

export function Photo({ picture, sizes, shape = 'wide', first = false, className = '' }: Props) {
  return (
    <picture className={`bg-line block overflow-hidden ${SHAPES[shape]} ${className}`}>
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
