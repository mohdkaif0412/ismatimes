import type { ReactNode } from 'react'

/**
 * A row that readers push sideways with a finger. The page itself never moves sideways.
 * With "grid" it is a row on phones only, and a normal grid on wider screens.
 */
export const Slider = ({
  children,
  label,
  grid = '',
}: {
  children: ReactNode
  label?: string
  grid?: string
}) => (
  <ul
    aria-label={label}
    className={`no-bar -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 py-1 ${grid ? `${grid} md:mx-0 md:grid md:overflow-visible md:p-0` : 'md:-mx-6 md:scroll-px-6 md:px-6'}`}
  >
    {children}
  </ul>
)
