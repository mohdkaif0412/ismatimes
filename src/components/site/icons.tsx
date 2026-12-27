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
export const MoonIcon = icon(<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />)
export const SunIcon = icon(
  <>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
  </>,
)
export const PlayIcon = icon(<path d="M8 5l11 7-11 7z" fill="currentColor" />)
