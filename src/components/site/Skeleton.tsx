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

/** The search page before its results are ready. */
export function SearchSkeleton({ title, label }: { title: string; label: string }) {
  return (
    <div role="status" aria-label={label} className="wrap grid gap-x-8 pt-9 lg:grid-cols-12">
      <div className="space-y-6 max-lg:hidden lg:col-span-3">
        {[1, 2, 3, 4, 5].map((n) => (
          <div key={n} className={`${block} h-14`} />
        ))}
      </div>
      <div className="lg:col-span-6">
        <h1 className="text-title mb-4">{title}</h1>
        <div className={`${block} mb-6 h-14 rounded-full!`} />
        {[1, 2, 3, 4].map((n) => (
          <CardSkeleton key={n} />
        ))}
      </div>
      <div className="space-y-4 max-lg:hidden lg:col-span-3">
        <div className={`${block} aspect-4/3`} />
        <div className={`${block} aspect-4/3`} />
      </div>
    </div>
  )
}
