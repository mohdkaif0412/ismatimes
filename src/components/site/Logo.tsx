/** The original logo, only made smaller. The name is always written next to it. */
export function Logo({ height, className = '' }: { height: number; className?: string }) {
  return (
    <picture className="shrink-0">
      <img
        src="/brand/logo-192.webp"
        alt=""
        width={Math.round((height * 377) / 390)}
        height={height}
        className={className}
      />
    </picture>
  )
}
