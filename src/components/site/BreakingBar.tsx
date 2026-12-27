import Link from 'next/link'

import type { Breaking } from '@/site/home'

export function BreakingBar({ breaking, label }: { breaking: Breaking; label: string }) {
  return (
    <aside aria-label={label} className="bg-paper border-line border-b">
      <div className="wrap flex min-h-12 items-center gap-4 py-2">
        <p className="strong text-ui bg-accent text-on-accent shrink-0 px-3 py-1">{label}</p>
        {breaking.href ? (
          <Link
            href={breaking.href}
            prefetch={false}
            className="headline-link text-h4 py-1 font-serif font-semibold"
          >
            {breaking.text}
          </Link>
        ) : (
          <p className="text-h4 font-serif font-semibold">{breaking.text}</p>
        )}
      </div>
    </aside>
  )
}
