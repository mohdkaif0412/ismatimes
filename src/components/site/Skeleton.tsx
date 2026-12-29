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

/** The same for the small cards. It has the sizes of SmallCardView, so nothing jumps afterwards. */
export const SmallCardSkeleton = () => (
  <div className="flex items-start justify-between gap-4">
    <div className="grow">
      <div className={`${block} mt-1 h-5 w-11/12`} />
      <div className={`${block} mt-3 h-5 w-2/3`} />
      <div className="mt-1.5 flex h-11 items-center">
        <div className={`${block} h-3 w-24`} />
      </div>
    </div>
    <div className={`${block} mt-1 aspect-3/2 w-30 shrink-0`} />
  </div>
)
