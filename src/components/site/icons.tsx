import type { ReactNode } from 'react'

const icon = (children: ReactNode) =>
  function Icon({ className = 'size-6' }: { className?: string }) {
    return (
      <svg
        className={className}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="square"
        aria-hidden="true"
      >
        {children}
      </svg>
    )
  }

export const MenuIcon = icon(<path d="M3 7h18M3 12h18M3 17h12" />)
export const CloseIcon = icon(<path d="M5 5l14 14M19 5L5 19" />)
export const SearchIcon = icon(
  <>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.5 15.5L21 21" />
  </>,
)
export const NextIcon = icon(<path d="M9 5l7 7-7 7" />)
export const PlayIcon = icon(<path d="M8 5l11 7-11 7z" fill="currentColor" />)
