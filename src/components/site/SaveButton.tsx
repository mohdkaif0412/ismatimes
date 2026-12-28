/**
 * Saves a story on this phone. SiteScripts listens for the press, so a page with forty of these
 * stays light. Without JavaScript they are hidden.
 */
export const SaveButton = ({
  id,
  label,
  headline,
  className = 'relative z-10 -my-3 -mr-3 size-11 justify-center',
  text,
}: {
  id: number
  label: string
  headline: string
  className?: string
  /** Shown beside the sign. On cards there is only the sign. */
  text?: string
}) => (
  <button
    type="button"
    data-save={id}
    aria-pressed="false"
    aria-label={`${label}: ${headline}`}
    suppressHydrationWarning
    className={`save-button inline-flex shrink-0 items-center gap-2 print:hidden ${className}`}
  >
    {text}
  </button>
)
