import type { Picture } from '@/site/cards'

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
const SHAPES = { wide: 'aspect-video', classic: 'aspect-3/2', square: 'aspect-square', own: '' }

export function Photo({ picture, sizes, shape = 'wide', first = false, className = '' }: Props) {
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
