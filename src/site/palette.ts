/**
 * The colours of the whole site, newsroom included. Change this one word:
 * 'gold' = A, ink and gold. 'blue' = B, royal blue. 'green' = C, deep green.
 * The colours themselves are in src/styles/colours.css.
 */
export const PALETTES = ['gold', 'blue', 'green'] as const
export type Palette = (typeof PALETTES)[number]
export const PALETTE: Palette = 'gold'
