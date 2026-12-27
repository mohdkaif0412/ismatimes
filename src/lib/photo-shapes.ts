/**
 * The three shapes that Google asks for in the data about a story. Only for photos that are large
 * enough: nothing is ever enlarged.
 */
export const PHOTO_SHAPES = [
  { name: 'wide', width: 1200, height: 675 },
  { name: 'classic', width: 1200, height: 900 },
  { name: 'square', width: 1200, height: 1200 },
] as const
export type PhotoShape = (typeof PHOTO_SHAPES)[number]
export const SHAPE_QUALITY = 78

type Size = { width?: number | null; height?: number | null }

export const isLargeEnough = (photo: Size, shape: PhotoShape) =>
  (photo.width ?? 0) >= shape.width && (photo.height ?? 0) >= shape.height

/** Which part to cut out, so that the important point of the photo stays in it. */
export function cutOut(
  photo: { width: number; height: number },
  shape: PhotoShape,
  focus: { x: number; y: number },
) {
  const scale = Math.max(shape.width / photo.width, shape.height / photo.height)
  const [width, height] = [Math.ceil(photo.width * scale), Math.ceil(photo.height * scale)]
  const start = (length: number, part: number, point: number) =>
    Math.round(Math.min(Math.max((length * point) / 100 - part / 2, 0), length - part))
  return {
    resize: { width, height },
    extract: {
      left: start(width, shape.width, focus.x),
      top: start(height, shape.height, focus.y),
      width: shape.width,
      height: shape.height,
    },
  }
}
