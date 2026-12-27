const block = 'bg-line/70 rounded-card motion-safe:animate-pulse'

/** The shape of a horizontal card while its text is on the way. */
export const CardSkeleton = () => (
  <div className="flex items-start justify-between gap-5 py-5">
    <div className="grow space-y-3">
      <div className={`${block} h-3 w-20`} />
      <div className={`${block} h-6 w-11/12`} />
      <div className={`${block} h-6 w-2/3`} />
      <div className={`${block} h-3 w-32`} />
    </div>
    <div className={`${block} aspect-3/2 w-30 shrink-0 md:w-56`} />
  </div>
)
