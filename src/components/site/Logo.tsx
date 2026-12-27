/** The gold stroke, cut out of the original logo. It is pale, so it always stands on a dark tile. */
export function Symbol({ className = 'h-7' }: { className?: string }) {
  return (
    <picture className="contents">
      <img
        src="/brand/symbol.webp"
        alt=""
        width={92}
        height={242}
        className={`w-auto ${className}`}
      />
    </picture>
  )
}

/** The name of the paper, written once, beside its symbol. */
export function Brand({
  size = 'small',
  tagline,
}: {
  size?: 'small' | 'large'
  tagline?: string | null
}) {
  const isLarge = size === 'large'
  return (
    <span className={`flex items-center ${isLarge ? 'gap-3' : 'gap-2'}`}>
      <span
        className={`rounded-card grid shrink-0 place-items-center bg-[#0f1b2d] ring-1 ring-white/15 ${isLarge ? 'h-12 w-10' : 'h-9 w-7.5'}`}
      >
        <Symbol className={isLarge ? 'h-9' : 'h-7'} />
      </span>
      <span>
        <span
          className={`relative top-[0.12em] block font-serif leading-none font-bold tracking-wide whitespace-nowrap ${isLarge ? 'text-[2rem]' : 'text-[1.25rem]'}`}
        >
          ISMA TIMES
        </span>
        {tagline && (
          <span lang="en" className="text-soft mt-2 block text-[0.75rem] leading-none">
            {tagline}
          </span>
        )}
      </span>
    </span>
  )
}
