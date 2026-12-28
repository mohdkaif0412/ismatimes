import type { ReactNode } from 'react'

/** One set, one line thickness. */
const icon = (children: ReactNode) =>
  function Icon({ className = 'size-6' }: { className?: string }) {
    return (
      <svg
        className={`shrink-0 ${className}`}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {children}
      </svg>
    )
  }

export const MenuIcon = icon(<path d="M4 7h16M4 12h16M4 17h10" />)
export const CloseIcon = icon(<path d="M6 6l12 12M18 6L6 18" />)
export const SearchIcon = icon(
  <>
    <circle cx="10.5" cy="10.5" r="6" />
    <path d="M15 15l5 5" />
  </>,
)
export const FullScreenIcon = icon(<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />)
export const PauseIcon = icon(<path d="M8.500 6v12M15.500 6v12" strokeWidth="3" />)
export const SpeakerIcon = icon(
  <path d="M4 10v4h3l5 4V6L7 10zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" />,
)
export const BookmarkIcon = icon(<path d="M7 4.500h10V20l-5-4-5 4z" />)
export const NextIcon = icon(<path d="M5 12h14M13 6l6 6-6 6" />)
export const DownIcon = icon(<path d="M6 9l6 6 6-6" />)
export const UpIcon = icon(<path d="M12 19V5M6 11l6-6 6 6" />)
export const PlayIcon = icon(<path d="M8 5.5l10.5 6.5L8 18.5z" fill="currentColor" />)
export const ThemeIcon = icon(
  <>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 4v16a8 8 0 0 0 0-16z" fill="currentColor" />
  </>,
)
export const MailIcon = icon(
  <>
    <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
    <path d="M4 7.5l8 6 8-6" />
  </>,
)
export const PhoneIcon = icon(
  <path d="M6 4h3l1.5 4.500-2 1.500a11 11 0 0 0 5.500 5.500l1.500-2 4.500 1.500v3a1.500 1.500 0 0 1-1.500 1.500A15.500 15.500 0 0 1 4.500 5.500 1.500 1.500 0 0 1 6 4z" />,
)
export const PenIcon = icon(
  <path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM13.500 7l3.500 3.500" />,
)
export const MegaphoneIcon = icon(
  <path d="M4 10v4h3l8 4.500v-13L7 10zM18.500 9.500a4 4 0 0 1 0 5" />,
)
export const LinkIcon = icon(
  <path d="M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.700-5.700L12 7M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.700 5.700L12 17" />,
)
export const WhatsAppIcon = icon(
  <>
    <path d="M4 20l1.200-4A8 8 0 1 1 8 18.800z" />
    <path d="M9 8.500c0 3.500 3 6.500 6.500 6.500l.5-1.700-2-1-1 1a5 5 0 0 1-2.300-2.300l1-1-1-2z" />
  </>,
)
const FacebookIcon = icon(<path d="M15.500 4H14a3 3 0 0 0-3 3v13M8 12h6.500" />)
const InstagramIcon = icon(
  <>
    <rect x="4" y="4" width="16" height="16" rx="4.500" />
    <circle cx="12" cy="12" r="3.500" />
    <path d="M16.500 7.500h.01" />
  </>,
)
const XIcon = icon(<path d="M5 5l14 14M19 5l-6 6M11 13l-6 6" />)
const YouTubeIcon = icon(
  <>
    <rect x="3" y="6" width="18" height="12" rx="3.500" />
    <path d="M10.500 9.500l4 2.500-4 2.500z" />
  </>,
)
export const SOCIAL_ICONS: Record<string, typeof MenuIcon> = {
  Facebook: FacebookIcon,
  Instagram: InstagramIcon,
  X: XIcon,
  YouTube: YouTubeIcon,
  WhatsApp: WhatsAppIcon,
}
